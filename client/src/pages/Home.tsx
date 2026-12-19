import { useMemo, useRef, useState, type FormEvent } from "react";
import {
  ArrowUpRight,
  Bell,
  ChevronDown,
  CircleHelp,
  CreditCard,
  Ellipsis,
  LayoutDashboard,
  Menu,
  Package,
  Plus,
  Printer,
  Search,
  ScanBarcode,
  ShoppingBag,
  ShoppingCart,
  SlidersHorizontal,
  Sparkles,
  Tag,
  TrendingUp,
  Users,
  WalletCards,
  X,
  Zap,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { useAuth } from "@/_core/hooks/useAuth";
import { trpc } from "@/lib/trpc";

type PaymentMethod = "cash" | "card" | "mobile_money" | "bank_transfer";
  type Product = { id: number; sku: string; barcode: string; name: string; category: string; priceCents: number; costCents: number; stock: number; lowStockThreshold: number; color: string; isActive: number };
type Sale = { id: number; orderNumber: string; customerName: string; totalCents: number; paymentMethod: PaymentMethod; status: "paid" | "refunded" | "pending"; createdAt: Date | string };
type FinanceSummary = { revenueCents: number; taxCents: number; taxRateBps: number; cogsCents: number; grossProfitCents: number; expensesCents: number; netProfitCents: number; paidOrderCount: number; refundedOrderCount: number; expenses: Array<{ id: number; description: string; amountCents: number; category: string; createdAt: Date | string }> };
type InventorySummary = { productCount: number; inventoryUnits: number; lowStockCount: number; lowStock: Product[] };
type DashboardSummary = { revenueCents: number; orderCount: number; itemsSold: number; averageTicketCents: number; taxRateBps: number; series: Array<{ day: string; revenueCents: number }> };

const navItems = [
  { label: "Dashboard", icon: LayoutDashboard },
  { label: "POS", icon: ShoppingCart },
  { label: "Inventory", icon: Package },
  { label: "Products", icon: Tag },
  { label: "Sales", icon: CreditCard },
  { label: "Customers", icon: Users },
  { label: "Finance", icon: WalletCards },
  { label: "Reports", icon: TrendingUp },
];

const formatCurrency = (value: number) => `$${value.toFixed(2)}`;
const formatCents = (value: number) => formatCurrency(value / 100);
const formatPaymentMethod = (method: PaymentMethod) => method === "mobile_money" ? "Mobile money" : method === "bank_transfer" ? "Bank transfer" : method[0].toUpperCase() + method.slice(1);

function ProductMark({ color }: { color: string }) {
  return (
    <div className="product-mark" style={{ backgroundColor: color }} aria-hidden="true">
      <ShoppingBag size={18} strokeWidth={1.7} />
    </div>
  );
}

function CatalogActions({ activeNav, products }: { activeNav: string; products: Product[] }) {
  const utils = trpc.useUtils();
  const [form, setForm] = useState({ name: "", sku: "", barcode: "", category: "General", price: "", stock: "0", lowStockThreshold: "10" });
  const [selectedProductId, setSelectedProductId] = useState(products[0]?.id ? String(products[0].id) : "");
  const effectiveProductId = selectedProductId || (products[0]?.id ? String(products[0].id) : "");
  const [quantity, setQuantity] = useState("10");
  const [actionMessage, setActionMessage] = useState<string | null>(null);
  const createMutation = trpc.inventory.createProduct.useMutation({ onSuccess: async () => { setForm({ name: "", sku: "", barcode: "", category: "General", price: "", stock: "0", lowStockThreshold: "10" }); setActionMessage("Product created and inventory recorded"); await Promise.all([utils.inventory.products.invalidate(), utils.inventory.summary.invalidate()]); } });
  const stockMutation = trpc.inventory.adjustStock.useMutation({ onSuccess: async () => { setActionMessage("Inventory updated and movement recorded"); await Promise.all([utils.inventory.products.invalidate(), utils.inventory.summary.invalidate()]); } });
  if (activeNav === "Products") return <div className="action-panel"><div><p className="section-kicker">Add to catalog</p><h3>Create a product</h3></div><form className="action-form" onSubmit={(event) => { event.preventDefault(); const priceCents = Math.round(Number(form.price) * 100);
      if (!Number.isFinite(priceCents) || priceCents <= 0) { setActionMessage("Enter a valid selling price"); return; }
      createMutation.mutate({ name: form.name, sku: form.sku, barcode: form.barcode, category: form.category, priceCents, stock: Math.max(0, Math.floor(Number(form.stock) || 0)), lowStockThreshold: Math.max(0, Math.floor(Number(form.lowStockThreshold) || 0)) }); }}><input required placeholder="Product name" value={form.name} onChange={(event) => setForm({ ...form, name: event.target.value })} /><input required placeholder="SKU" value={form.sku} onChange={(event) => setForm({ ...form, sku: event.target.value })} /><input required placeholder="Barcode" value={form.barcode} onChange={(event) => setForm({ ...form, barcode: event.target.value })} /><input required placeholder="Category" value={form.category} onChange={(event) => setForm({ ...form, category: event.target.value })} /><input required type="number" min="0.01" step="0.01" placeholder="Selling price" value={form.price} onChange={(event) => setForm({ ...form, price: event.target.value })} /><input type="number" min="0" placeholder="Opening stock" value={form.stock} onChange={(event) => setForm({ ...form, stock: event.target.value })} /><button type="submit" disabled={createMutation.isPending}>{createMutation.isPending ? "Creating..." : "Create product"}</button></form>{(actionMessage || createMutation.error) && <span className="action-message">{actionMessage ?? createMutation.error?.message}</span>}</div>;
  return <div className="action-panel"><div><p className="section-kicker">Stock control</p><h3>Receive or adjust stock</h3></div><form className="action-form stock-form" onSubmit={(event) => { event.preventDefault(); const quantityDelta = Math.trunc(Number(quantity));
      if (!quantityDelta) { setActionMessage("Enter a non-zero quantity"); return; }
      stockMutation.mutate({ productId: Number(effectiveProductId), quantityDelta, reason: quantityDelta > 0 ? "restock" : "adjustment", reference: quantityDelta > 0 ? "Stock received" : "Stock correction" }); }}><select value={effectiveProductId} onChange={(event) => setSelectedProductId(event.target.value)}>{products.map((product) => <option key={product.id} value={product.id}>{product.name} · {product.stock} in stock</option>)}</select><input type="number" required placeholder="Quantity (+ receive / - adjust)" value={quantity} onChange={(event) => setQuantity(event.target.value)} /><button type="submit" disabled={stockMutation.isPending || !selectedProductId}>{stockMutation.isPending ? "Saving..." : "Save stock movement"}</button></form>{(actionMessage || stockMutation.error) && <span className="action-message">{actionMessage ?? stockMutation.error?.message}</span>}</div>;
}

function RefundButton({ saleId, status }: { saleId: number; status: string }) {
  const utils = trpc.useUtils();
  const refundMutation = trpc.sales.refund.useMutation({ onSuccess: async () => { await Promise.all([utils.sales.recent.invalidate(), utils.inventory.products.invalidate(), utils.inventory.summary.invalidate(), utils.finance.summary.invalidate()]); } });
  if (status === "refunded") return <span className="muted-cell">Refunded</span>;
  return <button className="refund-button" disabled={refundMutation.isPending} onClick={() => { if (window.confirm("Refund this sale and return its items to stock?")) refundMutation.mutate({ saleId }); }}>{refundMutation.isPending ? "Refunding..." : "Refund"}</button>;
}

function CustomerActions() {
  const utils = trpc.useUtils();
  const [name, setName] = useState("");
  const [phone, setPhone] = useState("");
  const mutation = trpc.customers.create.useMutation({ onSuccess: async () => { setName(""); setPhone(""); await utils.customers.list.invalidate(); } });
  return <div className="action-panel"><div><p className="section-kicker">Customer directory</p><h3>Add a customer</h3></div><form className="action-form customer-form" onSubmit={(event) => { event.preventDefault(); mutation.mutate({ name, phone: phone || undefined }); }}><input required placeholder="Customer name" value={name} onChange={(event) => setName(event.target.value)} /><input placeholder="Phone number" value={phone} onChange={(event) => setPhone(event.target.value)} /><button type="submit" disabled={mutation.isPending}>{mutation.isPending ? "Saving..." : "Add customer"}</button></form>{mutation.error && <span className="action-message">{mutation.error.message}</span>}</div>;
}

function FinanceActions({ finance }: { finance?: FinanceSummary }) {
  const utils = trpc.useUtils();
  const [description, setDescription] = useState("");
  const [amount, setAmount] = useState("");
  const [category, setCategory] = useState("General");
  const mutation = trpc.finance.createExpense.useMutation({ onSuccess: async () => { setDescription(""); setAmount(""); await utils.finance.summary.invalidate(); } });
  return <><div className="action-panel"><div><p className="section-kicker">Expense tracking</p><h3>Record a business expense</h3></div><form className="action-form customer-form" onSubmit={(event) => { event.preventDefault(); const amountCents = Math.round(Number(amount) * 100);
      if (!Number.isFinite(amountCents) || amountCents <= 0) return;
      mutation.mutate({ description, category, amountCents }); }}><input required placeholder="Description" value={description} onChange={(event) => setDescription(event.target.value)} /><input required type="number" min="0.01" step="0.01" placeholder="Amount" value={amount} onChange={(event) => setAmount(event.target.value)} /><input placeholder="Category" value={category} onChange={(event) => setCategory(event.target.value)} /><button type="submit" disabled={mutation.isPending}>{mutation.isPending ? "Saving..." : "Record expense"}</button></form>{mutation.error && <span className="action-message">{mutation.error.message}</span>}</div><div className="workspace-cards"><div className="workspace-info-card"><span>Revenue</span><strong>{formatCents(finance?.revenueCents ?? 0)}</strong></div><div className="workspace-info-card"><span>Gross profit</span><strong>{formatCents(finance?.grossProfitCents ?? 0)}</strong></div><div className="workspace-info-card"><span>Net profit</span><strong>{formatCents(finance?.netProfitCents ?? 0)}</strong></div></div></>;
}

function WorkspacePanel({ activeNav, products, summary, sales, finance }: { activeNav: string; products: Product[]; summary?: InventorySummary; sales: Sale[]; finance?: FinanceSummary }) {
  const title = activeNav === "Sales" ? "Sales history" : activeNav === "Inventory" ? "Inventory control" : activeNav === "Products" ? "Product catalog" : activeNav;
  const subtitle = activeNav === "Sales" ? "Review completed orders and payment activity." : activeNav === "Inventory" ? "Monitor stock levels and replenishment priorities." : activeNav === "Products" ? "Manage the items available at the counter." : `Your ${activeNav.toLowerCase()} workspace is ready for the next operational workflow.`;
  if (activeNav === "Customers") return <section className="workspace-page"><div className="workspace-hero"><div><p className="section-kicker">Customer workspace</p><h2>Customer relationships</h2><p>Save customer details once and select them at checkout.</p></div><div className="workspace-stat"><strong>Customer directory</strong><span>available at checkout</span></div></div><CustomerActions /><div className="empty-workspace"><Users size={24} /><strong>Customer profiles are ready to use</strong><span>Create a customer above, then select them in Quick Sale.</span></div></section>;
  if (activeNav === "Finance") return <section className="workspace-page"><div className="workspace-hero"><div><p className="section-kicker">Finance workspace</p><h2>Financial overview</h2><p>Revenue, cost of goods, expenses, and profit from verified records.</p></div><div className="workspace-stat"><strong>{finance ? formatCents(finance.netProfitCents) : "—"}</strong><span>net profit</span></div></div><FinanceActions finance={finance} /></section>;
  if (activeNav === "Reports") return <section className="workspace-page"><div className="workspace-hero"><div><p className="section-kicker">Reports workspace</p><h2>Operational reports</h2><p>Key business indicators calculated from recorded transactions.</p></div><div className="workspace-stat"><strong>{finance ? finance.paidOrderCount : "—"}</strong><span>paid orders</span></div></div><div className="workspace-cards"><div className="workspace-info-card"><span>Revenue</span><strong>{finance ? formatCents(finance.revenueCents) : "—"}</strong></div><div className="workspace-info-card"><span>COGS</span><strong>{finance ? formatCents(finance.cogsCents) : "—"}</strong></div><div className="workspace-info-card"><span>Expenses</span><strong>{finance ? formatCents(finance.expensesCents) : "—"}</strong></div><div className="workspace-info-card"><span>Refunded orders</span><strong>{finance ? finance.refundedOrderCount : "—"}</strong></div><div className="workspace-info-card"><span>Inventory units</span><strong>{summary?.inventoryUnits ?? "—"}</strong></div><div className="workspace-info-card"><span>Low-stock items</span><strong>{summary?.lowStockCount ?? "—"}</strong></div></div></section>;
  return <section className="workspace-page"><div className="workspace-hero"><div><p className="section-kicker">{activeNav} workspace</p><h2>{title}</h2><p>{subtitle}</p></div><div className="workspace-stat"><strong>{activeNav === "Sales" ? sales.length : products.length}</strong><span>{activeNav === "Sales" ? "recent orders" : "active items"}</span></div></div>{(activeNav === "Products" || activeNav === "Inventory") && <CatalogActions activeNav={activeNav} products={products} />}{activeNav === "Sales" ? <div className="workspace-table"><table><thead><tr><th>Order</th><th>Customer</th><th>Payment</th><th>Total</th><th>Status</th><th>Action</th></tr></thead><tbody>{sales.map((sale) => <tr key={sale.id}><td><strong>{sale.orderNumber}</strong></td><td>{sale.customerName}</td><td>{formatPaymentMethod(sale.paymentMethod)}</td><td><strong>{formatCents(sale.totalCents)}</strong></td><td><span className={`status-pill ${sale.status === "refunded" ? "refunded" : "paid"}`}><span />{sale.status}</span></td><td><RefundButton saleId={sale.id} status={sale.status} /></td></tr>)}</tbody></table></div> : <div className="workspace-table"><table><thead><tr><th>Product</th><th>SKU</th><th>Barcode</th><th>Stock</th><th>Price</th><th>Status</th></tr></thead><tbody>{products.map((product) => <tr key={product.id}><td><strong>{product.name}</strong></td><td>{product.sku}</td><td className="muted-cell">{product.barcode}</td><td className={product.stock <= product.lowStockThreshold ? "low-stock-cell" : ""}>{product.stock}</td><td>{formatCents(product.priceCents)}</td><td><span className={`status-pill ${product.stock <= product.lowStockThreshold ? "refunded" : "paid"}`}><span />{product.stock <= product.lowStockThreshold ? "Low stock" : "In stock"}</span></td></tr>)}</tbody></table></div>}</section>;
}

export default function Home() {
  const [activeNav, setActiveNav] = useState("Dashboard");
  const [mobileNavOpen, setMobileNavOpen] = useState(false);
  const [search, setSearch] = useState("");
  const [category, setCategory] = useState("All items");
  const [cart, setCart] = useState<Record<number, number>>({});
  const [notice, setNotice] = useState<string | null>(null);
  const [barcode, setBarcode] = useState("");
  const [scanStatus, setScanStatus] = useState<string | null>(null);
  const [paymentMethod, setPaymentMethod] = useState<PaymentMethod>("cash");
  const [selectedCustomerId, setSelectedCustomerId] = useState<string>("");
  const [receipt, setReceipt] = useState<{
    orderNumber: string;
    totalCents: number;
    taxCents: number;
    paymentMethod: PaymentMethod;
    createdAt: Date;
    customerName: string;
    items: Array<{ name: string; quantity: number; lineTotalCents: number }>;
  } | null>(null);
  const receiptDraftRef = useRef<Array<{ name: string; quantity: number; lineTotalCents: number }> | null>(null);
  const barcodeInputRef = useRef<HTMLInputElement>(null);

  const allProductsQuery = trpc.inventory.products.useQuery({});
  const productsQuery = trpc.inventory.products.useQuery({ search, category });
  const inventorySummaryQuery = trpc.inventory.summary.useQuery();
  const recentSalesQuery = trpc.sales.recent.useQuery({ limit: 5 });
  const customersQuery = trpc.customers.list.useQuery();
  const financeSummaryQuery = trpc.finance.summary.useQuery();
  const dashboardSummaryQuery = trpc.dashboard.summary.useQuery();
  const tenantQuery = trpc.tenant.context.useQuery();
  const { user } = useAuth();
  const utils = trpc.useUtils();
  const checkoutMutation = trpc.sales.checkout.useMutation({
    onSuccess: async (result) => {
      setCart({});
      setReceipt({
        orderNumber: result.orderNumber,
        totalCents: result.totalCents,
        taxCents: result.taxCents,
        paymentMethod: result.paymentMethod,
        createdAt: new Date(),
        customerName: result.customerName,
        items: receiptDraftRef.current ?? [],
      });
      receiptDraftRef.current = null;
      setNotice("Sale completed · inventory updated");
      await Promise.all([
        utils.inventory.products.invalidate(),
        utils.inventory.summary.invalidate(),
        utils.sales.recent.invalidate(),
      ]);
      window.setTimeout(() => setNotice(null), 2200);
    },
    onError: (error) => {
      setNotice(error.message || "Could not complete sale");
      window.setTimeout(() => setNotice(null), 2600);
    },
  });
  const products = (productsQuery.data ?? []) as unknown as Product[];
  const allProducts = (allProductsQuery.data ?? []) as unknown as Product[];
  const categories = ["All items", ...Array.from(new Set(allProducts.map((product) => product.category)))];
  const cartItems = allProducts.filter((product) => (cart[product.id] ?? 0) > 0);
  const subtotal = cartItems.reduce((sum, product) => sum + (product.priceCents / 100) * cart[product.id], 0);
  const itemCount = Object.values(cart).reduce((sum, quantity) => sum + quantity, 0);
  const dashboard = dashboardSummaryQuery.data as DashboardSummary | undefined;
  const taxRateBps = dashboard?.taxRateBps ?? financeSummaryQuery.data?.taxRateBps ?? 800;
  const tax = (subtotal * taxRateBps) / 10_000;
  const total = subtotal + tax;
  const chartMax = Math.max(200_000, ...(dashboard?.series ?? []).map(point => point.revenueCents));
  const chartPoints = (dashboard?.series ?? [])
    .map((point, index) => `${Math.round(index * (396 / 6))},${Math.round(100 - (point.revenueCents / chartMax) * 90)}`)
    .join(" ") || "0,100 396,100";

  const addToCart = (productId: number) => {
    const product = allProducts.find((p) => p.id === productId);
    if (!product) return;
    setCart((current) => {
      const nextQty = (current[productId] ?? 0) + 1;
      if (nextQty > product.stock) {
        setScanStatus(`${product.name} only has ${product.stock} in stock`);
        return current;
      }
      return { ...current, [productId]: nextQty };
    });
    setNotice("Added to current sale");
    window.setTimeout(() => setNotice(null), 1600);
  };

  const changeQuantity = (productId: number, delta: number) => {
    setCart((current) => {
      const next = (current[productId] ?? 0) + delta;
      const copy = { ...current };
      if (next <= 0) delete copy[productId];
      else copy[productId] = next;
      return copy;
    });
  };

  const completeSale = () => {
    if (!cartItems.length) return;
    receiptDraftRef.current = cartItems.map((product) => ({
      name: product.name,
      quantity: cart[product.id],
      lineTotalCents: product.priceCents * cart[product.id],
    }));
    checkoutMutation.mutate({
      items: Object.entries(cart).map(([productId, quantity]) => ({ productId: Number(productId), quantity })),
      customerId: selectedCustomerId ? Number(selectedCustomerId) : undefined,
      paymentMethod,
    });
  };

  const printReceipt = () => window.print();

  const handleBarcodeSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const value = barcode.trim();
    if (!value) return;
    setScanStatus("Looking up barcode…");
    try {
      const product = await utils.inventory.byBarcode.fetch({ barcode: value });
      const currentQty = cart[product.id] ?? 0;
      if (!product.stock || currentQty >= product.stock) throw new Error(`${product.name} is out of stock`);
      addToCart(product.id);
      setScanStatus(`${product.name} added`);
      setBarcode("");
    } catch (error) {
      setScanStatus(error instanceof Error ? error.message : "Barcode not found");
    } finally {
      window.setTimeout(() => barcodeInputRef.current?.focus(), 0);
    }
  };

  const initials = useMemo(() => {
    const name = user?.name || user?.email || "POS";
    return name.split(/\s+/).slice(0, 2).map(part => part[0]?.toUpperCase() ?? "").join("") || "POS";
  }, [user?.name, user?.email]);
  const businessName = tenantQuery.data?.businessName ?? "Your business";
  const roleLabel = tenantQuery.data?.roleKey
    ? tenantQuery.data.roleKey[0].toUpperCase() + tenantQuery.data.roleKey.slice(1)
    : "Team member";
  const todayLabel = new Date().toLocaleDateString(undefined, { weekday: "long", day: "numeric", month: "long", year: "numeric" });

  return (
    <div className="app-shell">
      <aside className={`sidebar ${mobileNavOpen ? "is-open" : ""}`}>
        <div className="brand-lockup">
          <div className="brand-mark"><span /><span /></div>
          <div><strong>inventral</strong><small>POS</small></div>
        </div>
        <div className="store-switcher">
          <div className="store-avatar">{businessName[0]?.toUpperCase() ?? "B"}</div>
          <div><strong>{businessName}</strong><span>{roleLabel} workspace</span></div>
          <ChevronDown size={15} />
        </div>
        <nav className="main-nav" aria-label="Main navigation">
          <p className="nav-eyebrow">Workspace</p>
          {navItems.map((item) => {
            const Icon = item.icon;
            return <button key={item.label} className={`nav-item ${activeNav === item.label ? "active" : ""}`} onClick={() => { setActiveNav(item.label); setMobileNavOpen(false); }}><Icon size={17} /><span>{item.label}</span>{item.label === "POS" && dashboard?.orderCount ? <em>{dashboard.orderCount}</em> : null}{item.label === "Inventory" && inventorySummaryQuery.data?.lowStockCount ? <em>{inventorySummaryQuery.data.lowStockCount}</em> : null}</button>;
          })}
        </nav>
        <div className="sidebar-bottom">
          <button className="nav-item"><CircleHelp size={17} /><span>Help center</span></button>
          <div className="user-card"><div className="user-avatar">{initials}</div><div><strong>{user?.name ?? user?.email ?? "Team member"}</strong><span>{roleLabel}</span></div><Ellipsis size={17} /></div>
        </div>
      </aside>

      <main className="main-content">
        <header className="topbar">
          <button className="mobile-menu" onClick={() => setMobileNavOpen((open) => !open)} aria-label="Open navigation"><Menu size={21} /></button>
          <div className="breadcrumb"><span>{activeNav}</span><span className="breadcrumb-dot">/</span><strong>{activeNav === "Dashboard" ? "Today" : "Workspace"}</strong></div>
          <div className="topbar-actions"><span className="shift-status"><span className="live-dot" /> {todayLabel}</span><button className="icon-button" aria-label="Notifications"><Bell size={18} /><span className="notification-dot" /></button><div className="top-avatar">{initials}</div></div>
        </header>

        <div className="page-wrap">
          {activeNav !== "Dashboard" && activeNav !== "POS" ? <WorkspacePanel activeNav={activeNav} products={allProducts} summary={inventorySummaryQuery.data} sales={((recentSalesQuery.data ?? []) as unknown as Sale[])} finance={financeSummaryQuery.data} /> : <>
          <section className="page-heading"><div><p className="section-kicker">{todayLabel}</p><h1>Keep today moving<span className="lime-dot">.</span></h1><p className="page-subtitle">Here’s the live pulse of {businessName}.</p></div><div className="heading-actions"><Button variant="outline" className="date-button"><span className="calendar-glyph">▦</span> Today <ChevronDown size={15} /></Button><Button className="primary-action" onClick={() => setActiveNav("POS")}><Plus size={16} /> New sale</Button></div></section>

          <section className="metric-grid" aria-label="Key performance indicators">
            <div className="metric-card metric-featured"><div className="metric-top"><span>Today’s revenue</span><span className="metric-icon"><WalletCards size={17} /></span></div><div className="metric-value">{formatCents(dashboard?.revenueCents ?? 0)}</div><div className="metric-foot positive"><ArrowUpRight size={15} /> <span>Recorded today</span></div></div>
            <div className="metric-card"><div className="metric-top"><span>Orders</span><span className="metric-icon"><ShoppingCart size={17} /></span></div><div className="metric-value">{dashboard?.orderCount ?? 0}</div><div className="metric-foot positive"><ArrowUpRight size={15} /> <span>Paid today</span></div></div>
            <div className="metric-card"><div className="metric-top"><span>Average ticket</span><span className="metric-icon"><Tag size={17} /></span></div><div className="metric-value">{formatCents(dashboard?.averageTicketCents ?? 0)}</div><div className="metric-foot"><span>Based on today’s orders</span></div></div>
            <div className="metric-card"><div className="metric-top"><span>Items sold</span><span className="metric-icon"><Package size={17} /></span></div><div className="metric-value">{dashboard?.itemsSold ?? 0}</div><div className="metric-foot positive"><ArrowUpRight size={15} /> <span>Units today</span></div></div>
          </section>

          <section className="dashboard-grid">
            <div className="panel sales-panel"><div className="panel-header"><div><p className="section-kicker">Sales pulse</p><h2>Revenue this week</h2></div><button className="more-button">This week <ChevronDown size={14} /></button></div><div className="chart-summary"><div><strong>{formatCents((dashboard?.series ?? []).reduce((sum, point) => sum + point.revenueCents, 0))}</strong><p>Last 7 days of recorded sales</p></div><div className="chart-legend"><span><i className="legend-current" /> This week</span><span><i className="legend-previous" /> Last week</span></div></div><div className="chart-wrap"><div className="chart-y-labels"><span>{formatCents(chartMax)}</span><span>{formatCents(chartMax * 0.75)}</span><span>{formatCents(chartMax * 0.5)}</span><span>{formatCents(chartMax * 0.25)}</span><span>$0</span></div><div className="chart"><div className="chart-grid-lines"><i /><i /><i /><i /><i /></div><svg viewBox="0 0 396 100" preserveAspectRatio="none" className="line-chart"><defs><linearGradient id="salesFill" x1="0" x2="0" y1="0" y2="1"><stop offset="0%" stopColor="#c8ef64" stopOpacity=".32" /><stop offset="100%" stopColor="#c8ef64" stopOpacity="0" /></linearGradient></defs><polygon points={`0,100 ${chartPoints} 396,100`} fill="url(#salesFill)" /><polyline points={chartPoints} fill="none" stroke="#b4df52" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" /><circle cx="308" cy="18" r="4" fill="#17201c" stroke="#c8ef64" strokeWidth="3" /></svg><div className="chart-x-labels"><span>Mon</span><span>Tue</span><span>Wed</span><span>Thu</span><span>Fri</span><span>Sat</span><span>Sun</span></div></div></div></div>

            <div className="panel attention-panel"><div className="panel-header"><div><p className="section-kicker">Action queue</p><h2>Needs your attention</h2></div><button className="plain-link">View all <ArrowUpRight size={14} /></button></div><div className="attention-list"><div className="attention-item"><div className="attention-icon clay"><Package size={17} /></div><div><strong>{inventorySummaryQuery.data?.lowStockCount ?? "—"} items are low in stock</strong><span>Restock before the weekend rush</span></div><ChevronDown className="attention-chevron" size={16} /></div><div className="attention-item"><div className="attention-icon blue"><CreditCard size={17} /></div><div><strong>Payments stay in one place</strong><span>Checkout records are stored with each sale</span></div><ChevronDown className="attention-chevron" size={16} /></div><div className="attention-item"><div className="attention-icon lime"><Sparkles size={17} /></div><div><strong>Inventory is live</strong><span>{inventorySummaryQuery.data?.inventoryUnits ?? "—"} units across {inventorySummaryQuery.data?.productCount ?? "—"} products</span></div><ChevronDown className="attention-chevron" size={16} /></div></div><div className="attention-footer"><Zap size={15} /> <span>All systems are running normally</span></div></div>
          </section>

          <section className="workspace-grid">
            <div className="panel recent-panel"><div className="panel-header"><div><p className="section-kicker">Live activity</p><h2>Recent sales</h2></div><button className="plain-link">View sales <ArrowUpRight size={14} /></button></div><div className="table-wrap"><table><thead><tr><th>Order</th><th>Customer</th><th>Items</th><th>Total</th><th>Time</th><th>Status</th></tr></thead><tbody>{(((recentSalesQuery.data ?? []) as unknown as Sale[])).map((sale) => <tr key={sale.id}><td><strong>{sale.orderNumber}</strong></td><td>{sale.customerName}</td><td className="muted-cell">Items recorded</td><td><strong>{formatCents(sale.totalCents)}</strong></td><td className="muted-cell">{new Date(sale.createdAt).toLocaleTimeString([], { hour: "numeric", minute: "2-digit" })}</td><td><span className={`status-pill ${sale.status === "refunded" ? "refunded" : "paid"}`}><span />{sale.status}</span></td></tr>)}{!((recentSalesQuery.data ?? []) as unknown as Sale[]).length && <tr><td colSpan={6} className="muted-cell">No sales recorded yet. Complete a quick sale to see it here.</td></tr>}</tbody></table></div></div>

            <div className="panel quick-sale-panel"><div className="panel-header"><div><p className="section-kicker">Counter mode</p><h2>Quick sale</h2></div><span className="shortcut-hint">⌘ K</span></div><form className="barcode-search" onSubmit={handleBarcodeSubmit}><ScanBarcode size={17} /><input ref={barcodeInputRef} value={barcode} onChange={(event) => setBarcode(event.target.value)} placeholder="Scan barcode..." inputMode="numeric" autoComplete="off" autoFocus aria-label="Scan product barcode" /><span>Enter</span></form><div className="scan-helper"><span className="scanner-live-dot" /> Scanner ready · scans add directly to the sale</div>{scanStatus && <div className={`scan-status ${scanStatus.includes("added") ? "success" : scanStatus.includes("Looking") ? "loading" : "error"}`}>{scanStatus}</div>}<div className="sale-search"><Search size={16} /><input value={search} onChange={(event) => setSearch(event.target.value)} placeholder="Find a product by name..." aria-label="Search products by name" /><SlidersHorizontal size={16} /></div><div className="category-row">{categories.map((item) => <button key={item} className={category === item ? "selected" : ""} onClick={() => setCategory(item)}>{item}</button>)}</div><div className="product-grid">{products.slice(0, 4).map((product) => <button className="product-card" key={product.id} onClick={() => addToCart(product.id)} disabled={!product.stock}><ProductMark color={product.color} /><span className="product-info"><strong>{product.name}</strong><small>{product.category} · {product.stock} left</small></span><span className="product-price">{formatCents(product.priceCents)}</span></button>)}</div><div className="cart-drawer"><div className="cart-heading"><strong>Current sale <span>{itemCount} items</span></strong><button onClick={() => setCart({})}>Clear</button></div>{cartItems.length === 0 ? <p className="empty-cart">Add a product above to begin.</p> : cartItems.map((product) => <div className="cart-row" key={product.id}><span>{product.name}</span><div className="quantity-control"><button onClick={() => changeQuantity(product.id, -1)} aria-label={`Remove one ${product.name}`}>−</button><b>{cart[product.id]}</b><button onClick={() => changeQuantity(product.id, 1)} aria-label={`Add one ${product.name}`}>+</button></div><strong>{formatCents(product.priceCents * cart[product.id])}</strong></div>)}<div className="cart-total"><span>Total</span><strong>{formatCurrency(total)}</strong></div><label className="payment-select"><span>Customer</span><select value={selectedCustomerId} onChange={(event) => setSelectedCustomerId(event.target.value)}><option value="">Walk-in customer</option>{(customersQuery.data ?? []).map((customer) => <option key={customer.id} value={customer.id}>{customer.name}{customer.phone ? ` · ${customer.phone}` : ""}</option>)}</select></label><label className="payment-select"><span>Payment method</span><select value={paymentMethod} onChange={(event) => setPaymentMethod(event.target.value as typeof paymentMethod)}><option value="cash">Cash</option><option value="card">Card</option><option value="mobile_money">Mobile money</option><option value="bank_transfer">Bank transfer</option></select></label><Button className="complete-sale" disabled={!cartItems.length || checkoutMutation.isPending} onClick={completeSale}>{checkoutMutation.isPending ? "Saving sale..." : "Complete sale"} <ArrowUpRight size={16} /></Button></div></div>
          </section>
          </>}
        </div>
        {notice && <div className="toast"><span className="toast-check">✓</span>{notice}<button onClick={() => setNotice(null)} aria-label="Dismiss"><X size={14} /></button></div>}
        {receipt && <div className="receipt-backdrop" role="dialog" aria-modal="true" aria-label="Sale receipt"><article className="receipt-card" id="print-receipt"><div className="receipt-actions"><button className="receipt-close" onClick={() => setReceipt(null)} aria-label="Close receipt"><X size={17} /></button></div><div className="receipt-brand"><span className="brand-mark small">{businessName[0]?.toUpperCase() ?? "B"}</span><strong>{businessName}</strong><span>Payment receipt</span></div><div className="receipt-meta"><span>Order <strong>#{receipt.orderNumber}</strong></span><span>{receipt.createdAt.toLocaleString([], { dateStyle: "medium", timeStyle: "short" })}</span><span>{receipt.customerName}</span><span>Paid by <strong>{formatPaymentMethod(receipt.paymentMethod)}</strong></span></div><div className="receipt-items">{receipt.items.map((item, index) => <div className="receipt-item" key={`${item.name}-${index}`}><span>{item.quantity} × {item.name}</span><strong>{formatCents(item.lineTotalCents)}</strong></div>)}</div><div className="receipt-totals"><div><span>Subtotal</span><strong>{formatCents(receipt.totalCents - receipt.taxCents)}</strong></div><div><span>Tax</span><strong>{formatCents(receipt.taxCents)}</strong></div><div className="receipt-grand-total"><span>Total paid</span><strong>{formatCents(receipt.totalCents)}</strong></div></div><p className="receipt-thanks">Thank you for stopping by.</p><button className="print-receipt-button" onClick={printReceipt}><Printer size={16} /> Print receipt</button></article></div>}
      </main>
    </div>
  );
}
