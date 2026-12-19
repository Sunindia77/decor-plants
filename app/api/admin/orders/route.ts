import { NextRequest, NextResponse } from "next/server";
import { getAdminContext } from "@/lib/admin-auth";
import { createSupabaseAdminClient } from "@/lib/supabase/admin";

export async function GET(request: NextRequest) {
  const auth = await getAdminContext("orders.view");
  if (!auth.ok) return NextResponse.json({ success: false, error: auth.message }, { status: auth.status });

  const admin = createSupabaseAdminClient();
  if (!admin) return NextResponse.json({ success: false, error: "Admin database access is unavailable." }, { status: 503 });

  const searchParams = request.nextUrl.searchParams;
  const status = searchParams.get("status");
  const paymentStatus = searchParams.get("paymentStatus");
  const search = searchParams.get("search")?.trim();
  const page = Math.max(1, Number(searchParams.get("page") ?? "1") || 1);
  const pageSize = Math.min(100, Math.max(1, Number(searchParams.get("pageSize") ?? "25") || 25));
  const sort = searchParams.get("sort") === "oldest" ? "oldest" : "newest";

  let query = admin
    .from("customer_orders")
    .select("id, order_number, created_at, customer_name, customer_phone, customer_email, total, status, payment_status, currency, razorpay_order_id, razorpay_payment_id, tracking_number, tracking_url", { count: "exact" });

  if (status) query = query.eq("status", status);
  if (paymentStatus) query = query.eq("payment_status", paymentStatus);
  if (search) {
    query = query.or(`order_number.ilike.%${search}%,customer_name.ilike.%${search}%,customer_phone.ilike.%${search}%`);
  }

  query = query.order("created_at", { ascending: sort === "oldest" }).range((page - 1) * pageSize, page * pageSize - 1);

  const { data, error, count } = await query;
  if (error) {
    console.error("[admin/orders] Could not list orders.", { code: error.code });
    return NextResponse.json({ success: false, error: "We could not load the order list." }, { status: 503 });
  }

  return NextResponse.json({
    success: true,
    orders: data ?? [],
    pagination: {
      page,
      pageSize,
      total: count ?? 0,
      totalPages: Math.ceil((count ?? 0) / pageSize),
    },
  });
}
