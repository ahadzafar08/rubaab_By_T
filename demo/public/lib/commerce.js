
//------ public/lib/commerce.js
import { PRODUCTS, FREE_SHIPPING, SHIPPING_FEE, findProduct } from "./catalog.js";

export class DemoError extends Error {
    constructor(message) {
        super(message);
        this.name = "DemoError";
    }
}

export const initialState = () => ({ version: 1, cart: [], orders: [], overrides: {} });
export const lineKey = (id, size) => `${id}:${size}`;
const integer = (value, min, max) => Number.isSafeInteger(value) && value >= min && value <= max;
const requireValue = (condition, message) => { if (!condition) throw new DemoError(message); };
const isRecord = (value) => value !== null && typeof value === "object" && !Array.isArray(value);

export function productsFor(state) {
    return PRODUCTS.map((product) => ({
        ...product,
        priceMinor: state.overrides[product.id]?.priceMinor ?? product.priceMinor,
        stock: { ...product.stock, ...state.overrides[product.id]?.stock },
    }));
}

export function quoteCart(state) {
    const products = productsFor(state);
    const lines = state.cart.map((line) => {
        const product = products.find((candidate) => candidate.id === line.productId);
        requireValue(product && Object.hasOwn(product.stock, line.size), "An item in your bag is no longer available. Reset the demo to recover.");
        return { ...line, product, key: lineKey(line.productId, line.size), totalMinor: product.priceMinor * line.quantity };
    });
    const subtotalMinor = lines.reduce((sum, line) => sum + line.totalMinor, 0);
    const shippingMinor = !lines.length || subtotalMinor >= FREE_SHIPPING ? 0 : SHIPPING_FEE;
    const errors = lines.filter((line) => line.quantity > line.product.stock[line.size])
        .map((line) => `${line.product.name} (${line.size}) has only ${line.product.stock[line.size]} available. Update your bag.`);
    return {
        lines, subtotalMinor, shippingMinor, taxMinor: 0,
        totalMinor: subtotalMinor + shippingMinor,
        count: lines.reduce((sum, line) => sum + line.quantity, 0),
        errors,
        canCheckout: lines.length > 0 && errors.length === 0,
    };
}

export function applyAction(state, action) {
    const products = productsFor(state);
    const product = products.find((item) => item.id === action.productId);
    if (action.type === "cart/add-many") {
        requireValue(Array.isArray(action.items) && action.items.length > 0 && action.items.length <= 5, "Choose between one and five items.");
        let next = state;
        for (const item of action.items) {
            requireValue(isRecord(item), "Choose a valid item.");
            next = applyAction(next, { ...item, type: "cart/add" }).state;
        }
        return { state: next };
    }
    if (action.type === "cart/add" || action.type === "cart/set") {
        requireValue(product, "This piece could not be found.");
        requireValue(Object.hasOwn(product.stock, action.size), "Please choose a size.");
        requireValue(integer(action.quantity, 1, 10), "Choose a quantity between 1 and 10.");
        const existing = state.cart.find((line) => line.productId === product.id && line.size === action.size);
        const quantity = action.type === "cart/add" ? (existing?.quantity ?? 0) + action.quantity : action.quantity;
        requireValue(quantity <= 10, "You can add up to 10 of each size in this demo.");
        requireValue(quantity <= product.stock[action.size], `Only ${product.stock[action.size]} available in ${action.size}.`);
        const cart = state.cart.filter((line) => line.productId !== product.id || line.size !== action.size);
        cart.push({ productId: product.id, size: action.size, quantity });
        return { state: { ...state, cart } };
    }
    if (action.type === "cart/remove") {
        return { state: { ...state, cart: state.cart.filter((line) => line.productId !== action.productId || line.size !== action.size) } };
    }
    if (action.type === "catalog/update") {
        requireValue(product, "This piece could not be found.");
        requireValue(integer(action.priceMinor, 100, 1000000), "The demo price must be between $1 and $10,000.");
        requireValue(isRecord(action.stock), "Enter the inventory for each size.");
        requireValue(Object.keys(action.stock).length === Object.keys(product.stock).length, "Supply inventory for every size.");
        for (const [size, quantity] of Object.entries(action.stock)) {
            requireValue(Object.hasOwn(product.stock, size) && integer(quantity, 0, 100), "Inventory must be a whole number from 0 to 100 for a valid size.");
        }
        return { state: { ...state, overrides: { ...state.overrides, [product.id]: { priceMinor: action.priceMinor, stock: { ...action.stock } } } } };
    }
    if (action.type === "orders/place") {
        requireValue(action.outcome === "approved" || action.outcome === "declined", "Choose a demo payment outcome.");
        if (action.outcome === "declined") throw new DemoError("Demo payment declined. Nothing was charged, and your bag and inventory are unchanged.");
        requireValue(/^DEMO-[A-Z0-9]{12}$/.test(action.id), "The demo order reference is invalid.");
        requireValue(typeof action.createdAt === "string" && Number.isFinite(Date.parse(action.createdAt)), "The order date is invalid.");
        const previous = state.orders.find((order) => order.id === action.id);
        if (previous) {
            requireValue(state.cart.length === 0, "This order reference was already used. Please try again.");
            return { state, result: previous };
        }
        const quote = quoteCart(state);
        requireValue(quote.lines.length > 0, "Your bag is empty.");
        requireValue(quote.errors.length === 0, quote.errors[0]);
        const overrides = { ...state.overrides };
        for (const line of quote.lines) {
            const current = overrides[line.productId] ?? { priceMinor: line.product.priceMinor, stock: { ...line.product.stock } };
            overrides[line.productId] = {
                ...current,
                stock: { ...current.stock, [line.size]: current.stock[line.size] - line.quantity },
            };
        }
        const order = {
            id: action.id, createdAt: action.createdAt, status: "Placed",
            subtotalMinor: quote.subtotalMinor, shippingMinor: quote.shippingMinor, totalMinor: quote.totalMinor,
            lines: quote.lines.map((line) => ({
                productId: line.productId, name: line.product.name, size: line.size,
                quantity: line.quantity, priceMinor: line.product.priceMinor,
            })),
        };
        return { state: { ...state, cart: [], overrides, orders: [order, ...state.orders].slice(0, 50) }, result: order };
    }
    if (action.type === "orders/fulfill" || action.type === "orders/refund") {
        const order = state.orders.find((item) => item.id === action.id);
        requireValue(order, "This demo order was not found in this browser.");
        const next = action.type === "orders/refund" ? "Refunded" : action.status;
        const allowed = { Placed: ["Packed", "Refunded"], Packed: ["Shipped", "Refunded"], Shipped: ["Refunded"], Refunded: [] };
        requireValue(allowed[order.status].includes(next), "That order status change is not available.");
        return { state: { ...state, orders: state.orders.map((item) => item.id === order.id ? { ...item, status: next } : item) } };
    }
    throw new DemoError("This demo action is not supported.");
}

