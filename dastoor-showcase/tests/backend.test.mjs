import { test } from "node:test";
import assert from "node:assert/strict";
import { once } from "node:events";
import { randomUUID } from "node:crypto";
import { get, request } from "node:http";
import { DatabaseSync } from "node:sqlite";
import { mkdtemp, rm, readFile } from "node:fs/promises";
import { resolve, dirname } from "node:path";
import { fileURLToPath } from "node:url";
import { createDemoServer } from "../server.mjs";
import { PRODUCTS } from "../public/lib/catalog.js";
import { quoteCart } from "../public/lib/commerce.js";

const demoRoot = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const credentials = { username: "demo-operator", password: "fixture-password-only-123" };
const add = (productId = "terra-set", size = "S", quantity = 1) => ({ type: "cart/add", productId, size, quantity });
const place = { type: "orders/place", outcome: "approved" };
async function start(t, options = {}) {
    const server = createDemoServer(options);
    server.listen(0, "127.0.0.1");
    await once(server, "listening");
    let closed = false;
    const stop = async () => {
        if (closed) return;
        closed = true;
        server.closeAllConnections();
        await new Promise((done) => server.close(done));
    };
    t.after(stop);
    const base = `http://127.0.0.1:${server.address().port}`;
    const client = (savedCookie) => {
        let cookie = savedCookie;
        return {
            get cookie() { return cookie; },
            async request(path, { method = "GET", body, headers = {}, raw } = {}) {
                const response = await fetch(`${base}${path}`, {
                    method,
                    headers: { ...(cookie ? { Cookie: cookie } : {}), ...(method === "POST" ? { Origin: base, "Content-Type": "application/json" } : {}), ...headers },
                    ...(method === "POST" ? { body: raw ?? JSON.stringify(body ?? {}) } : {}),
                });
                const setCookie = response.headers.get("set-cookie");
                if (setCookie) cookie = setCookie.split(";")[0];
                const text = await response.text();
                return { status: response.status, headers: response.headers, body: response.headers.get("content-type")?.includes("application/json") ? JSON.parse(text) : text };
            },
            state() { return this.request("/api/state"); },
            action(action, extra = {}) { return this.request("/api/actions", { method: "POST", body: { requestId: randomUUID(), action, ...extra } }); },
            login(body = credentials) { return this.request("/api/admin/login", { method: "POST", body }); },
            logout() { return this.request("/api/admin/logout", { method: "POST" }); },
        };
    };
    async function admin() {
        await server.backend.provisionAdmin(credentials.username, credentials.password);
        const operator = client();
        assert.equal((await operator.login()).status, 200);
        return operator;
    }
    return { server, base, client, admin, stop };
}
function total(response) { return quoteCart(response.body.state).totalMinor; }
async function setStock(operator, productId, stock, priceMinor) {
    const product = PRODUCTS.find((item) => item.id === productId);
    const response = await operator.action({ type: "catalog/update", productId, priceMinor: priceMinor ?? product.priceMinor, stock: { ...product.stock, ...stock } });
    assert.equal(response.status, 200, JSON.stringify(response.body));
}

test("initial state and secure opaque visitor cookie; no default administrator", async (t) => {
    const app = await start(t);
    const shopper = app.client();
    const response = await shopper.state();
    assert.equal(response.status, 200);
    assert.deepEqual(response.body, { state: { version: 1, cart: [], orders: [], overrides: {} }, admin: { authenticated: false, configured: false } });
    assert.match(response.headers.get("set-cookie"), /^dastoor_session=[0-9a-f]{64}; Path=\/; HttpOnly; SameSite=Strict; Max-Age=/);
    assert.equal((await shopper.login()).status, 401);
    assert.equal((await shopper.action({ type: "catalog/update" })).status, 401);
});

test("cart and order ownership are isolated; admin sees all orders without taking ownership", async (t) => {
    const app = await start(t);
    const first = app.client(), second = app.client();
    const bag = await first.action(add());
    assert.equal((await second.state()).body.state.cart.length, 0);
    const order = await first.action({ ...place, id: "DEMO-AAAAAAAAAAAA", createdAt: "2000-01-01" }, { expectedTotalMinor: total(bag) });
    assert.equal(order.status, 200);
    assert.match(order.body.result.id, /^DEMO-[A-F0-9]{12}$/);
    assert.notEqual(order.body.result.id, "DEMO-AAAAAAAAAAAA");
    assert.notEqual(order.body.result.createdAt, "2000-01-01");
    assert.equal(order.body.state.cart.length, 0);
    assert.equal((await first.state()).body.state.orders.length, 1);
    assert.equal((await second.state()).body.state.orders.length, 0);
    const operator = await app.admin();
    assert.equal((await operator.state()).body.state.orders.length, 1);
    await operator.logout();
    assert.equal((await operator.state()).body.state.orders.length, 0);
});

