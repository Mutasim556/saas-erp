export interface AdminRow {
    id: number;
    reference: string;
    name: string;
    email: string;
    phone: string | null;
    designation: string | null;
    preferred_language: string;
    avatar_path: string | null;
    role: string;
    role_label: string;
    status: 'active' | 'pending' | 'suspended' | string;
    is_protected: boolean;
    must_change_password: boolean;
    invitation_status: string;
    last_login_at: string | null;
    active_sessions_count: number;
    created_at: string | null;
}

export interface PlatformRole {
    id: number;
    slug: string;
    name: string;
    description: string | null;
    privilege_level: number;
    is_system: boolean;
    is_archived: boolean;
    permissions: string[];
    permission_count: number;
    assigned_count: number;
}

export interface PermissionItem {
    key: string;
    label: string;
}

export interface PermissionGroup {
    group: string;
    label: string;
    permissions: PermissionItem[];
}

export interface InvitationRow {
    id: number;
    platform_admin_id: number;
    email: string;
    role_slug: string;
    status: string;
    expires_at: string;
    accepted_at: string | null;
    cancelled_at: string | null;
    delivery_error: string | null;
    created_at: string;
    invited_by_name: string | null;
}

export interface SessionRow {
    id: number;
    platform_admin_id: number;
    admin_name: string;
    admin_email: string;
    masked_ip: string;
    user_agent: string | null;
    last_activity_at: string | null;
    expires_at: string | null;
    revoked_at: string | null;
    is_valid: boolean;
}

export interface AuditLogRow {
    id: number;
    action: string;
    resource_type: string | null;
    resource_id: string | null;
    details: string | null;
    reason: string | null;
    result: string | null;
    ip_address: string | null;
    created_at: string;
    actor_name: string | null;
    actor_email: string | null;
}

export interface KpiData {
    total_administrators: number;
    active_administrators: number;
    super_administrators: number;
    pending_invitations: number;
    suspended_administrators: number;
    active_sessions: number;
}

export interface AnalyticsData {
    activity_trend: Array<{
        date: string;
        sign_ins: number;
        failed_attempts: number;
        actions: number;
        role_changes: number;
        revocations: number;
    }>;
    role_distribution: Array<{
        role: string;
        label: string;
        count: number;
    }>;
    status_distribution: Array<{
        status: string;
        label: string;
        count: number;
    }>;
    session_summary: {
        valid_sessions: number;
        revoked_sessions: number;
        sign_ins_14d: number;
        failed_14d: number;
    };
}