export function validateSavedState(value) {
    requireValue(isRecord(value) && value.version === 1, "Saved demo data uses an unsupported format.");
    requireValue(Array.isArray(value.cart) && value.cart.length <= 60, "Saved bag data is invalid.");
    requireValue(Array.isArray(value.orders) && value.orders.length <= 50 && isRecord(value.overrides), "Saved demo data is invalid.");
    const seen = new Set();
    const cart = value.cart.map((line) => {
        requireValue(isRecord(line), "Saved bag data is invalid.");
        const product = findProduct(line.productId);
        requireValue(product && Object.hasOwn(product.stock, line.size) && integer(line.quantity, 1, 10), "Saved bag data contains an invalid item.");
        const key = lineKey(line.productId, line.size);
        requireValue(!seen.has(key), "Saved bag contains duplicate items.");
        seen.add(key);
        return { productId: product.id, size: line.size, quantity: line.quantity };
    });
    let clean = { ...initialState(), cart };
    for (const [productId, override] of Object.entries(value.overrides)) {
        requireValue(isRecord(override), "Saved product settings are invalid.");
        clean = applyAction(clean, { type: "catalog/update", productId, priceMinor: override.priceMinor, stock: override.stock }).state;
    }
    const orderIds = new Set();
    const orders = value.orders.map((order) => {
        requireValue(isRecord(order) && /^DEMO-[A-Z0-9]{12}$/.test(order.id) && !orderIds.has(order.id), "Saved order data is invalid.");
        orderIds.add(order.id);
        requireValue(typeof order.createdAt === "string" && Number.isFinite(Date.parse(order.createdAt)), "Saved order dates are invalid.");
        requireValue(["Placed", "Packed", "Shipped", "Refunded"].includes(order.status), "Saved order status is invalid.");
        requireValue(Array.isArray(order.lines) && order.lines.length > 0 && order.lines.length <= 60, "Saved order lines are invalid.");
        const lines = order.lines.map((line) => {
            requireValue(isRecord(line), "Saved order line is invalid.");
            const product = findProduct(line.productId);
            requireValue(product && Object.hasOwn(product.stock, line.size), "Saved order product is invalid.");
            requireValue(typeof line.name === "string" && line.name.length <= 100 && integer(line.quantity, 1, 10) && integer(line.priceMinor, 100, 1000000), "Saved order amounts are invalid.");
            return { productId: product.id, name: line.name, size: line.size, quantity: line.quantity, priceMinor: line.priceMinor };
        });
        const subtotalMinor = lines.reduce((total, line) => total + line.priceMinor * line.quantity, 0);
        requireValue(order.subtotalMinor === subtotalMinor && [0, SHIPPING_FEE].includes(order.shippingMinor) && order.totalMinor === subtotalMinor + order.shippingMinor, "Saved order totals do not match.");
        return { id: order.id, createdAt: order.createdAt, status: order.status, lines, subtotalMinor, shippingMinor: order.shippingMinor, totalMinor: order.totalMinor };
    });
    return { ...clean, orders };
}
