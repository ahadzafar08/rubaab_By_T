https://unsplash.com/photos/a-woman-standing-next-to-a-white-vase-PntZ9zMuJsw
https://unsplash.com/photos/a-woman-standing-next-to-a-vase-with-a-plant-in-it-UGhnx05eLpk

https://unsplash.com/photos/a-woman-wearing-a-pink-and-blue-top-ib83S1ABGnw
https://unsplash.com/photos/a-woman-wearing-a-pink-and-blue-dress-ha8mLAeu1YQ

https://unsplash.com/photos/a-woman-standing-in-front-of-a-white-vase-vmnlyvbvYW8
https://unsplash.com/photos/a-woman-in-a-blue-and-red-dress-xuG7tw-HBqo

https://unsplash.com/photos/a-woman-standing-in-front-of-a-vase-QDUtMeuA4nc

https://unsplash.com/photos/a-woman-standing-in-front-of-a-vase-39OlD-YjadI

https://images.unsplash.com/photo-1669201161579-6beed04541d9?q=80&w=735&auto=format&fit=crop&ixlib=rb-4.1.0&ixid=NHwxMjA3fDA%3D


# Dastoor Local Backend

This is the implemented local development backend, not a production payment system.

## Runtime and setup

Use Node.js 22.13+ with native SQLite support. No package installation, external account, or Docker is required.

```powershell
Set-Location .\website-blueprint\demo
npm run admin:setup
npm start
```

Provision administrator credentials through the CLI, not through chat or a public signup page. Open `http://127.0.0.1:4173/admin` to sign in. The server must remain loopback-only.

The CLI prompts for a username, a hidden password, and hidden confirmation. Passwords must contain 12-1024 characters. For private automation, both `DASTOOR_ADMIN_USERNAME` and `DASTOOR_ADMIN_PASSWORD` may be supplied through the process environment; never commit them or include them in command examples/logs. Provisioning is visible to an already running server. Resetting an account's credentials revokes its existing admin privileges.

The CLI server persists its database at `data\dastoor.sqlite`. Runtime data is ignored by Git and denied by the static-file server. Tests use memory or temporary databases, not this runtime store. The server factory defaults to an in-memory database for isolation; the executable server explicitly selects persistent storage.

## APIs used by the storefront

All responses are JSON. Successful state responses contain:

```text
{
  state: { version: 1, cart: [...], orders: [...], overrides: {...} },
  admin: { authenticated: boolean, configured: boolean, username?: string },
  result?: order
}
```

| Method / route | Access and behaviour |
|---|---|
| `GET /api/state` | Creates/loads the visitor session. Returns current catalogue overrides, its cart, and permitted recent orders. |
| `POST /api/actions` | Body: `{ action, requestId, expectedTotalMinor? }`. The request ID is a UUID, scoped to the session and request content. |
| `POST /api/admin/login` | Body: `{ username, password }`. Verifies a provisioned account and rotates the session token. |
| `POST /api/admin/logout` | JSON body `{}`. Removes administrator privileges while preserving visitor cart ownership. |
| `POST /api/reset` | Admin-only, JSON body `{}`. Destructively resets shared sample commerce data, not administrator credentials. |

Mutation requests require an exact matching `Origin` and JSON content type. Browser `fetch` sends the session cookie automatically; credentials are not read by frontend JavaScript. Non-browser clients must supply matching origin/cookie headers deliberately.

Errors use `{ error: "message" }` with an appropriate HTTP status, including validation, authentication, authorization, conflict, body-limit, and rate-limit failures. The UI shows the error and never pretends a rejected write succeeded.

### Action types

| Action | Access | Required fields |
|---|---|---|
| `cart/add`, `cart/set` | Visitor | `productId`, `size`, integer `quantity` |
| `cart/add-many` | Visitor | `items`, each containing the fields above; one atomic batch |
| `cart/remove` | Visitor | `productId`, `size` |
| `orders/place` | Visitor | `outcome` (`approved` or `declined`), plus top-level `expectedTotalMinor` |
| `catalog/update` | Admin | `productId`, integer `priceMinor`, size-to-stock map |
| `orders/fulfill` | Admin | Order `id`, permitted next `status` |
| `orders/refund` | Admin | Order `id`; simulation only |

The server creates order IDs and timestamps. The client-supplied expected total is only a stale-quote check; it never establishes the actual price.

## Persistence and correctness

The seeded catalogue comes from `public\lib\catalog.js`. Shared price/stock overrides, visitor carts, orders, sessions, administrator credentials, and idempotency records are persisted in SQLite.

Inventory allocation, order creation, cart clearing, and idempotency recording occur in one transaction. Concurrent attempts to buy the last item cannot both consume it. An unavailable accessory rolls back the whole cart batch; a declined simulation does not alter inventory.

Replaying the same request ID and content returns the recorded result. Reusing an ID with different content is rejected. Order history is retained in the database even though each state response exposes only its latest 50 applicable orders. Older-order pagination is not implemented yet.

Orders carry item and monetary snapshots. Product edits do not rewrite historical receipts. Fulfilment does not decrement sale stock twice, and refund simulation does not automatically restock.

## Authentication and data boundaries

Visitor session cookies are opaque, HttpOnly, and SameSite=Strict. Session tokens and administrator passwords are hashed in the database; password verification uses Node's native cryptographic primitives. Login attempts are rate-limited and sessions expire.

The cookie name is `dastoor_session`, scoped to `/`. Visitor sessions last 30 days; administrator privileges last 30 minutes. Login/logout rotate session tokens while preserving visitor ownership. Old-token replay records are discarded when tokens rotate.

Anonymous sessions cannot access another visitor's orders or invoke inventory, fulfilment, refund, or reset actions. Administrator authorization is enforced on the server, not just by hiding controls. Account reset/session rotation must not transfer ownership of another visitor's cart.

`/admin` serves the same public application shell as other routes, but protected data/actions require an authenticated API session. No default account or first-visitor-admin behaviour exists.

## Interactive frontend behaviour

The frontend uses `public\lib\api-store.js`, not the old localStorage store. It displays connection/saving status, disables submitted forms during writes, updates the UI only after successful server responses, and reports uncertain network outcomes explicitly.

Refresh controls reload prices, inventory, carts, and order status. Revisiting the browser window refreshes data when no form is being edited. The footer's **My demo orders** view links to receipts available to the current session.

Existing browser-only data is not automatically trusted or imported into the server. It remains untouched under the historical localStorage key for manual reference.

## Operations and remaining work

Stop the server before making a filesystem backup of the SQLite database and any associated WAL files. Keep backups private. Do not copy active SQLite files casually or commit them to source control.

Use fictional product/order/customer information. Local authentication and transactional persistence do not make this production-ready. Production requires an approved deployment/database strategy, HTTPS and secure deployment cookie settings, real provider onboarding, signed payment webhooks, reconciliation, email delivery, observability, retention policies, backups/recovery, and the parent blueprint's full acceptance gates.

No live payment or refund is possible through these APIs. Newsletter, contact, and stock-notification forms are still previews.
