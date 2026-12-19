import { and, eq } from "drizzle-orm";
import { createHash, randomBytes } from "node:crypto";
import { z } from "zod";
import { parse as parseCookieHeader } from "cookie";
import {
  CSRF_COOKIE_NAME,
  POS_SESSION_COOKIE,
  SESSION_TTL_MS,
  COOKIE_NAME,
} from "@shared/const";
import { authSessions, devices as devicesTable, inventoryBalances } from "../drizzle/schema";
import { getDb } from "./db";
import { getCsrfCookieOptions, getPosSessionCookieOptions, getSessionCookieOptions, setCsrfCookie } from "./_core/cookies";
import type { TrpcContext } from "./_core/context";
import { revokePosSession } from "./_core/session";
import { systemRouter } from "./_core/systemRouter";
import { protectedProcedure, publicProcedure, router } from "./_core/trpc";
import {
  acceptInvitation,
  createInvitation,
  login,
  registerBusiness,
  requestPasswordReset,
  resetPassword,
} from "./modules/auth";
import {
  assertBranchAccess,
  assertBusinessAccess,
  getTenantContext,
  PERMISSIONS,
  requireActiveScope,
  requirePermission,
} from "./modules/tenancy";
import { adjustProductStock, createCustomer, createExpense, createProduct, createSale, getDashboardSummary, getFinancialSummary, getInventorySummary, getProductByBarcode, listCustomers, listProducts, listRecentSales, refundSale, type ActiveTenantScope } from "./modules/posInventory";
import { listPayments, recordPayment, recordProviderEvent, recordRefund, verifyPayment } from "./modules/payments";

const money = z.number().int().min(0).max(1_000_000_000);
const positiveMoney = z.number().int().positive().max(1_000_000_000);

type SessionTokens = {
  token: string;
  csrfToken: string;
};

function setSessionCookies(res: TrpcContext["res"], session: SessionTokens): void {
  res.cookie(POS_SESSION_COOKIE, session.token, {
    ...getPosSessionCookieOptions(),
    maxAge: SESSION_TTL_MS,
  });
  setCsrfCookie(res, session.csrfToken, SESSION_TTL_MS);
}

function requestMeta(req: TrpcContext["req"]) {
  const userAgent = req.headers["user-agent"];
  return {
    ip: req.ip,
    userAgent: typeof userAgent === "string" ? userAgent : undefined,
  };
}

async function getScopedContext(ctx: TrpcContext, permission: (typeof PERMISSIONS)[keyof typeof PERMISSIONS]) {
  const scope: ActiveTenantScope = await requireActiveScope(ctx.user, ctx.session);
  await requirePermission(ctx.user!.id, scope.businessId, permission);
  return scope;
}

