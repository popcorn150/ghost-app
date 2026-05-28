import { BadRequestException, Injectable, Logger, NotFoundException } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { EmailService } from '../notifications/email.service';
import { KorapayService } from '../payments/korapay.service';
import { PrismaService } from '../prisma/prisma.service';
import { CreateTournamentDto } from './dto/create-tournament.dto';
import { InitializeTournamentCheckoutDto } from './dto/initialize-tournament-checkout.dto';
import { UpdateTournamentDto } from './dto/update-tournament.dto';

@Injectable()
export class TournamentsService {
  private readonly logger = new Logger(TournamentsService.name);

  constructor(
    private readonly prisma: PrismaService,
    private readonly korapayService: KorapayService,
    private readonly emailService: EmailService,
  ) {}

  async listPublicTournaments() {
    return this.prisma.tournament.findMany({
      orderBy: [{ startsAt: 'asc' }, { createdAt: 'desc' }],
      include: {
        _count: {
          select: {
            registrations: true,
          },
        },
      },
    });
  }

  async listMyRegistrations(profileId: string) {
    return this.prisma.tournamentRegistration.findMany({
      where: { profileId },
      orderBy: [{ createdAt: 'desc' }],
      include: {
        tournament: {
          select: {
            id: true,
            gameName: true,
            tournamentName: true,
            seasonName: true,
            imageUrl: true,
            startsAt: true,
            status: true,
            entryFeeKobo: true,
            prizePoolText: true,
          },
        },
      },
    });
  }

  async initializeTournamentCheckout(
    profileId: string,
    tournamentId: string,
    dto: InitializeTournamentCheckoutDto,
  ) {
    const tournament = await this.prisma.tournament.findUnique({
      where: { id: tournamentId },
    });
    if (!tournament) throw new NotFoundException('Tournament not found');
    if (tournament.status === 'ENDED') throw new BadRequestException('Tournament registration is closed');

    const profile = await this.prisma.profile.findUnique({
      where: { id: profileId },
      select: { id: true, email: true, username: true, avatarUrl: true },
    });
    if (!profile) throw new NotFoundException('Profile not found');

    const track = dto.track === 'GAMER_GUILD' ? 'GAMER_GUILD' : 'FREELANCE_GAMER';

    let playerName: string;
    let guildName: string | null = null;
    let representativeName: string | null = null;
    let useGhostUsername: boolean | null = null;
    let useDefaultGuildName: boolean | null = null;

    if (track === 'FREELANCE_GAMER') {
      const useDefault = dto.useGhostUsername !== false;
      useGhostUsername = useDefault;
      if (useDefault) {
        if (!profile.username?.trim()) {
          throw new BadRequestException('No Ghost username found. Use a unique tournament name.');
        }
        playerName = profile.username.trim();
      } else {
        const provided = dto.playerName?.trim();
        if (!provided) throw new BadRequestException('Tournament player name is required.');
        playerName = provided;
      }
    } else {
      const useDefault = dto.useDefaultGuildName !== false;
      useDefaultGuildName = useDefault;
      if (useDefault) {
        if (!profile.username?.trim()) {
          throw new BadRequestException('No default username found. Enter a guild name manually.');
        }
        guildName = profile.username.trim();
      } else {
        const providedGuildName = dto.guildName?.trim();
        if (!providedGuildName) throw new BadRequestException('Guild name is required.');
        guildName = providedGuildName;
      }
      const representative = dto.representativeName?.trim();
      if (!representative) throw new BadRequestException('Representative player name is required.');
      representativeName = representative;
      playerName = representative;
    }

    if (tournament.entryFeeKobo <= 0) {
      await this.prisma.tournamentRegistration.upsert({
        where: {
          tournamentId_profileId: {
            tournamentId: tournament.id,
            profileId,
          },
        },
        create: {
          tournamentId: tournament.id,
          profileId,
          track,
          playerName,
          guildName,
          representativeName,
          avatarUrlSnapshot: profile.avatarUrl ?? null,
        },
        update: {
          track,
          playerName,
          guildName,
          representativeName,
          avatarUrlSnapshot: profile.avatarUrl ?? null,
        },
      });

      await this.prisma.adminAuditLog.create({
        data: {
          action: 'TOURNAMENT_REGISTERED_FREE',
          details: {
            tournamentId: tournament.id,
            profileId,
            track,
            playerName,
            guildName,
            representativeName,
          },
        },
      });

      return {
        success: true,
        mode: 'FREE' as const,
        registration: {
          tournamentId: tournament.id,
          profileId,
          track,
          playerName,
          guildName,
          representativeName,
        },
      };
    }

    const intent = await this.prisma.tournamentPaymentIntent.create({
      data: {
        tournamentId: tournament.id,
        profileId,
        amountKobo: tournament.entryFeeKobo,
        track,
        useGhostUsername: useGhostUsername ?? undefined,
        useDefaultGuildName: useDefaultGuildName ?? undefined,
        playerName,
        guildName,
        representativeName,
        reference: `gt_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`,
      },
    });

    const checkoutUrl = await this.initializeKorapayCheckout({
      email: profile.email,
      amountKobo: intent.amountKobo,
      reference: intent.reference,
      metadata: {
        intentId: intent.id,
        paymentType: 'TOURNAMENT_REGISTRATION',
      },
    });

    return {
      success: true,
      mode: 'PAID' as const,
      payment: {
        provider: 'KORAPAY',
        reference: intent.reference,
        authorizationUrl: checkoutUrl,
      },
    };
  }

