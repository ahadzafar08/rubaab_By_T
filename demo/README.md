# Dastoor by TK
## Runnable Local Demo

An original, responsive fashion-store prototype inspired by the visual direction established in the parent blueprint.

Everything required to run the demo is included in this directory.

> **Important:** This is a storefront prototype using browser-local simulation, not the production store described in the blueprint.
>
> No real payments, customer accounts, databases, emails, shipments, or authenticated administrator services are connected.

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