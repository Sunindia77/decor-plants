"use client";

import Image from "next/image";
import { useParams } from "next/navigation";
import { useEffect, useState } from "react";

interface OrderRecord {
  id: string;
  order_number: string;
  created_at: string;
  updated_at: string;
  status: string;
  payment_status: string;
  razorpay_order_id: string | null;
  razorpay_payment_id: string | null;
  razorpay_mode: string | null;
  customer_name: string;
  customer_email: string;
  customer_phone: string;
  delivery_address: string;
  delivery_city: string;
  delivery_state: string;
  delivery_pincode: string;
  subtotal: number;
  discount: number;
  delivery: number;
  total: number;
  tracking_number: string | null;
  tracking_url: string | null;
  estimated_delivery_date: string | null;
  shipping_tracking_number: string | null;
  shipping_tracking_url: string | null;
  courier_partner: string | null;
  rejection_reason: string | null;
  hold_reason: string | null;
  customer_info_request: string | null;
}

function getNextStatus(status: string, paymentStatus: string): string {
  if (["pending", "awaiting_confirmation", "on_hold", "awaiting_customer_info"].includes(status)) {
    return paymentStatus === "paid" ? "confirmed" : "on_hold";
  }
  if (status === "confirmed") return "processing";
  if (status === "processing") return "picking_products";
  if (status === "picking_products") return "packing";
  if (status === "packing") return "ready_for_dispatch";
  if (status === "ready_for_dispatch") return "shipped";
  if (status === "shipped") return "out_for_delivery";
  if (status === "out_for_delivery") return "delivered";
  return status;
}

function getForwardStatusOptions(status: string, paymentStatus: string): Array<{ value: string; label: string }> {
  const forward = [
    { value: "confirmed", label: "Confirmed", rank: 2 },
    { value: "processing", label: "Processing", rank: 3 },
    { value: "picking_products", label: "Picking products", rank: 4 },
    { value: "packing", label: "Packing", rank: 5 },
    { value: "ready_for_dispatch", label: "Ready for dispatch", rank: 6 },
    { value: "shipped", label: "Shipped", rank: 7 },
    { value: "out_for_delivery", label: "Out for delivery", rank: 8 },
    { value: "delivered", label: "Delivered", rank: 9 },
  ];
  const ranks: Record<string, number> = {
    pending: 0,
    awaiting_confirmation: 1,
    on_hold: 1,
    awaiting_customer_info: 1,
    confirmed: 2,
    processing: 3,
    picking_products: 4,
    packing: 5,
    ready_for_dispatch: 6,
    shipped: 7,
    out_for_delivery: 8,
    delivered: 9,
  };
  const currentRank = ranks[status] ?? -1;

  if (["rejected", "cancelled", "delivered"].includes(status)) return [];
  if (["pending", "awaiting_confirmation", "on_hold", "awaiting_customer_info"].includes(status)) {
    return paymentStatus === "paid" ? [forward[0]] : [];
  }
  return forward.filter((option) => option.rank > currentRank);
}

function formatINR(value: number) {
  return new Intl.NumberFormat("en-IN", { style: "currency", currency: "INR", maximumFractionDigits: 2 }).format(value);
}

