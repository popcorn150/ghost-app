import { ProfileStatus } from '@prisma/client';

declare global {
  namespace Express {
    interface Request {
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
