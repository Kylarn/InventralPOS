# InventralPOS Requirements

## Product brief

InventralPOS is a point-of-sale and retail operations workspace for small teams. It combines checkout with inventory, products, sales, customers, finance, and reports.

## Approved product areas

- Dashboard: sales performance, revenue, order activity, and operational indicators.
- POS: add products, adjust quantities, apply discounts, and complete sales.
- Inventory: stock levels, low-stock items, adjustments, and movement.
- Products: create, edit, organize, and price products.
- Sales: searchable transactions, order details, refunds, and status tracking.
- Customers: profiles, contact details, purchase history, and relationship context.
- Finance: revenue, payments, expenses, and basic financial summaries.
- Reports: sales, products, inventory, customers, and financial performance.

## Initial milestone

The first implementation must establish the shared responsive workspace shell and a useful dashboard landing page. It includes a visible quick-sale panel with product search/category filtering, quantity adjustment, subtotal calculation, and a complete-sale interaction backed by local UI state. The dashboard also includes revenue/order/average-ticket KPIs, a seven-day sales pulse, an attention queue for low stock and pending review, and recent transactions.

## UX constraints

- Optimize for small retail teams doing daily work.
- Keep navigation persistent and clear across Dashboard, POS, Inventory, Products, Sales, Customers, Finance, and Reports.
- Use realistic sample data until database-backed domain procedures are implemented.
- Be responsive: the rail collapses into a top bar on narrow screens.
- Avoid decorative imagery that competes with operational information.

## Connected data behavior

The POS catalog and inventory summary are backed by the managed MySQL database through tRPC. Completing a sale requires an authenticated session and atomically records the sale, line items, inventory movement, and stock decrement. Overselling is rejected and rolled back. The initial catalog seed is repeatable and preserves existing product edits.

Quick Sale also provides a focused barcode field for USB/Bluetooth scanner input. Scanner Enter submits an exact database lookup, adds the matching in-stock product directly to the current sale, clears the field, and returns focus for the next scan. Unknown or out-of-stock barcodes show inline feedback without changing the cart.
