import { and, desc, eq, isNull, or, sql, type SQL } from "drizzle-orm";
import { getDb } from "../db";
import {
  businessSettings,
  customers,
  expenses,
  inventoryBalances,
  inventoryMovements,
  products,
  saleItems,
  sales,
} from "../../drizzle/schema";

export type TenantScope = {
  businessId: number;
  branchId?: number | null;
};

export type ActiveTenantScope = {
  businessId: number;
  branchId: number;
};

export type ProductFilters = {
  search?: string;
  category?: string;
};

type PaymentMethod = "cash" | "card" | "mobile_money" | "bank_transfer";

type CreateSaleInput = {
  items: Array<{ productId: number; quantity: number }>;
  customerName?: string;
  customerId?: number;
  paymentMethod?: PaymentMethod;
  idempotencyKey?: string;
  source?: "online" | "offline";
};

function assertDb(db: Awaited<ReturnType<typeof getDb>>) {
  if (!db) throw new Error("Database is not available");
  return db;
}

function normalizeBarcode(barcode: string) {
  const normalized = barcode.trim();
  if (!normalized) throw new Error("Barcode is required");
  return normalized;
}

function makeOrderNumber() {
  return `#${Date.now().toString().slice(-8)}${Math.floor(Math.random() * 90 + 10)}`;
}

function whereOrUndefined(conditions: SQL[]) {
  return conditions.length > 0 ? and(...conditions) : undefined;
}

function affectedRows(result: unknown) {
  return Number((result as { affectedRows?: number }).affectedRows ?? 0);
}

function escapeLike(value: string) {
  return value.replace(/[\\%_]/g, "\\$&");
}

async function getTaxRateBps(businessId: number) {
  const db = assertDb(await getDb());
  const [setting] = await db
    .select({ settings: businessSettings.settings })
    .from(businessSettings)
    .where(eq(businessSettings.businessId, businessId))
    .limit(1);
  if (!setting) return 800;
  try {
    const parsed = JSON.parse(setting.settings) as { taxRateBps?: unknown };
    const rate = Number(parsed.taxRateBps);
    if (Number.isFinite(rate) && rate >= 0 && rate <= 10000) return Math.round(rate);
  } catch {}
  return 800;
}

export async function listProducts(filters: ProductFilters = {}, scope?: TenantScope) {
  const db = assertDb(await getDb());
  const conditions: SQL[] = [eq(products.isActive, 1)];
  if (scope?.businessId) conditions.push(eq(products.businessId, scope.businessId));
  if (filters.category && filters.category !== "All items") {
    conditions.push(eq(products.category, filters.category));
  }
  if (filters.search?.trim()) {
    const pattern = `%${escapeLike(filters.search.trim())}%`;
    conditions.push(sql`${products.name} like ${pattern} escape '\\\\'`);
  }
  return db.select().from(products).where(whereOrUndefined(conditions)).orderBy(products.name);
}

export async function getProductByBarcode(barcode: string, scope?: TenantScope) {
  const db = assertDb(await getDb());
  const normalizedBarcode = normalizeBarcode(barcode);
  const conditions: SQL[] = [
    eq(products.barcode, normalizedBarcode),
    eq(products.isActive, 1),
  ];
  if (scope?.businessId) conditions.push(eq(products.businessId, scope.businessId));
  const [product] = await db
    .select()
    .from(products)
    .where(whereOrUndefined(conditions))
    .limit(1);
  if (!product) throw new Error("No product matches that barcode");
  return product;
}

