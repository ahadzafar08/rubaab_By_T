# Custom Online Store - Implementation Plan

**Prepared:** 2026-12-28  
**Companion documents:** [Business inputs and usage](README.md), [acceptance criteria](ACCEPTANCE_CRITERIA.md), [builder agent](website-builder.agent.md).

## 1. Objective and scope

Build a production-capable, single-business online store with an expressive, image-led storefront, a database-backed catalogue, an owner-operated admin dashboard, and hosted payment checkout.

This document specifies the full future implementation in a separate website repository. The owner separately authorized the dependency-free sample in `website-blueprint\demo`; see `demo\README.md` for its narrower scope. That local sample is not the production implementation and does not authorize changes to the Java API.

### Complete v1

| Area | Required capability |
|---|---|
| Storefront | Responsive homepage, original animated product showcase, collection navigation, catalogue search/filter/sort/pagination, product detail pages, related products, and persistent cart. |
| Products | Variants such as size/colour, variant-level prices and stock, image galleries, size guides, optional accessory products, and sold-out states. |
| Checkout | Guest checkout, approved destination/shipping selection, authoritative totals, stock reservations, selected provider's hosted checkout, signed payment webhooks, and private order confirmation/status access. |
| Administration | Approved-admin login; product, collection, image, inventory, order, refund, fulfilment, homepage, policy, and store-setting management. |
| Customer support | Contact form, FAQ, shipping/returns pages, transactional emails, and optional configured WhatsApp/social links. |
| Subscriptions | Explicit newsletter consent, verified email signup, unsubscribe, and variant-specific back-in-stock notifications. |
| Operations | Durable event processing, reconciliation, monitoring, backups, migrations, deployment instructions, and a store-owner runbook. |

Customer accounts are not required for v1: guest checkout with private order links is sufficient. Do not display account, wishlist, discount, or review controls that have no working implementation.

Defer multi-vendor features, multi-currency pricing, loyalty programmes, customer reviews, automated return labels, subscriptions/recurring billing, complex promotion engines, and mobile apps. Manual bank transfer, cash on delivery, and delayed-settlement payment methods are also deferred unless explicitly added with their own stock/payment rules.

## 2. Reference and evidence

The reference is inspiration, not a template to download or a requirement to duplicate another brand.

