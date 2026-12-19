import { and, desc, eq, sql } from "drizzle-orm";
import { getDb } from "../db";
import {
  paymentAttempts,
  paymentProviderEvents,
  payments,
  refunds,
  sales,
} from "../../drizzle/schema";
import type { ActiveTenantScope } from "./posInventory";

export type PaymentMethod = "cash" | "card" | "mobile_money" | "bank_transfer";

type RecordPaymentInput = {
  businessId: number;
  branchId: number;
  saleId: number;
  amountCents: number;
  method: PaymentMethod;
  provider?: string;
  providerReference?: string;
  evidenceUri?: string;
  idempotencyKey?: string;
};

type VerifyPaymentInput = {
  businessId: number;
  paymentId: number;
  evidenceUri?: string;
};

type RecordProviderEventInput = {
  businessId: number;
  provider: string;
  eventId: string;
  eventType?: string;
  payload: string;
  payloadHash: string;
};

type RecordRefundInput = {
  businessId: number;
  branchId: number;
  saleId: number;
  paymentId?: number;
  amountCents: number;
  reason?: string;
  idempotencyKey?: string;
};

function assertDb(db: Awaited<ReturnType<typeof getDb>>) {
  if (!db) throw new Error("Database is not available");
  return db;
}

function initialStatus(method: PaymentMethod): "verified" | "pending" {
  return method === "cash" ? "verified" : "pending";
}

export async function listPayments(scope: ActiveTenantScope, saleId?: number) {
  const db = assertDb(await getDb());
  const conditions = [
    eq(payments.businessId, scope.businessId),
    eq(payments.branchId, scope.branchId),
  ];
  if (saleId) conditions.push(eq(payments.saleId, saleId));
  return db
    .select()
    .from(payments)
    .where(and(...conditions))
    .orderBy(desc(payments.createdAt));
}

export async function recordPayment(input: RecordPaymentInput) {
  const db = assertDb(await getDb());
  if (input.idempotencyKey) {
    const [existing] = await db
      .select()
      .from(payments)
      .where(and(
        eq(payments.businessId, input.businessId),
        eq(payments.idempotencyKey, input.idempotencyKey),
      ))
      .limit(1);
    if (existing) return { ...existing, replayed: true };
  }

  const [sale] = await db
    .select()
    .from(sales)
    .where(and(
      eq(sales.id, input.saleId),
      eq(sales.businessId, input.businessId),
      eq(sales.branchId, input.branchId),
    ))
    .limit(1);
  if (!sale) throw new Error("Sale is not available for this branch");
  if (sale.status !== "paid") throw new Error("Only paid sales can receive payments");
  if (input.amountCents > sale.totalCents) throw new Error("Payment exceeds the sale total");

  const [paidAgg] = await db
    .select({
      total: sql<number>`coalesce(sum(case when ${payments.status} in ('pending', 'verified') then ${payments.amountCents} else 0 end), 0)`,
    })
    .from(payments)
    .where(and(eq(payments.businessId, input.businessId), eq(payments.saleId, input.saleId)));
  if (Number(paidAgg?.total ?? 0) + input.amountCents > sale.totalCents) {
    throw new Error("Payments for this sale exceed its total");
  }

  const status = initialStatus(input.method);
  return db.transaction(async tx => {
    const [inserted] = await tx.insert(payments).values({
      businessId: input.businessId,
      branchId: input.branchId,
      saleId: input.saleId,
      amountCents: input.amountCents,
      method: input.method,
      status,
      provider: input.provider ?? null,
      providerReference: input.providerReference ?? null,
      evidenceUri: input.evidenceUri ?? null,
      idempotencyKey: input.idempotencyKey ?? null,
      verifiedBy: null,
      verifiedAt: status === "verified" ? new Date() : null,
    });
    const paymentId = Number(inserted.insertId);
    await tx.insert(paymentAttempts).values({
      businessId: input.businessId,
      branchId: input.branchId,
      saleId: input.saleId,
      paymentId,
      provider: input.provider ?? null,
      status,
      amountCents: input.amountCents,
      payload: JSON.stringify({ evidenceUri: input.evidenceUri ?? null }),
      idempotencyKey: input.idempotencyKey ? `${input.idempotencyKey}:attempt` : null,
    });
    const [payment] = await tx.select().from(payments).where(eq(payments.id, paymentId)).limit(1);
    if (!payment) throw new Error("Failed to record payment");
    return { ...payment, replayed: false };
  });
}

