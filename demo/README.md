# Dastoor by TK - Runnable Local Demo

An original, responsive fashion-store sample inspired by the visual direction in the parent blueprint. Everything required to run it is in this directory.

**This is a local development store with a real Node/SQLite backend and protected administrator access.** Products, inventory, carts, and demo orders persist on the server. Payments, email, and shipments remain simulated/unconnected; this is not the production store described by the blueprint.

## Start

Requires Node.js 22.13 or newer with native `node:sqlite` (verified on Node 26). There are **no third-party JavaScript dependencies and no install step**. The open-source font assets and their licences are bundled locally.

From the original repository root, run:

```powershell
Set-Location .\website-blueprint\demo
npm start
```

Open **http://127.0.0.1:4173** in a modern browser. Keep that terminal running; press Ctrl+C to stop.

To create or reset the administrator account, run `npm run admin:setup` in another terminal in this directory. Follow its private credential prompts, then open `/admin`. There is no default account/password and no public registration. Account setup can be done before or after starting the server.

See [BACKEND.md](BACKEND.md) for the API contract, persistence, authentication, and remaining production work.

Alternatively, run `node server.mjs` from this directory. To choose another port in PowerShell:

```powershell
$env:PORT = "4174"
node server.mjs
```

Do not open `index.html` directly: browser ES modules need the local HTTP server. The server binds only to `127.0.0.1`, refuses non-local Host headers, and refuses a `NODE_ENV=production` launch.

## What to try

1. Use the featured-look arrows, colour selectors, keyboard arrows/Home/End, or a horizontal swipe/drag on the homepage. Move the pointer over the scene to explore its depth and lighting.
2. Open the collection; search, filter sizes/collections/in-stock items, sort, and paginate.
3. Open a product, inspect its illustration/detail view, choose a size, and optionally add a matching scarf.
4. Update the bag, refresh the page, and confirm the bag persists.
5. Choose **Explore demo checkout**. Try a declined result, then a successful result. The address is fixed fictional data; there are no card fields.
6. Sign in through **Admin preview**. View the order, simulate packing/shipping/refunding, or change shared prices and stock. Sign out to confirm administrative controls are protected.
7. Try a sold-out product and its notification preview. Newsletter, contact, and stock-alert forms explicitly report that nothing is saved or sent.
8. Use **My demo orders** in the footer to revisit receipts and refresh fulfilment status. Open a second browser/profile to see that carts/orders are isolated but product inventory is shared.
9. Only an authenticated administrator can use **Reset demo**. After confirmation it clears shared carts/orders and restores seeded prices/stock for every visitor, while retaining the administrator account.

## Screens and routes

| Route | Purpose |
|---|---|
| `/` | Editorial homepage, rotating product presentation, collection cards, featured grid, story, detail gallery, FAQ. |
| `/collections` | Search, collection/size/availability filters, sorting, and pagination. |
| `/products/terra-set` | Example product with size guide, gallery, quantity, accessory, and related pieces. |
| `/cart` | Persistent sample bag and authoritative-to-the-local-demo quotation. |
| `/checkout` | Server-validated successful/declined checkout simulation and session-scoped receipts. |
| `/checkout?history=1` | Recent orders available to the current session and refreshed order status. |
| `/admin` | Sign-in and protected inventory, prices, orders, and fulfilment management. |
| `/about`, `/contact`, `/faq` | Working informational and form-preview screens. |
| `/shipping`, `/returns`, `/privacy`, `/terms` | Clearly labelled sample policies and data-use explanations. |

## Where the data lives

The running server stores data in `data\dastoor.sqlite`, which is ignored by Git and cannot be served as a public asset. An HttpOnly session cookie associates a visitor with their cart/orders. Inventory and prices are shared. Administrators can view all recent orders; visitors see only their own. The UI returns the most recent 50 applicable orders without deleting older database records.

Legacy data under `studio-store-demo-v1` is left untouched but is no longer the live source of truth. It is not automatically imported into the database. The old `store.js` module is retained only as the legacy implementation; the application uses `api-store.js`.

