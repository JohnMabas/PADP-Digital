export type StaffRole =
  | 'ADMIN'
  | 'PROGRAMME_MANAGER'
  | 'DEPARTMENT_HEAD'
  | 'ZONAL_PROGRAMME_MANAGER'
  | 'ZEO'
  | 'ZPO'
  | 'AEO'
  | 'SMS'
  | 'BES'
  | 'BEA'
  | 'VEA'
  | 'INPUT_OFFICER'
  | 'REGISTRATION_OFFICER'
  | 'MONITORING_OFFICER'
  | 'CUSTOMER_CARE'
  | 'FARMER';

export type AccountStatus = 'ACTIVE' | 'INACTIVE' | 'SUSPENDED';

export interface AuthUser {
  id: string;
  fullName: string;
  email: string;
  phoneNumber?: string | null;
  profilePhotoUrl?: string | null;
  role: StaffRole | string;
  status: AccountStatus | string;
  isVerified: boolean;
  lastLoginAt?: string | null;
  createdAt?: string;
}

export type SessionStatus = 'loading' | 'authenticated' | 'unauthenticated';

export interface AuthState {
  status: SessionStatus;
  user: AuthUser | null;
  error: string | null;
}
