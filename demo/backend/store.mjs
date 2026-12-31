import { DatabaseSync } from "node:sqlite";
import { mkdirSync, chmodSync } from "node:fs";
import { dirname } from "node:path";
import { createHash, randomBytes, randomUUID, scrypt, timingSafeEqual } from "node:crypto";
import { promisify } from "node:util";
import { applyAction, DemoError, quoteCart } from "../public/lib/commerce.js";
import { findProduct } from "../public/lib/catalog.js";

const deriveKey = promisify(scrypt);
const hash = (value) => createHash("sha256").update(value).digest("hex");
const record = (value) => value !== null && typeof value === "object" && !Array.isArray(value);
const uuid = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
const publicActions = new Set(["cart/add", "cart/add-many", "cart/set", "cart/remove", "orders/place"]);
const adminActions = new Set(["catalog/update", "orders/fulfill", "orders/refund"]);
const fields = {
    "cart/add": ["productId", "size", "quantity"],
    "cart/set": ["productId", "size", "quantity"],
    "cart/remove": ["productId", "size"],
    "cart/add-many": ["items"],
    "orders/place": ["outcome", "id", "createdAt"],
    "catalog/update": ["productId", "priceMinor", "stock"],
    "orders/fulfill": ["id", "status"],
    "orders/refund": ["id"],
};

export class HttpError extends Error {
    constructor(status, message) { super(message); this.status = status; }
}
function requireValue(condition, message, status = 400) {
    if (!condition) throw new HttpError(status, message);
}
function validateAction(action) {
    requireValue(record(action) && typeof action.type === "string" && Object.hasOwn(fields, action.type), "This demo action is not supported.");
    requireValue(Object.keys(action).every((key) => key === "type" || fields[action.type].includes(key)),
        "Unexpected action fields. Real payment or personal data must not be submitted.");
    if (action.type.startsWith("cart/") && action.type !== "cart/add-many") {
        requireValue(typeof action.productId === "string" && typeof action.size === "string", "Choose a valid product and size.");
        const product = findProduct(action.productId);
        requireValue(product && Object.hasOwn(product.stock, action.size), "Choose a valid product and size.");
    }
    if (action.type === "cart/add-many") {
        requireValue(Array.isArray(action.items) && action.items.length > 0 && action.items.length <= 5, "Choose between one and five items.");
        for (const item of action.items) {
            requireValue(record(item) && Object.keys(item).every((key) => ["productId", "size", "quantity"].includes(key)), "Choose a valid item.");
            validateAction({ ...item, type: "cart/add" });
        }
    }
}
function canonical(value) {
    if (Array.isArray(value)) return `[${value.map(canonical).join(",")}]`;
    if (record(value)) return `{${Object.keys(value).sort().map((key) => `${JSON.stringify(key)}:${canonical(value[key])}`).join(",")}}`;
    return JSON.stringify(value);
}

