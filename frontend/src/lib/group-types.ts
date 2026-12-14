export type GroupType = "Security" | "Distribution";
export type GroupScope = "Global" | "Universal" | "Domain Local";
export type SecurityClassification =
  | "Privileged"
  | "RBAC Access"
  | "Department Standard"
  | "Distribution";

export type GroupSortField =
  | "name"
  | "group_type"
  | "scope"
  | "security_classification"
  | "member_count";

export interface GroupMemberSummary {
  id: string;
  full_name: string;
  username: string;
  email: string;
  department: string;
  status: "active" | "disabled" | "locked";
}

export interface GroupSummary {
  id: string;
  name: string;
  description: string;
  group_type: GroupType;
  scope: GroupScope;
  security_classification: SecurityClassification;
  managed_by: string;
  distinguished_name: string;
  member_count: number;
  account_source: string;
  ad_synced: boolean;
}

export interface GroupDirectoryStats {
  total_groups: number;
  security_groups: number;
  distribution_groups: number;
  privileged_groups: number;
}

export interface GroupListResponse {
  items: GroupSummary[];
  total: number;
  page: number;
  page_size: number;
  total_pages: number;
  summary: GroupDirectoryStats;
  demo_mode: boolean;
  notice: string;
}

export interface GroupDetailResponse extends GroupSummary {
  members: GroupMemberSummary[];
  available_users: GroupMemberSummary[];
  demo_mode: boolean;
  notice: string;
}

export interface GroupCreatePayload {
  name: string;
  description: string;
  group_type: GroupType;
  scope: GroupScope;
  security_classification: SecurityClassification;
  managed_by: string;
}

export interface GroupUpdatePayload {
  description: string;
}

export interface GroupMutationResponse {
  group: GroupSummary;
  demo_mode: boolean;
  ad_synced: boolean;
  message: string;
}

export interface ListGroupsParams {
  search?: string;
  group_type?: string;
  classification?: string;
  scope?: string;
  sort_by?: GroupSortField;
  sort_order?: "asc" | "desc";
  page?: number;
  page_size?: number;
}
