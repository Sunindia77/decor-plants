import { NextRequest, NextResponse } from "next/server";
import { getAdminContext } from "@/lib/admin-auth";
import { createSupabaseAdminClient } from "@/lib/supabase/admin";

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

export async function POST(request: NextRequest, context: { params: Promise<{ id: string }> }) {
  const { id } = await context.params;
  const auth = await getAdminContext("orders.update");
  if (!auth.ok) return NextResponse.json({ success: false, error: auth.message }, { status: auth.status });

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ success: false, error: "Invalid request body." }, { status: 400 });
  }
  if (!isRecord(body) || typeof body.action !== "string") {
    return NextResponse.json({ success: false, error: "An action is required." }, { status: 400 });
  }

  const admin = createSupabaseAdminClient();
  if (!admin) return NextResponse.json({ success: false, error: "Admin database access is unavailable." }, { status: 503 });

  const { data: order, error: orderError } = await admin
    .from("customer_orders")
    .select("id, status, payment_status")
    .eq("id", id)
    .maybeSingle();
  if (orderError || !order) {
    return NextResponse.json({ success: false, error: "Order not found." }, { status: 404 });
  }

  const action = body.action;
  const remarks = typeof body.remarks === "string" ? body.remarks.trim().slice(0, 1000) : null;
  let newStatus: string | null = null;

  if (action === "confirm") {
    if (!auth.admin.permissions.includes("orders.confirm") && auth.admin.role !== "super_admin") {
      return NextResponse.json({ success: false, error: "You do not have permission to confirm orders." }, { status: 403 });
    }
    newStatus = "confirmed";
  } else if (action === "reject") {
    if (!auth.admin.permissions.includes("orders.reject") && auth.admin.role !== "super_admin") {
      return NextResponse.json({ success: false, error: "You do not have permission to reject orders." }, { status: 403 });
    }
    if (!remarks) return NextResponse.json({ success: false, error: "A rejection reason is required." }, { status: 400 });
    newStatus = "rejected";
  } else if (action === "hold") {
    newStatus = "on_hold";
  } else if (action === "request_info") {
    newStatus = "awaiting_customer_info";
  } else if (action === "resume") {
    newStatus = order.payment_status === "paid" ? "confirmed" : "awaiting_confirmation";
  } else if (action === "status") {
    if (typeof body.status !== "string") {
      return NextResponse.json({ success: false, error: "A new order status is required." }, { status: 400 });
    }
    newStatus = body.status;
  } else if (action === "note") {
    if (!remarks) return NextResponse.json({ success: false, error: "An admin note is required." }, { status: 400 });
    const { error } = await admin.from("order_admin_notes").insert({
      order_id: id,
      admin_user_id: auth.admin.adminId,
      note: remarks,
    });
    if (error) {
      console.error("[admin/order-action] Could not save admin note.", { code: error.code });
      return NextResponse.json({ success: false, error: "We could not save the admin note." }, { status: 503 });
    }
    await admin.from("admin_audit_logs").insert({
      admin_user_id: auth.admin.adminId,
      action: "order.note_added",
      entity_type: "customer_order",
      entity_id: id,
      after_state: { noteLength: remarks.length },
      ip_address: request.headers.get("x-forwarded-for")?.split(",")[0].trim() ?? null,
      user_agent: request.headers.get("user-agent"),
    });
    return NextResponse.json({ success: true });
  } else {
    return NextResponse.json({ success: false, error: "Unsupported order action." }, { status: 400 });
  }

  const trackingNumber = typeof body.trackingNumber === "string" ? body.trackingNumber.trim().slice(0, 100) : null;
  const trackingUrl = typeof body.trackingUrl === "string" ? body.trackingUrl.trim().slice(0, 500) : null;
  const courierPartner = typeof body.courierPartner === "string" ? body.courierPartner.trim().slice(0, 100) : null;
  const shippingProvider = typeof body.shippingProvider === "string" ? body.shippingProvider.trim().slice(0, 100) : null;
  const estimatedDeliveryDate = typeof body.estimatedDeliveryDate === "string" && /^\d{4}-\d{2}-\d{2}$/.test(body.estimatedDeliveryDate)
    ? body.estimatedDeliveryDate
    : null;

  const { data, error } = await admin.rpc("admin_update_order_status", {
    p_order_id: id,
    p_admin_user_id: auth.admin.adminId,
    p_new_status: newStatus,
    p_remarks: remarks,
    p_tracking_number: trackingNumber,
    p_tracking_url: trackingUrl,
    p_courier_partner: courierPartner,
    p_shipping_provider: shippingProvider,
    p_estimated_delivery_date: estimatedDeliveryDate,
  });

  if (error) {
    console.error("[admin/order-action] Order transition failed.", {
      code: error.code,
      orderId: id,
      requestedStatus: newStatus,
    });
    const message = error.message?.includes("Insufficient inventory")
      ? "Insufficient inventory prevents confirmation."
      : error.message?.includes("Payment")
        ? "The payment is not verified for confirmation."
        : error.message?.includes("Invalid order status transition")
          ? "This status change is not allowed from the current order status."
          : "We could not update the order.";
    return NextResponse.json({ success: false, error: message }, { status: 409 });
  }

  if (action === "request_info") {
    const infoRequest = typeof body.infoRequest === "string" ? body.infoRequest.trim().slice(0, 1000) : remarks;
    await admin.from("customer_orders").update({
      customer_info_request: infoRequest,
      updated_at: new Date().toISOString(),
    }).eq("id", id);
  }

  return NextResponse.json({ success: true, order: Array.isArray(data) ? data[0] : data });
}
