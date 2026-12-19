import { redirect } from "next/navigation";
import { getAdminContext } from "@/lib/admin-auth";

export default async function AdminLoginPage() {
  const auth = await getAdminContext();
  if (auth.ok) redirect("/admin/dashboard");

  return (
    <section className="admin-login-card">
      <span className="admin-login-mark">DP</span>
      <span className="admin-eyebrow">DECOR-PLANTS ADMIN</span>
      <h1>Sign in to manage orders</h1>
      <p>Access is restricted to authorized Decor-Plants staff.</p>
      {auth.status === 403 && (
        <p className="admin-login-denied" role="alert">{auth.message}</p>
      )}
      {/* eslint-disable-next-line @next/next/no-html-link-for-pages */}
      <a className="admin-primary-button" href="/api/auth/google?next=%2Fadmin%2Fdashboard">
        <i className="bi bi-shield-lock" aria-hidden="true" /> Continue with Google
      </a>
    </section>
  );
}
