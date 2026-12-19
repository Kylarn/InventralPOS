# InventralPOS Architecture

## Product architecture

InventralPOS is a React/Express/tRPC/Drizzle web application backed by the managed MySQL database. The first milestone is a client-led operations dashboard with realistic local sample state for the visible workspace; domain procedures and persistent tables can be added incrementally without changing the shell.

- `client/src/pages/` owns route-level screens.
- `client/src/components/` owns reusable primitives and layout pieces.
- `client/src/modules/` is reserved for domain-specific dashboard, POS, inventory, products, sales, customers, finance, and reports features.
- `server/routers.ts` is the tRPC boundary for authenticated domain operations.
- `drizzle/schema.ts` owns relational persistence models.

The POS and inventory persistence layer uses additive Drizzle migrations for `products`, `inventoryMovements`, `sales`, and `saleItems`. Public read procedures power the live catalog, inventory summary, and recent-sales view; the protected `sales.checkout` procedure performs sale creation, line-item writes, stock decrement, and sale movement logging in one database transaction.

Quick Sale uses a scanner-first keyboard-wedge flow: the focused barcode field accepts USB/Bluetooth scanner input, submits on Enter, performs an exact `inventory.byBarcode` lookup, and adds the matching product to the cart. Manual name search remains available below it as a fallback.

## Design movement

**Quiet industrial control room** — a warm, editorial operations UI with dark ink, parchment surfaces, and lime signal accents. Alternatives considered: cool blue enterprise console (0.06), playful retail dashboard (0.04), monochrome finance ledger (0.03). Chosen for clarity under daily operational pressure.

## Core principles

1. **Scan before you click:** hierarchy, totals, and status are visible at a glance.
2. **Operational warmth:** the system feels precise without feeling sterile.
3. **One primary action per surface:** checkout, restock, and review states stay obvious.
4. **Dense but breathable:** compact data tables pair with generous section rhythm.

## Color philosophy

Ink (#17201c) gives the workspace authority; bone (#f7f6f1) reduces visual fatigue; signal lime (#c8ef64) is reserved for positive movement and primary actions; clay (#d9785b) marks attention without alarmist red. Muted sage-gray text supports long shifts and keeps the hierarchy calm.

## Layout paradigm

A pinned left rail establishes orientation while the main area uses offset editorial sections rather than a centered card grid. The dashboard leads with a wide revenue pulse, then splits into an action queue and a contextual quick-sale panel.

## Signature elements

- A small lime “live” pulse next to the wordmark.
- Oversized tabular numerals for business metrics.
- Compact status chips with sentence-case operational language.

## Interaction and animation

Interactions are immediate and low-drama: hover states lift controls by one pixel, selected navigation uses a lime inset bar, and data blocks fade up with short staggered timing. Avoid looping motion except the small live pulse.

## Typography system

Use the system sans stack for dependable legibility, with tight tracking and weight contrast. Metric numerals use `font-variant-numeric: tabular-nums`; labels are compact uppercase with generous tracking.

## Brand essence

**InventralPOS is the calm operating layer for small retail teams that need to move stock and sales forward without getting lost in software.** Personality: grounded, alert, practical.

## Brand voice

Headlines are direct and situational. CTAs describe the next useful action. Examples: “Keep today moving.” and “Review the items that need a decision.”

## Wordmark and logo

The mark is a rounded square containing two offset vertical bars, suggesting shelf rows and a checkout scan. The wordmark pairs a heavy “inventral” with a lighter “POS” treatment.

## Signature brand color

Signal lime (#c8ef64), used sparingly so it remains unmistakably actionable.