| Public source | Relevant observation |
|---|---|
| [Homepage](https://www.akbyamnakhan.com/) | Image-led merchandising, rotating cut-out product presentation, collection shortcuts, best sellers, size-based browsing, product-detail close-ups, brand story, and FAQs. |
| [Catalogue](https://www.akbyamnakhan.com/collections/all) | Product grids, prices, availability labels, sorting, and additional result pages. |
| [Product example](https://www.akbyamnakhan.com/products/love-bug) | Gallery/zoom controls, size selection/chart, matching-accessory option, quantity, purchase controls, support information, and related products. |
| [Shipping policy](https://www.akbyamnakhan.com/pages/shipping-delivery) | Delivery and payment information must be clear and consistent with storefront messaging. |

The earlier review fetched public HTML, CSS, and JavaScript. Theme metadata identified Shopify/Ella, with custom assets implementing much of the presentation. Browser rendering was unavailable, and checkout/admin behaviour was not verified. Do not describe unobserved backend behaviour or exact visual fidelity as established fact.

The new store does not depend on Shopify, Ella, the reference site's APIs, or its CDN assets. Do not scrape its catalogue or hotlink its images.

## 3. Default architecture

Use a modular application, not microservices. Keep the frontend, server-side commerce services, and admin in one codebase with a separately invoked durable job processor.

| Concern | Default |
|---|---|
| Runtime | A supported Node.js LTS version compatible with the selected framework release. |
| Application | Next.js App Router and strict TypeScript. |
| Styling | Tailwind CSS, CSS custom properties, and reusable accessible components. |
| Database | PostgreSQL with Prisma migrations and typed data access. |
| Validation | Shared Zod schemas at server boundaries; client validation is only a usability aid. |
| Admin authentication | A maintained authentication library such as Auth.js, an approved OIDC identity provider, and server-side sessions. No custom password or cryptography implementation. |
| Media | S3-compatible object storage in connected environments; a documented local-only media adapter for development. |
| Payments | One provider selected for the business's country/currency, using its official SDK and hosted checkout. |
| Email | One configured transactional email provider, integrated through a durable database outbox. |
| Background work | A database-backed worker invoked by the selected host's supported scheduler/worker mechanism. |
| Quality tools | ESLint, TypeScript, Vitest, Testing Library, Playwright, and automated accessibility checks. |
| Hosting | A supported Next.js host, managed PostgreSQL, object storage, HTTPS, and a real scheduler/worker arrangement. |

Verify current official compatibility and provider documentation at implementation time. Pin actual package versions and commit the generated lockfile only when the owner requests a commit. Do not guess future version numbers or silently switch frameworks to avoid a failure.

Do not install Docker-dependent test tooling. Use an isolated local/test PostgreSQL database or a dedicated managed test database, never production.

### Suggested application boundaries

```text
src\app\(storefront)       Public pages and loading/error states
src\app\admin              Authenticated management screens
src\app\api                Thin route handlers and provider webhooks
src\components            Shared UI and storefront components
src\server\catalog        Products, collections, search, publishing
src\server\cart           Anonymous carts and quotations
src\server\checkout       Orders, payment attempts, reservations
src\server\inventory      Stock adjustments and allocation
src\server\admin          Authorization and audit operations
src\server\jobs           Durable event/outbox processing and reconciliation
src\server\integrations   Small boundaries around selected external services
src\lib                   Shared types, validation, formatting, configuration
prisma                    Schema, migrations, and synthetic development seed
tests                     Unit, database-integration, and browser scenarios
public                    Original static brand assets and demo graphics
```

Database clients, secret configuration, and provider SDKs must remain server-only. Route handlers and server actions call shared business services; they must not duplicate stock or pricing logic.

## 4. Visual and interaction specification

### Design system

Use the reference-inspired palette selected for the demo: white `#ffffff`, near-black text `#161413`, warm-grey surfaces `#f5f3ef`, burgundy accents `#7a1c2e`, supporting text `#5f5a56`, and warm-neutral staging `#f1ece6`. Keep original product photography/illustration colours separate from these shared UI tokens. The owner can rebrand before launch.

Use Viaoda Libre for display headings and product names, and Instrument Sans for body text and UI. Follow the enlarged demo hierarchy: 17px-equivalent body copy, small UI text no smaller than 12px-equivalent, and responsive display headings rather than shrinking mobile labels. Use an 8-pixel spacing scale, consistent image ratios, generous whitespace, and rounded primary actions. Self-host the openly licensed fonts with their licences; do not copy font files from the reference site.

Support widths from 320 pixels upward. Design reference views are 390-pixel mobile, 768-pixel tablet, and 1440-pixel desktop. Product grids should move from two to three to four columns when space permits; use one column if necessary at high zoom or unusually narrow layouts.

### Homepage, in order

1. Announcement strip backed by approved store settings, not hardcoded delivery promises.
2. Sticky header with logo, collection navigation, search, and an accurate cart count; accessible mobile menu.
3. Original rotating/3D-style product hero using owned cut-out images, a visible product name/price, and a direct shopping link.
4. Collection shortcuts for new products, best sellers, and owner-selected campaigns.
5. Featured product grid with optional size/availability filtering and working quick-add controls.
6. Craftsmanship/detail imagery or product-benefit content relevant to the owner's actual products.
7. Optional original short-video/social gallery; do not require third-party embeds for initial page rendering.
8. Brand story and an optional featured secondary collection or accessory.
9. FAQ, support links, newsletter signup, and footer with current policies.

All homepage sections must be editable or disableable through structured admin settings. Do not ship dead sections filled with fabricated testimonials or unsupported claims.

### Product hero behaviour

Implement the effect with CSS transforms and small, typed browser code before considering a heavy animation/3D dependency. This is a 3D-style presentation, not a requirement for WebGL.

Show useful first-slide content before JavaScript loads. Provide previous/next controls, touch/drag interaction where appropriate, and keyboard access. Keep autoplay off by default; if enabled later, supply a persistent pause control.

Respect `prefers-reduced-motion`, pause work when hidden or offscreen, cancel animation frames/listeners on teardown, and avoid loading every high-resolution slide at startup. Reduced-motion and no-JavaScript users must still reach featured products.

### Catalogue and product detail

Collection/search pages need URL-addressable filters, deterministic sorting, pagination, no-results guidance, and clear sold-out states. Do not fetch the entire catalogue into the browser to simulate filtering.

Product pages need responsive galleries, keyboard-accessible zoom, variant selection, a size guide when relevant, quantity controls, clear stock state, product/care details, consistent delivery/returns information, and related products.

An optional matching accessory is a real variant with its own price and inventory. Add it as an explicit cart line; never implement it as an unvalidated client-supplied price adjustment.

Cart drawers and mobile sticky purchase controls must not hide content, trap keyboard users, or obscure validation messages. Use proper dialog focus management, Escape handling, and focus restoration.

### Required interface states

Every data-dependent screen must define loading, empty, validation-error, service-error, unavailable/sold-out, and successful states where applicable. No button may display a success message before the corresponding server operation succeeds.

## 5. Pages and functional surfaces

Paths below are web routes, not filesystem paths.

| Surface | Routes and behaviour |
|---|---|
| Discovery | `/`, `/collections`, `/collections/[slug]`, `/search`; only published catalogue data is public. |
| Product | `/products/[slug]`; absent/archived products return a useful 404 rather than a broken page. |
| Cart and checkout | `/cart`, `/checkout`, `/checkout/result`; the website collects approved shipping details and redirects payment entry to the provider. |
| Order access | `/order-status`; require an authorized session or scoped, expiring private access token, not an order number alone. |
| Information | `/about`, `/contact`, `/faq`, `/shipping`, `/returns`, `/privacy`, `/terms`. |
| Subscriptions | Email verification and unsubscribe routes with scoped tokens and idempotent handling. |
| Admin | `/admin/login`, `/admin`, and product, collection, inventory, order, content, settings, and subscriber management screens. |
| Server endpoints | Cart mutations, checkout creation, provider webhook, contact/subscription submission, authorized media uploads, and authenticated worker invocation. |

Use semantic metadata, canonical URLs, sitemap generation, crawlable product/collection pages, and accurate product structured data. Do not index admin, checkout, carts, private orders, or preview environments. Never invent review ratings for structured data.

## 6. Data model and invariants

The implementation must create migrations, indexes, foreign keys, uniqueness constraints, and appropriate check constraints. The following are conceptual entities, not permission to omit database enforcement.

| Entity | Required information and constraints |
|---|---|
| Product | Unique slug, title, sanitized description, publish/archive state, option definitions, SEO content, and timestamps. |
| ProductVariant | Product reference, unique SKU and per-product option combination, price in integer minor units, currency, optional compare-at price, and active state. |
| ProductMedia | Product/variant reference, storage key, dimensions, alternative text, display order, and verified media type. |
| Collection / membership | Unique slug, title, description, image, publication state, and ordered product membership. |
| InventoryBalance | One row per variant; nonnegative `onHand` and `reserved`, with `reserved <= onHand`. Available stock is `onHand - reserved`. |
| InventoryAdjustment | Variant, signed adjustment, reason, administrator/system actor, and unique operation reference for replay protection. |
| Cart / CartItem | Opaque anonymous access token stored as a hash, revision, expiry, variant IDs, and positive bounded quantities. |
| Order / OrderItem | Unique display order number; customer/shipping snapshots; immutable item, option, price, currency, tax, shipping, and total snapshots. |
| PaymentAttempt | Order, checkout idempotency key and request fingerprint, provider session/payment references, amount, currency, and lifecycle state. |
| StockReservation / lines | Order/payment-attempt linkage, reserved variants/quantities, compatible expiry, and `ACTIVE`, `CONSUMED`, or `RELEASED` state. |
| Refund | Order/payment reference, amount, reason, provider reference, idempotency key, and provider-confirmed status. |
| WebhookEvent | Unique `(provider, eventId)`, minimal required event data, receipt time, processing state, attempts, and retry/error information. |
| OutboxMessage | Kind, scoped payload, unique business-event key, retry schedule, processing lease, and delivery state. |
| AdminUser / sessions | Approved OIDC issuer/subject identity, active state, server-side session records, and authentication-library-required tables. |
| AdminAuditEvent | Actor, action, target, time, and safe change summary; avoid copying unnecessary personal data into audit logs. |
| ContentPage / HomeSection | Slugs/section types, validated content, ordering, publish state, and edit history. No arbitrary executable HTML or JavaScript. |
| StoreSettings / ShippingRule | Public branding/contact settings, approved destinations/rates/thresholds, tax configuration, and operational settings. |
| Subscriber / StockAlert | Verified email, explicit purpose/consent, selected variant where relevant, verification/unsubscribe token hashes, and active state. |
| ContactMessage | Validated enquiry, receipt time, processing state, and support-delivery reference. |

Store money as integer minor units and use the selected currency's actual exponent; do not assume every currency has two decimal places. Use explicit rounding rules and safe numeric serialization. Never use floating-point arithmetic for final monetary decisions.

Distinguish included tax from tax added to the total. Do not add tax twice or silently substitute zero when configuration is missing. Only the owner-approved selling region and tax approach are in v1.

Keep payment, fulfilment, and reservation states separate. A shipped order can be partially refunded; a cancelled payment attempt is not proof that a different attempt never succeeded.

Archive referenced products/variants instead of deleting order history. Historical receipts must not change when product names, prices, addresses in customer profiles, or store settings change.

## 7. Commerce workflows

### 7.1 Catalogue and cart

Public queries return published products and active variants only. Use parameterized database access, bounded queries, validated filters, and stable pagination.

Use a persistent server-backed anonymous cart accessed through a secure cookie. The client supplies variant IDs and quantities, never trusted prices, discounts, stock levels, or tax values. Browsing or adding to a cart does not reserve inventory.

Recalculate cart quotations on the server. Explain price or availability changes and require confirmation of the updated quote before checkout. Reject unsupported quantities or destinations explicitly rather than silently changing the purchase.

### 7.2 Checkout creation

1. Validate the cart, customer email, shipping address/method, currency, and approved tax rules on the server. Protect mutations with same-origin/CSRF controls and durable rate limiting.
2. Recompute the total from current authoritative data. Bind the checkout request to the cart revision, quotation, and an idempotency key.
3. In one short database transaction, lock/update affected inventory rows deterministically, reserve all required quantities, create the pending order and immutable lines, and create the payment attempt. If any line is unavailable, roll back the whole reservation.
4. After committing the transaction, create the hosted payment session using the provider's idempotency support and the pre-created order/attempt identifiers. Do not hold database locks during external HTTP calls.
5. Persist the provider reference and redirect to its checkout. Repeating the same key and request returns the same attempt; reusing a key with different input is an explicit conflict.
6. On a definitive provider rejection, release the reservation transactionally. A timeout is an unknown outcome: reconcile/retry with the same provider idempotency key before deciding whether to release stock or create another session.

The application collects the shipping destination before pricing. Do not let a hosted-checkout address change bypass the shipping/tax quotation. If the selected provider requires editable shipping, implement and verify authoritative recalculation before enabling that behaviour.

Prevent multiple payable attempts for the same order from causing duplicate capture. Do not create a replacement payable session while an earlier session's outcome is unknown.

### 7.3 Payment confirmation

The browser return URL is not proof of payment. It reads the server's order state using authorized access and shows pending, confirmed, failed, or review-required status.

Verify webhook signatures and replay/timestamp requirements using the provider's official mechanism and raw request body. Validate the provider account/environment, order/attempt association, amount, currency, and the actual paid/captured state.

Persist the event durably before acknowledging it. Use a unique provider/event key and retryable processing. If durable receipt fails, return a retryable failure; do not acknowledge and lose the event.

Handle events arriving before the checkout-creation response is persisted by reconciling the pre-created attempt and provider metadata. Do not discard a valid early event as an unknown order.

In one database transaction, apply a permitted state transition, consume the active reservation, decrement both `onHand` and `reserved`, and enqueue the appropriate confirmation email. Repeated events must not decrement stock, create a second order, or enqueue the same business notification again.

Out-of-order failure events must not downgrade confirmed payment. Reconcile authoritative provider state when event ordering is ambiguous, including refunds received before older payment events.

### 7.4 Expiry, cancellation, and reconciliation

Choose reservation/session expiry compatible with the selected provider's rules, rather than inventing a timer unrelated to its checkout lifetime.

An expiry worker must reconcile payment state and confirm that the provider session cannot still complete before releasing stock. A missing webhook alone is not evidence of failure. Coordinate expiry and payment transitions through transactional state checks.

Periodically reconcile stalled attempts, durable events, and expiring reservations. Expose unresolved cases in admin and alert the operator.

If a confirmed late payment arrives after release, attempt allocation atomically. If stock is no longer available, retain the financial truth, mark the order for review, notify the operator, and avoid negative stock or a normal fulfilment-confirmed email. Use an owner-approved refund/resolution policy; never hide this as a successful fulfilment.

### 7.5 Fulfilment and refunds

Admin can review orders, mark approved fulfilment transitions, and record a carrier/tracking reference. Stock already consumed by payment must not be decremented again when an order ships.

Refund requests call the provider with a stable idempotency key. Reflect confirmed provider results, support full/partial refunds within the captured amount, and audit the actor/reason. A failed or uncertain provider call must not display a completed refund.

Refunding money does not automatically put a physical item back in stock. Record returned/restocked inventory through a separate, auditable, idempotent adjustment.

## 8. Admin, content, and support

Use invite/pre-provisioned administrator identities only. Do not make the first visitor an admin, trust an email address without verified identity, ship default credentials, or offer public admin registration.

Authorize every admin page load, server action, upload, export, and API mutation on the server. UI visibility is not authorization. Deactivating an administrator must revoke or invalidate their sessions. Use identity-provider MFA for production administrators.

Product publishing must validate required content, usable images, unique options/SKUs, and prices. Prevent stock adjustments below currently reserved quantities. Show validation conflicts instead of overwriting newer edits silently.

Uploads must use authorized, scoped object-storage operations with size/type/dimension limits and actual image validation. Restrict user-uploaded media to approved raster formats, normalize/re-encode it, and strip unnecessary metadata. Never accept arbitrary server-side URL fetches or executable uploads.

Store policy and homepage content in validated structures. Any rendered rich text must use an established sanitizer. Protect CSV exports against formula injection and exclude data the operator does not need.

Contact and subscription forms require server validation, spam controls, and persistent receipt before success. Verify subscription email ownership, store separate marketing consent, and support idempotent unsubscribe. Do not treat an order email address as newsletter consent.

Send confirmations, shipping updates, and stock alerts through the durable outbox. Use provider idempotency where supported, retry transient failures, and surface exhausted retries. Do not claim exactly-once email delivery when the provider cannot guarantee it.

Social/WhatsApp links appear only when real owner-supplied destinations exist. Optional third-party media must respect the approved privacy/consent policy.

## 9. Implementation phases and dependencies

Each phase is complete only when its deliverables work and its relevant acceptance criteria have evidence.

| Phase | Prerequisites | Deliverables and exit gate |
|---|---|---|
| 0. Confirm destination and decisions | None | Confirm a separate website repository, inspect existing files, read this package, record owner decisions and demo/launch blockers. No overwrite of unrelated work. |
| 1. Foundation | Phase 0 | Scaffold the pinned stack; strict configuration validation; database schema/migrations; synthetic seed; scripts for dev/build/lint/typecheck/tests; environment template without secrets. Clean setup is reproducible. |
| 2. Visual storefront | Phase 1 | Design tokens, navigation, responsive homepage, original product hero, catalogue/product/cart shells, loading/error/empty states, original demo media. Keyboard and reduced-motion paths work. |
| 3. Real catalogue and cart | Phases 1-2 | Database-backed products/collections/search, validated filters, variants/add-ons, persistent server cart, approved quotation/shipping model. No hardcoded production catalogue remains. |
| 4. Admin and media | Phases 1 and 3 | Approved-identity authentication, server authorization, catalogue/media/inventory management, structured content/settings, audit trail, and operator validation feedback. |
| 5. Sandbox commerce | Phases 3-4; provider and business checkout inputs | Real sandbox sessions, transactional reservations, signed durable webhooks, private order access, expiry/reconciliation, fulfilment and refunds. Payment/inventory failure scenarios pass. |
| 6. Support and communication | Phases 4-5; configured email service | Contact, subscriber verification/unsubscribe, stock alerts, transactional emails, scheduled worker execution, and visible retry/error handling. |
| 7. Quality and operational readiness | Phases 2-6 | Browser flows, database concurrency tests, accessibility, performance, metadata, privacy safeguards, logging/alerts, backups/restore procedure, and runbook. |
| 8. Staging and approved launch | Phase 7; owner/provider readiness | Connected staging, provider test scenarios, production build/deploy instructions, approved content/assets/settings, and explicit deployment authorization. |

Independent work may continue when external credentials block a phase, but the blocked phase must stay incomplete. A fixture-only or simulated payment flow does not satisfy Phase 5.

## 10. Deployment and operations

Provide an environment template with placeholder names only. Keep real secrets in ignored local environment files or the host's secret manager. Validate required secrets and mode at startup; never expose database, admin, or provider credentials through public browser configuration.

Use separate development, test, staging, and production databases, credentials, storage prefixes, and payment modes. Tests, migrations, seeds, and cleanup must refuse a production target unless an explicitly approved production operation is intended.

Keep the deployment environment and payment mode separate from Node's `NODE_ENV`. Staging must be able to run an optimized production build with sandbox credentials. Live production must reject demo/sandbox payment configuration, while staging must reject live payment credentials.

Migrations are reviewed, repeatable, and backed up before production execution. Development seeding must be rerunnable and must not overwrite operator-created data or run automatically in production.

Configure real worker scheduling for webhook processing, outbox delivery, reservation reconciliation, and stock notifications. Process jobs with leases/retry limits so parallel invocations do not apply business effects twice. Do not rely on an in-process timer or a background promise surviving a serverless request.

Authenticate internal job endpoints. Rate limiting must work across application instances, not only in one process's memory.

Use structured logs with correlation IDs and safe internal identifiers. Do not log payment details, secrets, full addresses, private order tokens, or unnecessary personal data. Public errors must be useful without disclosing internals.

Monitor failed checkout creation, unmatched payments, expiring reservations, webhook/outbox backlogs, storage/email failures, and worker inactivity. Define operator recovery procedures and ownership for each alert.

Set appropriate security headers, secure cookie attributes, HTTPS, and a content security policy compatible with the selected integrations. Do not fix an integration by broadly disabling browser protections.

Provide backups, a documented restore exercise against a non-production environment, rollback steps, and a data-retention/deletion process approved for the business's jurisdiction.

## 11. Deliverables in the generated website repository

The future implementation must include application source, reusable UI, database schema and migrations, synthetic seeds, a pinned dependency lockfile, environment template, automated tests, and selected-host deployment configuration/instructions.

Its root README must explain local setup, actual scripts, required services, admin provisioning, test-mode payments, and limitations. A runbook must explain product publishing, inventory adjustment, fulfilment, refunds, content editing, worker retries, backups, recovery, and secret rotation.

Provide a route inventory and an acceptance report tied to [ACCEPTANCE_CRITERIA.md](ACCEPTANCE_CRITERIA.md), identifying actual pass/fail/blocked results and supporting evidence.

The final handoff must distinguish what is implemented, what was executed successfully, what needs owner action, and whether the current state is a prototype, functional local store, sandbox-complete store, or approved production launch.
