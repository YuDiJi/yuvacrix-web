export interface AdminPrincipal {
  adminId: string;
  email: string;
  role?: string;
  status?: string;
  permissions: string[];
}

export interface AdminUser {
  id: string;
  fullName?: string;
  username?: string;
  mobile?: string;
}

export interface AdminUsersResponse {
  items: AdminUser[];
  pagination: {
    skip: number;
    limit: number;
    total: number;
    hasMore: boolean;
  };
}

export interface AdminPinMutationResponse {
  success: true;
  temporaryPin: string;
  expiresAt: string;
}
