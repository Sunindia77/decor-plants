"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";

const navItems = [
  { href: "/admin/dashboard", label: "Dashboard", icon: "bi-grid" },
  { href: "/admin/orders", label: "Orders", icon: "bi-bag-check" },
  { href: "/admin/orders?status=awaiting_confirmation", label: "Pending confirmation", icon: "bi-clock-history" },
  { href: "/admin/orders?status=confirmed", label: "Confirmed", icon: "bi-check2-circle" },
  { href: "/admin/orders?status=processing", label: "Processing", icon: "bi-box-seam" },
  { href: "/admin/orders?status=shipped", label: "Shipping", icon: "bi-truck" },
  { href: "/admin/orders?status=delivered", label: "Delivered", icon: "bi-house-check" },
  { href: "/admin/orders?status=cancelled", label: "Cancelled", icon: "bi-x-circle" },
  { href: "/admin/payments", label: "Payments", icon: "bi-credit-card" },
  { href: "/admin/refunds", label: "Refunds", icon: "bi-arrow-counterclockwise" },
  { href: "/admin/customers", label: "Customers", icon: "bi-people" },
  { href: "/admin/inventory", label: "Inventory", icon: "bi-boxes" },
  { href: "/admin/reports", label: "Reports", icon: "bi-bar-chart" },
  { href: "/admin/settings", label: "Settings", icon: "bi-gear" },
];

export default function AdminShell({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const router = useRouter();

  if (pathname === "/admin/login") {
    return <main className="admin-login-page">{children}</main>;
  }

  return (
    <div className="admin-shell">
      <aside className="admin-sidebar">
        <Link className="admin-brand" href="/admin/dashboard">
          <span className="admin-brand-mark">DP</span>
          <span><strong>Decor-Plants</strong><small>Administration</small></span>
        </Link>
        <nav className="admin-nav" aria-label="Admin navigation">
          {navItems.map((item) => {
            const active = item.href === "/admin/orders"
              ? pathname === "/admin/orders"
              : pathname === item.href;
            return (
              <Link className={active ? "is-active" : ""} href={item.href} key={item.label}>
                <i className={`bi ${item.icon}`} aria-hidden="true" />
                <span>{item.label}</span>
              </Link>
            );
          })}
        </nav>
        <button
          className="admin-signout"
          type="button"
          onClick={async () => {
            await fetch("/api/auth/logout", { method: "POST" });
            router.replace("/admin/login");
          }}
        >
          <i className="bi bi-box-arrow-right" aria-hidden="true" /> Sign out
        </button>
      </aside>
      <main className="admin-main">{children}</main>
    </div>
  );
}
