"use client";

import { useEffect, useState } from "react";

interface InventoryItem { product_id: string; product_name: string; available_quantity: number; reserved_quantity: number; updated_at: string }

export default function AdminInventoryPage() {
  const [items, setItems] = useState<InventoryItem[]>([]);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  async function load() {
    setError("");
    const response = await fetch("/api/admin/inventory", { cache: "no-store" });
    const result = await response.json();
    if (!response.ok) setError(result.error ?? "We could not load inventory.");
    else setItems(result.inventory ?? []);
  }

  useEffect(() => {
    let cancelled = false;
    void fetch("/api/admin/inventory", { cache: "no-store" })
      .then(async (response) => {
        const result = await response.json();
        if (!cancelled) {
          if (!response.ok) setError(result.error ?? "We could not load inventory.");
          else setItems(result.inventory ?? []);
        }
      })
      .catch(() => {
        if (!cancelled) setError("We could not load inventory.");
      });
    return () => { cancelled = true; };
  }, []);

  async function sync() {
    setBusy(true);
    setError("");
    const response = await fetch("/api/admin/inventory", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ action: "sync" }) });
    const result = await response.json();
    if (!response.ok) setError(result.error ?? "We could not synchronize inventory.");
    else await load();
    setBusy(false);
  }

  async function updateItem(item: InventoryItem) {
    const value = window.prompt(`Available quantity for ${item.product_name}`, String(item.available_quantity));
    if (value === null) return;
    const quantity = Number(value);
    if (!Number.isInteger(quantity) || quantity < 0) { setError("Enter a valid non-negative quantity."); return; }
    setBusy(true);
    setError("");
    const response = await fetch("/api/admin/inventory", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ productId: item.product_id, availableQuantity: quantity }) });
    const result = await response.json();
    if (!response.ok) setError(result.error ?? "We could not update inventory.");
    else await load();
    setBusy(false);
  }

  return (
    <div className="admin-page">
      <header className="admin-page-header"><div><span className="admin-eyebrow">STOCK CONTROL</span><h1>Inventory</h1></div><button className="admin-primary-button" type="button" disabled={busy} onClick={() => void sync()}><i className="bi bi-arrow-repeat" /> Sync catalog</button></header>
      {error && <div className="admin-error-state" role="alert">{error}</div>}
      {items.length === 0 ? <div className="admin-empty-state"><i className="bi bi-boxes" /><h2>No inventory records</h2><p>Synchronize the product catalog to create inventory records.</p></div> : (
        <div className="admin-table-wrap"><table className="admin-table"><thead><tr><th>Product</th><th>SKU / ID</th><th>Available</th><th>Reserved</th><th>Remaining</th><th>Action</th></tr></thead><tbody>{items.map((item) => (
          <tr key={item.product_id}><td><strong>{item.product_name}</strong></td><td>{item.product_id}</td><td>{item.available_quantity}</td><td>{item.reserved_quantity}</td><td><strong>{Math.max(0, item.available_quantity - item.reserved_quantity)}</strong></td><td><button className="admin-table-action" type="button" disabled={busy} onClick={() => void updateItem(item)}>Update</button></td></tr>
        ))}</tbody></table></div>
      )}
    </div>
  );
}
