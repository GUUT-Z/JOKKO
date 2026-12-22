import assert from "node:assert/strict";
import { spawn } from "node:child_process";
import { access, mkdtemp, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import path from "node:path";
import { setTimeout as delay } from "node:timers/promises";
import { after, before, test } from "node:test";

const port = 43127;
const origin = "http://jokko.test";
const baseUrl = `http://127.0.0.1:${port}`;
const temporaryDataDirectory = await mkdtemp(path.join(tmpdir(), "jokko-server-test-"));
let server;
let ownerCookie;
let ownerCsrf;

async function request(pathname, { method = "GET", body, cookie, csrf, includeOrigin = true, revision } = {}) {
    const headers = {};
    if (includeOrigin) headers.Origin = origin;
    if (body !== undefined) headers["Content-Type"] = "application/json";
    if (cookie) headers.Cookie = cookie;
    if (csrf) headers["X-CSRF-Token"] = csrf;
    if (revision !== undefined) headers["If-Match"] = String(revision);
    const response = await fetch(`${baseUrl}${pathname}`, { method, headers, body: body === undefined ? undefined : JSON.stringify(body) });
    const text = response.status === 204 ? "" : await response.text();
    return { status: response.status, body: text ? JSON.parse(text) : null, cookie: response.headers.get("set-cookie")?.split(";")[0] };
}

before(async () => {
    server = spawn(process.execPath, ["server/index.mjs"], {
        cwd: path.resolve("."),
        env: { ...process.env, NODE_ENV: "development", PORT: String(port), HOST: "127.0.0.1", APP_ORIGIN: origin, JOKKO_DATA_DIR: temporaryDataDirectory },
        stdio: "ignore",
    });
    server.once("exit", (code) => { if (code !== null) process.exitCode = code; });
    for (let attempt = 0; attempt < 80; attempt += 1) {
        try { if ((await fetch(`${baseUrl}/api/health`)).ok) return; } catch { /* server is still starting */ }
        await delay(100);
    }
    throw new Error("Serveur de test non démarré.");
});

after(async () => {
    if (server && server.exitCode === null) {
        server.kill("SIGTERM");
        await Promise.race([new Promise((resolve) => server.once("exit", resolve)), delay(2_000)]);
    }
    const root = path.resolve(tmpdir());
    const target = path.resolve(temporaryDataDirectory);
    if (target.startsWith(`${root}${path.sep}`)) await rm(target, { recursive: true, force: true });
});

test("comptes, sessions, validation, rôles et séparation des espaces", async () => {
    const anonymous = await request("/api/data");
    assert.equal(anonymous.status, 401);

    const registration = await request("/api/auth/register", { method: "POST", body: {
        name: "Propriétaire Test", email: "owner@example.test", organizationName: "Espace Alpha", password: "une-phrase-secrete-avec-assez-de-caracteres",
    } });
    assert.equal(registration.status, 201);
    ownerCookie = registration.cookie;
    ownerCsrf = registration.body.csrfToken;
    assert.ok(ownerCookie?.startsWith("jokko_session="));
    assert.equal(registration.body.user.role, "owner");

    const refusedOrigin = await request("/api/data", { method: "PUT", body: { products: [] }, cookie: ownerCookie, csrf: ownerCsrf, includeOrigin: false, revision: 0 });
    assert.equal(refusedOrigin.status, 403);
    const invalidData = await request("/api/data", { method: "PUT", body: { products: [{ id: -1 }] }, cookie: ownerCookie, csrf: ownerCsrf, revision: 0 });
    assert.equal(invalidData.status, 400);

    const write = await request("/api/data", { method: "PUT", body: { products: [{ id: 1, name: "Riz", category: "Alimentaire", stock: 10, price: "1500 FCFA" }] }, cookie: ownerCookie, csrf: ownerCsrf, revision: 0 });
    assert.equal(write.status, 200);
    const data = await request("/api/data", { cookie: ownerCookie });
    assert.equal(data.body.collections.products[0].stock, 10);
    assert.equal(data.body.revision, 1);

    const appendMovement = await request("/api/data", { method: "PUT", body: { stockMovements: [{ id: "movement-1", productId: 1, productName: "Riz", type: "sale", delta: -1, reason: "Test", date: new Date().toISOString() }] }, cookie: ownerCookie, csrf: ownerCsrf, revision: 1 });
    assert.equal(appendMovement.status, 200);
    const rewriteMovement = await request("/api/data", { method: "PUT", body: { stockMovements: [] }, cookie: ownerCookie, csrf: ownerCsrf, revision: 2 });
    assert.equal(rewriteMovement.status, 400);
    const inconsistentSale = await request("/api/data", { method: "PUT", body: { sales: [{ id: "sale-1", date: new Date().toISOString(), customerName: "Test", productId: 1, productName: "Riz", quantity: 2, unitPrice: 100, total: 1 }] }, cookie: ownerCookie, csrf: ownerCsrf, revision: 2 });
    assert.equal(inconsistentSale.status, 400);
    const saleDate = new Date().toISOString();
    const validSaleBatch = await request("/api/data", { method: "PUT", body: {
        sales: [{ id: "sale-1", date: saleDate, customerName: "Test", productId: 1, productName: "Riz", quantity: 2, unitPrice: 100, total: 200, paidAmount: 100, status: "partially-paid" }],
        salePayments: [{ id: "payment-1", saleId: "sale-1", amount: 100, direction: "receipt", method: "mobile", date: saleDate }],
    }, cookie: ownerCookie, csrf: ownerCsrf, revision: 2 });
    assert.equal(validSaleBatch.status, 200);

    const invitation = await request("/api/team/invitations", { method: "POST", body: { role: "viewer" }, cookie: ownerCookie, csrf: ownerCsrf });
    assert.equal(invitation.status, 201);
    const accepted = await request("/api/auth/accept-invite", { method: "POST", body: {
        token: invitation.body.token, name: "Lecteur Test", email: "viewer@example.test", organizationName: "ignored", password: "autre-phrase-secrete-assez-longue-pour-test",
    } });
    assert.equal(accepted.status, 201);
    assert.equal(accepted.body.user.role, "viewer");
    const readonlyWrite = await request("/api/data", { method: "PUT", body: { products: [] }, cookie: accepted.cookie, csrf: accepted.body.csrfToken, revision: 3 });
    assert.equal(readonlyWrite.status, 403);
    const sharedData = await request("/api/data", { cookie: accepted.cookie });
    assert.equal(sharedData.body.collections.products[0].name, "Riz");
    assert.equal(sharedData.body.collections.sales[0].paidAmount, 100);
    assert.equal(sharedData.body.collections.salePayments[0].amount, 100);
    const exportResponse = await request("/api/backup", { cookie: ownerCookie });
    assert.equal(exportResponse.status, 200);
    assert.ok(exportResponse.body.exportedAt);
    const restoreResponse = await request("/api/backup", { method: "POST", body: exportResponse.body, cookie: ownerCookie, csrf: ownerCsrf });
    assert.equal(restoreResponse.status, 200);
    const roleChange = await request(`/api/team/users/${encodeURIComponent(accepted.body.user.id)}`, { method: "PATCH", body: { role: "editor" }, cookie: ownerCookie, csrf: ownerCsrf });
    assert.equal(roleChange.status, 200);
    const editorWrite = await request("/api/data", { method: "PUT", body: { products: [] }, cookie: accepted.cookie, csrf: accepted.body.csrfToken, revision: 4 });
    assert.equal(editorWrite.status, 200);
    const revokeMember = await request(`/api/team/users/${encodeURIComponent(accepted.body.user.id)}`, { method: "DELETE", body: {}, cookie: ownerCookie, csrf: ownerCsrf });
    assert.equal(revokeMember.status, 204);
    const revokedSession = await request("/api/data", { cookie: accepted.cookie });
    assert.equal(revokedSession.status, 401);

    const otherWorkspace = await request("/api/auth/register", { method: "POST", body: {
        name: "Autre Propriétaire", email: "other@example.test", organizationName: "Espace Beta", password: "encore-une-phrase-secrete-plus-longue-pour-test",
    } });
    assert.equal(otherWorkspace.status, 201);
    const isolated = await request("/api/data", { cookie: otherWorkspace.cookie });
    assert.equal(isolated.body.collections.products, undefined);
    assert.equal(isolated.body.collections.settings.organizationName, "Espace Beta");

    const logout = await request("/api/auth/logout", { method: "POST", body: {}, cookie: ownerCookie, csrf: ownerCsrf });
    assert.equal(logout.status, 204);
    const expired = await request("/api/auth/me", { cookie: ownerCookie });
    assert.equal(expired.status, 401);
});

test("le mode production sert le site avec des en-têtes de sécurité", async (context) => {
    try { await access(path.resolve("dist/index.html")); }
    catch { context.skip("Lancer npm run build avant le test de service statique."); return; }
    const productionPort = port + 1;
    const productionUrl = `http://127.0.0.1:${productionPort}`;
    const productionServer = spawn(process.execPath, ["server/index.mjs"], {
        cwd: path.resolve("."),
        env: { ...process.env, NODE_ENV: "production", PORT: String(productionPort), HOST: "127.0.0.1", APP_ORIGIN: "https://jokko.example.test", JOKKO_DATA_DIR: path.join(temporaryDataDirectory, "production") },
        stdio: "ignore",
    });
    try {
        let started = false;
        for (let attempt = 0; attempt < 80; attempt += 1) {
            try { if ((await fetch(`${productionUrl}/api/health`)).ok) { started = true; break; } } catch { /* server is still starting */ }
            await delay(100);
        }
        assert.equal(started, true);
        const page = await fetch(`${productionUrl}/`);
        assert.equal(page.status, 200);
        assert.match(page.headers.get("content-type") ?? "", /text\/html/);
        assert.match(page.headers.get("content-security-policy") ?? "", /default-src 'self'/);
        assert.match(page.headers.get("strict-transport-security") ?? "", /max-age=31536000/);
    } finally {
        if (productionServer.exitCode === null) {
            productionServer.kill("SIGTERM");
            await Promise.race([new Promise((resolve) => productionServer.once("exit", resolve)), delay(2_000)]);
        }
    }
});
