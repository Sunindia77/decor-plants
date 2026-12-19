import { NextResponse } from "next/server";
import { getAdminContext } from "@/lib/admin-auth";

export async function GET() {
  const auth = await getAdminContext();
  if (!auth.ok) {
    return NextResponse.json(
      { success: false, authenticated: false, error: auth.message },
      { status: auth.status },
    );
  }

  return NextResponse.json({
    success: true,
    authenticated: true,
    admin: {
      role: auth.admin.role,
      email: auth.admin.email,
      permissions: auth.admin.permissions,
    },
  });
}
