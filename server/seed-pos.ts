import { and, eq, sql } from "drizzle-orm";
import { getDb } from "./db";
import { inventoryBalances, products } from "../drizzle/schema";

const seedProducts = [
  { sku: "BEV-001", barcode: "810000000001", name: "House Blend Coffee", category: "Beverages", priceCents: 450, stock: 42, lowStockThreshold: 10, color: "#d8b49b" },
  { sku: "BAK-001", barcode: "810000000002", name: "Butter Croissant", category: "Bakery", priceCents: 325, stock: 18, lowStockThreshold: 8, color: "#edc878" },
  { sku: "BEV-002", barcode: "810000000003", name: "Oat Milk", category: "Beverages", priceCents: 550, stock: 9, lowStockThreshold: 10, color: "#b7c99a" },
  { sku: "KIT-001", barcode: "810000000004", name: "Turkey Pesto Toastie", category: "Kitchen", priceCents: 1150, stock: 14, lowStockThreshold: 6, color: "#d48b71" },
  { sku: "BAK-002", barcode: "810000000005", name: "Sea Salt Cookie", category: "Bakery", priceCents: 275, stock: 31, lowStockThreshold: 10, color: "#c4a178" },
  { sku: "PAN-001", barcode: "810000000006", name: "Almond Granola", category: "Pantry", priceCents: 825, stock: 6, lowStockThreshold: 8, color: "#a9b7c1" },
];

const businessId = 1;
const branchId = 1;
const db = await getDb();
if (!db) throw new Error("Database is not available");

for (const product of seedProducts) {
  const [existing] = await db
    .select({ id: products.id })
    .from(products)
    .where(and(eq(products.businessId, businessId), eq(products.sku, product.sku)))
    .limit(1);

  let productId: number;
  if (!existing) {
    const [inserted] = await db.insert(products).values({
      ...product,
      businessId,
      costCents: 0,
      isActive: 1,
    });
    productId = Number(inserted.insertId);
  } else {
    productId = existing.id;
    await db.update(products)
      .set({ barcode: product.barcode })
      .where(eq(products.id, productId));
  }

  await db.insert(inventoryBalances).values({
    businessId,
    branchId,
    productId,
    quantityOnHand: product.stock,
    reservedQuantity: 0,
    reorderLevel: product.lowStockThreshold,
  }).onDuplicateKeyUpdate({ set: { productId: sql`${inventoryBalances.productId}` } });
}

console.log(`Seeded ${seedProducts.length} POS products and branch balances (existing rows preserved).`);
process.exit(0);