export default function AdminOrderDetailPage() {
  const params = useParams<{ id: string }>();
  const [data, setData] = useState<Record<string, unknown> | null>(null);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const [nextStatus, setNextStatus] = useState("processing");
  const [remarks, setRemarks] = useState("");
  const [trackingNumber, setTrackingNumber] = useState("");
  const [trackingUrl, setTrackingUrl] = useState("");
  const [courier, setCourier] = useState("");
  const [deliveryDate, setDeliveryDate] = useState("");

  async function load() {
    setError("");
    try {
      const response = await fetch(`/api/admin/orders/${params.id}`, { cache: "no-store" });
      const result = await response.json();
      if (!response.ok) throw new Error(result.error ?? "We could not load this order.");
      setData(result);
      const order = result.order as OrderRecord;
      setTrackingNumber(order.shipping_tracking_number ?? order.tracking_number ?? "");
      setTrackingUrl(order.shipping_tracking_url ?? order.tracking_url ?? "");
      setCourier(order.courier_partner ?? "");
      setDeliveryDate(order.estimated_delivery_date ?? "");
      setNextStatus(getNextStatus(order.status, order.payment_status));
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : "We could not load this order.");
    }
  }

  useEffect(() => {
    let cancelled = false;
    void fetch(`/api/admin/orders/${params.id}`, { cache: "no-store" })
      .then(async (response) => {
        const result = await response.json();
        if (cancelled) return;
        if (!response.ok) throw new Error(result.error ?? "We could not load this order.");
        setData(result);
        const order = result.order as OrderRecord & { shipping_tracking_number?: string; shipping_tracking_url?: string; courier_partner?: string };
        setTrackingNumber(order.shipping_tracking_number ?? order.tracking_number ?? "");
        setTrackingUrl(order.shipping_tracking_url ?? order.tracking_url ?? "");
        setCourier(order.courier_partner ?? "");
        setDeliveryDate(order.estimated_delivery_date ?? "");
        setNextStatus(getNextStatus(order.status, order.payment_status));
      })
      .catch((caught) => {
        if (!cancelled) setError(caught instanceof Error ? caught.message : "We could not load this order.");
      });
    return () => { cancelled = true; };
  }, [params.id]);

  async function performAction(action: string, extra: Record<string, unknown> = {}) {
    setBusy(true);
    setError("");
    try {
      const response = await fetch(`/api/admin/orders/${params.id}/action`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action, remarks, trackingNumber, trackingUrl, courierPartner: courier, estimatedDeliveryDate: deliveryDate, ...extra }),
      });
      const result = await response.json();
      if (!response.ok) throw new Error(result.error ?? "We could not update the order.");
      await load();
      setRemarks("");
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : "We could not update the order.");
    } finally {
      setBusy(false);
    }
  }

  if (error && !data) return <div className="admin-error-state" role="alert">{error}</div>;
  if (!data) return <div className="admin-loading-state" role="status">Loading order…</div>;

  const order = data.order as OrderRecord & { shipping_tracking_number?: string; shipping_tracking_url?: string; courier_partner?: string };
  const items = data.items as Array<{ id: number; product_id: string; product_name: string; product_image: string; quantity: number; unit_price: number; line_total: number }>;
  const history = data.history as Array<{ id: string; previous_status: string | null; new_status: string; customer_description: string | null; remarks: string | null; created_at: string }>;
  const reservations = data.reservations as Array<{ product_id: string; quantity: number; status: string }>;
  const customer = data.customer as { name: string; email: string; phone: string; previousOrderCount: number; previousPurchaseHistory: Array<{ id: string; created_at: string; total: number }>; totalSpending: number };

  const insufficientStock = reservations.length < items.length;

  return (
    <div className="admin-page admin-order-detail">
      <header className="admin-detail-header">
        <div><span className="admin-eyebrow">ORDER {order.order_number}</span><h1>Order details</h1><p>Created {new Date(order.created_at).toLocaleString("en-IN")}</p></div>
        <div className="admin-detail-badges"><span className={`admin-status admin-status-${order.status}`}>{order.status.replaceAll("_", " ")}</span><span className={`admin-status payment-${order.payment_status}`}>{order.payment_status} payment</span></div>
      </header>

      {error && <div className="admin-error-state" role="alert">{error}</div>}

      <div className="admin-detail-actions">
        {order.status === "awaiting_confirmation" && (
          <>
            <button className="admin-primary-button" type="button" disabled={busy} onClick={() => window.confirm("Confirm this order and reserve inventory?") && void performAction("confirm")}><i className="bi bi-check2-circle" /> Confirm order</button>
            <button className="admin-danger-button" type="button" disabled={busy} onClick={() => { const reason = window.prompt("Enter rejection reason:"); if (reason) void performAction("reject", { remarks: reason }); }}>Reject order</button>
            <button className="admin-secondary-button" type="button" disabled={busy} onClick={() => void performAction("hold", { remarks: "Awaiting administrative review" })}>Put on hold</button>
          </>
        )}
        {order.status === "on_hold" && <button className="admin-primary-button" type="button" disabled={busy} onClick={() => void performAction("resume")}>Resume order</button>}
        {order.status !== "rejected" && order.status !== "cancelled" && order.status !== "delivered" && (
          <button className="admin-secondary-button" type="button" disabled={busy} onClick={() => void performAction("request_info", { infoRequest: remarks || "Please provide the additional information required for this order." })}>Request customer info</button>
        )}
      </div>

      <div className="admin-detail-grid">
        <section className="admin-detail-section">
          <h2>Order information</h2>
          <dl><div><dt>Order ID</dt><dd>{order.order_number}</dd></div><div><dt>Payment status</dt><dd>{order.payment_status}</dd></div><div><dt>Razorpay order</dt><dd>{order.razorpay_order_id ?? "—"}</dd></div><div><dt>Razorpay payment</dt><dd>{order.razorpay_payment_id ?? "—"}</dd></div><div><dt>Mode</dt><dd>{order.razorpay_mode ?? "—"}</dd></div><div><dt>Last updated</dt><dd>{new Date(order.updated_at).toLocaleString("en-IN")}</dd></div></dl>
        </section>

        <section className="admin-detail-section">
          <h2>Customer</h2>
          <dl><div><dt>Name</dt><dd>{customer.name}</dd></div><div><dt>Email</dt><dd>{customer.email}</dd></div><div><dt>Mobile</dt><dd>{customer.phone}</dd></div><div><dt>Previous orders</dt><dd>{customer.previousOrderCount}</dd></div><div><dt>Total spending</dt><dd>{formatINR(customer.totalSpending)}</dd></div></dl>
        </section>

        <section className="admin-detail-section">
          <h2>Shipping address</h2>
          <address>{order.delivery_address}<br />{order.delivery_city}, {order.delivery_state} - {order.delivery_pincode}<br />India<br />{order.customer_phone}</address>
          <button className="admin-copy-button" type="button" onClick={() => void navigator.clipboard.writeText(`${order.customer_name}\n${order.delivery_address}\n${order.delivery_city}, ${order.delivery_state} - ${order.delivery_pincode}\nIndia\n${order.customer_phone}`)}>Copy address</button>
        </section>

        <section className="admin-detail-section">
          <h2>Payment breakdown</h2>
          <dl><div><dt>Subtotal</dt><dd>{formatINR(Number(order.subtotal))}</dd></div><div><dt>Discount</dt><dd>{formatINR(Number(order.discount))}</dd></div><div><dt>Delivery</dt><dd>{formatINR(Number(order.delivery))}</dd></div><div><dt>Final payable</dt><dd><strong>{formatINR(Number(order.total))}</strong></dd></div><div><dt>Amount received</dt><dd>{order.payment_status === "paid" ? formatINR(Number(order.total)) : "—"}</dd></div></dl>
        </section>
      </div>

      <section className="admin-detail-section">
        <h2>Ordered products</h2>
        {insufficientStock && <p className="admin-warning">Inventory is not synchronized for every ordered product. Confirming is prevented until stock is available.</p>}
        <div className="admin-order-items">{items.map((item) => (
          <article key={item.id}><Image src={item.product_image} alt="" width={58} height={58} /><div><strong>{item.product_name}</strong><small>Product ID: {item.product_id}</small><small>Quantity: {item.quantity}</small></div><strong>{formatINR(Number(item.line_total))}</strong></article>
        ))}</div>
      </section>

      <div className="admin-detail-grid">
        <section className="admin-detail-section">
          <h2>Process order</h2>
          <label className="admin-field"><span>Next status</span><select value={nextStatus} onChange={(event) => setNextStatus(event.target.value)}>
            {getForwardStatusOptions(order.status, order.payment_status).map((option) => (
              <option value={option.value} key={option.value}>{option.label}</option>
            ))}
            {!["rejected", "cancelled", "delivered"].includes(order.status) && <option value="on_hold">On hold</option>}
            {!["rejected", "cancelled", "shipped", "out_for_delivery", "delivered"].includes(order.status) && <option value="cancelled">Cancelled</option>}
          </select></label>
          <label className="admin-field"><span>Courier</span><input value={courier} onChange={(event) => setCourier(event.target.value)} /></label>
          <label className="admin-field"><span>Tracking number</span><input value={trackingNumber} onChange={(event) => setTrackingNumber(event.target.value)} /></label>
          <label className="admin-field"><span>Tracking URL</span><input value={trackingUrl} onChange={(event) => setTrackingUrl(event.target.value)} /></label>
          <label className="admin-field"><span>Estimated delivery</span><input type="date" value={deliveryDate} onChange={(event) => setDeliveryDate(event.target.value)} /></label>
          <label className="admin-field"><span>Remarks</span><textarea value={remarks} onChange={(event) => setRemarks(event.target.value)} rows={3} /></label>
          <button className="admin-primary-button" type="button" disabled={busy} onClick={() => void performAction("status", { status: nextStatus })}>Update status</button>
        </section>

        <section className="admin-detail-section">
          <h2>Activity timeline</h2>
          <div className="admin-timeline">{history.map((entry) => (
            <article key={entry.id}><i /><div><strong>{entry.customer_description ?? entry.new_status.replaceAll("_", " ")}</strong><small>{new Date(entry.created_at).toLocaleString("en-IN")}</small>{entry.remarks && <p>{entry.remarks}</p>}</div></article>
          ))}</div>
        </section>
      </div>
    </div>
  );
}
