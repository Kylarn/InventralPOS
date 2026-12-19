import { describe, expect, it } from "vitest";
import { adjustProductStock, createCustomer, createProduct, createSale, getInventorySummary, getProductByBarcode, listProducts, listRecentSales, refundSale } from "./modules/posInventory";

describe.skipIf(!process.env.DATABASE_URL)("POS and inventory database flow", () => {
  it("records a sale and decrements product stock atomically", async () => {
    const before = await listProducts({ search: "House Blend Coffee" });
    expect(before).toHaveLength(1);
    const product = before[0];

    const sale = await createSale({
      items: [{ productId: product.id, quantity: 2 }],
      customerName: "Integration customer",
      paymentMethod: "card",
    });

    expect(sale.orderNumber).toMatch(/^#/);
    expect(sale.totalCents).toBe(product.priceCents * 2 + Math.round(product.priceCents * 2 * 0.08));
    expect(sale.paymentMethod).toBe("card");

    const after = await listProducts({ search: "House Blend Coffee" });
    expect(after[0].stock).toBe(product.stock - 2);

    const recentSales = await listRecentSales(1);
    expect(recentSales[0]?.orderNumber).toBe(sale.orderNumber);
    expect(recentSales[0]?.customerName).toBe("Integration customer");
    expect(recentSales[0]?.paymentMethod).toBe("card");
  });

  it("rejects an oversell without changing inventory", async () => {
    const before = await listProducts({ search: "Almond Granola" });
    expect(before).toHaveLength(1);
    const product = before[0];

    await expect(createSale({
      items: [{ productId: product.id, quantity: product.stock + 1 }],
    })).rejects.toThrow("does not have enough stock");

    const after = await listProducts({ search: "Almond Granola" });
    expect(after[0].stock).toBe(product.stock);
  });

  it("reports the live catalog and low-stock queue", async () => {
    const summary = await getInventorySummary();
    expect(summary.productCount).toBeGreaterThanOrEqual(6);
    expect(summary.inventoryUnits).toBeGreaterThan(0);
    expect(summary.lowStockCount).toBeGreaterThanOrEqual(1);
  });

  it("resolves a product by its scanner barcode", async () => {
    const product = await getProductByBarcode("810000000001");
    expect(product.sku).toBe("BEV-001");
    expect(product.name).toBe("House Blend Coffee");
  });

  it("creates products and records stock movements atomically", async () => {
    const suffix = Date.now().toString().slice(-6);
    const product = await createProduct({ sku: `TEST-${suffix}`, barcode: `990000${suffix}`, name: "Test Inventory Item", category: "Testing", priceCents: 1250, stock: 5, lowStockThreshold: 2 });
    expect(product.stock).toBe(5);
    const received = await adjustProductStock({ productId: product.id, quantityDelta: 7, reason: "restock", reference: "Supplier delivery" });
    expect(received.stock).toBe(12);
    await expect(adjustProductStock({ productId: product.id, quantityDelta: -13, reason: "adjustment" })).rejects.toThrow("Stock cannot go below zero");
  });

  it("links a customer to a sale and restores stock on refund", async () => {
    const customer = await createCustomer({ name: "Refund Customer", phone: "+254700000000" });
    const product = (await listProducts({ search: "Butter Croissant" }))[0];
    const sale = await createSale({ items: [{ productId: product.id, quantity: 1 }], customerId: customer.id });
    expect(sale.customerName).toBe("Refund Customer");
    const refunded = await refundSale(sale.id);
    expect(refunded.status).toBe("refunded");
    const after = (await listProducts({ search: "Butter Croissant" }))[0];
    expect(after.stock).toBe(product.stock);
    await expect(refundSale(sale.id)).rejects.toThrow("already been refunded");
  });
});