export function createBackend({
                                  databasePath = ":memory:", now = Date.now, sessionTtlMs = 30 * 86400000,
                                  adminTtlMs = 30 * 60000, loginLimit = 5, loginWindowMs = 15 * 60000,
                              } = {}) {
    if (databasePath !== ":memory:") mkdirSync(dirname(databasePath), { recursive: true, mode: 0o700 });
    const db = new DatabaseSync(databasePath);
    if (databasePath !== ":memory:") chmodSync(databasePath, 0o600);
    db.exec(`
    PRAGMA foreign_keys = ON;
    PRAGMA busy_timeout = 5000;
    PRAGMA journal_mode = WAL;
    CREATE TABLE IF NOT EXISTS visitors (id TEXT PRIMARY KEY, cart TEXT NOT NULL DEFAULT '[]');
    CREATE TABLE IF NOT EXISTS sessions (
      hash TEXT PRIMARY KEY, visitor TEXT NOT NULL REFERENCES visitors(id),
      expires INTEGER NOT NULL, admin_until INTEGER NOT NULL DEFAULT 0, username TEXT
    );
    CREATE TABLE IF NOT EXISTS administrators (
      username TEXT PRIMARY KEY, salt TEXT NOT NULL, password_hash TEXT NOT NULL, revision TEXT NOT NULL
    );
    CREATE TABLE IF NOT EXISTS catalog (id INTEGER PRIMARY KEY CHECK(id=1), overrides TEXT NOT NULL);
    INSERT OR IGNORE INTO catalog VALUES(1, '{}');
    CREATE TABLE IF NOT EXISTS orders (id TEXT PRIMARY KEY, visitor TEXT NOT NULL REFERENCES visitors(id), payload TEXT NOT NULL);
    CREATE TABLE IF NOT EXISTS requests (
      session_hash TEXT NOT NULL REFERENCES sessions(hash) ON DELETE CASCADE,
      id TEXT NOT NULL, fingerprint TEXT NOT NULL, auth TEXT NOT NULL, response TEXT NOT NULL,
      PRIMARY KEY(session_hash, id)
    );
    CREATE TABLE IF NOT EXISTS login_limits (key TEXT PRIMARY KEY, count INTEGER NOT NULL, until INTEGER NOT NULL);
  `);
    const get = (sql, ...params) => db.prepare(sql).get(...params);
    const run = (sql, ...params) => db.prepare(sql).run(...params);
    function transaction(work) {
        db.exec("BEGIN IMMEDIATE");
        try {
            const result = work();
            db.exec("COMMIT");
            return result;
        } catch (error) {
            db.exec("ROLLBACK");
            throw error;
        }
    }
    function sessionByHash(sessionHash) {
        const session = get("SELECT * FROM sessions WHERE hash = ? AND expires > ?", sessionHash, now());
        requireValue(session, "Your session expired. Refresh the page.", 401);
        return session;
    }
    function adminInfo(session) {
        const authenticated = session.admin_until > now() && Boolean(session.username);
        return {
            authenticated, configured: Boolean(get("SELECT 1 FROM administrators LIMIT 1")),
            ...(authenticated ? { username: session.username } : {}),
        };
    }
    function requireAdmin(session) {
        requireValue(adminInfo(session).authenticated, "Administrator sign-in is required.", 401);
    }
    function stateFor(session, fullHistory = false) {
        const allOrders = adminInfo(session).authenticated;
        const orders = db.prepare(`SELECT payload FROM orders ${allOrders ? "" : "WHERE visitor = ?"} ORDER BY rowid DESC ${fullHistory ? "" : "LIMIT 50"}`)
            .all(...(allOrders ? [] : [session.visitor])).map((row) => JSON.parse(row.payload));
        return {
            version: 1,
            cart: JSON.parse(get("SELECT cart FROM visitors WHERE id = ?", session.visitor).cart),
            orders,
            overrides: JSON.parse(get("SELECT overrides FROM catalog WHERE id = 1").overrides),
        };
    }
    function envelope(session) { return { state: stateFor(session), admin: adminInfo(session) }; }
    function issueSession(visitor, username = null) {
        const token = randomBytes(32).toString("hex");
        const sessionHash = hash(token);
        run("INSERT INTO sessions(hash, visitor, expires, admin_until, username) VALUES(?,?,?,?,?)",
            sessionHash, visitor, now() + sessionTtlMs, username ? now() + adminTtlMs : 0, username);
        return { sessionHash, token };
    }
    function rotate(session, username = null) {
        const issued = issueSession(session.visitor, username);
        run("DELETE FROM sessions WHERE hash = ?", session.hash);
        return { ...issued, body: envelope(sessionByHash(issued.sessionHash)) };
    }
    return {
        sessionTtlMs,
        close: () => db.close(),
        resolveSession(token) {
            return transaction(() => {
                run("DELETE FROM sessions WHERE expires <= ?", now());
                if (typeof token === "string" && /^[0-9a-f]{64}$/.test(token)) {
                    const sessionHash = hash(token);
                    if (get("SELECT 1 FROM sessions WHERE hash = ?", sessionHash)) return { sessionHash };
                }
                const visitor = randomUUID();
                run("INSERT INTO visitors(id) VALUES(?)", visitor);
                return issueSession(visitor);
            });
        },
        state(sessionHash) { return transaction(() => envelope(sessionByHash(sessionHash))); },
        async provisionAdmin(username, password) {
            requireValue(typeof username === "string" && /^[a-zA-Z0-9_.-]{3,64}$/.test(username), "Username must contain 3–64 letters, numbers, dots, underscores or hyphens.");
            requireValue(typeof password === "string" && password.length >= 12 && password.length <= 1024, "Use a password of 12–1024 characters.");
            const salt = randomBytes(32).toString("hex");
            const key = await deriveKey(password, salt, 64);
            transaction(() => {
                run("INSERT INTO administrators VALUES(?,?,?,?) ON CONFLICT(username) DO UPDATE SET salt=excluded.salt, password_hash=excluded.password_hash, revision=excluded.revision",
                    username, salt, key.toString("hex"), randomUUID());
                run("UPDATE sessions SET admin_until = 0, username = NULL WHERE username = ?", username);
            });
        },
        async login(sessionHash, body, address) {
            requireValue(record(body) && Object.keys(body).every((key) => ["username", "password"].includes(key))
                && typeof body.username === "string" && body.username.length <= 64
                && typeof body.password === "string" && body.password.length <= 1024, "Supply a valid username and password.");
            transaction(() => {
                sessionByHash(sessionHash);
                run("DELETE FROM login_limits WHERE until <= ?", now());
                const limit = get("SELECT * FROM login_limits WHERE key = ?", address);
                if (limit && limit.count >= loginLimit) {
                    const error = new HttpError(429, "Too many sign-in attempts. Try again later.");
                    error.retryAfter = Math.max(1, Math.ceil((limit.until - now()) / 1000));
                    throw error;
                }
                run("INSERT INTO login_limits VALUES(?,1,?) ON CONFLICT(key) DO UPDATE SET count=count+1", address, now() + loginWindowMs);
            });
            const account = get("SELECT * FROM administrators WHERE username = ?", body.username);
            const key = await deriveKey(body.password, account?.salt ?? "unconfigured-demo-admin", 64);
            const expected = account ? Buffer.from(account.password_hash, "hex") : Buffer.alloc(64);
            const matches = timingSafeEqual(key, expected);
            requireValue(account && matches, "Invalid username or password.", 401);
            return transaction(() => {
                requireValue(get("SELECT revision FROM administrators WHERE username = ?", body.username)?.revision === account.revision,
                    "Credentials changed. Sign in again.", 401);
                return rotate(sessionByHash(sessionHash), account.username);
            });
        },
        logout(sessionHash) { return transaction(() => rotate(sessionByHash(sessionHash))); },
        reset(sessionHash) {
            return transaction(() => {
                const session = sessionByHash(sessionHash);
                requireAdmin(session);
                run("DELETE FROM requests");
                run("DELETE FROM orders");
                run("UPDATE visitors SET cart = '[]'");
                run("UPDATE catalog SET overrides = '{}' WHERE id = 1");
                return envelope(session);
            });
        },
        action(sessionHash, body) {
            requireValue(record(body) && Object.keys(body).every((key) => ["action", "requestId", "expectedTotalMinor"].includes(key)),
                "Invalid action request.");
            requireValue(typeof body.requestId === "string" && uuid.test(body.requestId), "A UUID requestId is required.");
            validateAction(body.action);
            const fingerprint = hash(canonical(body));
            const outcome = transaction(() => {
                const session = sessionByHash(sessionHash);
                const { action } = body;
                if (adminActions.has(action.type)) requireAdmin(session);
                else requireValue(publicActions.has(action.type), "This demo action is not supported.");
                const auth = adminInfo(session).authenticated ? session.username : "";
                const previous = get("SELECT * FROM requests WHERE session_hash = ? AND id = ?", sessionHash, body.requestId);
                if (previous) {
                    requireValue(previous.fingerprint === fingerprint, "This requestId was already used for different input.", 409);
                    requireValue(previous.auth === auth, "Session authorization changed. Refresh before trying again.", 409);
                    return JSON.parse(previous.response);
                }
                const state = stateFor(session, action.type === "orders/fulfill" || action.type === "orders/refund");
                let changed;
                try {
                    let effective = action;
                    if (action.type === "orders/place") {
                        requireValue(Number.isSafeInteger(body.expectedTotalMinor) && body.expectedTotalMinor >= 0, "Confirm the expected total in minor currency units.");
                        requireValue(quoteCart(state).totalMinor === body.expectedTotalMinor, "The total changed. Review your bag before placing the order.", 409);
                        effective = { type: action.type, outcome: action.outcome, id: `DEMO-${randomBytes(6).toString("hex").toUpperCase()}`, createdAt: new Date(now()).toISOString() };
                    }
                    changed = applyAction(state, effective);
                }
                catch (error) {
                    if (!(error instanceof DemoError) && !(error instanceof HttpError)) throw error;
                    const status = error instanceof HttpError ? error.status : /available|status change/.test(error.message) ? 409 : 400;
                    const failure = { status, body: { error: error.message } };
                    run("INSERT INTO requests VALUES(?,?,?,?,?)", sessionHash, body.requestId, fingerprint, auth, JSON.stringify(failure));
                    return failure;
                }
                run("UPDATE visitors SET cart = ? WHERE id = ?", JSON.stringify(changed.state.cart), session.visitor);
                run("UPDATE catalog SET overrides = ? WHERE id = 1", JSON.stringify(changed.state.overrides));
                // Persist only the changed order: the browser helper intentionally caps its in-memory history at 50.
                if (action.type === "orders/place") {
                    run("INSERT INTO orders VALUES(?,?,?)", changed.result.id, session.visitor, JSON.stringify(changed.result));
                } else if (adminActions.has(action.type) && action.type !== "catalog/update") {
                    const order = changed.state.orders.find((item) => item.id === action.id);
                    run("UPDATE orders SET payload = ? WHERE id = ?", JSON.stringify(order), order.id);
                }
                const response = { ...envelope(session), ...(changed.result ? { result: changed.result } : {}) };
                const success = { status: 200, body: response };
                run("INSERT INTO requests VALUES(?,?,?,?,?)", sessionHash, body.requestId, fingerprint, auth, JSON.stringify(success));
                return success;
            });
            if (outcome.status !== 200) throw new HttpError(outcome.status, outcome.body.error);
            return outcome.body;
        },
    };
}