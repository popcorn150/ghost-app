import { ProfileStatus } from '@prisma/client';

declare global {
  namespace Express {
    interface Request {
      requestId?: string;

      user?: {
        id: string;
        email: string;
      };

      profile?: {
        id: string;
        supabaseId: string;
        email: string;
        username: string | null;
        status: ProfileStatus;
      };
    }
  }
}

export {};
