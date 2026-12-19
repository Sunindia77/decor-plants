import { NextRequest, NextResponse } from "next/server";
import { getAdminContext } from "@/lib/admin-auth";
import { createSupabaseAdminClient } from "@/lib/supabase/admin";

export async function GET(request: NextRequest, context: { params: Promise<{ id: string }> }) {
  const auth = await getAdminContext("orders.view");
  if (!auth.ok) return NextResponse.json({ success: false, error: auth.message }, { status: auth.status });

  const { id } = await context.params;
  const admin = createSupabaseAdminClient();
  if (!admin) return NextResponse.json({ success: false, error: "Admin database access is unavailable." }, { status: 503 });

  const { data: order, error } = await admin
    .from("customer_orders")
    .select("*")
    .eq("id", id)
    .maybeSingle();
  if (error) {
    console.error("[admin/order-detail] Could not load order.", { code: error.code });
    return NextResponse.json({ success: false, error: "We could not load this order." }, { status: 503 });
  }
  if (!order) return NextResponse.json({ success: false, error: "Order not found." }, { status: 404 });

  const [itemsResult, historyResult, shipmentResult, refundResult, reservationResult, notesResult, notificationsResult] = await Promise.all([
    admin.from("customer_order_items").select("*").eq("order_id", id),
    admin.from("order_status_history").select("*, changed_by_admin:changed_by").eq("order_id", id).order("created_at", { ascending: true }),
    admin.from("shipments").select("*").eq("order_id", id).maybeSingle(),
    admin.from("refunds").select("*").eq("order_id", id).order("created_at", { ascending: false }),
    admin.from("inventory_reservations").select("*, inventory:inventory_items(product_name, available_quantity, reserved_quantity)").eq("order_id", id),
    admin.from("order_admin_notes").select("id, note, created_at, admin_user_id").eq("order_id", id).order("created_at", { ascending: false }),
    admin.from("order_notifications").select("id, event_type, channel, recipient, status, provider_reference, error_message, created_at").eq("order_id", id).order("created_at", { ascending: false }),
  ]);

  const [previousOrdersResult, customerProfileResult] = await Promise.all([
    admin.from("customer_orders").select("id, total, created_at").eq("user_id", order.user_id),
    admin.auth.admin.getUserById(order.user_id),
  ]);

  const previousOrders = previousOrdersResult.data ?? [];

  return NextResponse.json({
    success: true,
    order,
    items: itemsResult.data ?? [],
    history: historyResult.data ?? [],
    shipment: shipmentResult.data,
    refunds: refundResult.data ?? [],
    reservations: reservationResult.data ?? [],
    notes: notesResult.data ?? [],
    notifications: notificationsResult.data ?? [],
    customer: {
      id: order.user_id,
      name: order.customer_name,
      email: order.customer_email,
      phone: order.customer_phone,
      previousOrderCount: previousOrders.filter((entry) => entry.id !== order.id).length,
      previousPurchaseHistory: previousOrders
        .filter((entry) => entry.id !== order.id)
        .sort((a, b) => b.created_at.localeCompare(a.created_at))
        .slice(0, 10),
      totalSpending: previousOrders.reduce((sum, entry) => sum + Number(entry.total), 0),
      authProvider: customerProfileResult.data?.user?.app_metadata?.provider ?? null,
    },
  });
}
