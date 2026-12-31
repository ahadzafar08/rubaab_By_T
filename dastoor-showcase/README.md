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

---

## 1. Getting Started

### Requirements

- Node.js 20 or newer
- A modern web browser
- PowerShell or another compatible terminal

**No third-party JavaScript dependencies or installation steps are required.**

Open-source font assets and their licences are bundled locally.

### Start the Application

From the original repository root, run:

**Step 1: Navigate to the demo directory**

`Set-Location .\website-blueprint\demo`

**Step 2: Start the local server**

`npm start`

**Step 3: Open the application**

Visit:

**http://127.0.0.1:4173**

Keep the terminal running while using the application.

To stop the server, press **Ctrl+C**.

### Alternative Startup

From the demo directory, run:

`node server.mjs`

### Use a Different Port

In PowerShell:

1. Set the port: `$env:PORT = "4174"`
2. Start the server: `node server.mjs`

The application will be available at:

**http://127.0.0.1:4174**

### Important Server Notes

- Do not open `public/index.html` directly.
- Browser ES modules require the local HTTP server.
- The server binds exclusively to `127.0.0.1`.
- Non-local Host headers are rejected.
- Launching with `NODE_ENV=production` is refused.

---

## 2. Features to Explore

### 2.1 Homepage and Featured Looks

Explore the interactive product presentation using:

- Featured-look navigation arrows
- Colour selectors
- Keyboard arrow keys
- Home and End keys
- Horizontal swipe and drag gestures

Move the pointer over the featured scene to explore its depth and lighting effects.

### 2.2 Product Collections

Open the collection page to:

- Search products
- Filter by collection
- Filter by size
- Show in-stock products
- Sort products
- Navigate through paginated results

### 2.3 Product Details

Open an individual product to:

- Inspect garment illustrations
- View product details
- Select a size
- Adjust quantity
- Review the size guide
- Add an optional matching scarf
- Explore related products

### 2.4 Shopping Bag

Add products to the bag and:

- Update quantities
- Remove products
- Review the order quotation
- Refresh the browser to verify persistence

The shopping bag is stored locally in the browser.

### 2.5 Simulated Checkout

Select **Explore demo checkout**.

Test both available outcomes:

1. Declined checkout
2. Successful checkout

The checkout uses fixed fictional address information.

**No payment-card fields or real payment processing are included.**

### 2.6 Admin Preview

Open **Admin preview** to explore:

- Sample inventory
- Product pricing
- Demo orders
- Order fulfilment
- Packing simulation
- Shipping simulation
- Refund simulation

You can also modify sample prices and stock quantities.

> The admin interface is an unauthenticated, browser-local preview. It is not a production administration system.

### 2.7 Forms and Notifications

Test the following:

- Sold-out product notifications
- Newsletter subscription preview
- Contact form preview
- Stock-alert forms

These forms explicitly report that no information is saved or sent.

### 2.8 Reset Demo

Use **Reset demo** to:

- Restore the original twelve sample products
- Reset sample inventory
- Restore original prices
- Clear demo shopping bags
- Clear browser-local demo orders

---

## 3. Application Routes

| Route | Description |
|---|---|
| `/` | Editorial homepage, featured products, collection cards, story, gallery, and FAQ |
| `/collections` | Product catalogue with searching, filtering, sorting, and pagination |
| `/products/terra-set` | Example product detail page with size guide, gallery, quantity, and accessories |
| `/cart` | Persistent demo shopping bag and locally calculated quotation |
| `/checkout` | Simulated checkout with successful and declined outcomes |
| `/admin` | Local inventory, pricing, order, and fulfilment preview |
| `/about` | Brand information |
| `/contact` | Contact information and form preview |
| `/faq` | Frequently asked questions |
| `/shipping` | Sample shipping policy |
| `/returns` | Sample return policy |
| `/privacy` | Sample privacy and data-use information |
| `/terms` | Sample terms and conditions |

---

## 4. Data Storage and Persistence

### 4.1 Browser Storage

The application uses browser `localStorage`.

**Storage key:**

`studio-store-demo-v1`

This historical key is intentionally preserved so the Dastoor rebrand maintains compatibility with existing demo data.

### 4.2 Stored Information

The browser stores:

- Shopping bag contents
- Sample inventory overrides
- Sample pricing overrides
- The most recent 50 demo orders

All commerce data is fictional.

Different browsers, browser profiles, and origins maintain separate storage.

### 4.3 Data Handling

- No application data is written to the server.
- Contact form values are not stored or sent.
- Newsletter form values are not stored or sent.
- Stock-notification values are not stored or sent.
- Fonts and illustrations are loaded locally.
- No external image or font hosts are contacted.
- No analytics, APIs, or payment services are contacted by the running demo.