test("credentials, rotation, logout, expiration and account reset preserve anonymous carts", async (t) => {
    let clock = Date.now();
    const app = await start(t, { now: () => clock, adminTtlMs: 1000, sessionTtlMs: 10000 });
    await app.server.backend.provisionAdmin(credentials.username, credentials.password);
    const shopper = app.client();
    const bag = await shopper.action(add());
    const anonymousCookie = shopper.cookie;
    assert.equal((await shopper.login({ ...credentials, password: "incorrect" })).status, 401);
    const login = await shopper.login();
    assert.equal(login.body.admin.authenticated, true);
    assert.notEqual(shopper.cookie, anonymousCookie);
    assert.deepEqual(login.body.state.cart, bag.body.state.cart);
    const adminCookie = shopper.cookie;
    assert.equal((await app.client(anonymousCookie).state()).body.state.cart.length, 0);
    const logout = await shopper.logout();
    assert.equal(logout.body.admin.authenticated, false);
    assert.notEqual(shopper.cookie, adminCookie);
    assert.deepEqual(logout.body.state.cart, bag.body.state.cart);
    assert.equal((await app.client(adminCookie).state()).body.admin.authenticated, false);
    await shopper.login();
    clock += 1001;
    assert.equal((await shopper.state()).body.admin.authenticated, false);
    assert.equal((await shopper.action({ type: "orders/refund", id: "missing" })).status, 401);
    assert.deepEqual((await shopper.state()).body.state.cart, bag.body.state.cart);
    await shopper.login();
    await app.server.backend.provisionAdmin(credentials.username, "replacement-fixture-password");
    assert.equal((await shopper.state()).body.admin.authenticated, false);
    clock += 10001;
    assert.equal((await shopper.state()).body.state.cart.length, 0);
});

test("mutations require exact same Origin; private files and unsupported routes remain inaccessible", async (t) => {
    const app = await start(t);
    const shopper = app.client();
    for (const origin of ["", "http://evil.example", "null", app.base.replace("127.0.0.1", "localhost")]) {
        const response = await shopper.request("/api/actions", { method: "POST", body: { action: add(), requestId: randomUUID() }, headers: { Origin: origin } });
        assert.equal(response.status, 403);
    }
    assert.equal((await shopper.request("/api/admin/logout", { method: "POST", headers: { "Sec-Fetch-Site": "cross-site" } })).status, 403);
    assert.equal((await shopper.state()).body.state.cart.length, 0);
    const hostileHost = await new Promise((done, reject) => {
        get(`${app.base}/api/state`, { headers: { Host: "evil.example" } }, (response) => {
            response.resume();
            done(response.statusCode);
        }).on("error", reject);
    });
    assert.equal(hostileHost, 403);
    for (const path of ["/data/dastoor.sqlite", "/backend/store.mjs", "/.env", "/data/snapshot.json"]) {
        assert.equal((await shopper.request(path)).status, 404);
    }
    assert.equal((await shopper.request("/checkout", { method: "POST" })).status, 405);
    assert.equal((await shopper.request("/api/unknown")).status, 404);
    assert.equal((await shopper.request("/api/actions")).status, 405);
});

test("JSON, body-size and action validation reject malformed or unexpected inputs", async (t) => {
    const app = await start(t, { bodyLimit: 1024 });
    const shopper = app.client();
    for (const raw of ["null", "[]", "{", '"string"']) {
        assert.equal((await shopper.request("/api/actions", { method: "POST", raw })).status, 400);
    }
    assert.equal((await shopper.request("/api/actions", { method: "POST", raw: "x".repeat(1025) })).status, 413);
    assert.equal((await shopper.request("/api/actions", { method: "POST", headers: { "Content-Type": "text/plain" } })).status, 400);
    assert.equal((await shopper.action({ type: "unknown" })).status, 400);
    assert.equal((await shopper.action(null)).status, 400);
    assert.equal((await shopper.action(add(), { requestId: "not-a-uuid" })).status, 400);
    assert.equal((await shopper.action({ ...place, cardNumber: "not-real-card-data" }, { expectedTotalMinor: 0 })).status, 400);
    assert.equal((await shopper.state()).body.state.cart.length, 0);
});

