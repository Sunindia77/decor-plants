"use client";

import { useEffect, useState } from "react";

export default function AdminRefundsPage() {
  const [refunds, setRefunds] = useState<Array<Record<string, unknown>>>([]);
  const [error, setError] = useState("");

  useEffect(() => {
    void fetch("/api/admin/refunds", { cache: "no-store" }).then(async (response) => {
      const result = await response.json();
      if (!response.ok) setError(result.error ?? "We could not load refunds.");
      else setRefunds(result.refunds ?? []);
    });
  }, []);

  return (
    <div className="admin-page"><header className="admin-page-header"><div><span className="admin-eyebrow">PAYMENTS</span><h1>Refunds</h1></div></header>
      {error && <div className="admin-error-state" role="alert">{error}</div>}
      {refunds.length === 0 ? <div className="admin-empty-state"><i className="bi bi-arrow-counterclockwise" /><h2>No refund records</h2><p>Refund records will appear after an eligible Razorpay refund is initiated.</p></div> : (
        <div className="admin-table-wrap"><table className="admin-table"><thead><tr><th>Refund</th><th>Order</th><th>Amount</th><th>Status</th><th>Gateway reference</th><th>Date</th></tr></thead><tbody>{refunds.map((refund) => {
          const order = refund.order as Record<string, unknown> | null;
          return <tr key={String(refund.id)}><td>{String(refund.id).slice(0, 8)}</td><td>{order?.order_number ? String(order.order_number) : "—"}</td><td>₹{Number(refund.amount).toLocaleString("en-IN")}</td><td><span className="admin-status">{String(refund.status)}</span></td><td>{refund.razorpay_refund_id ? String(refund.razorpay_refund_id) : "—"}</td><td>{new Date(String(refund.created_at)).toLocaleString("en-IN")}</td></tr>;
        })}</tbody></table></div>
      )}
    </div>
  );
}