export async function getInventorySummary(scope?: TenantScope) {
  const db = assertDb(await getDb());

  if (scope?.businessId && scope.branchId) {
    const rows = await db
      .select({ product: products, balance: inventoryBalances })
      .from(inventoryBalances)
      .innerJoin(products, eq(inventoryBalances.productId, products.id))
      .where(and(
        eq(products.isActive, 1),
        eq(inventoryBalances.businessId, scope.businessId),
        eq(inventoryBalances.branchId, scope.branchId),
      ));
    const catalog = rows.map(({ product, balance }) => ({
      ...product,
      stock: balance.quantityOnHand,
      lowStockThreshold: balance.reorderLevel || product.lowStockThreshold,
    }));
    const lowStock = catalog.filter(product => product.stock <= product.lowStockThreshold);
    return {
      productCount: catalog.length,
      inventoryUnits: catalog.reduce((sum, product) => sum + product.stock, 0),
      lowStockCount: lowStock.length,
      lowStock: lowStock.slice(0, 8),
    };
  }

  const conditions: SQL[] = [eq(products.isActive, 1)];
  if (scope?.businessId) conditions.push(eq(products.businessId, scope.businessId));
  const allProducts = await db.select().from(products).where(whereOrUndefined(conditions));
  const lowStock = allProducts.filter(product => product.stock <= product.lowStockThreshold);
  return {
    productCount: allProducts.length,
    inventoryUnits: allProducts.reduce((sum, product) => sum + product.stock, 0),
    lowStockCount: lowStock.length,
    lowStock: lowStock.slice(0, 8),
  };
}

export async function listRecentSales(limit = 8, scope?: TenantScope) {
  const db = assertDb(await getDb());
  const safeLimit = Math.min(50, Math.max(1, Math.floor(limit)));
  const conditions: SQL[] = [];
  if (scope?.businessId) conditions.push(eq(sales.businessId, scope.businessId));
  if (scope?.branchId) conditions.push(eq(sales.branchId, scope.branchId));
  return db
    .select()
    .from(sales)
    .where(whereOrUndefined(conditions))
    .orderBy(desc(sales.createdAt))
    .limit(safeLimit);
}

export async function listCustomers(scope?: TenantScope) {
  const db = assertDb(await getDb());
  const conditions: SQL[] = [];
  if (scope?.businessId) conditions.push(eq(customers.businessId, scope.businessId));
  return db
    .select()
    .from(customers)
    .where(whereOrUndefined(conditions))
    .orderBy(customers.name);
}

export async function createCustomer(input: { name: string; phone?: string }, scope?: TenantScope) {
  const db = assertDb(await getDb());
  const name = input.name.trim();
  if (!name) throw new Error("Customer name is required");
  const [inserted] = await db.insert(customers).values({
    businessId: scope?.businessId ?? 1,
    name,
    phone: input.phone?.trim() || null,
  });
  const [customer] = await db.select().from(customers).where(eq(customers.id, Number(inserted.insertId))).limit(1);
  if (!customer) throw new Error("Failed to create customer");
  return customer;
}

export async function createProduct(
  input: {
    sku: string;
    barcode: string;
    name: string;
    category: string;
    priceCents: number;
    costCents?: number;
    stock?: number;
    lowStockThreshold?: number;
    color?: string;
  },
  scope?: TenantScope
) {
  const db = assertDb(await getDb());
  const sku = input.sku.trim();
  const barcode = input.barcode.trim();
  const name = input.name.trim();
  const category = input.category.trim();
  if (!sku || !barcode || !name || !category) throw new Error("SKU, barcode, name, and category are required");
  const stock = input.stock ?? 0;
  const costCents = input.costCents ?? 0;
  const lowStockThreshold = input.lowStockThreshold ?? 10;
  const businessId = scope?.businessId ?? 1;
  const branchId = scope?.branchId ?? 1;

  return db.transaction(async tx => {
    const [inserted] = await tx.insert(products).values({
      businessId,
      sku,
      barcode,
      name,
      category,
      priceCents: input.priceCents,
      costCents,
      stock,
      lowStockThreshold,
      color: input.color ?? "#d8b49b",
      isActive: 1,
    });
    const productId = Number(inserted.insertId);
    await tx.insert(inventoryMovements).values({
      businessId,
      branchId,
      productId,
      quantityDelta: stock,
      reason: "restock",
      reference: "Initial stock",
    });
    if (scope?.branchId) {
      await tx.insert(inventoryBalances).values({
        businessId,
        branchId: scope.branchId,
        productId,
        quantityOnHand: stock,
        reservedQuantity: 0,
        reorderLevel: lowStockThreshold,
      });
    }
    const [product] = await tx.select().from(products).where(eq(products.id, productId)).limit(1);
    if (!product) throw new Error("Failed to create product");
    return product;
  });
}

