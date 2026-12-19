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
  if (next === "confirmed") return ["pending", "awaiting_confirmation", "on_hold", "awaiting_customer_info"].includes(previous) && paymentStatus === "paid";
  const ranks: Record<OrderStatus, number> = {
    pending: 0,
    awaiting_confirmation: 1,
    confirmed: 2,
    processing: 3,
    picking_products: 4,
    packing: 5,
    ready_for_dispatch: 6,
    shipped: 7,
    out_for_delivery: 8,
    delivered: 9,
    on_hold: 1,
    awaiting_customer_info: 1,
    rejected: -1,
    cancelled: -1,
  };
  if (["processing", "picking_products", "packing", "ready_for_dispatch", "shipped", "out_for_delivery", "delivered"].includes(next)) {
    return ranks[previous] >= 2 && ranks[next] > ranks[previous] && paymentStatus === "paid";
  }
  if (next === "on_hold") return ["awaiting_confirmation", "confirmed", "processing", "picking_products", "packing"].includes(previous);
  if (next === "awaiting_customer_info") return ["awaiting_confirmation", "confirmed", "on_hold"].includes(previous);
  if (next === "rejected" || next === "cancelled") return !["shipped", "out_for_delivery", "delivered", "cancelled", "rejected"].includes(previous);
  if (next === "awaiting_confirmation") return previous === "on_hold" && paymentStatus === "paid";
  return false;
}
