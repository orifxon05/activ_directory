export type AccountStatus = "active" | "disabled" | "locked";

export type UserSortField =
  | "full_name"
  | "username"
  | "email"
  | "department"
  | "job_title"
  | "status"
  | "account_source"
  | "last_synced_at";

export type SortOrder = "asc" | "desc";

export interface UserGroupMembership {
  id: string;
  name: string;
  scope: "Global" | "Universal" | "Domain Local";
  group_type: "Security" | "Distribution";
  assigned_at: string;
}

export interface UserActivityItem {
  id: string;
  timestamp: string;
  actor: string;
  action: string;
  detail: string;
  source_ip: string;
  result: "success" | "warning" | "failed";
}

export interface UserSummary {
  id: string;
  first_name: string;
  last_name: string;
  full_name: string;
  username: string;
  email: string;
  department: string;
  job_title: string;
  description: string;
  status: AccountStatus;
  account_source: string;
  ad_synced: boolean;
  last_synced_at: string | null;
  sync_status_label: string;
  distinguished_name: string | null;
  mfa_enrolled: boolean;
  last_logon: string | null;
}

export interface UserDirectoryStats {
  total_users: number;
  active_users: number;
  disabled_users: number;
  locked_users: number;
}

export interface UserListResponse {
  items: UserSummary[];
  total: number;
  page: number;
  page_size: number;
  total_pages: number;
  departments: string[];
  summary: UserDirectoryStats;
  demo_mode: boolean;
  notice: string;
}

export interface UserDetailResponse extends UserSummary {
  groups: UserGroupMembership[];
  activity_history: UserActivityItem[];
  demo_mode: boolean;
  notice: string;
}

export interface UserCreatePayload {
  first_name: string;
  last_name: string;
  username: string;
  email: string;
  department: string;
  job_title: string;
  description: string;
  initial_password: string;
}

export interface UserUpdatePayload {
  first_name: string;
  last_name: string;
  email: string;
  department: string;
  job_title: string;
  description: string;
}

export interface UserMutationResponse {
  user: UserSummary;
  demo_mode: boolean;
  ad_synced: boolean;
  message: string;
}

export interface ListUsersParams {
  search?: string;
  department?: string;
  status?: string;
  sort_by?: UserSortField;
  sort_order?: SortOrder;
  page?: number;
  page_size?: number;
}

export interface ApiActionResult<T> {
  ok: boolean;
  statusCode: number;
  data: T | null;
  error: string | null;
  networkUnavailable?: boolean;
}