### 4.4 Inventory and Order Updates

Stock and order updates are saved together in a single `localStorage` write.

The local commerce model also handles repeated order references.

When a checkout is declined:

- The shopping bag remains unchanged.
- Inventory remains unchanged.
- No successful purchase is recorded.

### 4.5 Storage Limitations

**Browser `localStorage` is not a transactional database.**

Although cross-tab changes are refreshed, concurrent purchases across tabs or multiple users are not handled through a production-safe inventory system.

### 4.6 Storage Error Handling

If browser storage fails, the application displays an error rather than reporting a successful operation.

If stored data becomes corrupted:

1. The application displays a warning.
2. An explicit reset option is offered.
3. Existing data is not silently overwritten.

---

## 5. Demo Commerce Settings

| Setting | Demo Value |
|---|---|
| Currency | USD |
| Standard delivery | $8 |
| Free delivery threshold | $150 |
| Delivery at or above $150 | Free |
| Tax | $0 |
| Payment processing | Simulated |
| Order storage | Browser-local |
| Inventory | Fictional sample data |

> These settings are examples for demonstration purposes. They do not represent recommendations or confirmed business requirements.

---

## 6. Project Structure

### Root Files

| File or Directory | Purpose |
|---|---|
| `server.mjs` | Local-only Node.js HTTP server |
| `public/index.html` | Accessible application shell |
| `public/styles.css` | Responsive design and reduced-motion styling |
| `public/fonts/` | Self-hosted WOFF2 fonts and SIL OFL licences |
| `public/app.js` | Navigation, dialogs, forms, carousel, and UI events |
| `test/` | Native Node.js tests |
| `scripts/check.mjs` | Dependency-free JavaScript syntax checking |

### Application Modules

Located in `public/lib/`:

| Module | Responsibility |
|---|---|
| `catalog.js` | Twelve fictional products and catalogue filtering |
| `art.js` | Original SVG garment illustrations |
| `motion.js` | Carousel positioning, pointer effects, and drag feedback |
| `commerce.js` | Cart, quotation, inventory, and order calculations |
| `store.js` | Browser-local persistence, validation, and error handling |
| `views.js` | Storefront, product, checkout, admin, and content views |
| `utils.js` | Escaping, currency formatting, and outline icons |

---

## 7. Testing and Validation

### 7.1 Syntax Validation

Run:

`npm run check`

This performs dependency-free JavaScript syntax checks.

### 7.2 Automated Tests

Run:

`npm test`

The automated tests cover:

- Local commerce calculations
- Cart operations
- Inventory management
- Persistence failures
- View generation
- Output escaping
- HTTP route delivery
- Loopback server boundaries
- Static-file access boundaries

### 7.3 Manual Browser Testing

Automated tests do not replace rendered-browser, keyboard, screen-reader, or responsive visual testing.

Perform the following manual checks.

**Desktop**

- Verify navigation.
- Test featured-look interactions.
- Test product cards.
- Open and close dialogs.
- Complete both simulated checkout outcomes.

**Mobile**

Test at:

- 390px viewport width
- 320px viewport width

Verify:

- Responsive layouts
- Navigation accessibility
- Product grid behaviour
- Forms and dialogs
- Horizontal swipe interactions
- Vertical scrolling

**Accessibility**

- Navigate using Tab.
- Open and close dialogs with Escape.
- Test keyboard-based carousel controls.
- Enable reduced-motion preferences.
- Verify focus indicators.
- Review screen-reader behaviour.

---

## 8. Architecture and Technology Choices

### 8.1 Current Demo Technology

The runnable demo uses:

- Native JavaScript
- HTML
- CSS
- SVG
- Node.js standard library
- Browser `localStorage`

There are no third-party JavaScript dependencies.

### 8.2 Why the Demo Does Not Use Next.js

The original production implementation plan targets:

- Next.js
- TypeScript
- PostgreSQL

However, package-registry access failed in the implementation environment.

The project owner explicitly approved a dependency-free alternative.

This allows the demo to:

- Run without installing packages
- Work without creating external accounts
- Operate without external APIs
- Remain self-contained within `website-blueprint`

**This is an approved prototype implementation, not a change to the planned production architecture.**

### 8.3 Repository Scope

The owner also explicitly approved creating the demo directory inside the current repository.

The demo does not involve:

- Java API modules
- Maven configuration
- Existing API agents
- DynamoDB schemas

---

## 9. Branding and Visual Identity

### 9.1 Brand Name

**Dastoor by TK**

The brand identity uses:

- **Dastoor:** Dominant display wordmark
- **by TK:** Smaller supporting signature

The shared brand values are maintained in:

