import Link from "next/link";

export default function AdminReportsPage() {
  return (
    <div className="admin-page">
      <header className="admin-page-header"><div><span className="admin-eyebrow">BUSINESS REPORTING</span><h1>Reports</h1></div></header>
      <section className="admin-detail-grid">
        <article className="admin-detail-section"><h2>Sales and orders</h2><p>Live daily orders, monthly sales, and order/payment distribution are available on the dashboard.</p><Link className="admin-primary-button" href="/admin/dashboard">Open dashboard reports</Link></article>
        <article className="admin-detail-section"><h2>Payment reconciliation</h2><p>Review Razorpay-backed payment records and unresolved statuses.</p><Link className="admin-primary-button" href="/admin/payments">Open payments</Link></article>
      </section>
    </div>
  );
}
