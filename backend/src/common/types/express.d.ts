/**
 * src/common/types/express.d.ts
 *
 * Augments the Express Request type with PADP Digital authentication
 * and authorization context.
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

/** Minimal permissions shape stored on req — avoids circular import */
export interface RequestUserPermissions {
  userId: string;
  permissionCodes: Set<string>;
  roles: string[];
  scope: {
    zoneId: string | null;
    blockId: string | null;
    cellId: string | null;
    departmentId: string | null;
    zoneIds: string[] | null;
    blockIds: string[] | null;
    cellIds: string[] | null;
  };
}

declare global {
  namespace Express {
    // eslint-disable-next-line @typescript-eslint/no-empty-object-type
    interface User extends AuthenticatedUser {}

    interface Request {
      sessionId?: string;
      userPermissions?: RequestUserPermissions;
    }
  }
}