`public/lib/catalog.js`

The identity appears throughout:

- Header
- Footer
- Page titles
- About page
- Contact page
- Favicon
- Startup message

### 9.2 Wordmark Typography

| Element | Typeface |
|---|---|
| Dastoor | Viaoda Libre |
| by TK | Instrument Sans |

The main wordmark scales up to **82px on desktop** while remaining prominent on smaller screens.

### 9.3 Wordmark Interactions

Hover and keyboard-focus effects include:

- Burgundy colour transitions
- Soft halo effects
- Slightly lifted lettering
- Expanding signature rules

Reduced-motion preferences suppress movement while preserving functional visual feedback.

---

## 10. Navigation Design

### 10.1 Desktop Navigation

Desktop navigation scales from **18px to 22px**.

Interactive effects include:

- Tinted backgrounds
- Animated underlines
- Revealing descriptive captions
- Sliding arrows
- Active-section highlighting

Current sections remain highlighted when filters or browser history change.

### 10.2 Responsive Navigation

The header switches to its larger, descriptive menu at **1240px** to accommodate the oversized brand identity.

Touch users can access menu descriptions without hover.

### 10.3 Navigation Accessibility

- Navigation items remain standard links.
- Keyboard focus receives equivalent visual treatment.
- Dialog controls expose their expanded state.
- Reduced-motion preferences suppress unnecessary movement.

---

## 11. Garment Presentation and Interactions

### 11.1 Featured-Look Carousel

The homepage hero maintains four illustrated looks in one persistent scene.

Rather than replacing the artwork after every selection, the application animates each look between:

- Front positions
- Side positions
- Background positions

Transitions adjust:

- Depth
- Position
- Scale
- Opacity

### 11.2 Pointer-Based Effects

Pointer movement introduces restrained:

- Camera tilt
- Lighting movement
- Depth effects

Dragging provides bounded visual feedback before the carousel snaps to the selected look.

### 11.3 Synchronized Product Information

When a featured look changes, the following update together:

- Product price
- Product links
- Carousel counter
- Accessible labels
- Colour-selector states

### 11.4 Garment Illustrations

The original SVG illustrations include:

- Woven fabric texture
- Directional shading
- Fabric-fold highlights
- Fine embroidered details

These are original illustrations, not product photographs.

---

## 12. Collection and Product Hover Effects

### 12.1 Collection Cards

Collection cards immediately below the promise strip feature:

- 20% artwork zoom
- Pointer-following spotlight
- One-pass sheen animation
- Deeper shadows
- Raised captions
- Burgundy highlights

### 12.2 Product Cards

Product cards include:

- 14% artwork zoom
- Enhanced quick-add feedback
- Stronger interactive emphasis

The outer link targets remain stationary while the artwork moves.

### 12.3 Motion Performance

The application avoids:

- Automatic carousel timers
- Continuous idle animations

Pointer-related work is coalesced into animation frames.

Pending motion work is cancelled during:

- Navigation
- Dialog interactions
- Browser blur
- Motion-preference changes

### 12.4 Touch and Reduced Motion

Touch users can:

- Swipe between looks
- Use colour selectors
- Scroll vertically
- Pinch to zoom

Reduced-motion mode removes:

- Parallax
- Zoom animations
- Shimmer effects
- Entrance animations

Slide selection, keyboard focus, and colour feedback remain functional.

---

## 13. Colour Theme

The interface follows the visual palette of the reference storefront's public stylesheet, checked on **2026-12-29**.

The earlier green-and-cream interface was replaced while retaining the original colours of the illustrated garments.

### 13.1 Design Tokens

| CSS Token | Hex Colour | Usage |
|---|---|---|
| `--paper` | `#ffffff` | Main page and dialog backgrounds |
| `--ink` | `#161413` | Main text, announcement strip, primary buttons, favicon |
| `--mist` | `#f5f3ef` | Quiet sections, footer, cart summary, admin panels |
| `--rani` | `#7a1c2e` | Burgundy emphasis, hover states, bag counter, focus rings |
| `--soft` | `#5f5a56` | Supporting text |
| `--stage-bg` | `#f1ece6` | Editorial and collection backgrounds |

### 13.2 Additional Colour Behaviour

- Newsletter sections use a pale burgundy wash.
- Selected states use complementary burgundy tones.
- Hero backgrounds retain product-specific colours.
- Illustrated garments preserve their original colour palettes.

Colour, contrast, and sizing are centrally controlled in:

`public/styles.css`

---

## 14. Typography

The demo uses two locally hosted open-source font families.

### 14.1 Font Families

