import { it } from "node:test";
import assert from "node:assert/strict";
import { once } from "node:events";
import { createDemoServer } from "../server.mjs";
import { createApiStore } from "../public/lib/api-store.js";

it("connects the actual frontend adapter to isolated backend sessions and server-generated receipts", async () => {
    const server = createDemoServer();
    server.listen(0, "127.0.0.1");
    await once(server, "listening");
    const base = `http://127.0.0.1:${server.address().port}`;
    const browser = () => {
        let cookie = "";
        return createApiStore({ fetcher: async (path, options) => {
                const response = await fetch(`${base}${path}`, {
                    ...options,
                    headers: { ...options.headers, ...(cookie ? { Cookie: cookie } : {}), ...(options.method === "POST" ? { Origin: base } : {}) },
                });
                const value = response.headers.get("set-cookie");
                if (value) cookie = value.split(";")[0];
                return response;
            } });
    };
    try {
        const customer = browser();
        const stranger = browser();
        await customer.refresh();
        await stranger.refresh();
        assert.equal(customer.isReady(), true);
        assert.equal(customer.getAdmin().authenticated, false);
        await customer.dispatch({ type: "cart/add", productId: "terra-set", size: "S", quantity: 1 });
        await stranger.refresh();
        assert.equal(stranger.getState().cart.length, 0);
        const receipt = await customer.dispatch({ type: "orders/place", outcome: "approved" });
        assert.match(receipt.id, /^DEMO-/);
        assert.equal(receipt.totalMinor, 10600);
        assert.equal(customer.getState().cart.length, 0);
        assert.equal(customer.getState().orders[0].id, receipt.id);
        await stranger.refresh();
        assert.equal(stranger.getState().orders.length, 0);
        await assert.rejects(stranger.dispatch({ type: "orders/refund", id: receipt.id }), /sign|auth|admin|access/i);
    } finally {
        server.closeAllConnections();
        await new Promise((resolve) => server.close(resolve));
    }
});