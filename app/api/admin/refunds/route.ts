import { NextRequest, NextResponse } from "next/server";
import { getAdminContext } from "@/lib/admin-auth";
import { createRazorpayRefund } from "@/lib/razorpay";
import { createSupabaseAdminClient } from "@/lib/supabase/admin";

export async function GET() {
  const auth = await getAdminContext("payments.refund");
  if (!auth.ok) return NextResponse.json({ success: false, error: auth.message }, { status: auth.status });

  const admin = createSupabaseAdminClient();
  if (!admin) return NextResponse.json({ success: false, error: "Refund storage is unavailable." }, { status: 503 });

  const { data, error } = await admin
    .from("refunds")
    .select("*, order:customer_orders(id, order_number, customer_name, total, razorpay_payment_id, payment_status)")
    .order("created_at", { ascending: false });
  if (error) {
    console.error("[admin/refunds] Could not load refunds.", { code: error.code });
    return NextResponse.json({ success: false, error: "We could not load refunds." }, { status: 503 });
  }
  return NextResponse.json({ success: true, refunds: data ?? [] });
}

export async function POST(request: NextRequest) {
  const auth = await getAdminContext("payments.refund");
  if (!auth.ok) return NextResponse.json({ success: false, error: auth.message }, { status: auth.status });

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ success: false, error: "Invalid request body." }, { status: 400 });
  }
  if (typeof body !== "object" || body === null) {
    return NextResponse.json({ success: false, error: "An order and refund amount are required." }, { status: 400 });
  }

  const values = body as Record<string, unknown>;
  const orderId = typeof values.orderId === "string" ? values.orderId : "";
  const amount = typeof values.amount === "number" ? values.amount : Number(values.amount);
  const reason = typeof values.reason === "string" ? values.reason.trim().slice(0, 500) : null;
  if (!orderId || !Number.isFinite(amount) || amount <= 0) {
    return NextResponse.json({ success: false, error: "A valid order and refund amount are required." }, { status: 400 });
  }

  const admin = createSupabaseAdminClient();
  if (!admin) return NextResponse.json({ success: false, error: "Refund storage is unavailable." }, { status: 503 });

  const { data: order, error: orderError } = await admin
    .from("customer_orders")
    .select("id, total, payment_status, razorpay_payment_id")
    .eq("id", orderId)
    .maybeSingle();
  if (orderError || !order) {
    return NextResponse.json({ success: false, error: "Order not found." }, { status: 404 });
  }
  if (order.payment_status !== "paid" || !order.razorpay_payment_id) {
    return NextResponse.json({ success: false, error: "This order does not have a verified captured payment eligible for refund." }, { status: 409 });
  }
  if (amount > Number(order.total)) {
    return NextResponse.json({ success: false, error: "Refund amount cannot exceed the paid order total." }, { status: 409 });
  }

  const { data: refundRow, error: insertError } = await admin
    .from("refunds")
    .insert({
      order_id: orderId,
      amount,
      status: "requested",
      requested_by: auth.admin.adminId,
      approved_by: auth.admin.adminId,
      reason,
    })
    .select("id")
    .single();
  if (insertError || !refundRow) {
    console.error("[admin/refunds] Could not create refund record.", { code: insertError?.code });
    return NextResponse.json({ success: false, error: "We could not record the refund request." }, { status: 503 });
  }

  const gatewayRefund = await createRazorpayRefund({
    paymentId: order.razorpay_payment_id,
    amount: Math.round(amount * 100),
    notes: { customer_order_id: orderId, refund_record_id: refundRow.id },
  });

  if (!gatewayRefund) {
    await admin.from("refunds").update({ status: "failed", failure_reason: "Razorpay did not accept the refund request." }).eq("id", refundRow.id);
    await admin.from("customer_orders").update({ refund_status: "failed" }).eq("id", orderId);
    return NextResponse.json({ success: false, error: "Razorpay did not accept the refund request." }, { status: 502 });
  }

  const gatewayStatus = gatewayRefund.status === "processed" ? "completed" : gatewayRefund.status === "pending" ? "processing" : "initiated";
  await admin.from("refunds").update({
    status: gatewayStatus,
    razorpay_refund_id: gatewayRefund.id,
  }).eq("id", refundRow.id);
  await admin.from("customer_orders").update({
    refund_status: gatewayStatus === "completed" ? "completed" : "processing",
  }).eq("id", orderId);
  await admin.from("admin_audit_logs").insert({
    admin_user_id: auth.admin.adminId,
    action: "refund.initiated",
    entity_type: "refund",
    entity_id: refundRow.id,
    after_state: { amount, gatewayRefundId: gatewayRefund.id, status: gatewayStatus },
  });

  return NextResponse.json({ success: true, refund: { id: refundRow.id, gatewayRefundId: gatewayRefund.id, status: gatewayStatus } });
}
