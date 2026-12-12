export type Role = 'CUSTOMER' | 'SHOP_OWNER' | 'ADMIN';

export type AccountStatus = 'ACTIVE' | 'SUSPENDED' | 'PERMANENTLY_BANNED' | 'PENDING' | 'INACTIVE';

export type EmailOtpPurpose = 'CUSTOMER_LOGIN' | 'SHOP_OWNER_LOGIN' | 'SHOP_REGISTRATION';

export type AuthResponseStatus =
  | 'SUCCESS'
  | 'EMAIL_VERIFICATION_REQUIRED'
  | 'SUSPENDED'
  | 'PERMANENTLY_BANNED'
  | 'SHOP_PENDING_APPROVAL'
  | 'SHOP_REJECTED'
  | 'OTP_SENT'
  | 'VERIFIED';

export interface User {
  id: string;
  fullName: string;
  email: string;
  phone: string;
  role: Role;
  accountStatus?: AccountStatus;
  suspensionCount?: number;
  termsAcceptedVersion?: string;
  emailVerified?: boolean;
}

export interface AuthResponse {
  accessToken?: string;
  refreshToken?: string;
  tokenType?: string;
  user?: User;
  status: AuthResponseStatus;
  email?: string;
  maskedEmail?: string;
  role?: Role;
  shopStatus?: string;
  shopName?: string;
  message?: string;
  cooldownSeconds?: number;
  termsAcceptanceRequired?: boolean;
  currentTermsVersion?: number;
}

export interface LoginPayload {
  email: string;
  password: string;
}

export interface RegisterPayload {
  fullName: string;
  email: string;
  phone: string;
  password: string;
  role: Role;
  termsAccepted?: boolean;
}

export interface VerifyOtpPayload {
  email: string;
  otp: string;
  purpose: EmailOtpPurpose;
}

export interface ResendOtpPayload {
  email: string;
  purpose: EmailOtpPurpose;
}

export interface SendRegistrationOtpPayload {
  email: string;
}

export interface GoogleAuthPayload {
  idToken?: string;
  code?: string;
  codeVerifier?: string;
  redirectUri?: string;
  role?: Role;
  phone?: string;
  termsAccepted?: boolean;
}
