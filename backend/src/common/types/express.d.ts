/**
 * src/common/types/express.d.ts
 *
 * Augments the Express Request type with PADP Digital authentication context.
 */

import type { StaffRole, AccountStatus } from '@prisma/client';

export interface AuthenticatedUser {
  id: string;
  email: string | null;
  phoneNumber: string | null;
  fullName: string;
  role: StaffRole;
  status: AccountStatus;
  isVerified: boolean;
}

// Extend the global Express namespace
declare global {
  namespace Express {
    // Merge with passport's User interface so there is no type conflict
    interface User extends AuthenticatedUser {}

    interface Request {
      sessionId?: string;
    }
  }
}
