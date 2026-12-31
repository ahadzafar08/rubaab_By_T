import { describe, it } from "node:test";
import assert from "node:assert/strict";
import { createApiStore } from "../public/lib/api-store.js";
import { initialState, applyAction } from "../public/lib/commerce.js";

const envelope = (state = initialState(), authenticated = false) => ({
    state, admin: { authenticated, configured: true, ...(authenticated ? { username: "operator" } : {}) },
});
const reply = (data, status = 200) => ({ ok: status < 400, status, json: async () => data });

describe("server-backed browser store", () => {
    it("waits for server state instead of loading browser-local commerce data", async () => {
        const calls = [];
        const store = createApiStore({ fetcher: async (...args) => { calls.push(args); return reply(envelope()); } });
        assert.equal(store.isReady(), false);
        await store.refresh();
        assert.equal(store.isReady(), true);
        assert.equal(calls[0][0], "/api/state");
        assert.equal(calls[0][1].credentials, "same-origin");
        assert.equal(calls[0][1].cache, "no-store");
    });
    it("uses a mutation request id and accepts only the server's updated state", async () => {
        let body;
        const next = applyAction(initialState(), { type: "cart/add", productId: "terra-set", size: "S", quantity: 1 }).state;
        const store = createApiStore({
            makeId: () => "12345678-1234-4123-8123-123456789abc",
            fetcher: async (path, options) => {
                if (path === "/api/state") return reply(envelope());
                body = JSON.parse(options.body);
                return reply(envelope(next));
            },
        });
        await store.refresh();
        await store.dispatch({ type: "cart/add", productId: "terra-set", size: "S", quantity: 1 });
        assert.equal(body.requestId, "12345678-1234-4123-8123-123456789abc");
        assert.equal(store.getState().cart[0].quantity, 1);
    });
    it("sends the displayed total for stale-quote protection and uses the server receipt", async () => {
        const state = applyAction(initialState(), { type: "cart/add", productId: "terra-set", size: "S", quantity: 1 }).state;
        let payload;
        const store = createApiStore({
            fetcher: async (path, options) => {
                if (path === "/api/state") return reply(envelope(state));
                payload = JSON.parse(options.body);
                return reply({ ...envelope(), result: { id: "SERVER-RECEIPT" } });
            },
        });
        await store.refresh();
        const receipt = await store.dispatch({ type: "orders/place", outcome: "approved" });
        assert.equal(payload.expectedTotalMinor, 10600);
        assert.equal(payload.action.id, undefined);
        assert.equal(receipt.id, "SERVER-RECEIPT");
    });
    it("reports connection failure and does not mark a failed save as successful", async () => {
        let fail = false;
        const busy = [];
        const store = createApiStore({ onBusy: (value) => busy.push(value), fetcher: async () => {
                if (fail) throw new Error("Offline");
                return reply(envelope());
            } });
        await store.refresh();
        fail = true;
        await assert.rejects(store.dispatch({ type: "cart/add", productId: "terra-set", size: "S", quantity: 1 }), /may already have completed/);
        assert.equal(store.getState().cart.length, 0);
        assert.match(store.getWarning(), /could not be reached/);
        assert.equal(busy.at(-1), false);
        await assert.rejects(store.dispatch({ type: "orders/place", outcome: "approved" }), /Refresh/);
    });
    it("refreshes authoritative state after a rejected mutation", async () => {
        let reads = 0;
        const store = createApiStore({ fetcher: async (path) => {
                if (path === "/api/state") { reads++; return reply(envelope()); }
                return reply({ error: "Stock changed. Review your bag." }, 409);
            } });
        await store.refresh();
        await assert.rejects(store.dispatch({ type: "cart/add" }), /Stock changed/);
        assert.equal(reads, 2);
    });
    it("leaves wrong-password errors visible without replacing the login form", async () => {
        let updates = 0;
        const store = createApiStore({ fetcher: async (path) => path === "/api/state" ? reply(envelope()) : reply({ error: "Invalid credentials." }, 401) });
        store.subscribe(() => updates++);
        await store.refresh();
        await assert.rejects(store.login("operator", "incorrect"), /Invalid credentials/);
        assert.equal(updates, 1);
        assert.equal(store.getAdmin().authenticated, false);
    });
    it("updates admin state on login and logout", async () => {
        const store = createApiStore({ fetcher: async (path) => reply(envelope(initialState(), path === "/api/admin/login")) });
        await store.refresh();
        await store.login("operator", "test-only");
        assert.equal(store.getAdmin().authenticated, true);
        await store.logout();
        assert.equal(store.getAdmin().authenticated, false);
    });
    it("rejects malformed successful responses instead of silently using demo fixtures", async () => {
        const store = createApiStore({ fetcher: async () => reply({ state: initialState() }) });
        await assert.rejects(store.refresh(), /invalid account/);
        assert.equal(store.isReady(), false);
    });
    it("prevents overlapping writes while one response is pending", async () => {
        let finish;
        let writes = 0;
        const store = createApiStore({ fetcher: (path) => {
                if (path === "/api/state") return Promise.resolve(reply(envelope()));
                writes++;
                return new Promise((resolve) => { finish = () => resolve(reply(envelope())); });
            } });
        await store.refresh();
        const pending = store.dispatch({ type: "cart/remove", productId: "terra-set", size: "S" });
        await assert.rejects(store.dispatch({ type: "cart/remove", productId: "terra-set", size: "S" }), /still being saved/);
        assert.equal(writes, 1);
        finish();
        await pending;
        assert.equal(store.isBusy(), false);
    });
});