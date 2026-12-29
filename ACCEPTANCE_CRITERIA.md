# Custom Online Store - Acceptance Criteria

**Prepared:** 2026-12-28  
**Scope:** Complete v1 defined in [IMPLEMENTATION_PLAN.md](IMPLEMENTATION_PLAN.md).  
**Business decisions and completion labels:** [README.md](README.md).

These criteria apply to the full production-intended v1, not the separately authorized browser-local sample in `demo`. They are requirements, not claims that the sample satisfies them. See `demo\README.md` for the sample's scope, native checks, and limitations.

## 1. Evidence rules

Record each applicable criterion as `PASS`, `FAIL`, or `BLOCKED`. Include the actual command or manual scenario, environment, result, and evidence location. Record `NOT_APPLICABLE` only for an explicitly owner-approved scope exclusion.

Use an isolated, non-production dataset. Record the source revision or worktree identifier, runtime/browser versions, relevant service modes, and seed configuration so results can be reproduced. Redact secrets and personal data.

Do not turn a failure into a pass by deleting the scenario, disabling authorization, swallowing an error, or replacing a live integration with a mock.

If a browser or external service is unavailable, report the affected checks as blocked. Do not bypass organizational restrictions or present source inspection as a rendered visual review.

## 2. Foundation and reproducibility

| ID | Requirement |
|---|---|
| F01 | Production application files exist only in the approved separate website project. The owner-authorized local sample is confined to `website-blueprint\demo`; the original Java API remains untouched. |
| F02 | A fresh checkout can install locked dependencies, apply migrations, seed a non-production database, and start using the documented commands. |
| F03 | Lint, strict type-check, unit tests, database-integration tests, browser tests, and production build have actual results. No production completion claim with a failing required command. |
| F04 | Missing or invalid production configuration fails explicitly. Deployment environment is distinct from `NODE_ENV`: optimized staging builds use sandbox services, staging rejects live payment credentials, and live production rejects demo/sandbox payment configuration. |
| F05 | Seeds are repeatable, synthetic, and protected against production execution; tests and cleanup cannot target production accidentally. |
| F06 | Every promised route, navigation item, form, and button has a working destination/action, including loading, empty, error, and unavailable states. |

## 3. Storefront and content

| ID | Requirement |
|---|---|
| S01 | Homepage includes configured merchandising, an original interactive hero, collection shortcuts, featured products, brand content, support, and policies. No copied reference assets or fabricated social proof. |
| S02 | Hero supports keyboard and touch use, visible navigation, reduced motion, and useful first-slide content before JavaScript. Autoplay is off by default. |
| S03 | Published catalogue data comes from the database. Draft/archived records are excluded from public pages and public APIs. |
| S04 | Search, filters, sorting, and pagination compose correctly, survive reload through the URL, and show a useful empty state. |
| S05 | Selecting a variant updates its price, availability, applicable media, and purchase state. A required option cannot be omitted. |
| S06 | Size guides, galleries, zoom, details, related products, and optional accessories work on mobile and keyboard-only paths. |
| S07 | Add-ons have real SKU/price/stock records; cart and checkout totals include them correctly. |
| S08 | Cart survives refresh and navigation. Add, remove, update, and empty-cart actions persist and return errors honestly. |
| S09 | Price/stock changes between browsing and checkout are explained and confirmed, not silently accepted at an unexpected total. |
| S10 | Shipping offers, prices, tax descriptions, return terms, and support details agree across product pages, cart, checkout, FAQs, and policy pages. |
| S11 | Contact and subscription forms persist valid submissions, reject invalid input, throttle abuse, and do not show success when storage fails. |
| S12 | Newsletter/stock-alert consent, ownership verification, unsubscribe, and disabled notification states work. Ordering does not silently subscribe a customer. |
| S13 | Metadata, canonical URLs, sitemap, and product structured data reflect real published content. Private/admin/staging pages are not indexable. |

## 4. Payment, order, and inventory correctness

Run these against the database and selected provider's test environment where relevant, not just mocked UI callbacks.

