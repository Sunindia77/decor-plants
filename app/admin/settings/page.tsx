export default function AdminSettingsPage() {
  const razorpayConfigured = Boolean(process.env.RAZORPAY_KEY_ID && process.env.RAZORPAY_KEY_SECRET);
  const supabaseConfigured = Boolean(process.env.SUPABASE_URL && process.env.SUPABASE_SECRET_KEY);

  return (
    <div className="admin-page"><header className="admin-page-header"><div><span className="admin-eyebrow">SYSTEM CONFIGURATION</span><h1>Settings</h1></div></header>
      <div className="admin-detail-grid">
        <section className="admin-detail-section"><h2>Supabase</h2><dl><div><dt>Database connection</dt><dd>{supabaseConfigured ? "Configured" : "Missing"}</dd></div></dl></section>
        <section className="admin-detail-section"><h2>Razorpay</h2><dl><div><dt>API configuration</dt><dd>{razorpayConfigured ? "Configured" : "Missing"}</dd></div><div><dt>Mode</dt><dd>{process.env.RAZORPAY_MODE ?? "not set"}</dd></div></dl></section>
      </div>
    </div>
  );
}