export const appRouter = router({
  system: systemRouter,
  auth: router({
    me: publicProcedure.query(opts => opts.ctx.user),
    logout: publicProcedure.mutation(async ({ ctx }) => {
      const cookieOptions = getSessionCookieOptions(ctx.req);
      const cookies = parseCookieHeader(ctx.req.headers.cookie ?? "");
      await revokePosSession(cookies[POS_SESSION_COOKIE]);
      ctx.res.clearCookie(COOKIE_NAME, { ...cookieOptions, maxAge: -1 });
      ctx.res.clearCookie(POS_SESSION_COOKIE, { ...getPosSessionCookieOptions(), maxAge: -1 });
      ctx.res.clearCookie(CSRF_COOKIE_NAME, { ...getCsrfCookieOptions(), maxAge: -1 });
      return { success: true } as const;
    }),
    registerBusiness: publicProcedure
      .input(z.object({
        businessName: z.string().trim().min(1).max(160),
        branchName: z.string().trim().min(1).max(160),
        ownerName: z.string().trim().min(1).max(160),
        email: z.string().trim().email().max(320),
        password: z.string().min(8).max(200),
      }))
      .mutation(async ({ ctx, input }) => {
        const result = await registerBusiness(input, requestMeta(ctx.req));
        setSessionCookies(ctx.res, result);
        return {
          user: result.user,
          businessId: result.businessId,
          branchId: result.branchId,
        };
      }),
    login: publicProcedure
      .input(z.object({
        email: z.string().trim().email().max(320),
        password: z.string().min(1).max(200),
      }))
      .mutation(async ({ ctx, input }) => {
        const result = await login(input, requestMeta(ctx.req));
        setSessionCookies(ctx.res, result);
        return {
          user: result.user,
          businessId: result.businessId,
          branchId: result.branchId,
        };
      }),
    requestPasswordReset: publicProcedure
      .input(z.object({ email: z.string().trim().email().max(320) }))
      .mutation(async ({ input }) => requestPasswordReset(input)),
    resetPassword: publicProcedure
      .input(z.object({
        token: z.string().min(10).max(200),
        password: z.string().min(8).max(200),
      }))
      .mutation(async ({ input }) => resetPassword(input)),
    acceptInvitation: publicProcedure
      .input(z.object({
        token: z.string().min(10).max(200),
        name: z.string().trim().min(1).max(160),
        password: z.string().min(8).max(200),
      }))
      .mutation(async ({ ctx, input }) => {
        const result = await acceptInvitation(input, requestMeta(ctx.req));
        setSessionCookies(ctx.res, result);
        return {
          user: result.user,
          businessId: result.businessId,
        };
      }),
  }),
  tenant: router({
    context: protectedProcedure
      .input(z.object({
        businessId: z.number().int().positive().optional(),
        branchId: z.number().int().positive().optional(),
      }).optional())
      .query(({ ctx, input }) => getTenantContext(
        ctx.user.id,
        input?.businessId ?? ctx.session?.businessId ?? undefined,
        input?.branchId ?? ctx.session?.branchId ?? undefined
      )),
    switchBusiness: protectedProcedure
      .input(z.object({
        businessId: z.number().int().positive(),
        branchId: z.number().int().positive().optional(),
      }))
      .mutation(async ({ ctx, input }) => {
        await assertBusinessAccess(ctx.user.id, input.businessId);
        const context = await getTenantContext(ctx.user.id, input.businessId, input.branchId);
        if (!context.activeBranchId) throw new Error("No active branch is available");
        if (ctx.session) {
          const db = await getDb();
          if (db) {
            await db.update(authSessions)
              .set({ businessId: context.activeBusinessId, branchId: context.activeBranchId })
              .where(eq(authSessions.id, ctx.session.id));
          }
        }
        return context;
      }),
    devices: router({
      list: protectedProcedure
        .input(z.object({ businessId: z.number().int().positive() }))
        .query(async ({ ctx, input }) => {
          await requirePermission(ctx.user.id, input.businessId, PERMISSIONS.DEVICES_READ);
          const db = await getDb();
          if (!db) throw new Error("Database is not available");
          return db.select().from(devicesTable).where(eq(devicesTable.businessId, input.businessId));
        }),
      register: protectedProcedure
        .input(z.object({
          businessId: z.number().int().positive(),
          branchId: z.number().int().positive(),
          label: z.string().trim().min(1).max(160),
        }))
        .mutation(async ({ ctx, input }) => {
          await requirePermission(ctx.user.id, input.businessId, PERMISSIONS.DEVICES_MANAGE);
          await assertBranchAccess(ctx.user.id, input.businessId, input.branchId);
          const db = await getDb();
          if (!db) throw new Error("Database is not available");
          const deviceKey = `pos_${randomBytes(24).toString("base64url")}`;
          const [device] = await db.insert(devicesTable).values({
            businessId: input.businessId,
            branchId: input.branchId,
            deviceKey,
            label: input.label,
            status: "active",
            createdAt: new Date(),
          });
          return {
            id: Number(device.insertId),
            businessId: input.businessId,
            branchId: input.branchId,
            label: input.label,
            deviceKey,
          };
        }),
      revoke: protectedProcedure
        .input(z.object({
          businessId: z.number().int().positive(),
          deviceId: z.number().int().positive(),
        }))
        .mutation(async ({ ctx, input }) => {
          await requirePermission(ctx.user.id, input.businessId, PERMISSIONS.DEVICES_MANAGE);
          const db = await getDb();
          if (!db) throw new Error("Database is not available");
          await db.update(devicesTable)
            .set({ status: "revoked", revokedAt: new Date() })
            .where(and(eq(devicesTable.id, input.deviceId), eq(devicesTable.businessId, input.businessId)));
          await db.update(authSessions)
            .set({ revokedAt: new Date() })
            .where(and(eq(authSessions.deviceId, input.deviceId), eq(authSessions.businessId, input.businessId)));
          return { success: true };
        }),
    }),
    invitations: router({
      invite: protectedProcedure
        .input(z.object({
          businessId: z.number().int().positive(),
          email: z.string().trim().email().max(320),
          roleKey: z.string().trim().min(1).max(64),
        }))
        .mutation(async ({ ctx, input }) => {
          await requirePermission(ctx.user.id, input.businessId, PERMISSIONS.MEMBERS_MANAGE);
          return createInvitation(input.businessId, input.email, input.roleKey, ctx.user.id);
        }),
    }),
  }),
  inventory: router({
    products: protectedProcedure
      .input(z.object({ search: z.string().trim().max(120).optional(), category: z.string().trim().max(80).optional() }).optional())
      .query(async ({ ctx, input }) => {
        const scope = await getScopedContext(ctx, PERMISSIONS.PRODUCTS_READ);
        return listProducts(input ?? {}, scope);
      }),
    byBarcode: protectedProcedure
      .input(z.object({ barcode: z.string().trim().min(1).max(64) }))
      .query(async ({ ctx, input }) => {
        const scope = await getScopedContext(ctx, PERMISSIONS.PRODUCTS_READ);
        return getProductByBarcode(input.barcode, scope);
      }),
    summary: protectedProcedure.query(async ({ ctx }) => {
      const scope = await getScopedContext(ctx, PERMISSIONS.INVENTORY_READ);
      return getInventorySummary(scope);
    }),
    balances: protectedProcedure
      .input(z.object({ branchId: z.number().int().positive().optional() }).optional())
      .query(async ({ ctx, input }) => {
        const scope = await getScopedContext(ctx, PERMISSIONS.INVENTORY_READ);
        const branchId = input?.branchId ?? scope.branchId;
        await assertBranchAccess(ctx.user!.id, scope.businessId, branchId);
        const db = await getDb();
        if (!db) throw new Error("Database is not available");
        return db.select().from(inventoryBalances).where(and(
          eq(inventoryBalances.businessId, scope.businessId),
          eq(inventoryBalances.branchId, branchId),
        ));
      }),
    createProduct: protectedProcedure
      .input(z.object({
        sku: z.string().trim().min(1).max(64),
        barcode: z.string().trim().min(1).max(64),
        name: z.string().trim().min(1).max(160),
        category: z.string().trim().min(1).max(80),
        priceCents: positiveMoney,
        costCents: money.optional(),
        stock: z.number().int().min(0).max(100000).optional(),
        lowStockThreshold: z.number().int().min(0).max(100000).optional(),
        color: z.string().trim().max(20).optional(),
      }))
      .mutation(async ({ ctx, input }) => {
        const scope = await getScopedContext(ctx, PERMISSIONS.PRODUCTS_MANAGE);
        return createProduct(input, scope);
      }),
    adjustStock: protectedProcedure
      .input(z.object({
        productId: z.number().int().positive(),
        quantityDelta: z.number().int().min(-100000).max(100000).refine((value) => value !== 0),
        reason: z.enum(["restock", "adjustment"]),
        reference: z.string().trim().max(80).optional(),
      }))
      .mutation(async ({ ctx, input }) => {
        const scope = await getScopedContext(ctx, PERMISSIONS.INVENTORY_ADJUST);
        return adjustProductStock(input, scope);
      }),
  }),
  customers: router({
    list: protectedProcedure.query(async ({ ctx }) => {
      const scope = await getScopedContext(ctx, PERMISSIONS.CUSTOMERS_READ);
      return listCustomers(scope);
    }),
    create: protectedProcedure
      .input(z.object({ name: z.string().trim().min(1).max(160), phone: z.string().trim().max(32).optional() }))
      .mutation(async ({ ctx, input }) => {
        const scope = await getScopedContext(ctx, PERMISSIONS.CUSTOMERS_MANAGE);
        return createCustomer(input, scope);
      }),
  }),
  finance: router({
    summary: protectedProcedure.query(async ({ ctx }) => {
      const scope = await getScopedContext(ctx, PERMISSIONS.FINANCE_READ);
      return getFinancialSummary(scope);
    }),
    createExpense: protectedProcedure
      .input(z.object({
        description: z.string().trim().min(1).max(160),
        amountCents: positiveMoney,
        category: z.string().trim().max(80).optional(),
      }))
      .mutation(async ({ ctx, input }) => {
        const scope = await getScopedContext(ctx, PERMISSIONS.EXPENSES_MANAGE);
        return createExpense(input, scope);
      }),
  }),
  dashboard: router({
    summary: protectedProcedure.query(async ({ ctx }) => {
      const scope = await getScopedContext(ctx, PERMISSIONS.SALES_READ);
      return getDashboardSummary(scope);
    }),
  }),
  sales: router({
    recent: protectedProcedure
      .input(z.object({ limit: z.number().int().min(1).max(50).optional() }).optional())
      .query(async ({ ctx, input }) => {
        const scope = await getScopedContext(ctx, PERMISSIONS.SALES_READ);
        return listRecentSales(input?.limit ?? 8, scope);
      }),
    checkout: protectedProcedure
      .input(z.object({
        items: z.array(z.object({
          productId: z.number().int().positive(),
          quantity: z.number().int().positive().max(99),
        })).min(1).max(100),
        customerName: z.string().trim().max(160).optional(),
        customerId: z.number().int().positive().optional(),
        paymentMethod: z.enum(["cash", "card", "mobile_money", "bank_transfer"]).optional(),
        idempotencyKey: z.string().trim().min(8).max(96).optional(),
        source: z.enum(["online", "offline"]).optional(),
      }))
      .mutation(async ({ ctx, input }) => {
        const scope = await getScopedContext(ctx, PERMISSIONS.SALES_CREATE);
        return createSale(input, scope);
      }),
    refund: protectedProcedure
      .input(z.object({
        saleId: z.number().int().positive(),
        paymentId: z.number().int().positive().optional(),
        reason: z.string().trim().max(240).optional(),
        idempotencyKey: z.string().trim().min(8).max(96).optional(),
      }))
      .mutation(async ({ ctx, input }) => {
        const scope = await getScopedContext(ctx, PERMISSIONS.SALES_REFUND);
        const refunded = await refundSale(input.saleId, scope);
        return recordRefund({
          businessId: scope.businessId,
          branchId: scope.branchId,
          saleId: refunded.id,
          paymentId: input.paymentId,
          amountCents: refunded.totalCents,
          reason: input.reason,
          idempotencyKey: input.idempotencyKey,
        }, ctx.user!.id);
      }),
  }),
  payments: router({
    list: protectedProcedure
      .input(z.object({ saleId: z.number().int().positive().optional() }).optional())
      .query(async ({ ctx, input }) => {
        const scope = await getScopedContext(ctx, PERMISSIONS.SALES_READ);
        return listPayments(scope, input?.saleId);
      }),
    record: protectedProcedure
      .input(z.object({
        saleId: z.number().int().positive(),
        amountCents: positiveMoney,
        method: z.enum(["cash", "card", "mobile_money", "bank_transfer"]),
        provider: z.string().trim().max(64).optional(),
        providerReference: z.string().trim().max(160).optional(),
        evidenceUri: z.string().trim().max(512).optional(),
        idempotencyKey: z.string().trim().min(8).max(96).optional(),
      }))
      .mutation(async ({ ctx, input }) => {
        const scope = await getScopedContext(ctx, PERMISSIONS.SALES_CREATE);
        return recordPayment({ ...input, businessId: scope.businessId, branchId: scope.branchId });
      }),
    verify: protectedProcedure
      .input(z.object({
        paymentId: z.number().int().positive(),
        evidenceUri: z.string().trim().max(512).optional(),
      }))
      .mutation(async ({ ctx, input }) => {
        const scope = await getScopedContext(ctx, PERMISSIONS.PAYMENTS_VERIFY);
        return verifyPayment({ ...input, businessId: scope.businessId }, ctx.user!.id);
      }),
    providerEvent: protectedProcedure
      .input(z.object({
        provider: z.string().trim().min(1).max(64),
        eventId: z.string().trim().min(1).max(160),
        eventType: z.string().trim().max(96).optional(),
        payload: z.string().min(1).max(20000),
      }))
      .mutation(async ({ ctx, input }) => {
        const scope = await getScopedContext(ctx, PERMISSIONS.PAYMENTS_VERIFY);
        const payloadHash = createHash("sha256").update(input.payload).digest("hex");
        return recordProviderEvent({
          businessId: scope.businessId,
          provider: input.provider,
          eventId: input.eventId,
          eventType: input.eventType,
          payload: input.payload,
          payloadHash,
        });
      }),
  }),
});

export type AppRouter = typeof appRouter;