| ID | Scenario and required result |
|---|---|
| C01 | Change client-submitted prices, currency, totals, shipping, or quantities: server rejects invalid input or recomputes an explicitly confirmed authoritative quote. |
| C02 | Repeat the same checkout key and request: one logical attempt/session/order reservation. Reuse the key with different input: explicit conflict. |
| C03 | Two shoppers attempt the final item concurrently: at most one allocation succeeds; stock never becomes negative. |
| C04 | One line of a multi-item order is unavailable: the entire reservation transaction rolls back, including accessories. |
| C05 | Provider session creation times out after possible creation: reconciliation with the same key avoids a second payable session and premature stock release. |
| C06 | Valid payment completes: the matching order is confirmed, the reservation is consumed, stock changes exactly once, and one business confirmation is enqueued. |
| C07 | Duplicate/concurrent webhook delivery: no duplicate order transition, stock change, refund, or outbox business event. |
| C08 | Invalid signature, wrong environment/account, mismatched amount/currency, or wrong order association: no unauthorized commerce state change and a visible operational error. |
| C09 | Valid webhook arrives before checkout-creation response persistence: it is durably retained and reconciled with the correct pre-created attempt. |
| C10 | Failure/expiry events arrive after payment, or a refund arrives before an older payment event: no invalid downgrade or false reconfirmation. |
| C11 | Webhook receipt/processing hits a database failure: provider retry or durable worker retry recovers without partial stock/order commits or lost acknowledged events. |
| C12 | Browser visits/edits the success URL without paying: order remains unpaid; frontend parameters cannot mark it paid. |
| C13 | Payment return precedes webhook: show a truthful pending state and update from the authorized server order state. |
| C14 | Session expiry races with payment: reconcile provider state and apply one valid reservation transition; never release a known paid allocation. |
| C15 | Abandoned session is confirmed non-payable: reservation is released once and available stock is restored. |
| C16 | Late confirmed payment after release with no stock: financial state is preserved, review is visible, stock remains valid, and ordinary fulfilment confirmation is withheld. |
| C17 | Another visitor guesses an order number or tampers with a private token: no access to the order or personal details. Expired links are rejected safely. |
| C18 | Full/partial refund, retry, provider rejection, and uncertain timeout: financial status reflects confirmed provider results, never exceeds the captured amount, and does not auto-restock. |
| C19 | Shipping/fulfilment transition and duplicate restock request: no second sale-stock decrement; one auditable restock adjustment when explicitly approved. |
| C20 | Tax-inclusive/exclusive and rounding cases for the selected currency: displayed totals, order snapshots, and provider amounts match exactly. |
| C21 | Product or setting changes after purchase: historical order lines and monetary/address snapshots remain unchanged. |

## 5. Administration and security

| ID | Requirement |
|---|---|
| A01 | Only provisioned, verified administrator identities can log in. No default account, public admin signup, or first-user-admin shortcut. |
| A02 | Anonymous and unapproved requests to every admin API/server action/upload/export are denied even when bypassing the UI. |
| A03 | Deactivated administrators lose access; production uses approved MFA and secure session/cookie settings. |
| A04 | Product, collection, media, inventory, content, settings, order, and refund changes persist, validate input, and record safe audit information. |
| A05 | Concurrent edits and stock reductions below reservations produce explicit conflicts rather than silent corruption. |
| A06 | Uploads enforce authorization, size/type/dimension/content validation, and scoped storage keys. Unsafe/executable uploads and arbitrary remote fetches are rejected. |
| A07 | Rich content and exports are safely rendered/escaped. Same-origin/CSRF protections apply to authenticated mutations; webhook authentication uses the provider signature instead. |
| A08 | Tokens, credentials, database access, full customer details, and payment secrets do not leak into client bundles, public errors, analytics, or logs. |
| A09 | Rate limiting works across instances. Scheduler endpoints require authentication; parallel workers cannot repeat business effects. |
| A10 | Only approved card/payment providers handle payment entry; the application never receives or stores raw card numbers or CVV. |

## 6. Accessibility and responsive behaviour

Evaluate homepage, collection, product, cart, checkout entry/result, contact, and representative admin forms.

