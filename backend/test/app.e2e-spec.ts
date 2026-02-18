import { INestApplication, ValidationPipe } from '@nestjs/common';
import { Test, TestingModule } from '@nestjs/testing';
import { createHmac } from 'crypto';
import request from 'supertest';
import { App } from 'supertest/types';
import { AppModule } from '../src/app.module';
import { SupabaseAuthGuard } from '../src/auth/guards/supabase-auth.guard';
import { EmailService } from '../src/notifications/email.service';
import { PrismaService } from '../src/prisma/prisma.service';

type OrderStatus =
  | 'PAID'
  | 'PENDING_PAYMENT'
  | 'DISPUTED'
  | 'CANCELLED'
  | 'COMPLETED';

describe('Core flows (e2e)', () => {
  let app: INestApplication<App>;
  let httpApp: any;

  const originalPaystackSecret = process.env.PAYSTACK_SECRET_KEY;
  const originalAdminApiKey = process.env.ADMIN_API_KEY;

  const state = {
    escrow: {
      id: 'esc_1',
      orderId: 'ord_1',
      status: 'IN_ESCROW',
      paused: false,
      pausedAt: null as Date | null,
      credentialsRevealedAt: null as Date | null,
      expiresAt: null as Date | null,
      paymentReference: null as string | null,
    },
    order: {
      id: 'ord_1',
      buyerProfileId: 'buyer_1',
      sellerProfileId: 'seller_1',
      accountId: 'acc_1',
      status: 'PAID' as OrderStatus,
      amount: 150000,
    },
    account: {
      id: 'acc_1',
      title: 'Fortnite OG',
      status: 'IN_ESCROW',
    },
    messages: [] as any[],
    credentialRequests: [] as any[],
    disputes: [] as any[],
    webhookEvents: [] as any[],
  };

  const buyerProfile = {
    id: 'buyer_1',
    supabaseId: 'sb_buyer_1',
    email: 'buyer@test.com',
    username: 'buyer',
    status: 'ACTIVE',
  };

  const sellerProfile = {
    id: 'seller_1',
    supabaseId: 'sb_seller_1',
    email: 'seller@test.com',
    username: 'seller',
    status: 'ACTIVE',
  };

  function resetPrimaryState() {
    state.escrow = {
      id: 'esc_1',
      orderId: 'ord_1',
      status: 'IN_ESCROW',
      paused: false,
      pausedAt: null,
      credentialsRevealedAt: null,
      expiresAt: null,
      paymentReference: null,
    };
    state.order = {
      id: 'ord_1',
      buyerProfileId: 'buyer_1',
      sellerProfileId: 'seller_1',
      accountId: 'acc_1',
      status: 'PAID',
      amount: 150000,
    };
    state.account = {
      id: 'acc_1',
      title: 'Fortnite OG',
      status: 'IN_ESCROW',
    };
    state.messages = [];
    state.credentialRequests = [];
    state.disputes = [];
    state.webhookEvents = [];
  }

  function getOrderWithRelations() {
    return {
      ...state.order,
      buyerProfile: { ...buyerProfile },
      sellerProfile: { ...sellerProfile },
      account: { ...state.account },
      escrow: { ...state.escrow },
    };
  }

  const tx = {
    escrow: {
      findUnique: jest.fn(async ({ where }: any) => {
        if (where.orderId && where.orderId !== state.escrow.orderId) return null;
        if (where.id && where.id !== state.escrow.id) return null;

        return {
          ...state.escrow,
          order: {
            ...state.order,
            buyerProfile: { email: buyerProfile.email },
            sellerProfile: { email: sellerProfile.email },
            account: { ...state.account },
          },
        };
      }),
      update: jest.fn(async ({ data }: any) => {
        state.escrow = { ...state.escrow, ...data };
        return { ...state.escrow };
      }),
      create: jest.fn(async ({ data }: any) => {
        state.escrow = {
          ...state.escrow,
          orderId: data.orderId,
          status: data.status,
          paymentReference: data.paymentReference ?? null,
        };
        return { ...state.escrow };
      }),
    },
    order: {
      findUnique: jest.fn(async ({ where }: any) => {
        if (where.id !== state.order.id) return null;
        return getOrderWithRelations();
      }),
      update: jest.fn(async ({ data }: any) => {
        state.order = { ...state.order, ...data };
        return { ...state.order };
      }),
    },
    account: {
      update: jest.fn(async ({ data }: any) => {
        state.account = { ...state.account, ...data };
        return { ...state.account };
      }),
    },
    credentialRequest: {
      create: jest.fn(async ({ data }: any) => {
        const created = {
          id: `req_${state.credentialRequests.length + 1}`,
          ...data,
        };
        state.credentialRequests.push(created);
        return created;
      }),
      update: jest.fn(async ({ where, data }: any) => {
        const existing = state.credentialRequests.find((r) => r.id === where.id);
        Object.assign(existing, data);
        return existing;
      }),
    },
    message: {
      create: jest.fn(async ({ data }: any) => {
        const msg = {
          id: `msg_${state.messages.length + 1}`,
          createdAt: new Date(),
          ...data,
        };
        state.messages.push(msg);
        return msg;
      }),
    },
    dispute: {
      findFirst: jest.fn(async ({ where }: any) => {
        const allowedStatuses = where?.status?.in ?? [];
        return (
          state.disputes.find(
            (d) => d.orderId === where.orderId && allowedStatuses.includes(d.status),
          ) ?? null
        );
      }),
      findUnique: jest.fn(async ({ where }: any) => {
        const dispute = state.disputes.find((d) => d.id === where.id);
        if (!dispute) return null;

        return {
          ...dispute,
          order: {
            ...state.order,
            account: { ...state.account },
            buyerProfile: { email: buyerProfile.email },
            sellerProfile: { email: sellerProfile.email },
          },
          escrow: { ...state.escrow },
        };
      }),
      create: jest.fn(async ({ data }: any) => {
        const dispute = {
          id: `disp_${state.disputes.length + 1}`,
          ...data,
        };
        state.disputes.push(dispute);
        return dispute;
      }),
      update: jest.fn(async ({ where, data }: any) => {
        const dispute = state.disputes.find((d) => d.id === where.id);
        Object.assign(dispute, data);
        return dispute;
      }),
    },
    adminAuditLog: {
      create: jest.fn(async ({ data }: any) => ({ id: `audit_${Date.now()}`, ...data })),
    },
    profile: {
      findUnique: jest.fn(async ({ where }: any) => {
        if (where.id === buyerProfile.id) return { ...buyerProfile };
        if (where.id === sellerProfile.id) return { ...sellerProfile };
        return null;
      }),
    },
  };

  const prismaMock = {
    $transaction: jest.fn(async (cb: any) => cb(tx)),
    order: {
      findUnique: jest.fn(async ({ where }: any) => {
        if (where.id !== state.order.id) return null;
        return getOrderWithRelations();
      }),
    },
    message: {
      findMany: jest.fn(async ({ where }: any) => {
        return state.messages.filter((m) => m.orderId === where.orderId);
      }),
      create: jest.fn(async ({ data }: any) => {
        const msg = {
          id: `msg_${state.messages.length + 1}`,
          createdAt: new Date(),
          ...data,
        };
        state.messages.push(msg);
        return msg;
      }),
    },
    credentialRequest: {
      findFirst: jest.fn(async ({ where }: any) => {
        return (
          state.credentialRequests.find(
            (r) => r.orderId === where.orderId && r.status === where.status,
          ) ?? null
        );
      }),
      findUnique: jest.fn(async ({ where }: any) => {
        const request = state.credentialRequests.find((r) => r.id === where.id);
        if (!request) return null;
        return {
          ...request,
          order: {
            ...state.order,
            escrow: { ...state.escrow },
          },
        };
      }),
    },
    paymentWebhookEvent: {
      create: jest.fn(async ({ data }: any) => {
        const event = {
          id: `wh_${state.webhookEvents.length + 1}`,
          ...data,
        };
        state.webhookEvents.push(event);
        return event;
      }),
      update: jest.fn(async ({ where, data }: any) => {
        const event = state.webhookEvents.find((e) => e.id === where.id);
        Object.assign(event, data);
        return event;
      }),
    },
    dispute: {
      findMany: jest.fn(async ({ where }: any) => {
        if (!where?.status) return [...state.disputes];
        return state.disputes.filter((d) => d.status === where.status);
      }),
    },
  } as any;

  const emailMock = {
    sendBuyerCredentialsAvailableEmail: jest.fn().mockResolvedValue(undefined),
    sendFundsReleasedEmail: jest.fn().mockResolvedValue(undefined),
    sendAdminDisputeEmail: jest.fn().mockResolvedValue(undefined),
    sendSellerDisputeWarningEmail: jest.fn().mockResolvedValue(undefined),
    sendSellerPurchaseEmail: jest.fn().mockResolvedValue(undefined),
    sendAdminDisputeResolutionEmail: jest.fn().mockResolvedValue(undefined),
  } as any;

  const authGuardMock = {
    canActivate: (context: any) => {
      const req = context.switchToHttp().getRequest();
      const token = req.headers.authorization?.split(' ')[1];

      if (token === 'buyer') {
        req.user = { id: buyerProfile.id, email: buyerProfile.email };
        req.profile = { ...buyerProfile };
        return true;
      }

      if (token === 'seller') {
        req.user = { id: sellerProfile.id, email: sellerProfile.email };
        req.profile = { ...sellerProfile };
        return true;
      }

      return false;
    },
  };

  beforeAll(async () => {
    process.env.PAYSTACK_SECRET_KEY = 'test_paystack_secret';
    process.env.ADMIN_API_KEY = 'test_admin_key';

    const moduleFixture: TestingModule = await Test.createTestingModule({
      imports: [AppModule],
    })
      .overrideGuard(SupabaseAuthGuard)
      .useValue(authGuardMock)
      .overrideProvider(PrismaService)
      .useValue(prismaMock)
      .overrideProvider(EmailService)
      .useValue(emailMock)
      .compile();

    app = moduleFixture.createNestApplication();
    app.useGlobalPipes(
      new ValidationPipe({
        whitelist: true,
        forbidNonWhitelisted: true,
        transform: true,
      }),
    );
    await app.init();
    httpApp = app.getHttpAdapter().getInstance();
  });

  beforeEach(() => {
    resetPrimaryState();
    jest.clearAllMocks();
  });

  afterAll(async () => {
    process.env.PAYSTACK_SECRET_KEY = originalPaystackSecret;
    process.env.ADMIN_API_KEY = originalAdminApiKey;
    await app.close();
  });

  function paystackSignature(payload: unknown) {
    return createHmac('sha512', process.env.PAYSTACK_SECRET_KEY!)
      .update(Buffer.from(JSON.stringify(payload)))
      .digest('hex');
  }

  it('blocks buyer confirm before credential reveal', async () => {
    state.escrow.credentialsRevealedAt = null;

    await request(httpApp)
      .post('/escrow/ord_1/confirm')
      .set('Authorization', 'Bearer buyer')
      .expect(400);
  });

  it('supports reveal then confirm flow', async () => {
    await request(httpApp)
      .post('/escrow/ord_1/reveal-credentials')
      .set('Authorization', 'Bearer seller')
      .expect(201)
      .expect((res) => {
        expect(res.body.success).toBe(true);
        expect(res.body.status).toBe('CREDENTIALS_REVEALED');
      });

    await request(httpApp)
      .post('/escrow/ord_1/confirm')
      .set('Authorization', 'Bearer buyer')
      .expect(201)
      .expect((res) => {
        expect(res.body.success).toBe(true);
      });

    expect(state.order.status).toBe('COMPLETED');
    expect(state.account.status).toBe('SOLD');
  });

  it('enforces message and credential-request gating by reveal state', async () => {
    state.order.status = 'PAID';
    state.account.status = 'IN_ESCROW';
    state.escrow.status = 'IN_ESCROW';
    state.escrow.credentialsRevealedAt = null;

    await request(httpApp)
      .get('/messages/ord_1')
      .set('Authorization', 'Bearer buyer')
      .expect(400);

    await request(httpApp)
      .post('/credential-requests/ord_1/request')
      .set('Authorization', 'Bearer buyer')
      .send({ message: 'Need backup code' })
      .expect(400);

    state.escrow.credentialsRevealedAt = new Date();

    await request(httpApp)
      .post('/messages/ord_1')
      .set('Authorization', 'Bearer buyer')
      .send({ content: 'Hello seller' })
      .expect(201);

    await request(httpApp)
      .post('/credential-requests/ord_1/request')
      .set('Authorization', 'Bearer buyer')
      .send({ message: 'Need backup code' })
      .expect(201);
  });

  it('handles paystack webhook idempotency', async () => {
    state.order.status = 'PENDING_PAYMENT';
    state.account.status = 'AVAILABLE';

    const payload = {
      event: 'charge.success',
      data: {
        status: 'success',
        reference: 'ghost_ord_1_12345',
        metadata: { orderId: 'ord_1' },
      },
    };

    const signature = paystackSignature(payload);

    await request(httpApp)
      .post('/orders/webhook/paystack')
      .set('x-paystack-signature', signature)
      .send(payload)
      .expect(200)
      .expect((res) => {
        expect(res.body.received).toBe(true);
        expect(res.body.processed).toBe(true);
      });

    await request(httpApp)
      .post('/orders/webhook/paystack')
      .set('x-paystack-signature', signature)
      .send(payload)
      .expect(200)
      .expect((res) => {
        expect(res.body.received).toBe(true);
        expect(res.body.alreadyProcessed).toBe(true);
      });
  });

  it('resolves admin dispute with buyer refund', async () => {
    state.order.status = 'PAID';
    state.account.status = 'IN_ESCROW';
    state.escrow.status = 'IN_ESCROW';

    const openRes = await request(httpApp)
      .post('/admin/disputes/orders/ord_1/open')
      .set('x-admin-key', 'test_admin_key')
      .send({ reason: 'credentials invalid' })
      .expect(201);

    const disputeId = openRes.body.disputeId;

    await request(httpApp)
      .post(`/admin/disputes/${disputeId}/resolve`)
      .set('x-admin-key', 'test_admin_key')
      .send({ outcome: 'BUYER_REFUND', note: 'approved refund' })
      .expect(201)
      .expect((res) => {
        expect(res.body.success).toBe(true);
        expect(res.body.outcome).toBe('BUYER_REFUND');
      });

    expect(state.order.status).toBe('CANCELLED');
    expect(state.account.status).toBe('AVAILABLE');
  });

  it('resolves admin dispute with seller release', async () => {
    state.order.status = 'PAID';
    state.account.status = 'IN_ESCROW';
    state.escrow.status = 'IN_ESCROW';

    const openRes = await request(httpApp)
      .post('/admin/disputes/orders/ord_1/open')
      .set('x-admin-key', 'test_admin_key')
      .send({ reason: 'buyer unresponsive' })
      .expect(201);

    const disputeId = openRes.body.disputeId;

    await request(httpApp)
      .post(`/admin/disputes/${disputeId}/resolve`)
      .set('x-admin-key', 'test_admin_key')
      .send({ outcome: 'SELLER_RELEASE', note: 'seller evidence valid' })
      .expect(201)
      .expect((res) => {
        expect(res.body.success).toBe(true);
        expect(res.body.outcome).toBe('SELLER_RELEASE');
      });

    expect(state.order.status).toBe('COMPLETED');
    expect(state.account.status).toBe('SOLD');
  });
});