test("login attempts are rate-limited independently of cookies or usernames", async (t) => {
    let clock = Date.now();
    const app = await start(t, { now: () => clock, loginLimit: 2, loginWindowMs: 1000 });
    await app.server.backend.provisionAdmin(credentials.username, credentials.password);
    assert.equal((await app.client().login({ ...credentials, password: "wrong" })).status, 401);
    assert.equal((await app.client().login({ username: "another-user", password: "wrong" })).status, 401);
    const limited = await app.client().login();
    assert.equal(limited.status, 429);
    assert.ok(limited.headers.get("retry-after"));
    clock += 1001;
    assert.equal((await app.client().login()).status, 200);
});

test("quantity tampering, invalid prices and atomic multi-item accessory failures never write state", async (t) => {
    const app = await start(t);
    const shopper = app.client();
    for (const quantity of [-1, 0, 11, 1.5, "2", null]) {
        assert.equal((await shopper.action(add("terra-set", "S", quantity))).status, 400);
    }
    const batch = await shopper.action({ type: "cart/add-many", items: [
            { productId: "terra-set", size: "S", quantity: 1 },
            { productId: "midnight-wrap", size: "One size", quantity: 1 },
        ] });
    assert.equal(batch.status, 409);
    assert.equal((await shopper.state()).body.state.cart.length, 0);
    const operator = await app.admin();
    const product = PRODUCTS[0];
    for (const priceMinor of [-100, 0, 1.5, "100"]) {
        assert.equal((await operator.action({ type: "catalog/update", productId: product.id, stock: product.stock, priceMinor })).status, 400);
    }
    assert.deepEqual((await shopper.state()).body.state.overrides, {});
    const success = await shopper.action({ type: "cart/add-many", items: [
            { productId: "terra-set", size: "S", quantity: 1 },
            { productId: "sandstone-scarf", size: "One size", quantity: 1 },
        ] });
    assert.equal(success.body.state.cart.length, 2);
    assert.equal((await shopper.action({ type: "cart/set", productId: "terra-set", size: "S", quantity: 2 })).body.state.cart.find((line) => line.productId === "terra-set").quantity, 2);
    assert.equal((await shopper.action({ type: "cart/remove", productId: "terra-set", size: "S" })).body.state.cart.length, 1);
});

test("simulated decline preserves bag and stock; stale totals and missing totals cannot place orders", async (t) => {
    const app = await start(t);
    const shopper = app.client();
    const bag = await shopper.action(add());
    const declinedId = randomUUID();
    const declined = await shopper.action({ type: "orders/place", outcome: "declined" }, { expectedTotalMinor: total(bag), requestId: declinedId });
    assert.equal(declined.status, 400);
    assert.match(declined.body.error, /declined/);
    assert.deepEqual((await shopper.state()).body.state, bag.body.state);
    assert.deepEqual((await shopper.action({ type: "orders/place", outcome: "declined" }, { expectedTotalMinor: total(bag), requestId: declinedId })).body, declined.body);
    assert.equal((await shopper.action(place, { expectedTotalMinor: total(bag), requestId: declinedId })).status, 409);
    assert.equal((await shopper.action(place)).status, 400);
    assert.equal((await shopper.action({ ...place, outcome: "real-payment" }, { expectedTotalMinor: total(bag) })).status, 400);
    const operator = await app.admin();
    await setStock(operator, "terra-set", {}, 10800);
    assert.equal((await shopper.action(place, { expectedTotalMinor: total(bag) })).status, 409);
    const refreshed = await shopper.state();
    assert.equal(refreshed.body.state.overrides["terra-set"].priceMinor, 10800);
    assert.equal((await shopper.action(place, { expectedTotalMinor: total(refreshed) })).status, 200);
});