export async function adjustProductStock(
  input: { productId: number; quantityDelta: number; reason: "restock" | "adjustment"; reference?: string },
  scope?: TenantScope
) {
  const db = assertDb(await getDb());
  if (!input.quantityDelta) throw new Error("Stock change cannot be zero");
  const businessId = scope?.businessId ?? 1;
  const branchId = scope?.branchId ?? 1;

  return db.transaction(async tx => {
    const conditions: SQL[] = [
      eq(products.id, input.productId),
      eq(products.isActive, 1),
    ];
    if (scope?.businessId) conditions.push(eq(products.businessId, scope.businessId));
    const [product] = await tx
      .select()
      .from(products)
      .where(whereOrUndefined(conditions))
      .limit(1)
      .for("update");
    if (!product) throw new Error("Product is not available");

    const nextStock = product.stock + input.quantityDelta;
    if (nextStock < 0) throw new Error("Stock cannot go below zero");

    if (scope?.branchId) {
      const [balance] = await tx
        .select()
        .from(inventoryBalances)
        .where(and(
          eq(inventoryBalances.businessId, businessId),
          eq(inventoryBalances.branchId, scope.branchId),
          eq(inventoryBalances.productId, product.id),
        ))
        .limit(1)
        .for("update");
      if (!balance) {
        await tx.insert(inventoryBalances).values({
          businessId,
          branchId: scope.branchId,
          productId: product.id,
          quantityOnHand: nextStock,
          reservedQuantity: 0,
          reorderLevel: product.lowStockThreshold,
        });
      } else {
        if (balance.quantityOnHand + input.quantityDelta < balance.reservedQuantity) {
          throw new Error("Stock cannot go below the reserved quantity");
        }
        await tx.update(inventoryBalances)
          .set({ quantityOnHand: sql`${inventoryBalances.quantityOnHand} + ${input.quantityDelta}` })
          .where(eq(inventoryBalances.id, balance.id));
      }
    }

    await tx.update(products).set({ stock: nextStock }).where(eq(products.id, product.id));
    await tx.insert(inventoryMovements).values({
      businessId,
      branchId,
      productId: product.id,
      quantityDelta: input.quantityDelta,
      reason: input.reason,
      reference: input.reference?.trim() || "Manual stock adjustment",
    });
    return { ...product, stock: nextStock };
  });
}

