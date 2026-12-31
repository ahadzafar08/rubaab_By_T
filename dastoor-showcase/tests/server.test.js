
import { before, after, describe, it } from "node:test";
import assert from "node:assert/strict";
import { once } from "node:events";
import { get } from "node:http";
import { createDemoServer } from "../server.mjs";

let server;
let base;
before(async () => {
    server = createDemoServer();
    server.listen(0, "127.0.0.1");
    await once(server, "listening");
    base = `http://127.0.0.1:${server.address().port}`;
});
after(async () => {
    server.closeAllConnections();
    await new Promise((resolve) => server.close(resolve));
});

describe("loopback-only static demo server", () => {
    it("serves the homepage and deep links with a non-indexable HTML shell", async () => {
        for (const path of ["/", "/collections?size=S", "/products/terra-set", "/cart", "/checkout", "/admin", "/about", "/contact", "/faq", "/privacy"]) {
            const response = await fetch(`${base}${path}`);
            assert.equal(response.status, 200, path);
            assert.match(response.headers.get("content-type"), /text\/html/);
            assert.match(response.headers.get("x-robots-tag"), /noindex/);
            assert.match(await response.text(), /Dastoor by TK/);
        }
    });
    it("serves every application module and stylesheet with the right content type", async () => {
        for (const path of ["/app.js", "/lib/catalog.js", "/lib/commerce.js", "/lib/store.js", "/lib/views.js", "/lib/art.js", "/lib/motion.js", "/lib/utils.js", "/styles.css", "/favicon.svg"]) {
            const response = await fetch(`${base}${path}`);
            assert.equal(response.status, 200, path);
            assert.ok(Number(response.headers.get("content-length")) > 0);
            assert.equal(response.headers.get("x-content-type-options"), "nosniff");
        }
    });
    it("serves both self-hosted fonts with WOFF2 content types and their licences", async () => {
        for (const [font, license] of [
            ["viaoda-libre-latin.woff2", "viaoda-libre-license.txt"],
            ["instrument-sans-latin.woff2", "instrument-sans-license.txt"],
        ]) {
            const response = await fetch(`${base}/fonts/${font}`);
            assert.equal(response.status, 200, font);
            assert.equal(response.headers.get("content-type"), "font/woff2");
            const bytes = Buffer.from(await response.arrayBuffer());
            assert.equal(bytes.subarray(0, 4).toString("ascii"), "wOF2");
            assert.ok(bytes.length > 1000);
            assert.equal(bytes.readUInt32BE(8), bytes.length, "The font download must be complete.");
            const licenseResponse = await fetch(`${base}/fonts/${license}`);
            assert.equal(licenseResponse.status, 200, license);
            assert.match(await licenseResponse.text(), /SIL OPEN FONT LICENSE Version 1\.1/);
        }
    });
    it("preloads local fonts and maps display and UI typography without external requests", async () => {
        const html = await (await fetch(base)).text();
        for (const font of ["viaoda-libre-latin.woff2", "instrument-sans-latin.woff2"]) {
            assert.ok(html.includes(`rel="preload" href="/fonts/${font}" as="font" type="font/woff2" crossorigin`));
        }
        const css = await (await fetch(`${base}/styles.css`)).text();
        assert.match(css, /--disp:\s*"Viaoda Libre"/);
        assert.match(css, /--body:\s*"Instrument Sans"/);
        assert.match(css, /font-weight:\s*400 700/);
        assert.equal((css.match(/font-display:\s*swap/g) || []).length, 2);
        assert.match(css, /h1, h2, h3\s*\{[^}]*font-family:\s*var\(--disp\)/);
        assert.match(css, /body\s*\{[^}]*var\(--body\)/);
        assert.match(css, /\.stat strong\s*\{[^}]*var\(--body\)/);
        assert.doesNotMatch(css, /@import|url\(["']?https?:|var\(--(?:serif|sans)\)/);
    });
    it("serves the reference-inspired palette and a larger readable type scale", async () => {
        const css = await (await fetch(`${base}/styles.css`)).text();
        const root = css.match(/:root\s*\{([^}]+)\}/)[1];
        const tokens = Object.fromEntries([...root.matchAll(/(--[\w-]+):\s*([^;]+);/g)].map((match) => [match[1], match[2].trim()]));
        assert.equal(tokens["--paper"], "#fff");
        assert.equal(tokens["--ink"], "#161413");
        assert.equal(tokens["--mist"], "#f5f3ef");
        assert.equal(tokens["--rani"], "#7a1c2e");
        assert.equal(tokens["--soft"], "#5f5a56");
        assert.equal(tokens["--stage-bg"], "#f1ece6");
        assert.ok(parseFloat(tokens["--text-body"]) * 16 >= 17, "Body copy is at least 17px at the default root size.");
        assert.ok(parseFloat(tokens["--text-xs"]) * 16 >= 12, "Small UI text is at least 12px at the default root size.");
        assert.match(css, /\.hero h1\s*\{[^}]*clamp\(56px,\s*7\.2vw,\s*108px\)/);
        assert.match(css, /\.section-heading h2\s*\{[^}]*clamp\(42px,\s*5\.3vw,\s*76px\)/);
        assert.match(css, /\.button\s*\{[^}]*background:\s*var\(--ink\)/);
        assert.match(css, /\.bag-count\s*\{[^}]*background:\s*var\(--rani\)/);
        assert.match(css, /\.footer\s*\{[^}]*background:\s*var\(--mist\)/);
        assert.doesNotMatch(css, /var\(--green\)|#293e32|#edf0e5|font-size:\s*(?:[0-9]|1[01])px/);
        const luminance = (hex) => {
            const channels = hex.length === 4 ? [...hex.slice(1)].map((value) => value.repeat(2)) : hex.slice(1).match(/.{2}/g);
            return channels.map((value) => {
                const channel = parseInt(value, 16) / 255;
                return channel <= .04045 ? channel / 12.92 : ((channel + .055) / 1.055) ** 2.4;
            }).reduce((sum, value, index) => sum + value * [.2126, .7152, .0722][index], 0);
        };
        for (const text of ["--ink", "--soft", "--rani"]) {
            for (const surface of ["--paper", "--mist", "--accent-wash"]) {
                const light = luminance(tokens[surface]);
                const dark = luminance(tokens[text]);
                assert.ok((Math.max(light, dark) + .05) / (Math.min(light, dark) + .05) >= 4.5, `${text} must remain readable on ${surface}.`);
            }
        }
        const html = await (await fetch(base)).text();
        assert.match(html, /name="theme-color" content="#ffffff"/);
        const favicon = await (await fetch(`${base}/favicon.svg`)).text();
        assert.match(favicon, /fill="#161413"/);
    });
    it("serves Dastoor branding and interactive, keyboard-aware navigation styling", async () => {
        const html = await (await fetch(base)).text();
        assert.match(html, /<title>Dastoor by TK \| Beautifully everyday<\/title>/);
        assert.doesNotMatch(html, /Studio Store|STUDIO STORE/);
        const favicon = await (await fetch(`${base}/favicon.svg`)).text();
        assert.match(favicon, /<title>Dastoor by TK<\/title>/);
        const css = await (await fetch(`${base}/styles.css`)).text();
        assert.match(css, /a\.wordmark\s*\{[^}]*clamp\(56px,\s*5\.2vw,\s*82px\)/);
        assert.match(css, /\.header-nav\s*\{[^}]*clamp\(18px,\s*1\.4vw,\s*22px\)/);
        assert.match(css, /\.wordmark__signature\s*\{[^}]*var\(--body\)/);
        assert.match(css, /\.nav-link:is\(:hover,\s*:focus-visible,\s*\.is-active\)::after/);
        assert.match(css, /\.nav-link__hint\s*\{[^}]*transition:/);
        assert.match(css, /\.menu-dialog \.dialog-top\s*\{[^}]*position:\s*sticky/);
        assert.match(css, /@media\s*\(prefers-reduced-motion:\s*reduce\)[\s\S]*\.wordmark \.wordmark__name[\s\S]*transform:\s*none !important/);
    });
    it("ships layered scene transitions and stronger hover zoom with motion-reduction support", async () => {
        const css = await (await fetch(`${base}/styles.css`)).text();
        assert.match(css, /\.stage-world\s*\{[^}]*transform-style:\s*preserve-3d/);
        assert.match(css, /\.stage-figure\s*\{[^}]*transition:\s*transform 1s/);
        assert.match(css, /\.stage-figure\[data-slot="front"\]\s*\{[^}]*--look-scale:\s*1\.1/);
        assert.match(css, /\.collection-tile:is\(:hover,\s*:focus-visible,\s*:active\) \.collection-art\s*\{[^}]*scale\(1\.2\)/);
        assert.match(css, /\.product-card:is\(:hover,\s*:focus-within\) \.product-picture \.garment-art\s*\{[^}]*scale\(1\.14\)/);
        assert.match(css, /touch-action:\s*pan-y pinch-zoom/);
        assert.match(css, /var\(--pointer-x/);
        const reduced = css.slice(css.lastIndexOf("@media (prefers-reduced-motion: reduce)"));
        assert.match(reduced, /\.stage-world\s*\{\s*animation:\s*none/);
        assert.match(reduced, /\.collection-tile::after\s*\{\s*display:\s*none/);
        assert.doesNotMatch(reduced, /\.stage-figure/, "Reduced motion must preserve the slide positions.");
    });
    it("returns 404 for missing products, pages, and private project files", async () => {
        for (const path of ["/products/nonexistent", "/not-a-page", "/server.mjs", "/package.json", "/.env", "/%2e%2e/server.mjs"]) {
            assert.equal((await fetch(`${base}${path}`)).status, 404, path);
        }
    });
    it("rejects malformed and backslash paths", async () => {
        assert.equal((await fetch(`${base}/%FF`)).status, 400);
        assert.equal((await fetch(`${base}/lib%5Ccatalog.js`)).status, 400);
    });
    it("rejects non-loopback Host headers and unsupported methods", async () => {
        const status = await new Promise((resolve, reject) => {
            get(base, { headers: { Host: "example.com" } }, (response) => {
                response.resume();
                resolve(response.statusCode);
            }).on("error", reject);
        });
        assert.equal(status, 403);
        const response = await fetch(`${base}/checkout`, { method: "POST" });
        assert.equal(response.status, 405);
        assert.equal(response.headers.get("allow"), "GET, HEAD");
    });
    it("supports HEAD without sending a body", async () => {
        const response = await fetch(base, { method: "HEAD" });
        assert.equal(response.status, 200);
        assert.equal(await response.text(), "");
        assert.ok(Number(response.headers.get("content-length")) > 0);
    });
});