test("concurrent last-item shoppers produce one order and never negative global stock", async (t) => {
    const app = await start(t);
    const operator = await app.admin();
    await setStock(operator, "terra-set", { S: 1 });
    const first = app.client(), second = app.client();
    const bags = await Promise.all([first.action(add()), second.action(add())]);
    const outcomes = await Promise.all([first.action(place, { expectedTotalMinor: total(bags[0]) }), second.action(place, { expectedTotalMinor: total(bags[1]) })]);
    assert.deepEqual(outcomes.map((response) => response.status).sort(), [200, 409]);
    const state = await operator.state();
    assert.equal(state.body.state.orders.length, 1);
    assert.equal(state.body.state.overrides["terra-set"].stock.S, 0);
    const loser = outcomes[0].status === 409 ? first : second;
    assert.equal((await loser.state()).body.state.cart.length, 1);
});

test("request IDs replay successful responses once and reject altered input", async (t) => {
    const app = await start(t);
    const shopper = app.client();
    await shopper.state();
    const requestId = randomUUID();
    const [first, replay] = await Promise.all([shopper.action(add(), { requestId }), shopper.action(add(), { requestId })]);
    assert.deepEqual(first.body, replay.body);
    assert.equal(first.body.state.cart[0].quantity, 1);
    assert.equal((await shopper.action(add("terra-set", "S", 2), { requestId })).status, 409);
    const orderId = randomUUID();
    const order = await shopper.action(place, { expectedTotalMinor: total(first), requestId: orderId });
    const again = await shopper.action(place, { expectedTotalMinor: total(first), requestId: orderId });
    assert.deepEqual(order.body, again.body);
    assert.equal((await shopper.state()).body.state.orders.length, 1);
    assert.equal((await app.client().action(add(), { requestId })).status, 200);
});

test("administrator fulfillment/refund transitions are protected; refund never restocks", async (t) => {
    const app = await start(t);
    const shopper = app.client(), stranger = app.client();
    const bag = await shopper.action(add());
    const placed = await shopper.action(place, { expectedTotalMinor: total(bag) });
    const id = placed.body.result.id;
    const operator = await app.admin();
    for (const type of ["orders/fulfill", "orders/refund"]) {
        assert.equal((await stranger.action({ type, id, ...(type.endsWith("fulfill") ? { status: "Packed" } : {}) })).status, 401);
    }
    assert.equal((await operator.action({ type: "orders/fulfill", id, status: "Shipped" })).status, 409);
    assert.equal((await operator.action({ type: "orders/fulfill", id, status: "Packed" })).status, 200);
    assert.equal((await operator.action({ type: "orders/fulfill", id, status: "Shipped" })).status, 200);
    assert.equal((await operator.action({ type: "orders/refund", id })).status, 200);
    const refreshed = await shopper.state();
    assert.equal(refreshed.body.state.orders[0].status, "Refunded");
    assert.deepEqual(refreshed.body.state.overrides, placed.body.state.overrides);
    assert.equal((await operator.action({ type: "orders/refund", id })).status, 409);
});

test("global reset requires admin, clears carts/orders/overrides/idempotency but retains credentials", async (t) => {
    const app = await start(t);
    const shopper = app.client();
    const requestId = randomUUID();
    const bag = await shopper.action(add(), { requestId });
    await shopper.action(place, { expectedTotalMinor: total(bag) });
    await shopper.action(add());
    const operator = await app.admin();
    assert.equal((await shopper.request("/api/reset", { method: "POST" })).status, 401);
    assert.equal((await operator.request("/api/reset", { method: "POST" })).status, 200);
    const reset = await shopper.state();
    assert.deepEqual(reset.body.state, { version: 1, cart: [], orders: [], overrides: {} });
    assert.equal(reset.body.admin.configured, true);
    assert.equal((await shopper.action(add(), { requestId })).status, 200);
    await operator.logout();
    assert.equal((await operator.login()).status, 200);
});

test("SQLite reopen persists orders/cart/catalog, hashed sessions and password hashes", async (t) => {
    const directory = await mkdtemp(resolve(demoRoot, ".backend-test-"));
    t.after(() => rm(directory, { recursive: true, force: true }));
    const databasePath = resolve(directory, "fixture.sqlite");
    const app = await start(t, { databasePath });
    await app.admin();
    const shopper = app.client();
    const bag = await shopper.action(add());
    const orderId = randomUUID();
    const placed = await shopper.action(place, { expectedTotalMinor: total(bag), requestId: orderId });
    await shopper.action(add("sandstone-scarf", "One size"));
    const saved = await shopper.state(), savedCookie = shopper.cookie;
    await app.stop();
    const bytes = await readFile(databasePath);
    assert.equal(bytes.includes(Buffer.from(credentials.password)), false);
    assert.equal(bytes.includes(Buffer.from(savedCookie.split("=")[1])), false);
    const reopened = await start(t, { databasePath });
    const restored = reopened.client(savedCookie);
    assert.deepEqual((await restored.state()).body, saved.body);
    assert.deepEqual((await restored.action(place, { expectedTotalMinor: total(bag), requestId: orderId })).body, placed.body);
    assert.equal((await reopened.client().login()).status, 200);
    await reopened.stop();
});