  async handleKorapayTournamentWebhook(payload: any, signature?: string) {
    this.korapayService.verifyWebhookSignature(payload, signature);

    if (payload?.event !== 'charge.success') {
      return { received: true, ignored: true, reason: 'unsupported_event' };
    }

    const data = payload?.data;
    if (!data) return { received: true, ignored: true, reason: 'missing_data' };
    const status = String(data.status ?? '').toLowerCase();
    if (status && status !== 'success') return { received: true, ignored: true, reason: 'payment_not_successful' };

    const intentId = data?.metadata?.intentId as string | undefined;
    if (!intentId) return { received: true, ignored: true, reason: 'missing_intent_id' };

    const result = await this.prisma.$transaction(async (tx) => {
      const intent = await tx.tournamentPaymentIntent.findUnique({
        where: { id: intentId },
        include: {
          profile: { select: { id: true, email: true, username: true, avatarUrl: true } },
          tournament: { select: { id: true, tournamentName: true, entryFeeKobo: true } },
        },
      });
      if (!intent) return { received: true, ignored: true, reason: 'intent_not_found' };
      if (intent.status === 'PAID') return { received: true, processed: true, alreadyProcessed: true };

      const currency = String(data.currency ?? '').trim().toUpperCase();
      if (currency && currency !== 'NGN') {
        await tx.tournamentPaymentIntent.update({
          where: { id: intent.id },
          data: { status: 'FAILED' },
        });
        return { received: true, ignored: true, reason: 'currency_mismatch' };
      }

      const amountKobo = this.extractPaidAmountKobo(data);
      if (amountKobo === null || amountKobo !== intent.amountKobo) {
        await tx.tournamentPaymentIntent.update({
          where: { id: intent.id },
          data: { status: 'FAILED' },
        });
        return { received: true, ignored: true, reason: 'amount_mismatch' };
      }

      await this.finalizePaidTournamentIntent(tx, intent, amountKobo);

      return {
        received: true,
        processed: true,
        emailPayload: {
          username: intent.profile.username,
          email: intent.profile.email,
          tournamentName: intent.tournament.tournamentName,
          track: intent.track,
          amountKobo: intent.amountKobo,
        },
      };
    });

    if ('emailPayload' in result && result.emailPayload) {
      await this.emailService.sendAdminTournamentPaymentEmail(result.emailPayload);
    }

    return result;
  }

