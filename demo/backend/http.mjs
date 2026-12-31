import { HttpError } from "./store.mjs";

const routes = new Set(["/api/state", "/api/actions", "/api/admin/login", "/api/admin/logout", "/api/reset"]);
function cookie(token, backend) {
    return `dastoor_session=${token}; Path=/; HttpOnly; SameSite=Strict; Max-Age=${Math.floor(backend.sessionTtlMs / 1000)}`;
}
async function readJson(request, limit) {
    if (!/^application\/json(?:\s*;.*)?$/i.test(request.headers["content-type"] ?? "")) {
        throw new HttpError(400, "Send a JSON request with Content-Type: application/json.");
    }
    if (request.headers["content-encoding"] && request.headers["content-encoding"] !== "identity") {
        throw new HttpError(400, "Encoded request bodies are not supported.");
    }
    if (Number(request.headers["content-length"]) > limit) throw new HttpError(413, "The request body is too large.");
    const chunks = [];
    let length = 0;
    for await (const chunk of request.iterator({ destroyOnReturn: false })) {
        length += chunk.length;
        if (length > limit) throw new HttpError(413, "The request body is too large.");
        chunks.push(chunk);
    }
    try {
        const body = JSON.parse(Buffer.concat(chunks).toString("utf8"));
        if (!body || typeof body !== "object" || Array.isArray(body)) throw new Error();
        return body;
    } catch { throw new HttpError(400, "The request must contain a valid JSON object."); }
}

export function apiHandler(backend, { bodyLimit = 16384, logger = console } = {}) {
    return async (request, response, pathname, headers) => {
        const json = (status, body) => {
            response.writeHead(status, { ...headers, "Content-Type": "application/json; charset=utf-8" });
            response.end(JSON.stringify(body));
        };
        try {
            if (!routes.has(pathname)) throw new HttpError(404, "API route not found.");
            const expectedMethod = pathname === "/api/state" ? "GET" : "POST";
            if (request.method !== expectedMethod) {
                response.setHeader("Allow", expectedMethod);
                throw new HttpError(405, "This API method is not supported.");
            }
            if (request.method === "POST") {
                const origin = `http://${request.headers.host}`;
                if (request.headers.origin !== origin || (request.headers["sec-fetch-site"] && request.headers["sec-fetch-site"] !== "same-origin")) {
                    throw new HttpError(403, "A same-origin request is required.");
                }
            }
            const body = request.method === "POST" ? await readJson(request, bodyLimit) : undefined;
            const token = (request.headers.cookie ?? "").split(";").map((part) => part.trim())
                .find((part) => part.startsWith("dastoor_session="))?.slice("dastoor_session=".length);
            const session = backend.resolveSession(token);
            if (session.token) response.setHeader("Set-Cookie", cookie(session.token, backend));
            let result;
            if (pathname === "/api/state") result = backend.state(session.sessionHash);
            if (pathname === "/api/actions") result = backend.action(session.sessionHash, body);
            if (pathname === "/api/reset") result = backend.reset(session.sessionHash);
            if (pathname === "/api/admin/login" || pathname === "/api/admin/logout") {
                const auth = pathname.endsWith("/login")
                    ? await backend.login(session.sessionHash, body, request.socket.remoteAddress ?? "loopback")
                    : backend.logout(session.sessionHash);
                response.setHeader("Set-Cookie", cookie(auth.token, backend));
                result = auth.body;
            }
            json(200, result);
        } catch (error) {
            if (!(error instanceof HttpError)) logger.error("Demo API request failed:", error);
            if (error.status === 429) response.setHeader("Retry-After", String(error.retryAfter ?? 900));
            if (error.status === 413) {
                response.setHeader("Connection", "close");
                request.resume();
            }
            json(error instanceof HttpError ? error.status : 500,
                { error: error instanceof HttpError ? error.message : "The local backend could not complete this request." });
        }
    };
}