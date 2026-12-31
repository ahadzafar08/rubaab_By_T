//--- public/lib/store.js
import { DemoError, applyAction, initialState, validateSavedState } from "./commerce.js";

export const STORAGE_KEY = "studio-store-demo-v1";

export function createStore(storage) {
    let state = initialState();
    let warning = "";
    const listeners = new Set();
    function read() {
        const saved = storage.getItem(STORAGE_KEY);
        if (!saved) return initialState();
        if (saved.length > 250000) throw new DemoError("Saved demo data is too large. Reset this demo to recover.");
        return validateSavedState(JSON.parse(saved));
    }
    function reportReadError(error) {
        warning = `Browser data could not be loaded: ${error.message} Use Reset demo to recover.`;
    }
    try { state = read(); } catch (error) { reportReadError(error); }
    const publish = () => listeners.forEach((listener) => listener(state));
    return {
        getState: () => state,
        getWarning: () => warning,
        subscribe(listener) {
            listeners.add(listener);
            return () => listeners.delete(listener);
        },
        dispatch(action) {
            let current;
            try { current = read(); } catch (error) {
                reportReadError(error);
                publish();
                throw new DemoError(warning);
            }
            const result = applyAction(current, action);
            const encoded = JSON.stringify(result.state);
            if (encoded.length > 250000) throw new DemoError("This browser's demo history is full. Reset the demo before adding more sample data.");
            try { storage.setItem(STORAGE_KEY, encoded); } catch (error) {
                throw new DemoError(`Your browser could not save this change (${error.message}). Nothing was changed. Enable local storage or reset the demo.`);
            }
            state = result.state;
            warning = "";
            publish();
            return result.result;
        },
        refresh() {
            try {
                state = read();
                warning = "";
            } catch (error) { reportReadError(error); }
            publish();
        },
        reset() {
            try { storage.removeItem(STORAGE_KEY); } catch (error) {
                throw new DemoError(`Could not reset browser data: ${error.message}`);
            }
            state = initialState();
            warning = "";
            publish();
        },
    };
}
//---- test/store.test.mjs