  async confirmTournamentCheckout(profileId: string, reference: string) {
    const normalizedRef = reference.trim();
    if (!normalizedRef) {
      throw new BadRequestException('Checkout reference is required');
    }

    const intent = await this.prisma.tournamentPaymentIntent.findUnique({
      where: { reference: normalizedRef },
      include: {
        profile: { select: { id: true } },
      },
    });

    if (!intent) {
      throw new NotFoundException('Tournament checkout not found');
    }

    if (intent.profileId !== profileId) {
      throw new BadRequestException('Checkout does not belong to this user');
    }

    if (intent.status === 'PAID') {
      return { success: true, status: 'PAID', alreadyProcessed: true };
    }

    let payment: Record<string, unknown> | undefined;
    try {
      // Checkout references should be verified via Charge Query endpoint.
      const chargeVerification = await this.korapayService.queryCharge(normalizedRef);
      payment = chargeVerification?.data as Record<string, unknown> | undefined;
    } catch (chargeError) {
      // Backward-compatible fallback: some accounts may still expose this via transaction query.
      try {
        const txVerification = await this.korapayService.queryTransaction(normalizedRef);
        payment = txVerification?.data as Record<string, unknown> | undefined;
      } catch {
        throw new BadRequestException(
          chargeError instanceof Error
            ? `Unable to verify tournament payment: ${chargeError.message}`
            : 'Unable to verify tournament payment',
        );
      }
    }

    const status = String(payment?.status ?? payment?.transaction_status ?? '').toLowerCase();

    if (status !== 'success') {
      return { success: false, status: status || 'unknown' };
    }

    const currency = String(payment?.currency ?? '').trim().toUpperCase();
    if (currency && currency !== 'NGN') {
      await this.prisma.tournamentPaymentIntent.update({
        where: { id: intent.id },
        data: { status: 'FAILED' },
      });
      throw new BadRequestException('Currency mismatch for tournament payment');
    }

    const amountKobo = payment
      ? this.extractPaidAmountKobo(payment, intent.amountKobo)
      : null;
    if (amountKobo === null || amountKobo !== intent.amountKobo) {
      await this.prisma.tournamentPaymentIntent.update({
        where: { id: intent.id },
        data: { status: 'FAILED' },
      });
      throw new BadRequestException('Tournament payment amount mismatch');
    }

    let emailPayload:
      | {
          username: string | null;
          email: string;
          tournamentName: string;
          track: 'FREELANCE_GAMER' | 'GAMER_GUILD';
          amountKobo: number;
        }
      | null = null;

    await this.prisma.$transaction(async (tx) => {
      const freshIntent = await tx.tournamentPaymentIntent.findUnique({
        where: { id: intent.id },
        include: {
          profile: { select: { id: true, email: true, username: true, avatarUrl: true } },
          tournament: { select: { id: true, tournamentName: true, entryFeeKobo: true } },
        },
      });
      if (!freshIntent || freshIntent.status === 'PAID') return;
      await this.finalizePaidTournamentIntent(tx, freshIntent, amountKobo);
      emailPayload = {
        username: freshIntent.profile.username,
        email: freshIntent.profile.email,
        tournamentName: freshIntent.tournament.tournamentName,
        track: freshIntent.track,
        amountKobo: freshIntent.amountKobo,
      };
    });

    if (emailPayload) {
      await this.emailService.sendAdminTournamentPaymentEmail(emailPayload);
    }

    return { success: true, status: 'PAID', processed: true };
  }

  async createTournament(dto: CreateTournamentDto) {
    return this.prisma.tournament.create({
      data: {
        gameName: dto.gameName.trim(),
        tournamentName: dto.tournamentName.trim(),
        seasonName: dto.seasonName.trim(),
        imageUrl: dto.imageUrl.trim(),
        entryFeeKobo: dto.entryFeeKobo,
        prizePoolText: dto.prizePoolText.trim(),
        startsAt: new Date(dto.startsAt),
        status: dto.status,
        rules: dto.rules.map((item) => item.trim()).filter(Boolean),
      },
    });
  }

  async listTournamentsWithRegistrants() {
    return this.prisma.tournament.findMany({
      orderBy: [{ startsAt: 'asc' }, { createdAt: 'desc' }],
      include: {
        registrations: {
          orderBy: { createdAt: 'desc' },
          include: {
            profile: {
              select: {
                id: true,
                username: true,
                email: true,
              },
            },
          },
        },
      },
    });
  }

  async updateTournament(tournamentId: string, dto: UpdateTournamentDto) {
    const existing = await this.prisma.tournament.findUnique({
      where: { id: tournamentId },
      select: { id: true },
    });

    if (!existing) {
      throw new NotFoundException('Tournament not found');
    }

    return this.prisma.tournament.update({
      where: { id: tournamentId },
      data: {
        ...(dto.gameName !== undefined ? { gameName: dto.gameName.trim() } : {}),
        ...(dto.tournamentName !== undefined ? { tournamentName: dto.tournamentName.trim() } : {}),
        ...(dto.seasonName !== undefined ? { seasonName: dto.seasonName.trim() } : {}),
        ...(dto.imageUrl !== undefined ? { imageUrl: dto.imageUrl.trim() } : {}),
        ...(dto.entryFeeKobo !== undefined ? { entryFeeKobo: dto.entryFeeKobo } : {}),
        ...(dto.prizePoolText !== undefined ? { prizePoolText: dto.prizePoolText.trim() } : {}),
        ...(dto.startsAt !== undefined ? { startsAt: new Date(dto.startsAt) } : {}),
        ...(dto.status !== undefined ? { status: dto.status } : {}),
        ...(dto.rules !== undefined
          ? { rules: dto.rules.map((item) => item.trim()).filter(Boolean) }
          : {}),
      },
    });
  }

