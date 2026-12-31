import { DemoError } from "./commerce.js";
import { createStore } from "./store.js";

export function createShowcaseStore({ onBusy = () => {} } = {}) {
    const localStore = createStore(window.localStorage);

    return {
        getState: () => localStore.getState(),

        getAdmin: () => ({
            authenticated: false,
            configured: false
        }),

        getWarning: () => localStore.getWarning(),

        isReady: () => true,

        isBusy: () => false,

        subscribe: (listener) => localStore.subscribe(listener),

        async refresh() {
            localStore.refresh();
        },

        async dispatch(action) {
            // Public showcase: no real commerce or admin operations.
            throw new DemoError(
                "This is a fashion showcase. Shopping and checkout are not available yet."
            );
        },

        async login() {
            throw new DemoError(
                "Administrator access is unavailable in the public showcase."
            );
        },

        async logout() {
            return;
        },

        async reset() {
            throw new DemoError(
                "Reset is unavailable in the public showcase."
            );
        }
    };
}