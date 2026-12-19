import { createHmac, timingSafeEqual } from "node:crypto";

export function safeHexEqual(expected: string, received: string): boolean {
  if (!/^[a-f0-9]{64}$/i.test(received)) return false;
  const expectedBuffer = Buffer.from(expected, "hex");
  const receivedBuffer = Buffer.from(received, "hex");
  return expectedBuffer.length === receivedBuffer.length && timingSafeEqual(expectedBuffer, receivedBuffer);
}

export function verifyRazorpaySignature(
  orderId: string,
  paymentId: string,
  signature: string,
  keySecret: string,
): boolean {
  const expected = createHmac("sha256", keySecret)
    .update(`${orderId}|${paymentId}`)
    .digest("hex");
  return safeHexEqual(expected, signature);
}

export function paymentMatchesOrder(input: {
  paymentOrderId: string;
  paymentAmount: number;
  paymentCurrency: string;
  expectedOrderId: string;
  expectedTotal: number;
  paymentStatus: string;
}): "captured" | "delayed" | "mismatch" {
  if (
    input.paymentOrderId !== input.expectedOrderId ||
    input.paymentAmount !== Math.round(input.expectedTotal * 100) ||
    input.paymentCurrency !== "INR"
  ) {
    return "mismatch";
  }
  return input.paymentStatus === "captured" ? "captured" : "delayed";
}

export function isDuplicateCapturedPayment(input: {
  currentPaymentStatus: "pending" | "paid" | "failed";
  currentPaymentId: string | null;
  receivedPaymentId: string;
}): boolean {
  return (
    input.currentPaymentStatus === "paid" &&
    input.currentPaymentId === input.receivedPaymentId
  );
}
