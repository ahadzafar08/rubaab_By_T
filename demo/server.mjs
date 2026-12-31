//--- server.mjs
import { createServer } from "node:http";
import { readFile, stat } from "node:fs/promises";
import { dirname, extname, resolve, sep } from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";
import { BRAND, PRODUCTS } from "./public/lib/catalog.js";
import { createBackend } from "./backend/store.mjs";
import { apiHandler } from "./backend/http.mjs";


const publicRoot = resolve(dirname(fileURLToPath(import.meta.url)), "public");
const pages = new Set([
    "/", "/collections", "/cart", "/checkout", "/admin", "/about",
    "/contact", "/faq", "/shipping", "/returns", "/privacy", "/terms",
]);
const types = {
    ".html": "text/html; charset=utf-8",
    ".css": "text/css; charset=utf-8",
    ".js": "text/javascript; charset=utf-8",

    // Images
    ".svg": "image/svg+xml",
    ".jpg": "image/jpeg",
    ".jpeg": "image/jpeg",
    ".png": "image/png",
    ".webp": "image/webp",
    ".avif": "image/avif",

    // Fonts
    ".woff2": "font/woff2",

    // Text
    ".txt": "text/plain; charset=utf-8",
};
const headers = {
    "Cache-Control": "no-store",
    "X-Content-Type-Options": "nosniff",
    "X-Frame-Options": "DENY",
    "X-Robots-Tag": "noindex, nofollow",
    "Referrer-Policy": "no-referrer",

    "Content-Security-Policy": [
        "default-src 'self'",
        "script-src 'self'",
        "style-src 'self' 'unsafe-inline'",
        "img-src 'self' https://images.unsplash.com data:",
        "connect-src 'self'",
        "font-src 'self'",
        "base-uri 'self'",
        "form-action 'self'",
        "frame-ancestors 'none'"
    ].join("; "),
};

export function createDemoServer(options = {}) {
    const backend = options.backend ?? createBackend(options);
    const handleApi = apiHandler(backend, options);
    const server = createServer(async (request, response) => {
        const finish = (status, message) => {
            const isApi = /^\/api(?:\/|\?|$)/.test(request.url ?? "");
            response.writeHead(status, { ...headers, "Content-Type": isApi ? "application/json; charset=utf-8" : "text/plain; charset=utf-8" });
            response.end(request.method === "HEAD" ? undefined : isApi ? JSON.stringify({ error: message }) : message);
        };
        if (!/^(localhost|127\.0\.0\.1)(:\d+)?$/.test(request.headers.host ?? "")) {
            return finish(403, "This demonstration is available on localhost only.");
        }
        let pathname;
        try {
            pathname = decodeURIComponent(new URL(request.url, "http://localhost").pathname);
        } catch {
            return finish(400, "Invalid URL.");
        }
        if (pathname.includes("\0") || pathname.includes("\\") || pathname.split("/").includes("..")) {
            return finish(400, "Invalid path.");
        }
        if (pathname === "/api" || pathname.startsWith("/api/")) {
            return handleApi(request, response, pathname, headers);
        }
        if (!["GET", "HEAD"].includes(request.method)) {
            response.setHeader("Allow", "GET, HEAD");
            return finish(405, "Use the local demo API for supported mutations. Payments remain simulated.");
        }
        const productMatch = pathname.match(/^\/products\/([^/]+)\/?$/);
        const knownProduct = productMatch && PRODUCTS.some((product) => product.slug === productMatch[1]);
        const pagePath = pathname.replace(/\/$/, "") || "/";
        const isPage = pages.has(pagePath) || productMatch;
        const file = isPage ? resolve(publicRoot, "index.html") : resolve(publicRoot, `.${pathname}`);
        if (!file.startsWith(`${publicRoot}${sep}`) || (!isPage && !types[extname(file)])) {
            return finish(404, "Not found.");
        }
        try {
            if (!(await stat(file)).isFile()) return finish(404, "Not found.");
            const content = await readFile(file);
            response.writeHead(productMatch && !knownProduct ? 404 : 200, {
                ...headers,
                "Content-Type": types[extname(file)],
                "Content-Length": content.length,
            });
            response.end(request.method === "HEAD" ? undefined : content);
        } catch (error) {
            if (error.code === "ENOENT" || error.code === "ENOTDIR") return finish(404, "Not found.");
            console.error("Unable to serve demo asset:", error.message);
            finish(500, "Unable to load this demo page.");
        }
    });
    server.backend = backend;
    if (!options.backend) server.on("close", () => backend.close());
    server.requestTimeout = 15000;
    server.headersTimeout = 10000;
    return server;
}

if (process.argv[1] && import.meta.url === pathToFileURL(resolve(process.argv[1])).href) {
    if (process.env.NODE_ENV === "production") {
        console.error("This is a local preview, not a production storefront. Use a development environment.");
        process.exitCode = 1;
    } else {
        const port = Number(process.env.PORT || 4173);
        if (!Number.isInteger(port) || port < 1 || port > 65535) {
            console.error("PORT must be an integer from 1 to 65535.");
            process.exitCode = 1;
        } else {
            const server = createDemoServer({ databasePath: resolve(publicRoot, "..", "data", "dastoor.sqlite") });
            server.on("error", (error) => {
                console.error(`Cannot start the demo: ${error.message}`);
                process.exitCode = 1;
            });
            server.listen(port, "127.0.0.1", () => {
                console.log(`${BRAND} demo: http://127.0.0.1:${port}`);
                console.log("Local SQLite demo data. Protected local admin. Payments are simulated; no real charges.");
                console.log("Press Ctrl+C to stop.");
            });
        }
    }
}