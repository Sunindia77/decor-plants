import { NextRequest, NextResponse } from "next/server";
import { getAdminContext } from "@/lib/admin-auth";
import { createSupabaseAdminClient } from "@/lib/supabase/admin";
import { products } from "@/data/products";

export async function GET() {
  const auth = await getAdminContext("inventory.view");
  if (!auth.ok) return NextResponse.json({ success: false, error: auth.message }, { status: auth.status });

  const admin = createSupabaseAdminClient();
  if (!admin) return NextResponse.json({ success: false, error: "Inventory storage is unavailable." }, { status: 503 });

  const { data, error } = await admin
    .from("inventory_items")
    .select("product_id, product_name, available_quantity, reserved_quantity, updated_at")
    .order("product_name", { ascending: true });
  if (error) {
    console.error("[admin/inventory] Could not load inventory.", { code: error.code });
    return NextResponse.json({ success: false, error: "We could not load inventory." }, { status: 503 });
  }

  return NextResponse.json({ success: true, inventory: data ?? [] });
}

export async function POST(request: NextRequest) {
  const auth = await getAdminContext("inventory.update");
  if (!auth.ok) return NextResponse.json({ success: false, error: auth.message }, { status: auth.status });

  const admin = createSupabaseAdminClient();
  if (!admin) return NextResponse.json({ success: false, error: "Inventory storage is unavailable." }, { status: 503 });

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ success: false, error: "Invalid request body." }, { status: 400 });
  }

  if (typeof body === "object" && body !== null && (body as Record<string, unknown>).action === "sync") {
    const rows = products.map((product) => ({
      product_id: product.id,
      product_name: product.name,
      available_quantity: product.stock,
      reserved_quantity: 0,
      updated_at: new Date().toISOString(),
    }));

    const { error } = await admin
      .from("inventory_items")
      .upsert(rows, { onConflict: "product_id", ignoreDuplicates: false });
    if (error) {
      console.error("[admin/inventory] Catalog sync failed.", { code: error.code });
      return NextResponse.json({ success: false, error: "We could not synchronize inventory." }, { status: 503 });
    }

    await admin.from("admin_audit_logs").insert({
      admin_user_id: auth.admin.adminId,
      action: "inventory.synced",
      entity_type: "inventory",
      entity_id: "catalog",
      after_state: { productCount: rows.length },
    });
    return NextResponse.json({ success: true, synchronized: rows.length });
  }

  if (typeof body !== "object" || body === null) {
    return NextResponse.json({ success: false, error: "A product and quantity are required." }, { status: 400 });
  }
  const values = body as Record<string, unknown>;
  const productId = typeof values.productId === "string" ? values.productId.trim() : "";
  const availableQuantity = typeof values.availableQuantity === "number" ? values.availableQuantity : Number.NaN;
  if (!productId || !Number.isInteger(availableQuantity) || availableQuantity < 0) {
    return NextResponse.json({ success: false, error: "A valid product ID and non-negative quantity are required." }, { status: 400 });
  }

  const { data: existing, error: existingError } = await admin
    .from("inventory_items")
    .select("product_id, product_name, reserved_quantity")
    .eq("product_id", productId)
    .maybeSingle();
  if (existingError) {
    return NextResponse.json({ success: false, error: "We could not load this inventory item." }, { status: 503 });
  }
  if (!existing) {
    const catalogProduct = products.find((product) => product.id === productId);
    if (!catalogProduct) return NextResponse.json({ success: false, error: "Product not found in the catalog." }, { status: 404 });
  }

  const reservedQuantity = existing?.reserved_quantity ?? 0;
  if (availableQuantity < reservedQuantity) {
    return NextResponse.json({ success: false, error: "Available quantity cannot be lower than reserved quantity." }, { status: 409 });
  }

  const productName = existing?.product_name ?? products.find((product) => product.id === productId)?.name ?? productId;
  const { error } = await admin.from("inventory_items").upsert({
    product_id: productId,
    product_name: productName,
    available_quantity: availableQuantity,
    reserved_quantity: reservedQuantity,
    updated_at: new Date().toISOString(),
  }, { onConflict: "product_id" });
  if (error) {
    console.error("[admin/inventory] Could not update inventory.", { code: error.code });
    return NextResponse.json({ success: false, error: "We could not update inventory." }, { status: 503 });
  }

  await admin.from("admin_audit_logs").insert({
    admin_user_id: auth.admin.adminId,
    action: "inventory.updated",
    entity_type: "inventory_item",
    entity_id: productId,
    after_state: { availableQuantity },
  });

  return NextResponse.json({ success: true });
}
