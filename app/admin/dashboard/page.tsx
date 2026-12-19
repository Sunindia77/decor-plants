"use client";

import Link from "next/link";
import { useEffect, useState } from "react";

interface DashboardSummary {
  totalOrders: number;
  newOrders: number;
  awaitingConfirmation: number;
  confirmedOrders: number;
  processingOrders: number;
  shippedOrders: number;
  deliveredOrders: number;
  cancelledOrders: number;
  paymentPending: number;
  paymentFailed: number;
  refundPending: number;
  todayOrders: number;
  weekOrders: number;
  monthOrders: number;
  totalSales: number;
  pendingRevenue: number;
  completedPayments: number;
}

interface RecentOrder {
  id: string;
  order_number: string;
  created_at: string;
  status: string;
  payment_status: string;
  total: number;
}

function formatINR(value: number) {
  return new Intl.NumberFormat("en-IN", { style: "currency", currency: "INR", maximumFractionDigits: 0 }).format(value);
}

export default function AdminDashboardPage() {
  const [summary, setSummary] = useState<DashboardSummary | null>(null);
  const [recentOrders, setRecentOrders] = useState<RecentOrder[]>([]);
  const [recentActivities, setRecentActivities] = useState<Array<{ id: string; action: string; created_at: string }>>([]);
  const [charts, setCharts] = useState<{ statusDistribution: Array<{ status: string; count: number }>; dailyOrders: Array<{ date: string; count: number }>; monthlySales: Array<{ month: string; total: number }> } | null>(null);
  const [error, setError] = useState("");

  useEffect(() => {
    void fetch("/api/admin/dashboard", { cache: "no-store" })
      .then(async (response) => {
        const result = await response.json();
        if (!response.ok) throw new Error(result.error ?? "We could not load the dashboard.");
        setSummary(result.summary);
        setRecentOrders(result.recentOrders ?? []);
        setRecentActivities(result.recentActivities ?? []);
        setCharts(result.charts);
      })
      .catch((caught) => setError(caught instanceof Error ? caught.message : "We could not load the dashboard."));
  }, []);

  if (error) return <div className="admin-error-state" role="alert">{error}</div>;
  if (!summary) return <div className="admin-loading-state" role="status">Loading dashboard…</div>;

  const cards = [
    ["Total orders", summary.totalOrders, "/admin/orders"],
    ["New today", summary.newOrders, "/admin/orders"],
    ["Awaiting confirmation", summary.awaitingConfirmation, "/admin/orders?status=awaiting_confirmation"],
    ["Confirmed", summary.confirmedOrders, "/admin/orders?status=confirmed"],
    ["Processing", summary.processingOrders, "/admin/orders?status=processing"],
    ["Shipped", summary.shippedOrders, "/admin/orders?status=shipped"],
    ["Delivered", summary.deliveredOrders, "/admin/orders?status=delivered"],
    ["Cancelled / rejected", summary.cancelledOrders, "/admin/orders?status=cancelled"],
    ["Payment pending", summary.paymentPending, "/admin/payments?status=pending"],
    ["Payment failed", summary.paymentFailed, "/admin/payments?status=failed"],
    ["Refund pending", summary.refundPending, "/admin/refunds"],
  ] as const;

  const maxStatus = Math.max(1, ...(charts?.statusDistribution.map((item) => item.count) ?? [0]));
  const maxDaily = Math.max(1, ...(charts?.dailyOrders.map((item) => item.count) ?? [0]));

  return (
    <div className="admin-page">
      <header className="admin-page-header">
        <div><span className="admin-eyebrow">STORE OVERVIEW</span><h1>Dashboard</h1></div>
        <Link className="admin-secondary-button" href="/admin/orders"><i className="bi bi-bag-check" /> View orders</Link>
      </header>

      <section className="admin-summary-grid">
        {cards.map(([label, count, href]) => (
          <Link className="admin-summary-card" href={href} key={label}><span>{label}</span><strong>{count}</strong></Link>
        ))}
      </section>

      <section className="admin-revenue-grid">
        <article><span>Today</span><strong>{summary.todayOrders} orders</strong></article>
        <article><span>This week</span><strong>{summary.weekOrders} orders</strong></article>
        <article><span>This month</span><strong>{summary.monthOrders} orders</strong></article>
        <article><span>Total sales</span><strong>{formatINR(summary.totalSales)}</strong></article>
        <article><span>Pending revenue</span><strong>{formatINR(summary.pendingRevenue)}</strong></article>
      </section>

      <section className="admin-dashboard-grid">
        <article className="admin-panel">
          <h2>Daily orders</h2>
          <div className="admin-bar-chart" aria-label="Daily orders chart">
            {(charts?.dailyOrders ?? []).length === 0 ? <p className="admin-empty-text">No orders today.</p> : charts?.dailyOrders.map((item) => (
              <div className="admin-bar-column" key={item.date}><span>{item.count}</span><i style={{ height: `${Math.max(8, (item.count / maxDaily) * 100)}%` }} /><small>{item.date.slice(5)}</small></div>
            ))}
          </div>
        </article>
        <article className="admin-panel">
          <h2>Order status</h2>
          <div className="admin-status-bars">
            {(charts?.statusDistribution ?? []).map((item) => (
              <div key={item.status}><span>{item.status.replaceAll("_", " ")} <strong>{item.count}</strong></span><i><b style={{ width: `${(item.count / maxStatus) * 100}%` }} /></i></div>
            ))}
          </div>
        </article>
      </section>

      <section className="admin-dashboard-grid">
        <article className="admin-panel">
          <div className="admin-panel-heading"><h2>Recent orders</h2><Link href="/admin/orders">View all</Link></div>
          {recentOrders.length === 0 ? <p className="admin-empty-text">No orders yet.</p> : recentOrders.map((order) => (
            <Link className="admin-recent-row" href={`/admin/orders/${order.id}`} key={order.id}>
              <span><strong>{order.order_number}</strong><small>{new Date(order.created_at).toLocaleString("en-IN")}</small></span>
              <span className={`admin-status admin-status-${order.status}`}>{order.status.replaceAll("_", " ")}</span>
              <strong>{formatINR(Number(order.total))}</strong>
            </Link>
          ))}
        </article>
        <article className="admin-panel">
          <h2>Recent admin activity</h2>
          {recentActivities.length === 0 ? <p className="admin-empty-text">No admin activity yet.</p> : recentActivities.map((activity) => (
            <div className="admin-activity-row" key={activity.id}><i className="bi bi-circle-fill" /><span><strong>{activity.action.replaceAll(".", " · ")}</strong><small>{new Date(activity.created_at).toLocaleString("en-IN")}</small></span></div>
          ))}
        </article>
      </section>
    </div>
  );
}
