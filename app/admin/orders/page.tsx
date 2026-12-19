"use client";

import Link from "next/link";
import { useEffect, useState } from "react";

interface AdminOrder {
  id: string;
  order_number: string;
  created_at: string;
  customer_name: string;
  customer_phone: string;
  customer_email: string;
  total: number;
  status: string;
  payment_status: string;
  currency: string;
}

function formatINR(value: number) {
  return new Intl.NumberFormat("en-IN", { style: "currency", currency: "INR", maximumFractionDigits: 0 }).format(value);
}

export default function AdminOrdersPage() {
  const [orders, setOrders] = useState<AdminOrder[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [search, setSearch] = useState("");
  const [status, setStatus] = useState("");
  const [paymentStatus, setPaymentStatus] = useState("");
  const [page, setPage] = useState(1);
  const [totalPages, setTotalPages] = useState(1);

  async function loadOrders() {
    setLoading(true);
    setError("");
    const params = new URLSearchParams({ page: String(page), pageSize: "25" });
    if (search) params.set("search", search);
    if (status) params.set("status", status);
    if (paymentStatus) params.set("paymentStatus", paymentStatus);

    try {
      const response = await fetch(`/api/admin/orders?${params}`, { cache: "no-store" });
      const result = await response.json();
      if (!response.ok) throw new Error(result.error ?? "We could not load orders.");
      setOrders(result.orders ?? []);
      setTotalPages(result.pagination?.totalPages ?? 1);
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : "We could not load orders.");
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    let cancelled = false;
    const params = new URLSearchParams({ page: String(page), pageSize: "25" });
    if (search) params.set("search", search);
    if (status) params.set("status", status);
    if (paymentStatus) params.set("paymentStatus", paymentStatus);

    void fetch(`/api/admin/orders?${params}`, { cache: "no-store" })
      .then(async (response) => {
        const result = await response.json();
        if (cancelled) return;
        if (!response.ok) throw new Error(result.error ?? "We could not load orders.");
        setOrders(result.orders ?? []);
        setTotalPages(result.pagination?.totalPages ?? 1);
        setLoading(false);
      })
      .catch((caught) => {
        if (!cancelled) {
          setError(caught instanceof Error ? caught.message : "We could not load orders.");
          setLoading(false);
        }
      });

    return () => { cancelled = true; };
  }, [page, status, paymentStatus, search]);

  return (
    <div className="admin-page">
      <header className="admin-page-header">
        <div><span className="admin-eyebrow">ORDER MANAGEMENT</span><h1>Orders</h1></div>
      </header>

      <section className="admin-filter-bar">
        <label><span>Search</span><input value={search} onChange={(event) => setSearch(event.target.value)} onKeyDown={(event) => { if (event.key === "Enter") { setPage(1); void loadOrders(); } }} placeholder="Order, customer or phone" /></label>
        <label><span>Order status</span><select value={status} onChange={(event) => { setPage(1); setStatus(event.target.value); }}>
          <option value="">All statuses</option>
          {[["awaiting_confirmation","Awaiting confirmation"],["confirmed","Confirmed"],["processing","Processing"],["picking_products","Picking"],["packing","Packing"],["ready_for_dispatch","Ready for dispatch"],["shipped","Shipped"],["out_for_delivery","Out for delivery"],["delivered","Delivered"],["on_hold","On hold"],["rejected","Rejected"],["cancelled","Cancelled"]].map(([value,label]) => <option value={value} key={value}>{label}</option>)}
        </select></label>
        <label><span>Payment status</span><select value={paymentStatus} onChange={(event) => { setPage(1); setPaymentStatus(event.target.value); }}>
          <option value="">All payments</option><option value="pending">Pending</option><option value="paid">Paid</option><option value="failed">Failed</option>
        </select></label>
        <button className="admin-primary-button" type="button" onClick={() => { setPage(1); void loadOrders(); }}>Search</button>
      </section>

      {error && <div className="admin-error-state" role="alert">{error}</div>}
      {loading ? <div className="admin-loading-state" role="status">Loading orders…</div> : orders.length === 0 ? (
        <div className="admin-empty-state"><i className="bi bi-bag" /><h2>No orders found</h2><p>Try changing the search or filters.</p></div>
      ) : (
        <div className="admin-table-wrap">
          <table className="admin-table">
            <thead><tr><th>Order</th><th>Date</th><th>Customer</th><th>Items</th><th>Amount</th><th>Payment</th><th>Status</th><th>Action</th></tr></thead>
            <tbody>{orders.map((order) => (
              <tr key={order.id}>
                <td><strong>{order.order_number}</strong></td>
                <td>{new Date(order.created_at).toLocaleDateString("en-IN")}</td>
                <td><strong>{order.customer_name}</strong><small>{order.customer_phone}</small></td>
                <td>—</td>
                <td><strong>{formatINR(Number(order.total))}</strong></td>
                <td><span className={`admin-status payment-${order.payment_status}`}>{order.payment_status}</span></td>
                <td><span className={`admin-status admin-status-${order.status}`}>{order.status.replaceAll("_", " ")}</span></td>
                <td><Link className="admin-table-action" href={`/admin/orders/${order.id}`}><i className="bi bi-eye" /> View</Link></td>
              </tr>
            ))}</tbody>
          </table>
        </div>
      )}

      <div className="admin-pagination"><button type="button" disabled={page <= 1} onClick={() => setPage((value) => value - 1)}>Previous</button><span>Page {page} of {totalPages}</span><button type="button" disabled={page >= totalPages} onClick={() => setPage((value) => value + 1)}>Next</button></div>
    </div>
  );
}
