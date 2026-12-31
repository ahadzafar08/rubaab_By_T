import { DemoError, initialState, quoteCart, validateSavedState } from "./commerce.js";

export function createApiStore({ fetcher = fetch, makeId = () => crypto.randomUUID(), onBusy = () => {} } = {}) {
    let state = initialState();
    let admin = { authenticated: false, configured: false };
    let ready = false;
    let busy = false;
    let warning = "";
    const listeners = new Set();
    const publish = () => listeners.forEach((listener) => listener(state));

    async function request(path, body) {
        let response;
        const controller = new AbortController();
        const timeout = setTimeout(() => controller.abort(), 15000);
        try {
            response = await fetcher(path, {
                method: body === undefined ? "GET" : "POST",
                credentials: "same-origin",
                cache: "no-store",
                signal: controller.signal,
                headers: { Accept: "application/json", ...(body === undefined ? {} : { "Content-Type": "application/json" }) },
                ...(body === undefined ? {} : { body: JSON.stringify(body) }),
            });
        } catch {
            throw new DemoError("The local server could not be reached. Reconnect and refresh before retrying; a submitted request may already have completed.");
        } finally {
            clearTimeout(timeout);
        }
        let payload;
        try { payload = await response.json(); } catch {
            throw new DemoError("The server returned an unexpected response. Restart the updated server and refresh.");
        }
        if (!response.ok) {
            const error = new DemoError(typeof payload.error === "string" ? payload.error : "The server rejected this request.");
            error.status = response.status;
            throw error;
        }
        if (!payload.admin || typeof payload.admin.authenticated !== "boolean" || typeof payload.admin.configured !== "boolean") {
            throw new DemoError("The server returned invalid account information.");
        }
        state = validateSavedState(payload.state);
        admin = payload.admin;
        ready = true;
        warning = "";
        publish();
        return payload.result;
    }

    async function perform(path, body) {
        if (busy) throw new DemoError("A request is still being saved. Please wait.");
        busy = true;
        onBusy(true);
        try {
            return await request(path, body);
        } catch (error) {
            if (body !== undefined && path !== "/api/admin/login" && [401, 403, 409].includes(error.status)) {
                try { await request("/api/state"); } catch (refreshError) {
                    warning = refreshError.message;
                    publish();
                }
            } else if (body === undefined || !error.status) {
                warning = error.message;
                publish();
            }
            throw error;
        } finally {
            busy = false;
            onBusy(false);
        }
    }

    return {
        getState: () => state,
        getAdmin: () => admin,
        getWarning: () => warning,
        isReady: () => ready,
        isBusy: () => busy,
        subscribe(listener) { listeners.add(listener); return () => listeners.delete(listener); },
        refresh: () => perform("/api/state"),
        dispatch(action) {
            if (!ready || warning) return Promise.reject(new DemoError("Refresh the server connection before changing your bag or order."));
            return perform("/api/actions", {
                action,
                requestId: makeId(),
                ...(action.type === "orders/place" ? { expectedTotalMinor: quoteCart(state).totalMinor } : {}),
            });
        },
        login: (username, password) => perform("/api/admin/login", { username, password }),
        logout: () => perform("/api/admin/logout", {}),
        reset: () => perform("/api/reset", {}),
    };
}