  async deleteTournament(tournamentId: string) {
    const existing = await this.prisma.tournament.findUnique({
      where: { id: tournamentId },
      select: { id: true },
    });

    if (!existing) {
      throw new NotFoundException('Tournament not found');
    }

    await this.prisma.tournamentRegistration.deleteMany({
      where: { tournamentId },
    });

    await this.prisma.tournament.delete({
      where: { id: tournamentId },
    });

    return { success: true };
  }

  private async initializeKorapayCheckout(params: {
    email: string;
    amountKobo: number;
    reference: string;
    metadata: Record<string, string>;
  }) {
    const korapaySecret = process.env.KORAPAY_SECRET_KEY?.trim().replace(/^['"]|['"]$/g, '');
    if (!korapaySecret) throw new BadRequestException('KORAPAY_SECRET_KEY is missing');

    const callbackBase = process.env.KORAPAY_CALLBACK_URL || process.env.FRONTEND_BASE_URL;
    if (!callbackBase) {
      throw new BadRequestException('KORAPAY_CALLBACK_URL (or FRONTEND_BASE_URL) is required for checkout redirect');
    }
    const callbackUrl = this.normalizeAbsoluteUrl(
      callbackBase.includes('/payment/complete') ? callbackBase : `${callbackBase}/payment/complete`,
      'KORAPAY_CALLBACK_URL',
    );

    const webhookEnv =
      process.env.KORAPAY_TOURNAMENT_WEBHOOK_URL ||
      process.env.KORAPAY_CHECKOUT_WEBHOOK_URL ||
      process.env.BACKEND_BASE_URL;
    if (!webhookEnv) {
      throw new BadRequestException(
        'KORAPAY_TOURNAMENT_WEBHOOK_URL (or KORAPAY_CHECKOUT_WEBHOOK_URL/BACKEND_BASE_URL) is required',
      );
    }
    const notificationUrl = this.resolveWebhookUrl(
      webhookEnv,
      '/tournaments/webhook/korapay',
      'KORAPAY_TOURNAMENT_WEBHOOK_URL',
    );

    const response = await fetch('https://api.korapay.com/merchant/api/v1/charges/initialize', {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${korapaySecret}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        amount: Number((params.amountKobo / 100).toFixed(2)),
        currency: 'NGN',
        reference: params.reference,
        redirect_url: callbackUrl,
        notification_url: notificationUrl,
        customer: { email: params.email },
        metadata: params.metadata,
      }),
    });

    if (!response.ok) {
      const providerText = await response.text();
      const providerMessage = this.extractProviderErrorMessageFromText(
        providerText,
        'Failed to initialize Korapay checkout',
      );
      const context = {
        status: response.status,
        providerText,
        reference: params.reference,
        amountNgn: Number((params.amountKobo / 100).toFixed(2)),
        currency: 'NGN',
        redirectUrl: callbackUrl,
        notificationUrl,
        customerEmail: params.email,
        metadata: params.metadata,
      };
      this.logger.error(`Korapay tournament checkout init failed: ${JSON.stringify(context)}`);
      // Extra explicit log for environments where Nest logger filters stack/metadata.
      console.error('Korapay tournament checkout init failed', context);
      throw new BadRequestException(providerMessage);
    }

    const payload = (await response.json()) as {
      status?: boolean;
      message?: string;
      data?: { checkout_url?: string; payment_url?: string; authorization_url?: string };
    };
    if (!payload.status || !payload.data) {
      throw new BadRequestException(payload.message || 'Korapay checkout initialization failed');
    }
    const checkoutUrl = payload.data.checkout_url || payload.data.payment_url || payload.data.authorization_url;
    if (!checkoutUrl) throw new BadRequestException('Korapay checkout URL missing in response');
    return checkoutUrl;
  }

  private normalizeAbsoluteUrl(value: string, fieldName: string) {
    const trimmed = value.trim().replace(/\/+$/, '');
    if (!/^https?:\/\//i.test(trimmed)) {
      throw new BadRequestException(`${fieldName} must be an absolute URL (https://...)`);
    }
    return trimmed;
  }

