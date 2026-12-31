import { describe, it } from "node:test";
import assert from "node:assert/strict";
import { BRAND, BRAND_NAME, PRODUCTS } from "../public/lib/catalog.js";
import { initialState, applyAction } from "../public/lib/commerce.js";
import { header, footer, page, bagDialog, mobileNavigation, navigationIsActive } from "../public/lib/views.js";
import { garmentArt } from "../public/lib/art.js";

const ui = { heroIndex: 0, homeFilter: "all", galleryIndex: 0 };
const render = (path, state = initialState()) => page(new URL(path, "http://127.0.0.1:4173"), state, ui);

describe("demo page rendering", () => {
    it("uses Dastoor as the primary brand and by TK as its secondary signature", () => {
        assert.equal(BRAND, "Dastoor by TK");
        assert.equal(BRAND_NAME, "Dastoor");
        for (const html of [header(initialState()), footer()]) {
            assert.match(html, /class="wordmark" aria-label="Dastoor by TK home"/);
            assert.match(html, /class="wordmark__name">Dastoor<\/span>/);
            assert.match(html, /class="wordmark__signature">by <strong>TK<\/strong>/);
            assert.doesNotMatch(html, /Studio Store|STUDIO/);
        }
        for (const path of ["/", "/about", "/contact", "/terms", "/admin"]) {
            assert.match(render(path).html, /Dastoor/);
            assert.doesNotMatch(render(path).html, /Studio Store|STUDIO/);
        }
    });
    it("renders every promised public route with content and no undefined fields", () => {
        for (const path of ["/", "/collections", "/cart", "/checkout", "/admin", "/about", "/contact", "/faq", "/shipping", "/returns", "/privacy", "/terms", ...PRODUCTS.map((product) => `/products/${product.slug}`)]) {
            const result = render(path);
            assert.ok(result.title.length > 2, path);
            assert.ok(result.html.length > 200, path);
            assert.doesNotMatch(result.html, /undefined|NaN/, path);
        }
    });
    it("renders hero controls and explicit no-payment messaging", () => {
        const html = header(initialState()) + render("/").html + footer();
        assert.match(html, /hero-prev/);
        assert.match(html, /hero-next/);
        assert.match(html, /NO REAL PAYMENTS/);
        assert.match(html, /Admin preview/);
    });
    it("uses shared theme surfaces without retaining tiny inline text overrides", () => {
        const home = render("/").html;
        for (const token of ["--stage-bg", "--accent-wash", "--mist"]) {
            assert.ok(home.includes(`--tile-bg:var(${token})`));
        }
        for (const path of ["/", "/collections", "/products/terra-set", "/checkout", "/admin"]) {
            assert.doesNotMatch(render(path).html, /font-size:\s*(?:[0-9]|1[01])px/);
        }
    });
    it("marks the hero and shopping cards for progressive pointer effects", () => {
        const html = render("/").html;
        assert.match(html, /id="hero-stage"[^>]*data-motion-surface="hero"[^>]*aria-roledescription="carousel"/);
        assert.equal((html.match(/data-motion-surface="collection"/g) || []).length, 3);
        assert.equal((html.match(/class="collection-art"/g) || []).length, 3);
        assert.equal((html.match(/data-motion-surface="product"/g) || []).length, 4);
        assert.match(html, /aria-label="Choose a featured look"/);
    });
    it("paginates the twelve demo products into eight then four cards", () => {
        assert.equal((render("/collections").html.match(/class="product-card/g) || []).length, 8);
        assert.equal((render("/collections?page=2").html.match(/class="product-card/g) || []).length, 4);
    });
    it("escapes arbitrary search text and produces a meaningful empty state", () => {
        const html = render(`/collections?q=${encodeURIComponent('<script>alert("x")</script>')}`).html;
        assert.doesNotMatch(html, /<script>/);
        assert.match(html, /&lt;script&gt;/);
        assert.match(html, /Nothing here just yet/);
    });
    it("does not create an order when a confirmation URL is fabricated", () => {
        const state = initialState();
        const html = render("/checkout?order=DEMO-123456ABCDEF", state).html;
        assert.match(html, /No order was created/);
        assert.equal(state.orders.length, 0);
    });
    it("provides session order history without exposing administrative mutation controls", () => {
        const cart = applyAction(initialState(), { type: "cart/add", productId: "terra-set", size: "S", quantity: 1 }).state;
        const state = applyAction(cart, { type: "orders/place", outcome: "approved", id: "DEMO-123456ABCDEF", createdAt: "2026-12-30T12:00:00.000Z" }).state;
        const html = render("/checkout?history=1", state).html;
        assert.match(html, /A little order history/);
        assert.match(html, /href="\/checkout\?order=DEMO-123456ABCDEF"/);
        assert.match(html, /Refresh order status/);
        assert.doesNotMatch(html, /data-action="refund-order"|data-action="fulfill-order"/);
    });
    it("uses a fixed fictional address and never exposes card fields", () => {
        const state = applyAction(initialState(), { type: "cart/add", productId: "terra-set", size: "S", quantity: 1 }).state;
        const html = render("/checkout", state).html;
        assert.match(html, /guest@example.test/);
        assert.match(html, /value="declined"/);
        assert.match(html, /Place demo order/);
        assert.doesNotMatch(html, /name="(card|cvv|pan|expiry)"/);
    });
    it("gates admin controls behind sign-in and explains private account provisioning", () => {
        assert.match(render("/admin").html, /Admin setup is required/);
        assert.doesNotMatch(render("/admin").html, /data-form="inventory"/);
        const login = page(new URL("http://localhost/admin"), initialState(), { ...ui, admin: { authenticated: false, configured: true } }).html;
        assert.match(login, /data-form="admin-login"/);
        assert.match(login, /type="password"/);
        assert.doesNotMatch(login, /data-form="inventory"/);
        const dashboard = page(new URL("http://localhost/admin"), initialState(), { ...ui, admin: { authenticated: true, configured: true, username: "owner" } }).html;
        assert.match(dashboard, /data-form="inventory"/);
        assert.match(dashboard, /data-action="admin-logout"/);
        assert.match(bagDialog(initialState()), /Room for a favourite/);
    });
    it("produces unique original artwork definitions without remote image references", () => {
        const first = garmentArt(PRODUCTS[0]);
        const second = garmentArt(PRODUCTS[0]);
        const id = first.match(/id="([^"]+)"/)[1];
        assert.ok(!second.includes(`id="${id}"`));
        assert.doesNotMatch(first, /<image|https:\/\//);
        assert.match(first, /-weave"/);
        assert.match(first, /-cloth"/);
        assert.match(first, /stroke-dasharray="1 7"/);
        assert.match(first, /radialGradient[^>]*-skin"/);
    });
    it("reports an unknown product with a not-found view", () => {
        assert.match(render("/products/nonexistent").html, /Not found/);
    });
});

describe("navigation selection and accessibility", () => {
    const desktopKeys = ["collection", "new", "story"];
    const mobileKeys = ["all", "new", "sets", "dresses", "scarves", "story", "contact", "admin"];
    const cases = [
        ["/", null, null],
        ["/collections", "collection", "all"],
        ["/collections/?collection=all", "collection", "all"],
        ["/collections?collection=unknown", "collection", "all"],
        ["/collections?collection=sets&size=S", "collection", "sets"],
        ["/collections?collection=dresses", "collection", "dresses"],
        ["/collections?collection=scarves", "collection", "scarves"],
        ["/collections?sort=new", "new", "new"],
        ["/collections?collection=sets&sort=new", "new", "new"],
        ["/products/terra-set?sort=new", "collection", "all"],
        ["/about/?sort=new", "story", "story"],
        ["/contact", null, "contact"],
        ["/admin", null, "admin"],
        ["/cart", null, null],
    ];
    for (const [path, desktop, mobile] of cases) {
        it(`selects the correct navigation item for ${path}`, () => {
            const url = new URL(path, "http://127.0.0.1:4173");
            assert.deepEqual(desktopKeys.filter((key) => navigationIsActive(key, url)), desktop ? [desktop] : []);
            assert.deepEqual(mobileKeys.filter((key) => navigationIsActive(key, url)), mobile ? [mobile] : []);
        });
    }
    it("exposes a single current page per navigation group and hides decorative hints", () => {
        const url = new URL("http://127.0.0.1:4173/collections?sort=new");
        for (const html of [header(initialState(), url), mobileNavigation(url)]) {
            assert.equal((html.match(/aria-current="page"/g) || []).length, 1);
            assert.match(html, /data-nav-key="new"[^>]*class="nav-link is-active"[^>]*aria-current="page"/);
            assert.match(html, /class="nav-link__hint" aria-hidden="true"/);
            assert.match(html, /nav-link__icon/);
        }
    });
    it("marks the collection as a parent location on product pages", () => {
        const url = new URL("http://127.0.0.1:4173/products/terra-set");
        assert.match(header(initialState(), url), /data-nav-key="collection"[^>]*aria-current="location"/);
        assert.match(mobileNavigation(url), /data-nav-key="all"[^>]*aria-current="location"/);
    });
    it("identifies header controls as native-dialog triggers", () => {
        const html = header(initialState());
        assert.equal((html.match(/data-dialog-trigger aria-haspopup="dialog" aria-controls="dialog" aria-expanded="false"/g) || []).length, 3);
        assert.match(mobileNavigation(new URL("http://localhost/")), /aria-label="Mobile navigation"/);
    });
});