export async function createSale(input: CreateSaleInput, scope?: TenantScope) {
  const db = assertDb(await getDb());
  if (!input.items.length) throw new Error("A sale must contain at least one item");

  const merged = new Map<number, number>();
  for (const item of input.items) {
    if (!Number.isInteger(item.quantity) || item.quantity <= 0) throw new Error("Item quantity must be positive");
    merged.set(item.productId, (merged.get(item.productId) ?? 0) + item.quantity);
  }
  const items = Array.from(merged, ([productId, quantity]) => ({ productId, quantity }));
  const businessId = scope?.businessId ?? 1;
  const branchId = scope?.branchId ?? 1;

  if (input.idempotencyKey && scope?.businessId) {
    const conditions: SQL[] = [
      eq(sales.businessId, scope.businessId),
      eq(sales.idempotencyKey, input.idempotencyKey),
    ];
    const [existing] = await db.select().from(sales).where(and(...conditions)).limit(1);
    if (existing) {
      const existingItems = await db.select().from(saleItems).where(eq(saleItems.saleId, existing.id));
      return {
        id: existing.id,
        orderNumber: existing.orderNumber,
        customerName: existing.customerName,
        subtotalCents: existing.subtotalCents,
        taxCents: existing.taxCents,
        totalCents: existing.totalCents,
        paymentMethod: existing.paymentMethod,
        items: existingItems,
        replayed: true,
      };
    }
  }

  return db.transaction(async tx => {
    const productRows: Array<{ product: typeof products.$inferSelect; quantity: number }> = [];
    const ids = items.map(item => item.productId).sort((a, b) => a - b);
    for (const productId of ids) {
      const quantity = items.find(item => item.productId === productId)!.quantity;
      const conditions: SQL[] = [eq(products.id, productId), eq(products.isActive, 1)];
      if (scope?.businessId) conditions.push(eq(products.businessId, scope.businessId));
      const [product] = await tx
        .select()
        .from(products)
        .where(whereOrUndefined(conditions))
        .limit(1)
        .for("update");
      if (!product) throw new Error("One of the selected products is no longer available");
      if (!scope?.branchId && product.stock < quantity) {
        throw new Error(`${product.name} does not have enough stock`);
      }
      productRows.push({ product, quantity });
    }

    if (scope?.branchId) {
      for (const { product, quantity } of productRows) {
        const [balance] = await tx
          .select()
          .from(inventoryBalances)
          .where(and(
            eq(inventoryBalances.businessId, businessId),
            eq(inventoryBalances.branchId, scope.branchId!),
            eq(inventoryBalances.productId, product.id),
          ))
          .limit(1)
          .for("update");
        const available = (balance?.quantityOnHand ?? 0) - (balance?.reservedQuantity ?? 0);
        if (available < quantity) throw new Error(`${product.name} does not have enough stock`);
      }
    }

    let customerName = input.customerName?.trim() || "Walk-in customer";
    let customerId: number | undefined;
    if (input.customerId) {
      const customerConditions: SQL[] = [eq(customers.id, input.customerId)];
      if (scope?.businessId) customerConditions.push(eq(customers.businessId, scope.businessId));
      const [customer] = await tx
        .select()
        .from(customers)
        .where(whereOrUndefined(customerConditions))
        .limit(1);
      if (!customer) throw new Error("Selected customer is no longer available");
      customerId = customer.id;
      customerName = customer.name;
    }

    const subtotalCents = productRows.reduce((sum, { product, quantity }) => sum + product.priceCents * quantity, 0);
    const taxRateBps = await getTaxRateBps(businessId);
    const taxCents = Math.round((subtotalCents * taxRateBps) / 10_000);
    const totalCents = subtotalCents + taxCents;
    const orderNumber = makeOrderNumber();
    const paymentMethod = input.paymentMethod ?? "cash";

    const insertedSale = await tx.insert(sales).values({
      businessId,
      branchId,
      orderNumber,
      idempotencyKey: input.idempotencyKey ?? null,
      customerId,
      customerName,
      subtotalCents,
      taxCents,
      totalCents,
      paymentMethod,
      status: "paid",
      source: input.source ?? "online",
      syncedAt: input.source === "offline" ? new Date() : null,
    });
    const saleId = Number(insertedSale[0].insertId);

    for (const { product, quantity } of productRows) {
      await tx.insert(saleItems).values({
        businessId,
        branchId,
        saleId,
        productId: product.id,
        quantity,
        unitPriceCents: product.priceCents,
        unitCostCents: product.costCents,
        lineTotalCents: product.priceCents * quantity,
      });

      if (scope?.branchId) {
        const updatedBalance = await tx
          .update(inventoryBalances)
          .set({ quantityOnHand: sql`${inventoryBalances.quantityOnHand} - ${quantity}` })
          .where(and(
            eq(inventoryBalances.businessId, businessId),
            eq(inventoryBalances.branchId, scope.branchId!),
            eq(inventoryBalances.productId, product.id),
            sql`${inventoryBalances.quantityOnHand} - ${inventoryBalances.reservedQuantity} >= ${quantity}`,
          ));
        if (affectedRows(updatedBalance) !== 1) {
          throw new Error(`${product.name} does not have enough stock`);
        }
      }

      const updatedProduct = await tx
        .update(products)
        .set({ stock: sql`${products.stock} - ${quantity}` })
        .where(and(eq(products.id, product.id), sql`${products.stock} >= ${quantity}`));
      if (affectedRows(updatedProduct) !== 1) {
        throw new Error(`${product.name} does not have enough stock`);
      }

      await tx.insert(inventoryMovements).values({
        businessId,
        branchId,
        productId: product.id,
        quantityDelta: -quantity,
        reason: "sale",
        reference: orderNumber,
      });
    }

    return { id: saleId, orderNumber, customerName, subtotalCents, taxCents, totalCents, paymentMethod };
  });
}

