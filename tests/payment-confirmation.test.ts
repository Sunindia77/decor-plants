import test from "node:test";
import assert from "node:assert/strict";
import { createHmac } from "node:crypto";
import {
  isDuplicateCapturedPayment,
  paymentMatchesOrder,
  verifyRazorpaySignature,
} from "../lib/payment-confirmation.ts";

const secret = "test-key-secret";
const orderId = "order_test123";
const paymentId = "pay_test123";

test("accepts a successfully captured payment with matching details", () => {
  const signature = createHmac("sha256", secret)
    .update(`${orderId}|${paymentId}`)
    .digest("hex");

  assert.equal(verifyRazorpaySignature(orderId, paymentId, signature, secret), true);
  assert.equal(paymentMatchesOrder({
    paymentOrderId: orderId,
    paymentAmount: 11900,
    paymentCurrency: "INR",
    expectedOrderId: orderId,
    expectedTotal: 119,
    paymentStatus: "captured",
  }), "captured");
});

test("rejects an invalid payment signature", () => {
  assert.equal(
    verifyRazorpaySignature(orderId, paymentId, "0".repeat(64), secret),
    false,
  );
});

test("reports delayed confirmation when capture is not complete", () => {
  assert.equal(paymentMatchesOrder({
    paymentOrderId: orderId,
    paymentAmount: 11900,
    paymentCurrency: "INR",
    expectedOrderId: orderId,
    expectedTotal: 119,
    paymentStatus: "authorized",
  }), "delayed");
});

test("detects duplicate captured webhook events", () => {
  assert.equal(isDuplicateCapturedPayment({
    currentPaymentStatus: "paid",
    currentPaymentId: paymentId,
    receivedPaymentId: paymentId,
  }), true);
});

test("retry verification succeeds for an already-paid matching payment", () => {
  assert.equal(isDuplicateCapturedPayment({
    currentPaymentStatus: "paid",
    currentPaymentId: paymentId,
    receivedPaymentId: paymentId,
  }), true);
  assert.equal(paymentMatchesOrder({
    paymentOrderId: orderId,
    paymentAmount: 11900,
    paymentCurrency: "INR",
    expectedOrderId: orderId,
    expectedTotal: 119,
    paymentStatus: "captured",
  }), "captured");
});
