import { BadRequestException, Injectable, UnauthorizedException } from '@nestjs/common';
import { createHmac, timingSafeEqual } from 'crypto';

type KorapayResponse<T> = {
  status: boolean;
  message: string;
  data: T;
};

type KorapayBank = {
  name: string;
  code: string;
  country: string;
};

type KorapayResolvedBankAccount = {
  bank_name: string;
  bank_code: string;
  account_number: string;
  account_name: string;
};

type KorapayPayoutData = {
  reference: string;
  status: string;
  amount: number;
  fee?: number;
  currency: string;
  narration?: string | null;
  message?: string | null;
  trace_id?: string | null;
  customer?: {
    email?: string | null;
    name?: string | null;
  } | null;
  metadata?: Record<string, unknown> | null;
};

type KorapayWebhookPayload = {
  event?: string;
  data?: {
    reference?: string;
    status?: string;
    reason?: string;
    amount?: number;
    currency?: string;
    fee?: number;
  };
};

@Injectable()
export class KorapayService {
  private readonly baseUrl = (process.env.KORAPAY_BASE_URL || 'https://api.korapay.com').replace(
    /\/+$/,
    '',
  );

  private get secretKey() {
    const rawSecret = process.env.KORAPAY_SECRET_KEY;
    const secret = rawSecret?.trim().replace(/^['"]|['"]$/g, '');
    if (!secret) {
      throw new BadRequestException('KORAPAY_SECRET_KEY is missing');
    }

    return secret;
  }

  async listNigerianBanks() {
    return this.request<KorapayResponse<KorapayBank[]>>(
      '/merchant/api/v1/misc/banks?countryCode=NG',
      {
        method: 'GET',
      },
    );
  }

  async resolveNigerianBankAccount(bankCode: string, accountNumber: string) {
    return this.request<KorapayResponse<KorapayResolvedBankAccount>>(
      '/merchant/api/v1/misc/banks/resolve',
      {
        method: 'POST',
        body: {
          bank: bankCode,
          account: accountNumber,
          currency: 'NG',
        },
      },
    );
  }

  async createBankPayout(params: {
    reference: string;
    amountKobo: number;
    bankCode: string;
    accountNumber: string;
    customerName: string;
    customerEmail: string;
    narration: string;
  }) {
    return this.request<KorapayResponse<KorapayPayoutData>>(
      '/merchant/api/v1/transactions/disburse',
      {
        method: 'POST',
        body: {
          reference: params.reference,
          destination: {
            type: 'bank_account',
            amount: Number((params.amountKobo / 100).toFixed(2)),
            currency: 'NGN',
            narration: params.narration,
            bank_account: {
              bank: params.bankCode,
              account: params.accountNumber,
            },
            customer: {
              name: params.customerName,
              email: params.customerEmail,
            },
          },
        },
      },
    );
  }

  async queryTransaction(reference: string) {
    return this.request<KorapayResponse<KorapayPayoutData>>(
      `/api/v1/transactions/${encodeURIComponent(reference)}`,
      {
        method: 'GET',
      },
    );
  }

  async queryCharge(reference: string) {
    return this.request<KorapayResponse<Record<string, unknown>>>(
      `/merchant/api/v1/charges/${encodeURIComponent(reference)}`,
      {
        method: 'GET',
      },
    );
  }

  verifyWebhookSignature(payload: KorapayWebhookPayload, signature?: string) {
    if (!signature) {
      throw new UnauthorizedException('Missing Korapay signature');
    }

    if (!payload?.data) {
      throw new UnauthorizedException('Invalid Korapay payload');
    }

    const expectedSignature = createHmac('sha256', this.secretKey)
      .update(JSON.stringify(payload.data))
      .digest('hex');

    const expectedBuffer = Buffer.from(expectedSignature, 'utf8');
    const providedBuffer = Buffer.from(signature, 'utf8');

    if (
      expectedBuffer.length !== providedBuffer.length ||
      !timingSafeEqual(expectedBuffer, providedBuffer)
    ) {
      throw new UnauthorizedException('Invalid Korapay signature');
    }
  }

  private async request<T>(
    path: string,
    options: {
      method: 'GET' | 'POST';
      body?: Record<string, unknown>;
    },
  ) {
    const response = await fetch(`${this.baseUrl}${path}`, {
      method: options.method,
      headers: {
        Authorization: `Bearer ${this.secretKey}`,
        'x-api-key': this.secretKey,
        'api-key': this.secretKey,
        ...(options.body ? { 'Content-Type': 'application/json' } : {}),
      },
      ...(options.body ? { body: JSON.stringify(options.body) } : {}),
      cache: 'no-store',
    });

    if (!response.ok) {
      throw new BadRequestException(
        await this.readErrorMessage(response, `Korapay request failed (${response.status})`),
      );
    }

    const payload = (await response.json()) as T & { status?: boolean; message?: string };
    if (payload && typeof payload === 'object' && 'status' in payload && payload.status === false) {
      throw new BadRequestException(payload.message || 'Korapay request failed');
    }

    return payload;
  }

  private async readErrorMessage(response: Response, fallback: string) {
    try {
      const payload = (await response.json()) as {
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

      if (nested) {
        return nested;
      }
    } catch {
      // fall through
    }

    try {
      const text = await response.text();
      if (text.trim().length > 0) {
        return text;
      }
    } catch {
      // ignore
    }

    return fallback;
  }
}
