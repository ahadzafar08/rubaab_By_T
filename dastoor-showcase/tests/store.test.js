import { describe, it } from "node:test";
import assert from "node:assert/strict";
import { createStore, STORAGE_KEY } from "../public/lib/store.js";

function memoryStorage() {
    const values = new Map();
    return {
        getItem: (key) => values.get(key) ?? null,
        setItem: (key, value) => values.set(key, value),
        removeItem: (key) => values.delete(key),
    };
}
const add = { type: "cart/add", productId: "terra-set", size: "S", quantity: 1 };

describe("browser-local persistence", () => {
    it("retains the historical namespace so the Dastoor rename preserves existing carts", () => {
        assert.equal(STORAGE_KEY, "studio-store-demo-v1");
        const storage = memoryStorage();
        storage.setItem("studio-store-demo-v1", JSON.stringify({
            version: 1, cart: [{ productId: "terra-set", size: "S", quantity: 2 }], orders: [], overrides: {},
        }));
        assert.equal(createStore(storage).getState().cart[0].quantity, 2);
    });
    it("persists across store instances and notifies subscribers only after a save", () => {
        const storage = memoryStorage();
        const first = createStore(storage);
        let notifications = 0;
        first.subscribe(() => { notifications++; });
        first.dispatch(add);
        assert.equal(notifications, 1);
        assert.equal(createStore(storage).getState().cart[0].quantity, 1);
    });
    it("reads the latest stored state before a second instance changes the cart", () => {
        const storage = memoryStorage();
        const first = createStore(storage);
        const second = createStore(storage);
        first.dispatch(add);
        second.dispatch(add);
        first.refresh();
        assert.equal(first.getState().cart[0].quantity, 2);
    });
    it("surfaces corrupt data, refuses mutations, and supports an explicit scoped reset", () => {
        const storage = memoryStorage();
        storage.setItem(STORAGE_KEY, "{bad-json");
        storage.setItem("another-application", "keep");
        const store = createStore(storage);
        assert.match(store.getWarning(), /could not be loaded/i);
        assert.throws(() => store.dispatch(add), /Reset demo/);
        store.reset();
        assert.equal(store.getWarning(), "");
        assert.equal(storage.getItem("another-application"), "keep");
        assert.equal(storage.getItem(STORAGE_KEY), null);
        store.dispatch(add);
        assert.equal(store.getState().cart.length, 1);
    });
    it("does not publish or mutate state when storage cannot accept a write", () => {
        const storage = memoryStorage();
        const store = createStore(storage);
        let notifications = 0;
        store.subscribe(() => { notifications++; });
        storage.setItem = () => { throw new Error("Quota exceeded"); };
        assert.throws(() => store.dispatch(add), /Nothing was changed/);
        assert.equal(store.getState().cart.length, 0);
        assert.equal(notifications, 0);
    });
    it("reports disabled storage and reset failures", () => {
        const storage = {
            getItem() { throw new Error("Storage disabled"); },
            removeItem() { throw new Error("Storage disabled"); },
        };
        const store = createStore(storage);
        assert.match(store.getWarning(), /Storage disabled/);
        assert.throws(() => store.reset(), /Could not reset/);
    });
    it("unsubscribes listeners", () => {
        const store = createStore(memoryStorage());
        let count = 0;
        const unsubscribe = store.subscribe(() => count++);
        unsubscribe();
        store.dispatch(add);
        assert.equal(count, 0);
    });
});