export async function verifyPayment(input: VerifyPaymentInput, verifiedBy: number) {
  const db = assertDb(await getDb());
  const [payment] = await db
    .select()
    .from(payments)
    .where(and(
      eq(payments.id, input.paymentId),
      eq(payments.businessId, input.businessId),
    ))
    .limit(1);
  if (!payment) throw new Error("Payment is not available");
  if (payment.status === "refunded") throw new Error("Refunded payments cannot be verified");
  if (payment.status === "verified") return { ...payment, replayed: true };

  return db.transaction(async tx => {
    await tx.update(payments)
      .set({
        status: "verified",
        verifiedBy,
        verifiedAt: new Date(),
        evidenceUri: input.evidenceUri ?? payment.evidenceUri,
      })
      .where(eq(payments.id, payment.id));
    await tx.insert(paymentAttempts).values({
      businessId: payment.businessId,
      branchId: payment.branchId,
      saleId: payment.saleId,
      paymentId: payment.id,
      provider: payment.provider,
      status: "verified",
      amountCents: payment.amountCents,
      payload: JSON.stringify({ verifiedBy, evidenceUri: input.evidenceUri ?? payment.evidenceUri }),
      idempotencyKey: `verify:${payment.id}`,
    });
    const [verified] = await tx.select().from(payments).where(eq(payments.id, payment.id)).limit(1);
    return { ...verified!, replayed: false };
  });
}

export async function recordProviderEvent(input: RecordProviderEventInput) {
  const db = assertDb(await getDb());
  const [existing] = await db
    .select()
    .from(paymentProviderEvents)
    .where(and(
      eq(paymentProviderEvents.businessId, input.businessId),
      eq(paymentProviderEvents.provider, input.provider),
      eq(paymentProviderEvents.eventId, input.eventId),
    ))
    .limit(1);
  if (existing) return { ...existing, replayed: true };

  const [inserted] = await db.insert(paymentProviderEvents).values({
    businessId: input.businessId,
    provider: input.provider,
    eventId: input.eventId,
    eventType: input.eventType ?? null,
    payloadHash: input.payloadHash,
    payload: input.payload,
    processedAt: new Date(),
  });
  const [event] = await db
    .select()
    .from(paymentProviderEvents)
    .where(eq(paymentProviderEvents.id, Number(inserted.insertId)))
    .limit(1);
  return { ...event!, replayed: false };
}

export async function recordRefund(input: RecordRefundInput, performedBy: number) {
  const db = assertDb(await getDb());
  if (input.idempotencyKey) {
    const [existing] = await db
      .select()
      .from(refunds)
      .where(and(
        eq(refunds.businessId, input.businessId),
        eq(refunds.idempotencyKey, input.idempotencyKey),
      ))
      .limit(1);
    if (existing) return { ...existing, replayed: true };
  }

  const [sale] = await db
    .select()
    .from(sales)
    .where(and(
      eq(sales.id, input.saleId),
      eq(sales.businessId, input.businessId),
      eq(sales.branchId, input.branchId),
    ))
    .limit(1);
  if (!sale) throw new Error("Sale is not available for this branch");

  return db.transaction(async tx => {
    const [inserted] = await tx.insert(refunds).values({
      businessId: input.businessId,
      branchId: input.branchId,
      saleId: input.saleId,
      paymentId: input.paymentId ?? null,
      amountCents: input.amountCents,
      reason: input.reason ?? null,
      status: "completed",
      idempotencyKey: input.idempotencyKey ?? null,
      performedBy,
    });
    const paymentConditions = [
      eq(payments.businessId, input.businessId),
      eq(payments.saleId, input.saleId),
      sql`${payments.status} <> 'refunded'`,
    ];
    if (input.paymentId) paymentConditions.push(eq(payments.id, input.paymentId));
    await tx.update(payments)
      .set({ status: "refunded" })
      .where(and(...paymentConditions));
    const [refund] = await tx.select().from(refunds).where(eq(refunds.id, Number(inserted.insertId))).limit(1);
    return { ...refund!, replayed: false };
  });
}