Checkout uses a SQLite transaction for inventory, order, cart, and idempotency changes. The server recomputes prices, checks stock and the displayed total, and generates receipt IDs/timestamps. Invalid or declined requests do not create orders or consume stock. Refund simulation does not automatically restock physical items.

Contact/newsletter/notification forms remain explicit previews: their values are neither stored nor sent. Fonts and illustrations are local; the only API calls are to this local backend. Network/server failures produce visible errors, not a fallback to fabricated successful state.

Sample currency is USD. Demo delivery is $8 below $150 and free from $150; demo tax is $0. These are example settings, not advice about the real business.

## Project layout

```text
server.mjs                  Local-only Node HTTP server and API integration
backend                    SQLite persistence, authenticated APIs, administrator CLI
data                       Private runtime SQLite data (ignored by Git)
public\index.html           Accessible application shell
public\styles.css           Original responsive design and reduced-motion styles
public\fonts                Self-hosted WOFF2 fonts and their SIL OFL licences
public\app.js               Navigation, dialogs, forms, carousel, and UI events
public\lib\catalog.js       Twelve fictional products and catalogue filtering
public\lib\art.js           Original SVG garment illustrations
public\lib\motion.js        Bounded carousel positions, pointer poses, and drag feedback
public\lib\commerce.js      Pure cart, quotation, inventory, and order model
public\lib\api-store.js     Server-backed state, authentication calls, and request feedback
public\lib\store.js         Legacy browser-local implementation; no longer used by the app
public\lib\views.js         Storefront, product, checkout, admin, and content views
public\lib\utils.js         Escaping, currency formatting, and original outline icons
test                       Native Node unit, view-generation, persistence, HTTP tests
scripts\check.mjs           Dependency-free JavaScript syntax checking
```

## Checks

```powershell
npm run check
npm test
```

The tests cover the local commerce model, persistence failures, view generation, escaping, route delivery, and loopback/static-file boundaries. They do **not** replace rendered-browser, keyboard, screen-reader, or responsive visual review.

For a manual smoke check, use desktop and 390-pixel/320-pixel mobile viewports, navigate with Tab, open/close dialogs with Escape, and enable reduced-motion preferences. Complete both simulated checkout outcomes.

## Why this is not Next.js

The original implementation plan still targets Next.js/TypeScript/PostgreSQL for the complete store. Package-registry access failed in this environment. The owner explicitly approved a dependency-free demo instead, with everything contained in `website-blueprint`.

This sample uses native browser JavaScript, CSS, SVG, and Node's standard library so it can run immediately without downloading packages or creating accounts. It is not a silent change to the production architecture.

The owner also explicitly approved this demo directory inside the current repository. No Java API module, Maven file, existing API agent, or DynamoDB schema is involved.

## Assets and limitations

All garment illustrations, icons, copy, and brand styling in this sample were created for the demo. No reference-store assets were copied or hotlinked.

### Brand and navigation

The owner-supplied brand is **Dastoor by TK**. **Dastoor** is the dominant Viaoda Libre wordmark; **by TK** is its smaller Instrument Sans signature. Brand values are shared through `public\lib\catalog.js`. The header, footer, page titles, about/contact copy, favicon, and startup message use the new identity.

The wordmark scales up to 82px on desktop and stays prominent on smaller screens. Its hover/focus treatment uses a burgundy colour shift, soft halo, lifted lettering, and expanding signature rules. Desktop navigation scales from 18px to 22px and combines a tinted background, animated underline, revealing captions, and sliding arrows. Current sections remain highlighted, including when filters or browser history change.

The header switches to its larger, descriptive menu at 1240px to leave room for the oversized identity. Touch users do not need hover to see the menu descriptions. All links remain ordinary navigation links; keyboard focus gets the same visual treatment, the dialog controls expose their expanded state, and reduced-motion preferences suppress movement.

### Garment presentation and hover effects

The hero keeps all four illustrated looks in a persistent scene rather than replacing its artwork on every selection. Eased depth, position, scale, and opacity transitions move them between front, side, and back positions. Pointer movement adds a restrained camera tilt and light movement; dragging gives bounded feedback before snapping to the next look. Prices, links, counters, accessible labels, and colour-selector states update together.