  private resolveWebhookUrl(value: string, expectedPath: string, fieldName: string) {
    const absolute = this.normalizeAbsoluteUrl(value, fieldName);
    const parsed = new URL(absolute);
    if (parsed.pathname && parsed.pathname !== '/' && !absolute.endsWith('/')) {
      return absolute;
    }
    return `${absolute}${expectedPath}`;
  }

  private async readProviderErrorMessage(response: Response, fallback: string) {
    try {
      const payload = (await response.json()) as {
        message?: string;
        error?: string;
        errors?: Array<{ message?: string }>;
      };
      if (typeof payload.message === 'string' && payload.message.trim().length > 0) return payload.message;
      if (typeof payload.error === 'string' && payload.error.trim().length > 0) return payload.error;
      const nested = payload.errors?.find((item) => typeof item.message === 'string' && item.message.trim().length > 0)?.message;
      if (nested) return nested;
    } catch {}
    try {
      const text = await response.text();
      if (text.trim().length > 0) return text;
    } catch {}
    return fallback;
  }

  private extractProviderErrorMessageFromText(text: string, fallback: string) {
    try {
      const payload = JSON.parse(text) as {
        message?: string;
        error?: string;
        errors?: Array<{ message?: string }>;
      };
      if (typeof payload.message === 'string' && payload.message.trim().length > 0) {
        return payload.message;
      }
      if (typeof payload.error === 'string' && payload.error.trim().length > 0) {
        return payload.error;
      }
      const nested = payload.errors?.find(
        (item) => typeof item.message === 'string' && item.message.trim().length > 0,
      )?.message;
      if (nested) return nested;
    } catch {}
    if (text.trim().length > 0) return text;
    return fallback;
  }

  private extractPaidAmountKobo(
    paymentData: Record<string, unknown>,
    expectedAmountKobo?: number,
  ): number | null {
    const candidates = [
      paymentData.amount,
      paymentData.amount_paid,
      paymentData.paid_amount,
      paymentData.amount_kobo,
      paymentData.amountInKobo,
    ];

    for (const rawValue of candidates) {
      const parsed =
        typeof rawValue === 'number'
          ? rawValue
          : typeof rawValue === 'string'
            ? Number(rawValue)
            : NaN;
      if (!Number.isFinite(parsed) || parsed <= 0) continue;

      const asMinor = Math.round(parsed);
      const asMajor = Math.round(parsed * 100);

      if (expectedAmountKobo !== undefined) {
        if (asMinor === expectedAmountKobo) return asMinor;
        if (asMajor === expectedAmountKobo) return asMajor;
      }

      // Default behavior when expected amount is unavailable:
      // decimals are interpreted as major units; large integers as minor units.
      if (!Number.isInteger(parsed)) return asMajor;
      if (parsed >= 10_000) return asMinor;
      return asMajor;
    }
    return null;
  }

  private async finalizePaidTournamentIntent(
    tx: Prisma.TransactionClient,
    intent: {
      id: string;
      tournamentId: string;
      profileId: string;
      track: 'FREELANCE_GAMER' | 'GAMER_GUILD';
      playerName: string | null;
      guildName: string | null;
      representativeName: string | null;
      amountKobo: number;
      reference: string;
      profile: { username: string | null; email: string; avatarUrl: string | null };
      tournament: { tournamentName: string };
    },
    amountKobo: number,
  ) {
    await tx.tournamentPaymentIntent.update({
      where: { id: intent.id },
      data: { status: 'PAID', paidAt: new Date() },
    });

    await tx.tournamentRegistration.upsert({
      where: {
        tournamentId_profileId: {
          tournamentId: intent.tournamentId,
          profileId: intent.profileId,
        },
      },
      create: {
        tournamentId: intent.tournamentId,
        profileId: intent.profileId,
        track: intent.track,
        playerName: intent.playerName || intent.profile.username || 'Player',
        guildName: intent.guildName,
        representativeName: intent.representativeName,
        avatarUrlSnapshot: intent.profile.avatarUrl ?? null,
      },
      update: {
        track: intent.track,
        playerName: intent.playerName || intent.profile.username || 'Player',
        guildName: intent.guildName,
        representativeName: intent.representativeName,
        avatarUrlSnapshot: intent.profile.avatarUrl ?? null,
      },
    });

    await tx.adminAuditLog.create({
      data: {
        action: 'TOURNAMENT_PAYMENT_CONFIRMED',
        details: {
          intentId: intent.id,
          tournamentId: intent.tournamentId,
          profileId: intent.profileId,
          amountKobo,
          reference: intent.reference,
        },
      },
    });

  }
}
