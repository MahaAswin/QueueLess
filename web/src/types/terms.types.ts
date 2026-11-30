export type TermsStatus = 'DRAFT' | 'ACTIVE' | 'ARCHIVED';

export interface TermsAndConditions {
  id: string;
  targetRole: 'CUSTOMER' | 'SHOP_OWNER';
  versionNumber: number;
  title: string;
  contentHtml: string;
  summaryOfChanges?: string;
  status: TermsStatus;
  publishedAt?: string;
  requiresReacceptance: boolean;
  totalAcceptances: number;
  createdAt: string;
}

export interface TermsAcceptance {
  id: string;
  userId: string;
  userFullName: string;
  userEmail: string;
  targetRole: string;
  termsId: string;
  termsVersion: number;
  acceptedAt: string;
  ipAddress?: string;
  userAgent?: string;
}

export interface PublishTermsPayload {
  targetRole: 'CUSTOMER' | 'SHOP_OWNER';
  title: string;
  contentHtml: string;
  summaryOfChanges?: string;
  requiresReacceptance: boolean;
}

export interface AcceptTermsPayload {
  termsId: string;
  termsVersion?: number;
}
