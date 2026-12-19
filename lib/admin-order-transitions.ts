export type OrderStatus =
  | "pending"
  | "awaiting_confirmation"
  | "confirmed"
  | "processing"
  | "picking_products"
  | "packing"
  | "ready_for_dispatch"
  | "shipped"
  | "out_for_delivery"
  | "delivered"
  | "on_hold"
  | "awaiting_customer_info"
  | "rejected"
  | "cancelled";

export function isAllowedOrderTransition(previous: OrderStatus, next: OrderStatus, paymentStatus: "pending" | "paid" | "failed"): boolean {
  if (next === "confirmed") return ["awaiting_confirmation", "on_hold"].includes(previous) && paymentStatus === "paid";
  if (next === "processing") return previous === "confirmed";
  if (next === "picking_products") return previous === "processing";
  if (next === "packing") return previous === "picking_products";
  if (next === "ready_for_dispatch") return previous === "packing";
  if (next === "shipped") return previous === "ready_for_dispatch";
  if (next === "out_for_delivery") return previous === "shipped";
  if (next === "delivered") return previous === "out_for_delivery";
  if (next === "on_hold") return ["awaiting_confirmation", "confirmed", "processing", "picking_products", "packing"].includes(previous);
  if (next === "awaiting_customer_info") return ["awaiting_confirmation", "confirmed", "on_hold"].includes(previous);
  if (next === "rejected" || next === "cancelled") return !["shipped", "out_for_delivery", "delivered", "cancelled", "rejected"].includes(previous);
  if (next === "awaiting_confirmation") return previous === "on_hold" && paymentStatus === "paid";
  return false;
}
