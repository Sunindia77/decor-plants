import "server-only";
import { createSupabaseAdminClient } from "@/lib/supabase/admin";
import { createSupabaseServerClient } from "@/lib/supabase/server";

export type AdminRole =
  | "super_admin"
  | "order_manager"
  | "payment_manager"
  | "inventory_manager"
  | "support_executive";

export interface AdminContext {
  adminId: string;
  role: AdminRole;
  permissions: string[];
  userId: string;
  email: string | null;
}

export async function getAdminContext(requiredPermission?: string): Promise<
  | { ok: true; admin: AdminContext }
  | { ok: false; status: 401 | 403 | 503; message: string }
> {
  const supabase = await createSupabaseServerClient();
  if (!supabase) {
    return { ok: false, status: 503, message: "Authentication is not configured." };
  }

  const { data, error } = await supabase.auth.getUser();
  if (error || !data.user) {
    return { ok: false, status: 401, message: "Please sign in as an administrator." };
  }

  const admin = createSupabaseAdminClient();
  if (!admin) {
    return { ok: false, status: 503, message: "Admin database access is not configured." };
  }

  const { data: rows, error: rpcError } = await admin.rpc("admin_get_context", {
    p_user_id: data.user.id,
  });
  if (rpcError) {
    console.error("[admin/auth] Could not resolve admin role.", {
      code: rpcError.code,
      userId: data.user.id,
    });
    return { ok: false, status: 503, message: "We could not verify administrator access." };
  }

  const row = Array.isArray(rows) && rows.length === 1
    ? rows[0] as { admin_id: string; role: string; permissions: string[] }
    : null;
  if (!row) {
    return { ok: false, status: 403, message: "This account does not have administrator access." };
  }

  const validRoles: AdminRole[] = [
    "super_admin",
    "order_manager",
    "payment_manager",
    "inventory_manager",
    "support_executive",
  ];
  if (!validRoles.includes(row.role as AdminRole)) {
    return { ok: false, status: 403, message: "This administrator role is not supported." };
  }

  const permissions = Array.isArray(row.permissions) ? row.permissions : [];
  if (requiredPermission && row.role !== "super_admin" && !permissions.includes(requiredPermission)) {
    return { ok: false, status: 403, message: "You do not have permission for this action." };
  }

  return {
    ok: true,
    admin: {
      adminId: row.admin_id,
      role: row.role as AdminRole,
      permissions,
      userId: data.user.id,
      email: data.user.email ?? null,
    },
  };
}
