"use client";

import { useEffect, useState } from "react";

export default function AdminCustomersPage() {
  const [customers, setCustomers] = useState<Array<Record<string, unknown>>>([]);
  const [error, setError] = useState("");

  useEffect(() => {
    void fetch("/api/admin/orders?pageSize=100", { cache: "no-store" }).then(async (response) => {
      const result = await response.json();
      if (!response.ok) setError(result.error ?? "We could not load customers.");
      else {
        const map = new Map<string, Record<string, unknown>>();
        for (const order of result.orders ?? []) {
          const email = String(order.customer_email ?? "");
          const existing = map.get(email);
          map.set(email, {
            email,
            name: order.customer_name,
            phone: order.customer_phone,
            orderCount: existing ? Number(existing.orderCount) + 1 : 1,
            spending: existing ? Number(existing.spending) + Number(order.total) : Number(order.total),
          });
        }
        setCustomers([...map.values()].sort((a, b) => Number(b.spending) - Number(a.spending)));
      }
    });
  }, []);

  return <div className="admin-page"><header className="admin-page-header"><div><span className="admin-eyebrow">CUSTOMER DIRECTORY</span><h1>Customers</h1></div></header>{error && <div className="admin-error-state" role="alert">{error}</div>}<div className="admin-table-wrap"><table className="admin-table"><thead><tr><th>Customer</th><th>Email</th><th>Mobile</th><th>Orders</th><th>Order value</th></tr></thead><tbody>{customers.map((customer) => <tr key={String(customer.email)}><td><strong>{String(customer.name)}</strong></td><td>{String(customer.email)}</td><td>{String(customer.phone)}</td><td>{String(customer.orderCount)}</td><td>₹{Number(customer.spending).toLocaleString("en-IN")}</td></tr>)}</tbody></table></div></div>;
}