test("historical orders are retained beyond the browser helper's 50-order cap", async (t) => {
    const app = await start(t);
    const operator = await app.admin();
    await setStock(operator, "sandstone-scarf", { "One size": 100 });
    const shopper = app.client();
    let earliest;
    for (let i = 0; i < 51; i++) {
        const bag = await shopper.action(add("sandstone-scarf", "One size"));
        const placed = await shopper.action(place, { expectedTotalMinor: total(bag) });
        assert.equal(placed.status, 200);
        earliest ??= placed.body.result.id;
    }
    assert.equal((await shopper.state()).body.state.orders.length, 50);
    const refunded = await operator.action({ type: "orders/refund", id: earliest });
    assert.equal(refunded.status, 200);
    assert.equal(refunded.body.state.orders.length, 50);
    assert.equal((await operator.action({ type: "orders/refund", id: earliest })).status, 409);
});

test("expired admin cannot replay cached global order history", async (t) => {
    let clock = Date.now();
    const app = await start(t, { now: () => clock, adminTtlMs: 1000 });
    const operator = await app.admin();
    const shopper = app.client();
    const bag = await shopper.action(add());
    await shopper.action(place, { expectedTotalMinor: total(bag) });
    const requestId = randomUUID();
    const privileged = await operator.action(add(), { requestId });
    assert.equal(privileged.body.state.orders.length, 1);
    clock += 1001;
    const replay = await operator.action(add(), { requestId });
    assert.equal(replay.status, 409);
    assert.equal((await operator.state()).body.state.orders.length, 0);
});

test("chunked oversized bodies return a safe 413 without crashing the connection handler", async (t) => {
    const app = await start(t, { bodyLimit: 1024 });
    const response = await new Promise((done, reject) => {
        const req = request(`${app.base}/api/actions`, {
            method: "POST", headers: { Origin: app.base, "Content-Type": "application/json", "Transfer-Encoding": "chunked" },
        }, (res) => {
            let body = "";
            res.on("data", (chunk) => { body += chunk; });
            res.on("end", () => done({ status: res.statusCode, body: JSON.parse(body) }));
        });
        req.on("error", reject);
        req.write('{"large":"');
        req.end(`${"x".repeat(2048)}"}`);
    });
    assert.equal(response.status, 413);
    assert.match(response.body.error, /too large/);
    assert.equal((await app.client().state()).status, 200);
});

test("database failure rolls back stock, cart, order and idempotency together and hides internal details", async (t) => {
    const directory = await mkdtemp(resolve(demoRoot, ".backend-test-"));
    t.after(() => rm(directory, { recursive: true, force: true }));
    const databasePath = resolve(directory, "rollback.sqlite");
    const errors = [];
    const app = await start(t, { databasePath, logger: { error: (...values) => errors.push(values) } });
    const connection = new DatabaseSync(databasePath);
    connection.exec("CREATE TRIGGER fail_order BEFORE INSERT ON orders BEGIN SELECT RAISE(ABORT, 'private database detail'); END");
    const shopper = app.client();
    const bag = await shopper.action(add());
    const requestId = randomUUID();
    const failed = await shopper.action(place, { requestId, expectedTotalMinor: total(bag) });
    assert.equal(failed.status, 500);
    assert.doesNotMatch(failed.body.error, /private|SQLITE|stack/);
    assert.equal(errors.length, 1);
    assert.deepEqual((await shopper.state()).body.state, bag.body.state);
    assert.equal(connection.prepare("SELECT count(*) AS count FROM orders").get().count, 0);
    assert.equal(connection.prepare("SELECT count(*) AS count FROM requests WHERE id = ?").get(requestId).count, 0);
    connection.exec("DROP TRIGGER fail_order");
    connection.close();
    assert.equal((await shopper.action(place, { requestId, expectedTotalMinor: total(bag) })).status, 200);
    await app.stop();
});