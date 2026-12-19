import { NextResponse } from "next/server";
import { getAdminContext } from "@/lib/admin-auth";
import { createSupabaseAdminClient } from "@/lib/supabase/admin";

export async function GET() {
  const auth = await getAdminContext();
  if (!auth.ok) return NextResponse.json({ success: false, error: auth.message }, { status: auth.status });

  const admin = createSupabaseAdminClient();
  if (!admin) return NextResponse.json({ success: false, error: "Admin database access is unavailable." }, { status: 503 });

  const now = new Date();
  const today = new Date(now.getFullYear(), now.getMonth(), now.getDate()).toISOString();
  const week = new Date(now.getTime() - 7 * 24 * 60 * 60 * 1000).toISOString();
  const month = new Date(now.getFullYear(), now.getMonth(), 1).toISOString();

  const { data: orders, error } = await admin
    .from("customer_orders")
    .select("id, order_number, created_at, status, payment_status, total, refund_status")
    .order("created_at", { ascending: false });
  if (error) {
    console.error("[admin/dashboard] Could not load orders.", { code: error.code });
    return NextResponse.json({ success: false, error: "We could not load dashboard data." }, { status: 503 });
  }

  const all = orders ?? [];
  const count = (statuses: string[]) => all.filter((order) => statuses.includes(order.status)).length;
  const sumPaid = all
    .filter((order) => order.payment_status === "paid")
    .reduce((sum, order) => sum + Number(order.total), 0);
  const sumPending = all
    .filter((order) => order.payment_status === "pending")
    .reduce((sum, order) => sum + Number(order.total), 0);

  const statusDistribution = [...new Set(all.map((order) => order.status))].map((status) => ({
    status,
    count: all.filter((order) => order.status === status).length,
  }));
  const paymentDistribution = [...new Set(all.map((order) => order.payment_status))].map((paymentStatus) => ({
    paymentStatus,
    count: all.filter((order) => order.payment_status === paymentStatus).length,
  }));

  const dailyMap = new Map<string, number>();
  for (const order of all) {
    if (order.created_at >= today) {
      const day = new Date(order.created_at).toISOString().slice(0, 10);
      dailyMap.set(day, (dailyMap.get(day) ?? 0) + 1);
    }
  }

  const monthlyMap = new Map<string, number>();
  for (const order of all) {
    if (order.payment_status === "paid" && order.created_at >= month) {
      const date = new Date(order.created_at);
      const key = `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, "0")}`;
      monthlyMap.set(key, (monthlyMap.get(key) ?? 0) + Number(order.total));
    }
  }

  const { data: activities } = await admin
    .from("admin_audit_logs")
    .select("id, action, entity_type, entity_id, created_at")
    .order("created_at", { ascending: false })
    .limit(10);

  return NextResponse.json({
    success: true,
    summary: {
      totalOrders: all.length,
      newOrders: all.filter((order) => order.created_at >= today).length,
      awaitingConfirmation: count(["awaiting_confirmation"]),
      confirmedOrders: count(["confirmed"]),
      processingOrders: count(["processing", "picking_products", "packing", "ready_for_dispatch"]),
      shippedOrders: count(["shipped", "out_for_delivery"]),
      deliveredOrders: count(["delivered"]),
      cancelledOrders: count(["cancelled", "rejected"]),
      paymentPending: all.filter((order) => order.payment_status === "pending").length,
      paymentFailed: all.filter((order) => order.payment_status === "failed").length,
      refundPending: all.filter((order) => order.refund_status === "pending" || order.refund_status === "processing").length,
      todayOrders: all.filter((order) => order.created_at >= today).length,
      weekOrders: all.filter((order) => order.created_at >= week).length,
      monthOrders: all.filter((order) => order.created_at >= month).length,
      totalSales: sumPaid,
      pendingRevenue: sumPending,
      completedPayments: sumPaid,
    },
    recentOrders: all.slice(0, 8),
    recentActivities: activities ?? [],
    charts: {
      dailyOrders: [...dailyMap].map(([date, count]) => ({ date, count })),
      monthlySales: [...monthlyMap].map(([month, total]) => ({ month, total })),
      statusDistribution,
      paymentDistribution,
    },
  });
}
