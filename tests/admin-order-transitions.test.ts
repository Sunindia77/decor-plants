import test from "node:test";
import assert from "node:assert/strict";
import { isAllowedOrderTransition } from "../lib/admin-order-transitions.ts";

test("allows paid awaiting-confirmation orders to be confirmed", () => {
  assert.equal(isAllowedOrderTransition("awaiting_confirmation", "confirmed", "paid"), true);
});

test("prevents confirmation of unpaid orders", () => {
  assert.equal(isAllowedOrderTransition("awaiting_confirmation", "confirmed", "pending"), false);
});

test("allows the processing to delivered lifecycle", () => {
  assert.equal(isAllowedOrderTransition("confirmed", "processing", "paid"), true);
  assert.equal(isAllowedOrderTransition("processing", "picking_products", "paid"), true);
  assert.equal(isAllowedOrderTransition("picking_products", "packing", "paid"), true);
  assert.equal(isAllowedOrderTransition("packing", "ready_for_dispatch", "paid"), true);
  assert.equal(isAllowedOrderTransition("ready_for_dispatch", "shipped", "paid"), true);
  assert.equal(isAllowedOrderTransition("shipped", "out_for_delivery", "paid"), true);
  assert.equal(isAllowedOrderTransition("out_for_delivery", "delivered", "paid"), true);
});

test("allows moving a confirmed order forward to a later stage", () => {
  assert.equal(isAllowedOrderTransition("processing", "shipped", "paid"), true);
  assert.equal(isAllowedOrderTransition("confirmed", "delivered", "paid"), true);
});

test("prevents shipping an unconfirmed order", () => {
  assert.equal(isAllowedOrderTransition("awaiting_confirmation", "shipped", "paid"), false);
});

test("handles hold and resume safely", () => {
  assert.equal(isAllowedOrderTransition("confirmed", "on_hold", "paid"), true);
  assert.equal(isAllowedOrderTransition("on_hold", "confirmed", "paid"), true);
});

test("prevents invalid cancellation after dispatch", () => {
  assert.equal(isAllowedOrderTransition("shipped", "cancelled", "paid"), false);
});