// //--- test/api-store.test.mjs
//
// import { describe, it } from "node:test";
// import assert from "node:assert/strict";
// import { createApiStore } from "../public/lib/api-store.js";
// import { initialState, applyAction } from "../public/lib/commerce.js";
//
// const envelope = (state = initialState(), authenticated = false) => ({
//     state, admin: { authenticated, configured: true, ...(authenticated ? { username: "operator" } : {}) },
// });
// const reply = (data, status = 200) => ({ ok: status < 400, status, json: async () => data });
//
// describe("server-backed browser store", () => {
//     it("waits for server state instead of loading browser-local commerce data", async () => {
//         const calls = [];
//         const store = createApiStore({ fetcher: async (...args) => { calls.push(args); return reply(envelope()); } });
//         assert.equal(store.isReady(), false);
//         await store.refresh();
//         assert.equal(store.isReady(), true);
//         assert.equal(calls[0][0], "/api/state");
//         assert.equal(calls[0][1].credentials, "same-origin");
//         assert.equal(calls[0][1].cache, "no-store");
//     });
//     it("uses a mutation request id and accepts only the server's updated state", async () => {
//         let body;
//         const next = applyAction(initialState(), { type: "cart/add", productId: "terra-set", size: "S", quantity: 1 }).state;
//         const store = createApiStore({
//             makeId: () => "12345678-1234-4123-8123-123456789abc",
//             fetcher: async (path, options) => {
//                 if (path === "/api/state") return reply(envelope());
//                 body = JSON.parse(options.body);
//                 return reply(envelope(next));
//             },
//         });
//         await store.refresh();
//         await store.dispatch({ type: "cart/add", productId: "terra-set", size: "S", quantity: 1 });
//         assert.equal(body.requestId, "12345678-1234-4123-8123-123456789abc");
//         assert.equal(store.getState().cart[0].quantity, 1);
//     });
//     it("sends the displayed total for stale-quote protection and uses the server receipt", async () => {
//         const state = applyAction(initialState(), { type: "cart/add", productId: "terra-set", size: "S", quantity: 1 }).state;
//         let payload;
//         const store = createApiStore({
//             fetcher: async (path, options) => {
//                 if (path === "/api/state") return reply(envelope(state));
//                 payload = JSON.parse(options.body);
//                 return reply({ ...envelope(), result: { id: "SERVER-RECEIPT" } });
//             },
//         });
//         await store.refresh();
//         const receipt = await store.dispatch({ type: "orders/place", outcome: "approved" });
//         assert.equal(payload.expectedTotalMinor, 10600);
//         assert.equal(payload.action.id, undefined);
//         assert.equal(receipt.id, "SERVER-RECEIPT");
//     });
//     it("reports connection failure and does not mark a failed save as successful", async () => {
//         let fail = false;
//         const busy = [];
//         const store = createApiStore({ onBusy: (value) => busy.push(value), fetcher: async () => {
//                 if (fail) throw new Error("Offline");
//                 return reply(envelope());
//             } });
//         await store.refresh();
//         fail = true;
//         await assert.rejects(store.dispatch({ type: "cart/add", productId: "terra-set", size: "S", quantity: 1 }), /may already have completed/);
//         assert.equal(store.getState().cart.length, 0);
//         assert.match(store.getWarning(), /could not be reached/);
//         assert.equal(busy.at(-1), false);
//         await assert.rejects(store.dispatch({ type: "orders/place", outcome: "approved" }), /Refresh/);
//     });
//     it("refreshes authoritative state after a rejected mutation", async () => {
//         let reads = 0;
//         const store = createApiStore({ fetcher: async (path) => {
//                 if (path === "/api/state") { reads++; return reply(envelope()); }
//                 return reply({ error: "Stock changed. Review your bag." }, 409);
//             } });
//         await store.refresh();
//         await assert.rejects(store.dispatch({ type: "cart/add" }), /Stock changed/);
//         assert.equal(reads, 2);
//     });
//     it("leaves wrong-password errors visible without replacing the login form", async () => {
//         let updates = 0;
//         const store = createApiStore({ fetcher: async (path) => path === "/api/state" ? reply(envelope()) : reply({ error: "Invalid credentials." }, 401) });
//         store.subscribe(() => updates++);
//         await store.refresh();
//         await assert.rejects(store.login("operator", "incorrect"), /Invalid credentials/);
//         assert.equal(updates, 1);
//         assert.equal(store.getAdmin().authenticated, false);
//     });
//     it("updates admin state on login and logout", async () => {
//         const store = createApiStore({ fetcher: async (path) => reply(envelope(initialState(), path === "/api/admin/login")) });
//         await store.refresh();
//         await store.login("operator", "test-only");
//         assert.equal(store.getAdmin().authenticated, true);
//         await store.logout();
//         assert.equal(store.getAdmin().authenticated, false);
//     });
//     it("rejects malformed successful responses instead of silently using demo fixtures", async () => {
//         const store = createApiStore({ fetcher: async () => reply({ state: initialState() }) });
//         await assert.rejects(store.refresh(), /invalid account/);
//         assert.equal(store.isReady(), false);
//     });
// });