export async function refundSale(saleId: number, scope?: TenantScope) {
  const db = assertDb(await getDb());
  return db.transaction(async tx => {
    const conditions: SQL[] = [eq(sales.id, saleId)];
    if (scope?.businessId) conditions.push(eq(sales.businessId, scope.businessId));
    if (scope?.branchId) conditions.push(eq(sales.branchId, scope.branchId));
    const [sale] = await tx
      .select()
      .from(sales)
      .where(whereOrUndefined(conditions))
      .limit(1)
      .for("update");
    if (!sale) throw new Error("Sale not found");
    if (sale.status !== "paid") throw new Error("Only paid sales can be refunded");

    const items = await tx.select().from(saleItems).where(eq(saleItems.saleId, sale.id));
    for (const item of items) {
      const [product] = await tx.select().from(products).where(eq(products.id, item.productId)).limit(1).for("update");
      if (!product) throw new Error("A product from this sale no longer exists; refund cannot be completed safely");

      await tx.insert(inventoryBalances).values({
        businessId: sale.businessId,
        branchId: sale.branchId,
        productId: item.productId,
        quantityOnHand: item.quantity,
        reservedQuantity: 0,
        reorderLevel: product.lowStockThreshold,
      }).onDuplicateKeyUpdate({
        set: { quantityOnHand: sql`${inventoryBalances.quantityOnHand} + ${item.quantity}` },
      });
      await tx.update(products)
        .set({ stock: sql`${products.stock} + ${item.quantity}` })
        .where(eq(products.id, product.id));
      await tx.insert(inventoryMovements).values({
        businessId: sale.businessId,
        branchId: sale.branchId,
        productId: product.id,
        quantityDelta: item.quantity,
        reason: "adjustment",
        reference: `Refund ${sale.orderNumber}`,
      });
    }
    await tx.update(sales).set({ status: "refunded" }).where(eq(sales.id, sale.id));
    return { ...sale, status: "refunded" as const };
  });
}

export async function createExpense(
  input: { description: string; amountCents: number; category?: string },
  scope?: TenantScope
) {
  const db = assertDb(await getDb());
  const description = input.description.trim();
  if (!description) throw new Error("Description is required");
  const [inserted] = await db.insert(expenses).values({
    businessId: scope?.businessId ?? 1,
    branchId: scope?.branchId ?? null,
    description,
    amountCents: input.amountCents,
    category: input.category?.trim() || "General",
  });
  const [expense] = await db.select().from(expenses).where(eq(expenses.id, Number(inserted.insertId))).limit(1);
  if (!expense) throw new Error("Failed to create expense");
  return expense;
}

