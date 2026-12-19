"use client";

import Link from "next/link";
import { useEffect, useState } from "react";

export default function AdminPaymentsPage() {
  const [orders, setOrders] = useState<Array<Record<string, unknown>>>([]);
  const [error, setError] = useState("");

  useEffect(() => {
    void fetch("/api/admin/orders?pageSize=100", { cache: "no-store" }).then(async (response) => {
      const result = await response.json();
      if (!response.ok) setError(result.error ?? "We could not load payments.");
      else setOrders(result.orders ?? []);
    });
  }, []);

  return <div className="admin-page"><header className="admin-page-header"><div><span className="admin-eyebrow">RAZORPAY RECONCILIATION</span><h1>Payments</h1></div></header>{error && <div className="admin-error-state" role="alert">{error}</div>}<div className="admin-table-wrap"><table className="admin-table"><thead><tr><th>Order</th><th>Amount</th><th>Payment status</th><th>Razorpay order</th><th>Razorpay payment</th><th>Action</th></tr></thead><tbody>{orders.map((order) => <tr key={String(order.id)}><td><strong>{String(order.order_number)}</strong></td><td>₹{Number(order.total).toLocaleString("en-IN")}</td><td><span className={`admin-status payment-${String(order.payment_status)}`}>{String(order.payment_status)}</span></td><td>{order.razorpay_order_id ? String(order.razorpay_order_id) : "—"}</td><td>{order.razorpay_payment_id ? String(order.razorpay_payment_id) : "—"}</td><td><Link className="admin-table-action" href={`/admin/orders/${String(order.id)}`}>View</Link></td></tr>)}</tbody></table></div></div>;
}