| Font | Weight | Primary Usage |
|---|---|---|
| Viaoda Libre | Regular 400 | Display headings, wordmarks, product names, collection titles, editorial captions, mobile navigation |
| Instrument Sans | Variable 400–700 | Body text, navigation, buttons, forms, prices, labels, tables, admin metrics |

### 14.2 Font Licences

Bundled licence files:

- `public/fonts/Viaoda-Libre-OFL.txt`
- `public/fonts/Instrument-Sans-OFL.txt`

### 14.3 Font Sources

The Latin WOFF2 assets were retrieved from the official Google Fonts CSS API on **2026-12-29**.

Versions:

- Viaoda Libre v20
- Instrument Sans v4

Copyright and licence texts are supplied from the corresponding Google Fonts repository directories.

### 14.4 Typography Tokens

The CSS typography system uses:

- `--disp` for display typography
- `--body` for interface and body typography

Fonts are preloaded from the local server and use `font-display: swap` with system fallbacks.

Unsupported characters fall back to the system font stack.

Viaoda Libre is used only in its regular face without requesting synthetic bold or italic styles.

### 14.5 Typography Scale

| Element | Size |
|---|---|
| Desktop hero headings | Up to 108px |
| Section headings | Up to 76px |
| Product names | Up to 28px |
| Body text | Approximately 17px |
| Primary controls | 16px |
| Small interface text | Minimum approximately 12px |
| Desktop wordmark | Up to 82px |

Sizes assume the browser's default root font size.

### 14.6 Mobile Typography

Mobile-specific styles:

- Maintain readable text
- Allow section headings to stack above links
- Keep forms within available width
- Prevent dialogs from exceeding the viewport
- Preserve spacing around decorative display lettering

---

## 15. Assets and Content Ownership

All visual and written content was created for this demo, including:

- Garment illustrations
- Icons
- Interface copy
- Brand styling

No reference-store assets were copied or hotlinked.

The running demo uses locally bundled assets rather than external image or font hosts.

---

## 16. Known Limitations

This project is intended for local demonstration only.

### 16.1 Commerce Limitations

The demo does not provide:

- Real payment processing
- Production checkout
- Customer accounts
- Server-side inventory
- Transactional order storage
- Real shipment creation
- Email notifications
- Production tax calculations

### 16.2 Administration Limitations

The admin preview does not include authentication or authorization.

Browser users can control:

- Sample prices
- Sample inventory
- Demo orders
- Local validation inputs

The interface must not be used to process actual commerce or store personal information.

### 16.3 Persistence Limitations

Browser `localStorage` does not provide:

- Production-grade transactions
- Reliable multi-user inventory synchronization
- Secure server-authoritative data
- Cross-device order persistence
- Production access controls

---

## 17. Production Development Requirements

Before a real launch, follow the parent blueprint and implement the necessary production architecture.

### 17.1 Backend and Database

- Server-authoritative pricing
- Server-authoritative inventory
- Database transactions
- Reliable order persistence

### 17.2 Security and Authentication

- Approved administrator authentication
- Authorization controls
- Order access restrictions
- Secure customer data handling

### 17.3 Payments

- Hosted payment sessions
- Signed payment webhooks
- Server-side payment verification
- Reliable order-state synchronization

### 17.4 Business Integrations

- Email integrations
- Background workers
- Real fulfilment workflows
- Production content

### 17.5 Deployment and Acceptance

- Production deployment configuration
- Security validation
- Accessibility testing
- Responsive browser testing
- Operational acceptance gates

---

## 18. Final Project Status

| Area | Status |
|---|---|
| Local development server | Implemented |
| Responsive storefront | Implemented |
| Product catalogue | Implemented |
| Product detail pages | Implemented |
| Interactive carousel | Implemented |
| Browser-local shopping bag | Implemented |
| Checkout simulation | Implemented |
| Admin preview | Implemented |
| Local persistence | Implemented |
| Automated tests | Included |
| Real payment integration | Not implemented |
| Production database | Not implemented |
| Customer authentication | Not implemented |
| Authenticated admin | Not implemented |
| Email integration | Not implemented |
| Production deployment | Not implemented |

### Project Summary

**Dastoor by TK** is a self-contained, responsive fashion-store prototype featuring an editorial storefront, interactive garment presentations, catalogue browsing, product details, browser-local shopping functionality, simulated checkout, and an administration preview.

The application is designed to run locally without third-party JavaScript dependencies.

It provides a foundation for visual review, interaction testing, and future implementation of the production architecture described in the parent blueprint.

**Project type:** Local storefront prototype  
**Brand:** Dastoor by TK  
**Runtime:** Node.js 20+  
**Frontend:** HTML, CSS, JavaScript, SVG  
**Storage:** Browser `localStorage`  
**Production readiness:** Demo only