export async function getFinancialSummary(scope?: TenantScope) {
  const db = assertDb(await getDb());
  const saleConditions: SQL[] = [];
  if (scope?.businessId) saleConditions.push(eq(sales.businessId, scope.businessId));
  if (scope?.branchId) saleConditions.push(eq(sales.branchId, scope.branchId));
  const expenseConditions: SQL[] = [];
  if (scope?.businessId) expenseConditions.push(eq(expenses.businessId, scope.businessId));
  if (scope?.branchId) {
    expenseConditions.push(or(isNull(expenses.branchId), eq(expenses.branchId, scope.branchId))!);
  }

  const [salesAgg] = await db
    .select({
      revenueCents: sql<number>`coalesce(sum(case when ${sales.status} = 'paid' then ${sales.subtotalCents} else 0 end), 0)`,
      taxCents: sql<number>`coalesce(sum(case when ${sales.status} = 'paid' then ${sales.taxCents} else 0 end), 0)`,
      paidOrderCount: sql<number>`coalesce(sum(case when ${sales.status} = 'paid' then 1 else 0 end), 0)`,
      refundedOrderCount: sql<number>`coalesce(sum(case when ${sales.status} = 'refunded' then 1 else 0 end), 0)`,
    })
    .from(sales)
    .where(whereOrUndefined(saleConditions));

  const cogsConditions: SQL[] = [eq(sales.status, "paid")];
  if (scope?.businessId) cogsConditions.push(eq(sales.businessId, scope.businessId));
  if (scope?.branchId) cogsConditions.push(eq(sales.branchId, scope.branchId));

  const [cogsAgg] = await db
    .select({
      cogsCents: sql<number>`coalesce(sum(${saleItems.quantity} * case when ${saleItems.unitCostCents} > 0 then ${saleItems.unitCostCents} else ${products.costCents} end), 0)`,
    })
    .from(saleItems)
    .innerJoin(sales, eq(saleItems.saleId, sales.id))
    .innerJoin(products, eq(saleItems.productId, products.id))
    .where(whereOrUndefined(cogsConditions));

  const [expensesAgg] = await db
    .select({
      expensesCents: sql<number>`coalesce(sum(${expenses.amountCents}), 0)`,
    })
    .from(expenses)
    .where(whereOrUndefined(expenseConditions));

  const recentExpenses = await db
    .select()
    .from(expenses)
    .where(whereOrUndefined(expenseConditions))
    .orderBy(desc(expenses.createdAt))
    .limit(20);

  const revenueCents = Number(salesAgg?.revenueCents ?? 0);
  const taxCents = Number(salesAgg?.taxCents ?? 0);
  const cogsCents = Number(cogsAgg?.cogsCents ?? 0);
  const expensesCents = Number(expensesAgg?.expensesCents ?? 0);
  const taxRateBps = scope?.businessId ? await getTaxRateBps(scope.businessId) : 800;

  return {
    revenueCents,
    taxCents,
    taxRateBps,
    cogsCents,
    grossProfitCents: revenueCents - cogsCents,
    expensesCents,
    netProfitCents: revenueCents - cogsCents - expensesCents,
    paidOrderCount: Number(salesAgg?.paidOrderCount ?? 0),
    refundedOrderCount: Number(salesAgg?.refundedOrderCount ?? 0),
    expenses: recentExpenses,
  };
}

export async function getDashboardSummary(scope: ActiveTenantScope) {
  const db = assertDb(await getDb());
  const startOfToday = new Date();
  startOfToday.setHours(0, 0, 0, 0);
  const startOfWeek = new Date(startOfToday);
  startOfWeek.setDate(startOfWeek.getDate() - 6);

  const paidConditions: SQL[] = [
    eq(sales.businessId, scope.businessId),
    eq(sales.branchId, scope.branchId),
    eq(sales.status, "paid"),
  ];
  const todayConditions = [...paidConditions, sql`${sales.createdAt} >= ${startOfToday}`];

  const [todayAgg] = await db
    .select({
      revenueCents: sql<number>`coalesce(sum(${sales.subtotalCents}), 0)`,
      orderCount: sql<number>`count(*)`,
    })
    .from(sales)
    .where(and(...todayConditions));

  const [itemsAgg] = await db
    .select({ itemsSold: sql<number>`coalesce(sum(${saleItems.quantity}), 0)` })
    .from(saleItems)
    .innerJoin(sales, eq(saleItems.saleId, sales.id))
    .where(and(...todayConditions));

  const weekRows = await db
    .select({
      day: sql<string>`date(${sales.createdAt})`,
      revenueCents: sql<number>`sum(${sales.subtotalCents})`,
    })
    .from(sales)
    .where(and(...paidConditions, sql`${sales.createdAt} >= ${startOfWeek}`))
    .groupBy(sql`date(${sales.createdAt})`);

  const revenueByDay = new Map(weekRows.map(row => [row.day, Number(row.revenueCents ?? 0)]));
  const series = Array.from({ length: 7 }, (_, index) => {
    const day = new Date(startOfWeek);
    day.setDate(day.getDate() + index);
    const key = `${day.getFullYear()}-${String(day.getMonth() + 1).padStart(2, "0")}-${String(day.getDate()).padStart(2, "0")}`;
    return { day: key, revenueCents: revenueByDay.get(key) ?? 0 };
  });

  const revenueCents = Number(todayAgg?.revenueCents ?? 0);
  const orderCount = Number(todayAgg?.orderCount ?? 0);
  return {
    revenueCents,
    orderCount,
    itemsSold: Number(itemsAgg?.itemsSold ?? 0),
    averageTicketCents: orderCount > 0 ? Math.round(revenueCents / orderCount) : 0,
    series,
    taxRateBps: await getTaxRateBps(scope.businessId),
  };
}