| ID | Requirement |
|---|---|
| U01 | No unintended body-level horizontal scrolling at widths 320, 390, 768, and 1440 pixels; content remains usable at 200% zoom. |
| U02 | Complete purchase-entry and admin-edit paths work with keyboard only. Focus is visible, ordering is logical, and dialogs restore focus. |
| U03 | Inputs have programmatic labels and associated errors. Cart changes and checkout status updates are announced without excessive interruption. |
| U04 | Text contrast meets WCAG 2.2 AA; meaningful images have alternative text; decorative images do not create screen-reader noise. |
| U05 | Important interactive targets aim for at least 44 by 44 CSS pixels, with usable spacing on touch devices. |
| U06 | Reduced-motion mode removes unnecessary movement. No essential content depends solely on animation, hover, colour, or drag gestures. |
| U07 | Automated accessibility checks report no serious/critical violations, supplemented by manual keyboard and screen-reader smoke checks. |
| U08 | Original-build screenshots at the reference widths demonstrate the agreed layout. A text/HTML fetch alone does not pass visual acceptance. |

## 7. Performance targets

Measure the production build, not the development server. Record the dataset, host, browser/Lighthouse version, network preset, cache state, and median of three cold-load runs for homepage, a collection, and a product page.

| Metric | Pre-launch target |
|---|---|
| Mobile Lighthouse performance | At least 90 using a recorded mobile simulated-throttling configuration. |
| Lighthouse accessibility and SEO | At least 95 for each; scores do not replace the functional/manual criteria. |
| Largest Contentful Paint | At most 2.5 seconds under the recorded lab setup. |
| Cumulative Layout Shift | At most 0.1. |
| Total Blocking Time | At most 200 milliseconds in the recorded lab runs. |
| Initial first-party JavaScript | At most 250 KiB compressed per public entry route; document framework/shared chunks included. |
| Initial image transfer | At most 750 KiB for above-the-fold mobile imagery; load later galleries/hero slides on demand. |

Use responsive image sizes, modern formats, explicit dimensions, selective preloading, and server-rendered catalogue content. Payment widgets and social/video embeds must not inflate every initial storefront page.

Post-launch, collect privacy-appropriate real-user metrics where approved. Target 75th-percentile INP at most 200 milliseconds, LCP at most 2.5 seconds, and CLS at most 0.1. Real-user INP is not a pre-launch result and must not be inferred from Lighthouse or Total Blocking Time.

## 8. Operations and launch gates

| ID | Requirement |
|---|---|
| O01 | Real scheduler/worker execution processes events and emails, reconciles reservations, retries transient failures, and exposes exhausted retries. |
| O02 | Connected staging demonstrates payment success/failure/cancellation/refund, private receipts, email delivery, stock alerts, and an admin fulfilment flow. |
| O03 | Monitoring detects stalled payments, inventory review cases, failed jobs, worker inactivity, and service outages; the runbook names recovery actions. |
| O04 | Backup and non-production restore are demonstrated; migration, rollback, and secret-rotation procedures are documented. |
| O05 | Real branding/products/media are approved, licences are recorded, demo banners/data are removed appropriately, and no placeholder legal/contact content remains. |
| O06 | Owner approves countries, currency, shipping, tax treatment, policies, retention, admin identity, selected provider, and production account readiness. |
| O07 | Domain, HTTPS, canonical URLs, live webhook endpoint, email-domain authentication, secrets, and environment isolation are configured correctly. |
| O08 | Live deployment, paid infrastructure changes, and any live payment/refund test have explicit owner authorization. Sandbox access is not permission to charge real money. |
| O09 | Owner can publish a product, adjust stock, fulfil an order, handle a refund, and change content using the admin/runbook without editing source code. |

## 9. Definition of done

**Sandbox-complete v1** requires all applicable pre-launch foundation, storefront, commerce, admin, accessibility, performance, and staging/operations criteria to pass. Production-only gates can remain explicitly blocked on owner action; they cannot be hidden.

**Production launch** additionally requires owner-approved real content/services, all production launch gates, and explicit deployment authorization. Post-launch field metrics remain reported as unmeasured until sufficient real-user evidence exists.

The final evidence report must list remaining failures/blockers and the honest completion label from [README.md](README.md). A successful build, attractive homepage, or mocked checkout alone is not completion.