The original illustrations include woven texture, directional fabric shading, fold highlights, and finer embroidered trim. These are still original SVG illustrations, not photographs.

The collection cards immediately below the promise strip zoom their artwork by 20% on hover/focus, with a pointer-following spotlight, a one-pass sheen, deeper shadows, raised captions, and burgundy highlights. Product cards also have a stronger 14% zoom and enhanced quick-add feedback. The outer link targets remain stationary while their artwork moves.

There is no automatic slide timer or continuous idle animation. Pointer work is coalesced to animation frames and cancelled on navigation, dialogs, blur, and motion-preference changes. Touch users can swipe or use the selectors; vertical scrolling and pinch zoom remain available. Reduced-motion mode removes parallax, zoom, shimmer, and the entrance effect while keeping slide selection and focus/colour feedback functional.

### Colour theme

The UI palette follows the reference storefront's public stylesheet, checked on 2026-12-29. This replaces the sample's earlier green-and-cream interface while preserving the original colours of the illustrated garments.

| Token | Colour | Role |
|---|---|---|
| `--paper` | `#ffffff` | Main page and dialog backgrounds. |
| `--ink` | `#161413` | Main text, announcement strip, primary buttons, and favicon. |
| `--mist` | `#f5f3ef` | Quiet section backgrounds, footer, cart summary, and admin panels. |
| `--rani` | `#7a1c2e` | Burgundy emphasis, hover states, bag counter, focus rings, and progress indicators. |
| `--soft` | `#5f5a56` | Supporting text. |
| `--stage-bg` | `#f1ece6` | Warm-neutral editorial and collection backdrops. |

The newsletter and selected states use a complementary pale burgundy wash. Product-specific hero backgrounds remain colourful, as they do on the reference site. Colours, contrast, and sizing are controlled in `public\styles.css`, not separately hardcoded across page templates.

### Typography

| Font | Usage | Bundled licence |
|---|---|---|
| Viaoda Libre, regular 400 | Display headings, wordmarks, product names, collection titles, editorial captions, and large mobile navigation. | `public\fonts\Viaoda-Libre-OFL.txt` |
| Instrument Sans, variable 400-700 | Body copy, navigation, labels, buttons, forms, prices, tables, and admin metrics. | `public\fonts\Instrument-Sans-OFL.txt` |

The Latin WOFF2 assets come from the official [Google Fonts CSS API](https://fonts.googleapis.com/css2?family=Instrument+Sans:wght@400..700&family=Viaoda+Libre&display=swap), retrieved on 2026-12-29: Viaoda Libre v20 and Instrument Sans v4. Copyright and licence texts are supplied from the [Viaoda Libre](https://github.com/google/fonts/blob/main/ofl/viaodalibre/OFL.txt) and [Instrument Sans](https://github.com/google/fonts/blob/main/ofl/instrumentsans/OFL.txt) directories of the Google Fonts repository.

The `--disp` and `--body` CSS tokens control font placement. Fonts are preloaded from the local server and use `font-display: swap` with system fallbacks; unsupported characters also fall back to the system stack. Viaoda Libre has only a regular face, so display text does not request synthetic bold or italic. Heading tracking and line heights leave space for its decorative letterforms; compact UI copy and numeric data stay in Instrument Sans.

The enlarged scale uses 17px-equivalent body copy, 16px primary controls, and a 12px-equivalent minimum for small UI text at the browser's default root size. Desktop hero headings grow to 108px, section headings to 76px, and product names to 28px. Mobile overrides retain readable type, let section headings stack above their links, and keep forms and dialogs within their available width.

The administrator API now enforces authentication and the server owns prices, stock, and order state. This is nevertheless a local development implementation: payment outcomes are simulated, customer delivery data is fictional, and it must not process actual commerce or store real customer information.

Before a real launch, follow the parent blueprint: production database/hosting and identity configuration, hosted payment sessions and signed webhooks, durable email/worker integrations, approved real content/policies, operational monitoring/backups, and deployment/acceptance gates remain required.
