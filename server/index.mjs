import Fastify from "fastify";
import fastifyCookie from "@fastify/cookie";
import fastifyHelmet from "@fastify/helmet";
import fastifyRateLimit from "@fastify/rate-limit";
import fastifyStatic from "@fastify/static";
import Database from "better-sqlite3";
import { hash, verify } from "@node-rs/argon2";
import { randomBytes, createHash, timingSafeEqual } from "node:crypto";
import { mkdir, readdir, stat, unlink } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { z } from "zod";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const dataDirectory = path.resolve(process.env.JOKKO_DATA_DIR ?? path.join(root, "server", "data"));
const backupDirectory = path.join(dataDirectory, "backups");
const production = process.env.NODE_ENV === "production";
const sessionCookie = production ? "__Host-jokko_session" : "jokko_session";
const sessionLifetimeMs = 12 * 60 * 60 * 1000;
const idleLifetimeMs = 30 * 60 * 1000;
const maxJsonBytes = 1_000_000;
const app = Fastify({
    logger: true,
    bodyLimit: maxJsonBytes,
    trustProxy: process.env.TRUST_PROXY === "1" ? 1 : false,
    requestTimeout: 15_000,
    connectionTimeout: 10_000,
    keepAliveTimeout: 5_000,
});

await mkdir(dataDirectory, { recursive: true, mode: 0o700 });
await mkdir(backupDirectory, { recursive: true, mode: 0o700 });
const db = new Database(path.join(dataDirectory, "jokko.sqlite"));
db.pragma("journal_mode = WAL");
db.pragma("synchronous = FULL");
db.pragma("foreign_keys = ON");
db.pragma("busy_timeout = 5000");
db.exec(`
    CREATE TABLE IF NOT EXISTS workspaces (
        id TEXT PRIMARY KEY,
        name TEXT NOT NULL,
        revision INTEGER NOT NULL DEFAULT 0,
        created_at INTEGER NOT NULL
    );
    CREATE TABLE IF NOT EXISTS users (
        id TEXT PRIMARY KEY,
        workspace_id TEXT NOT NULL REFERENCES workspaces(id) ON DELETE CASCADE,
        email TEXT NOT NULL,
        display_name TEXT NOT NULL,
        password_hash TEXT NOT NULL,
        role TEXT NOT NULL CHECK (role IN ('owner', 'admin', 'editor', 'viewer')),
        active INTEGER NOT NULL DEFAULT 1,
        created_at INTEGER NOT NULL,
        UNIQUE(workspace_id, email)
    );
    CREATE TABLE IF NOT EXISTS sessions (
        token_hash TEXT PRIMARY KEY,
        user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
        csrf_hash TEXT NOT NULL,
        created_at INTEGER NOT NULL,
        last_seen_at INTEGER NOT NULL,
        expires_at INTEGER NOT NULL
    );
    CREATE TABLE IF NOT EXISTS workspace_data (
        workspace_id TEXT NOT NULL REFERENCES workspaces(id) ON DELETE CASCADE,
        data_key TEXT NOT NULL,
        json_value TEXT NOT NULL,
        updated_at INTEGER NOT NULL,
        PRIMARY KEY(workspace_id, data_key)
    );
    CREATE TABLE IF NOT EXISTS invitations (
        id TEXT PRIMARY KEY,
        workspace_id TEXT NOT NULL REFERENCES workspaces(id) ON DELETE CASCADE,
        token_hash TEXT NOT NULL UNIQUE,
        role TEXT NOT NULL CHECK (role IN ('admin', 'editor', 'viewer')),
        created_by TEXT NOT NULL REFERENCES users(id),
        created_at INTEGER NOT NULL,
        expires_at INTEGER NOT NULL,
        accepted_at INTEGER,
        revoked_at INTEGER
    );
    CREATE TABLE IF NOT EXISTS audit_events (
        id TEXT PRIMARY KEY,
        workspace_id TEXT NOT NULL REFERENCES workspaces(id) ON DELETE CASCADE,
        user_id TEXT REFERENCES users(id) ON DELETE SET NULL,
        action TEXT NOT NULL,
        detail TEXT NOT NULL,
        ip TEXT NOT NULL,
        created_at INTEGER NOT NULL
    );
    CREATE INDEX IF NOT EXISTS idx_sessions_user ON sessions(user_id);
    CREATE INDEX IF NOT EXISTS idx_audit_workspace_date ON audit_events(workspace_id, created_at DESC);
    CREATE INDEX IF NOT EXISTS idx_invites_workspace ON invitations(workspace_id, expires_at);
`);

const stringId = z.string().trim().min(1).max(100);
const shortText = (limit) => z.string().trim().max(limit);
const emailSchema = z.email().max(254).transform((value) => value.trim().toLowerCase());
const productSchema = z.object({
    id: z.number().int().positive().max(Number.MAX_SAFE_INTEGER),
    name: z.string().trim().min(1).max(120),
    category: z.string().trim().min(1).max(60),
    stock: z.number().int().min(0).max(1_000_000_000),
    price: z.string().trim().min(1).max(40),
});
const saleSchema = z.object({
    id: stringId, date: z.string().max(80), customerName: z.string().max(120),
    customerId: z.string().max(100).optional(),
    productId: z.number().int().positive(), productName: z.string().max(120),
    quantity: z.number().int().positive().max(1_000_000),
    unitPrice: z.number().finite().min(0).max(1_000_000_000),
    total: z.number().finite().min(0).max(1_000_000_000_000),
    paidAmount: z.number().finite().min(0).max(1_000_000_000_000).optional(),
    status: z.enum(["unpaid", "partially-paid", "paid", "cancelled"]).optional(),
}).refine((sale) => Math.round(sale.unitPrice * sale.quantity) === sale.total, { message: "Total de vente incohérent." })
    .refine((sale) => sale.paidAmount === undefined || sale.paidAmount <= sale.total, { message: "Paiement supérieur au total." });
const purchaseSchema = z.object({
    id: stringId, date: z.string().max(80), supplierName: z.string().max(120),
    productId: z.number().int().positive(), productName: z.string().max(120),
    quantity: z.number().int().positive().max(1_000_000),
    unitCost: z.number().int().min(0).max(1_000_000_000_000).optional(),
    serviceCost: z.number().int().min(0).max(1_000_000_000_000).optional(),
    orderId: z.string().max(100).optional(),
});
const salePaymentSchema = z.object({
    id: stringId, saleId: stringId, amount: z.number().int().positive().max(1_000_000_000_000),
    direction: z.enum(["receipt", "refund"]), method: z.enum(["cash", "mobile", "bank", "other"]), date: z.string().max(80),
});
const clientSchema = z.object({
    id: stringId, name: z.string().trim().min(1).max(120), phone: z.string().max(40),
    email: z.string().max(254).refine((value) => value === "" || z.email().safeParse(value).success),
    notes: z.string().max(2_000),
});
const supplierSchema = z.object({
    id: stringId, name: z.string().trim().min(1).max(120), phone: z.string().max(40),
    email: z.string().max(254).refine((value) => value === "" || z.email().safeParse(value).success),
    notes: z.string().max(2_000),
});
const commitmentSchema = z.object({
    id: stringId, supplierId: stringId, supplierName: z.string().trim().min(1).max(120),
    label: z.string().trim().min(1).max(120), type: z.enum(["service", "loan", "other"]),
    amount: z.number().int().min(0).max(1_000_000_000_000),
    monthlyPayment: z.number().int().min(0).max(1_000_000_000_000),
    annualInterestRate: z.number().finite().min(0).max(100).optional(),
    nextDueDate: z.string().max(80), active: z.boolean(), notes: z.string().max(2_000),
});
const supplierPaymentSchema = z.object({
    id: stringId, commitmentId: stringId, amount: z.number().int().positive().max(1_000_000_000_000),
    interestAmount: z.number().int().min(0).max(1_000_000_000_000), date: z.string().max(80),
    notes: z.string().max(2_000),
}).refine((item) => item.interestAmount <= item.amount);
const settingsSchema = z.object({
    profileName: z.string().trim().min(2).max(80), email: emailSchema,
    organizationName: z.string().trim().min(2).max(100),
    stockAlertThreshold: z.number().int().min(1).max(100_000), notificationsEnabled: z.boolean(),
});
const movementSchema = z.object({
    id: stringId, productId: z.number().int().positive(), productName: z.string().max(120),
    type: z.enum(["sale", "purchase", "adjustment", "return"]),
    delta: z.number().int().min(-1_000_000_000).max(1_000_000_000),
    reason: z.string().max(240), date: z.string().max(80), referenceId: z.string().max(100).optional(),
});
const orderLineSchema = z.object({
    productId: z.number().int().positive(), productName: z.string().max(120),
    quantity: z.number().int().positive().max(1_000_000), receivedQuantity: z.number().int().min(0).max(1_000_000),
    unitCost: z.number().int().min(0).max(1_000_000_000_000),
});
const purchaseOrderSchema = z.object({
    id: stringId, supplierId: z.string().max(100).optional(), supplierName: z.string().max(120),
    createdAt: z.string().max(80), expectedDate: z.string().max(80), status: z.enum(["draft", "ordered", "partial", "received", "cancelled"]),
    lines: z.array(orderLineSchema).min(1).max(200), notes: z.string().max(2_000),
}).refine((order) => order.lines.every((line) => line.receivedQuantity <= line.quantity), { message: "Quantité reçue supérieure à la quantité commandée." });
const arrayOf = (schema) => z.array(schema).max(10_000).refine((items) => new Set(items.map((item) => item.id)).size === items.length, { message: "Identifiants en double." });
const dataSchemas = new Map([
    ["products", arrayOf(productSchema)], ["sales", arrayOf(saleSchema)],
    ["salePayments", arrayOf(salePaymentSchema)],
    ["purchases", arrayOf(purchaseSchema)], ["clients", arrayOf(clientSchema)],
    ["suppliers", arrayOf(supplierSchema)], ["supplierCommitments", arrayOf(commitmentSchema)],
    ["supplierPayments", arrayOf(supplierPaymentSchema)], ["stockMovements", arrayOf(movementSchema)],
    ["purchaseOrders", arrayOf(purchaseOrderSchema)], ["settings", settingsSchema],
]);
const registerSchema = z.object({
    name: z.string().trim().min(2).max(80), email: emailSchema,
    organizationName: z.string().trim().min(2).max(100),
    password: z.string().min(12).max(128),
}).strict();
const loginSchema = z.object({ email: emailSchema, password: z.string().min(1).max(128) }).strict();
const inviteSchema = z.object({ role: z.enum(["admin", "editor", "viewer"]) }).strict();
const teamUserUpdateSchema = z.object({ role: z.enum(["admin", "editor", "viewer"]) }).strict();
const acceptInviteSchema = registerSchema.extend({ token: z.string().min(32).max(128) }).strict();
const passwordSchema = z.object({ currentPassword: z.string().min(1).max(128), newPassword: z.string().min(12).max(128) }).strict();
const snapshotSchema = z.object({ schemaVersion: z.literal(1), exportedAt: z.string().max(80).optional(), collections: z.record(z.string(), z.unknown()) }).strict();
const weakPasswords = new Set(["password123456", "qwerty12345678", "123456789012", "azerty1234567", "admin12345678", "bonjour123456"]);

function randomToken() { return randomBytes(32).toString("base64url"); }
function digest(value) { return createHash("sha256").update(value).digest("hex"); }
function safeEqualHex(a, b) {
    if (!/^[a-f0-9]{64}$/i.test(a) || !/^[a-f0-9]{64}$/i.test(b)) return false;
    return timingSafeEqual(Buffer.from(a, "hex"), Buffer.from(b, "hex"));
}
function validPassword(password) { return !weakPasswords.has(password.toLowerCase()); }
function cookieOptions(maxAge) {
    return { path: "/", httpOnly: true, secure: production, sameSite: "strict", maxAge };
}
function setSessionCookie(reply, token) { reply.setCookie(sessionCookie, token, cookieOptions(sessionLifetimeMs / 1000)); }
function clearSessionCookie(reply) { reply.clearCookie(sessionCookie, cookieOptions(0)); }
function trustedOrigin(request) {
    const origin = request.headers.origin;
    if (!origin) return false;
    const configured = process.env.APP_ORIGIN;
    if (configured) return origin === configured;
    if (!production) return origin === "http://localhost:5173" || origin === "http://127.0.0.1:5173";
    return origin === `${request.protocol}://${request.headers.host}`;
}
function userView(row) {
    return { id: row.user_id, email: row.email, name: row.display_name, role: row.role, workspaceId: row.workspace_id, workspaceName: row.workspace_name };
}
function sessionFromRequest(request) {
    const token = request.cookies[sessionCookie];
    if (!token || token.length > 128) return null;
    const now = Date.now();
    const session = db.prepare(`SELECT s.token_hash, s.csrf_hash, s.created_at, s.last_seen_at, s.expires_at,
        u.id AS user_id, u.email, u.display_name, u.role, u.workspace_id, u.active,
        w.name AS workspace_name FROM sessions s JOIN users u ON u.id=s.user_id
        JOIN workspaces w ON w.id=u.workspace_id WHERE s.token_hash=?`).get(digest(token));
    if (!session || !session.active || session.expires_at <= now || session.last_seen_at < now - idleLifetimeMs) {
        if (session) db.prepare("DELETE FROM sessions WHERE token_hash=?").run(session.token_hash);
        return null;
    }
    if (now - session.last_seen_at > 60_000) db.prepare("UPDATE sessions SET last_seen_at=? WHERE token_hash=?").run(now, session.token_hash);
    return { ...session, user: userView(session) };
}
function setCsrfToken(token) { const csrf = randomToken(); db.prepare("UPDATE sessions SET csrf_hash=? WHERE token_hash=?").run(digest(csrf), digest(token)); return csrf; }
function audit(session, action, detail, ip) {
    db.prepare("INSERT INTO audit_events (id,workspace_id,user_id,action,detail,ip,created_at) VALUES (?,?,?,?,?,?,?)")
        .run(randomBytes(16).toString("hex"), session.workspace_id, session.user_id, action, detail.slice(0, 300), ip.slice(0, 80), Date.now());
}
function newSession(userId) {
    const token = randomToken(); const csrf = randomToken(); const now = Date.now();
    db.prepare("INSERT INTO sessions (token_hash,user_id,csrf_hash,created_at,last_seen_at,expires_at) VALUES (?,?,?,?,?,?)")
        .run(digest(token), userId, digest(csrf), now, now, now + sessionLifetimeMs);
    return { token, csrf };
}
function setAuthResponse(reply, token, csrf, user) {
    setSessionCookie(reply, token);
    return reply.send({ user, csrfToken: csrf });
}
async function hashPassword(password) {
    return hash(password, { algorithm: 2, memoryCost: 65_536, timeCost: 3, parallelism: 1 });
}
function validateData(key, value) {
    const schema = dataSchemas.get(key);
    return schema ? schema.safeParse(value) : null;
}
function stockMovementsAreAppendOnly(workspaceId, nextMovements) {
    const row = db.prepare("SELECT json_value FROM workspace_data WHERE workspace_id=? AND data_key='stockMovements'").get(workspaceId);
    if (!row) return true;
    const previous = JSON.parse(row.json_value);
    const nextById = new Map(nextMovements.map((item) => [item.id, JSON.stringify(item)]));
    return previous.every((item) => nextById.get(item.id) === JSON.stringify(item));
}
async function createBackup() {
    const filename = `jokko-${new Date().toISOString().replaceAll(":", "-")}.sqlite`;
    const target = path.join(backupDirectory, filename);
    await db.backup(target);
    const entries = await readdir(backupDirectory);
    const backups = await Promise.all(entries.filter((name) => name.startsWith("jokko-") && name.endsWith(".sqlite")).map(async (name) => {
        const filePath = path.join(backupDirectory, name); const info = await stat(filePath);
        return { filePath, mtime: info.mtimeMs };
    }));
    backups.sort((a, b) => b.mtime - a.mtime);
    await Promise.all(backups.slice(14).map(({ filePath }) => unlink(filePath).catch(() => undefined)));
    return filename;
}

await app.register(fastifyCookie);
await app.register(fastifyRateLimit, { global: true, max: 300, timeWindow: "1 minute" });
await app.register(fastifyHelmet, {
    global: true,
    contentSecurityPolicy: production ? {
        directives: {
            defaultSrc: ["'self'"], baseUri: ["'self'"], objectSrc: ["'none'"], frameAncestors: ["'none'"],
            formAction: ["'self'"], scriptSrc: ["'self'"], styleSrc: ["'self'", "'unsafe-inline'"],
            imgSrc: ["'self'", "data:"], fontSrc: ["'self'", "data:"], connectSrc: ["'self'"],
        },
    } : false,
    hsts: production ? { maxAge: 31_536_000, includeSubDomains: true, preload: true } : false,
});
app.addHook("onRequest", async (request, reply) => {
    reply.header("Cache-Control", "no-store");
    if (request.url.startsWith("/api/") && request.method !== "GET" && request.method !== "HEAD") {
        if (!trustedOrigin(request)) return reply.code(403).send({ error: "Origine de requête refusée." });
        if (!String(request.headers["content-type"] ?? "").toLowerCase().startsWith("application/json")) {
            return reply.code(415).send({ error: "Type de contenu refusé." });
        }
    }
});

app.setErrorHandler((error, request, reply) => {
    request.log.error({ err: error, requestId: request.id }, "Requête API échouée");
    if (reply.sent) return;
    const status = error.statusCode && error.statusCode < 500 ? error.statusCode : 500;
    reply.code(status).send({ error: status === 413 ? "La requête est trop volumineuse." : status === 500 ? "Une erreur serveur est survenue." : error.message });
});

app.get("/api/health", async () => ({ status: "ok" }));
app.get("/api/auth/status", async () => ({
    registrationAvailable: process.env.JOKKO_OPEN_SIGNUP !== "false" || !db.prepare("SELECT id FROM users LIMIT 1").get(),
}));

app.post("/api/auth/register", { config: { rateLimit: { max: 5, timeWindow: "1 hour" } } }, async (request, reply) => {
    if (process.env.JOKKO_OPEN_SIGNUP === "false" && db.prepare("SELECT id FROM users LIMIT 1").get()) return reply.code(403).send({ error: "La création publique de comptes est désactivée. Rejoins un espace avec un lien d’invitation." });
    const parsed = registerSchema.safeParse(request.body);
    if (!parsed.success || !validPassword(parsed.data?.password ?? "")) return reply.code(400).send({ error: "Vérifie les champs et choisis un mot de passe moins courant d’au moins 12 caractères." });
    if (db.prepare("SELECT id FROM users WHERE email=? LIMIT 1").get(parsed.data.email)) return reply.code(409).send({ error: "Impossible de créer ce compte avec ces informations." });
    const workspaceId = randomBytes(16).toString("hex"); const userId = randomBytes(16).toString("hex"); const now = Date.now();
    const passwordHash = await hashPassword(parsed.data.password);
    const create = db.transaction(() => {
        db.prepare("INSERT INTO workspaces (id,name,created_at) VALUES (?,?,?)").run(workspaceId, parsed.data.organizationName, now);
        db.prepare("INSERT INTO users (id,workspace_id,email,display_name,password_hash,role,created_at) VALUES (?,?,?,?,?,'owner',?)")
            .run(userId, workspaceId, parsed.data.email, parsed.data.name, passwordHash, now);
        const settings = { profileName: parsed.data.name, email: parsed.data.email, organizationName: parsed.data.organizationName, stockAlertThreshold: 20, notificationsEnabled: true };
        db.prepare("INSERT INTO workspace_data (workspace_id,data_key,json_value,updated_at) VALUES (?,?,?,?)").run(workspaceId, "settings", JSON.stringify(settings), now);
        db.prepare("INSERT INTO audit_events (id,workspace_id,user_id,action,detail,ip,created_at) VALUES (?,?,?,?,?,?,?)")
            .run(randomBytes(16).toString("hex"), workspaceId, userId, "account.register", "Création du premier compte", String(request.ip), now);
    });
    create();
    const session = newSession(userId);
    reply.code(201);
    return setAuthResponse(reply, session.token, session.csrf, { id: userId, email: parsed.data.email, name: parsed.data.name, role: "owner", workspaceId, workspaceName: parsed.data.organizationName });
});

app.post("/api/auth/login", { config: { rateLimit: { max: 5, timeWindow: "15 minutes" } } }, async (request, reply) => {
    const parsed = loginSchema.safeParse(request.body);
    if (!parsed.success) return reply.code(400).send({ error: "Adresse e-mail ou mot de passe incorrect." });
    const row = db.prepare(`SELECT u.id,u.workspace_id,u.email,u.display_name,u.password_hash,u.role,u.active,w.name AS workspace_name
        FROM users u JOIN workspaces w ON w.id=u.workspace_id WHERE u.email=? AND u.active=1 ORDER BY u.created_at LIMIT 1`).get(parsed.data.email);
    const dummyHash = row?.password_hash ?? await hashPassword("jokko-timing-only-password-never-used");
    let matches = false;
    try { matches = await verify(dummyHash, parsed.data.password); } catch { matches = false; }
    if (!row || !matches) return reply.code(401).send({ error: "Adresse e-mail ou mot de passe incorrect." });
    const session = newSession(row.id);
    audit({ ...row, user_id: row.id }, "auth.login", "Connexion réussie", String(request.ip));
    return setAuthResponse(reply, session.token, session.csrf, { id: row.id, email: row.email, name: row.display_name, role: row.role, workspaceId: row.workspace_id, workspaceName: row.workspace_name });
});

app.post("/api/auth/accept-invite", { config: { rateLimit: { max: 5, timeWindow: "1 hour" } } }, async (request, reply) => {
    const parsed = acceptInviteSchema.safeParse(request.body);
    if (!parsed.success || !validPassword(parsed.data?.password ?? "")) return reply.code(400).send({ error: "Vérifie le lien d’invitation et les informations du compte." });
    const inviteHash = digest(parsed.data.token);
    const invitation = db.prepare(`SELECT i.*,w.name AS workspace_name FROM invitations i JOIN workspaces w ON w.id=i.workspace_id
        WHERE i.token_hash=? AND i.accepted_at IS NULL AND i.revoked_at IS NULL AND i.expires_at>?`).get(inviteHash, Date.now());
    if (!invitation) return reply.code(400).send({ error: "Cette invitation est invalide, expirée ou déjà utilisée." });
    const passwordHash = await hashPassword(parsed.data.password); const userId = randomBytes(16).toString("hex"); const now = Date.now();
    const accept = db.transaction(() => {
        db.prepare("INSERT INTO users (id,workspace_id,email,display_name,password_hash,role,created_at) VALUES (?,?,?,?,?,?,?)")
            .run(userId, invitation.workspace_id, parsed.data.email, parsed.data.name, passwordHash, invitation.role, now);
        const changed = db.prepare("UPDATE invitations SET accepted_at=? WHERE id=? AND accepted_at IS NULL AND revoked_at IS NULL").run(now, invitation.id);
        if (changed.changes !== 1) throw new Error("INVITATION_ALREADY_USED");
        db.prepare("INSERT INTO audit_events (id,workspace_id,user_id,action,detail,ip,created_at) VALUES (?,?,?,?,?,?,?)")
            .run(randomBytes(16).toString("hex"), invitation.workspace_id, userId, "team.invitation.accept", `Rôle ${invitation.role}`, String(request.ip), now);
    });
    try { accept(); } catch { return reply.code(409).send({ error: "Cette invitation a déjà été utilisée." }); }
    const session = newSession(userId);
    reply.code(201);
    return setAuthResponse(reply, session.token, session.csrf, { id: userId, email: parsed.data.email, name: parsed.data.name, role: invitation.role, workspaceId: invitation.workspace_id, workspaceName: invitation.workspace_name });
});

app.get("/api/auth/me", async (request, reply) => {
    const session = sessionFromRequest(request);
    if (!session) { clearSessionCookie(reply); return reply.code(401).send({ error: "Connexion requise." }); }
    const csrfToken = setCsrfToken(request.cookies[sessionCookie]);
    return { user: session.user, csrfToken };
});

app.post("/api/auth/logout", async (request, reply) => {
    const session = sessionFromRequest(request);
    if (session) {
        const csrf = request.headers["x-csrf-token"];
        if (typeof csrf !== "string" || !safeEqualHex(digest(csrf), session.csrf_hash) || !trustedOrigin(request)) return reply.code(403).send({ error: "Jeton de sécurité invalide." });
        audit(session, "auth.logout", "Déconnexion", String(request.ip));
        db.prepare("DELETE FROM sessions WHERE token_hash=?").run(session.token_hash);
    }
    clearSessionCookie(reply);
    return reply.code(204).send();
});

app.post("/api/auth/password", { config: { rateLimit: { max: 5, timeWindow: "15 minutes" } } }, async (request, reply) => {
    const session = sessionFromRequest(request);
    if (!session) return reply.code(401).send({ error: "Connexion requise." });
    const csrf = request.headers["x-csrf-token"];
    if (typeof csrf !== "string" || !safeEqualHex(digest(csrf), session.csrf_hash)) return reply.code(403).send({ error: "Jeton de sécurité invalide." });
    const parsed = passwordSchema.safeParse(request.body);
    if (!parsed.success || !validPassword(parsed.data?.newPassword ?? "")) return reply.code(400).send({ error: "Le nouveau mot de passe doit comporter au moins 12 caractères et ne pas être courant." });
    const row = db.prepare("SELECT password_hash FROM users WHERE id=?").get(session.user_id);
    if (!await verify(row.password_hash, parsed.data.currentPassword)) return reply.code(400).send({ error: "Le mot de passe actuel est incorrect." });
    const nextHash = await hashPassword(parsed.data.newPassword); const now = Date.now();
    db.prepare("UPDATE users SET password_hash=? WHERE id=?").run(nextHash, session.user_id);
    db.prepare("DELETE FROM sessions WHERE user_id=? AND token_hash<>?").run(session.user_id, session.token_hash);
    db.prepare("UPDATE sessions SET created_at=?,expires_at=?,last_seen_at=? WHERE token_hash=?").run(now, now + sessionLifetimeMs, now, session.token_hash);
    audit(session, "account.password.change", "Mot de passe modifié; autres sessions révoquées", String(request.ip));
    const nextSessionToken = randomToken(); const nextCsrf = randomToken();
    db.prepare("UPDATE sessions SET token_hash=?,csrf_hash=? WHERE token_hash=?").run(digest(nextSessionToken), digest(nextCsrf), session.token_hash);
    setSessionCookie(reply, nextSessionToken);
    return { csrfToken: nextCsrf };
});

app.get("/api/data", async (request, reply) => {
    const session = sessionFromRequest(request);
    if (!session) return reply.code(401).send({ error: "Connexion requise." });
    const rows = db.prepare("SELECT data_key,json_value FROM workspace_data WHERE workspace_id=?").all(session.workspace_id);
    const collections = Object.fromEntries(rows.map((row) => [row.data_key, JSON.parse(row.json_value)]));
    const workspace = db.prepare("SELECT revision FROM workspaces WHERE id=?").get(session.workspace_id);
    return { revision: workspace.revision, collections };
});

app.put("/api/data", async (request, reply) => {
    const session = sessionFromRequest(request);
    if (!session) return reply.code(401).send({ error: "Connexion requise." });
    if (!["owner", "admin", "editor"].includes(session.role)) return reply.code(403).send({ error: "Ce compte est en lecture seule." });
    const csrf = request.headers["x-csrf-token"];
    if (typeof csrf !== "string" || !safeEqualHex(digest(csrf), session.csrf_hash)) return reply.code(403).send({ error: "Jeton de sécurité invalide." });
    if (!request.body || typeof request.body !== "object" || Array.isArray(request.body)) return reply.code(400).send({ error: "Lot de données invalide." });
    const entries = Object.entries(request.body);
    if (entries.length < 1 || entries.length > 10) return reply.code(400).send({ error: "Le lot doit contenir entre 1 et 10 collections." });
    const clean = new Map();
    for (const [key, value] of entries) {
        if (key === "settings" && !["owner", "admin"].includes(session.role)) return reply.code(403).send({ error: "Les paramètres de l’espace sont réservés à l’administration." });
        const parsed = validateData(key, value);
        if (!parsed || !parsed.success) return reply.code(400).send({ error: `Collection invalide : ${key.slice(0, 40)}.` });
        clean.set(key, parsed.data);
    }
    const expectedRevision = Number(request.headers["if-match"]);
    const save = db.transaction(() => {
        const workspace = db.prepare("SELECT revision FROM workspaces WHERE id=?").get(session.workspace_id);
        if (Number.isSafeInteger(expectedRevision) && expectedRevision !== workspace.revision) return { conflict: workspace.revision };
        if (clean.has("stockMovements") && !stockMovementsAreAppendOnly(session.workspace_id, clean.get("stockMovements"))) return { ledgerError: true };
        const insert = db.prepare(`INSERT INTO workspace_data (workspace_id,data_key,json_value,updated_at) VALUES (?,?,?,?)
            ON CONFLICT(workspace_id,data_key) DO UPDATE SET json_value=excluded.json_value,updated_at=excluded.updated_at`);
        for (const [key, value] of clean) insert.run(session.workspace_id, key, JSON.stringify(value), Date.now());
        db.prepare("UPDATE workspaces SET revision=revision+1 WHERE id=?").run(session.workspace_id);
        audit(session, "data.batch.write", `Mise à jour : ${[...clean.keys()].join(", ")}`, String(request.ip));
        return { revision: workspace.revision + 1 };
    });
    const result = save();
    if (result.conflict !== undefined) return reply.code(409).send({ error: "Les données ont changé dans un autre onglet ou appareil. Recharge l’espace avant de recommencer.", revision: result.conflict });
    if (result.ledgerError) return reply.code(400).send({ error: "Le journal des mouvements ne peut pas être modifié ou raccourci." });
    return { revision: result.revision };
});

app.put("/api/data/:key", async (request, reply) => {
    const session = sessionFromRequest(request);
    if (!session) return reply.code(401).send({ error: "Connexion requise." });
    if (!["owner", "admin", "editor"].includes(session.role)) return reply.code(403).send({ error: "Ce compte est en lecture seule." });
    const csrf = request.headers["x-csrf-token"];
    if (typeof csrf !== "string" || !safeEqualHex(digest(csrf), session.csrf_hash)) return reply.code(403).send({ error: "Jeton de sécurité invalide." });
    const key = String(request.params.key);
    if (key === "settings" && !["owner", "admin"].includes(session.role)) return reply.code(403).send({ error: "Les paramètres de l’espace sont réservés à l’administration." });
    const parsed = validateData(key, request.body);
    if (!parsed) return reply.code(400).send({ error: "Type de données inconnu." });
    if (!parsed.success) return reply.code(400).send({ error: "Les données envoyées ne respectent pas le schéma attendu." });
    const expectedRevision = Number(request.headers["if-match"]);
    const update = db.transaction(() => {
        const workspace = db.prepare("SELECT revision FROM workspaces WHERE id=?").get(session.workspace_id);
        if (Number.isSafeInteger(expectedRevision) && expectedRevision !== workspace.revision) return { conflict: workspace.revision };
        if (key === "stockMovements" && !stockMovementsAreAppendOnly(session.workspace_id, parsed.data)) return { ledgerError: true };
        db.prepare(`INSERT INTO workspace_data (workspace_id,data_key,json_value,updated_at) VALUES (?,?,?,?)
            ON CONFLICT(workspace_id,data_key) DO UPDATE SET json_value=excluded.json_value,updated_at=excluded.updated_at`)
            .run(session.workspace_id, key, JSON.stringify(parsed.data), Date.now());
        db.prepare("UPDATE workspaces SET revision=revision+1 WHERE id=?").run(session.workspace_id);
        audit(session, "data.write", `Mise à jour de ${key}`, String(request.ip));
        return { revision: workspace.revision + 1 };
    });
    const result = update();
    if (result.conflict !== undefined) return reply.code(409).send({ error: "Les données ont changé dans un autre onglet ou appareil. Recharge les données avant de recommencer.", revision: result.conflict });
    if (result.ledgerError) return reply.code(400).send({ error: "Le journal des mouvements ne peut pas être modifié ou raccourci." });
    return { revision: result.revision };
});

app.get("/api/team", async (request, reply) => {
    const session = sessionFromRequest(request);
    if (!session) return reply.code(401).send({ error: "Connexion requise." });
    if (!["owner", "admin"].includes(session.role)) return reply.code(403).send({ error: "Accès réservé à l’administration." });
    const users = db.prepare("SELECT id,email,display_name AS name,role,created_at AS createdAt FROM users WHERE workspace_id=? AND active=1 ORDER BY created_at").all(session.workspace_id);
    const invitations = db.prepare("SELECT id,role,created_at AS createdAt,expires_at AS expiresAt FROM invitations WHERE workspace_id=? AND accepted_at IS NULL AND revoked_at IS NULL AND expires_at>? ORDER BY created_at DESC").all(session.workspace_id, Date.now());
    return { users, invitations };
});

app.get("/api/audit", async (request, reply) => {
    const session = sessionFromRequest(request);
    if (!session) return reply.code(401).send({ error: "Connexion requise." });
    if (!["owner", "admin"].includes(session.role)) return reply.code(403).send({ error: "Accès réservé à l’administration." });
    const rows = db.prepare(`SELECT a.id,a.action,a.detail,a.ip,a.created_at AS createdAt,u.display_name AS userName
        FROM audit_events a LEFT JOIN users u ON u.id=a.user_id WHERE a.workspace_id=? ORDER BY a.created_at DESC LIMIT 100`).all(session.workspace_id);
    return { events: rows };
});

app.patch("/api/team/users/:id", async (request, reply) => {
    const session = sessionFromRequest(request);
    if (!session) return reply.code(401).send({ error: "Connexion requise." });
    if (!["owner", "admin"].includes(session.role)) return reply.code(403).send({ error: "Accès réservé à l’administration." });
    const csrf = request.headers["x-csrf-token"];
    if (typeof csrf !== "string" || !safeEqualHex(digest(csrf), session.csrf_hash)) return reply.code(403).send({ error: "Jeton de sécurité invalide." });
    const parsed = teamUserUpdateSchema.safeParse(request.body);
    if (!parsed.success) return reply.code(400).send({ error: "Modification du membre invalide." });
    const member = db.prepare("SELECT id,role FROM users WHERE id=? AND workspace_id=? AND active=1").get(String(request.params.id), session.workspace_id);
    if (!member) return reply.code(404).send({ error: "Membre introuvable." });
    if (member.role === "owner" || member.id === session.user_id) return reply.code(400).send({ error: "Le rôle du propriétaire et son compte ne peuvent pas être modifiés ici." });
    if ((member.role === "admin" || parsed.data.role === "admin") && session.role !== "owner") return reply.code(403).send({ error: "Seul le propriétaire peut modifier un administrateur ou attribuer ce rôle." });
    db.prepare("UPDATE users SET role=? WHERE id=? AND workspace_id=?").run(parsed.data.role, member.id, session.workspace_id);
    audit(session, "team.role.change", `Rôle du membre ${member.id} changé en ${parsed.data.role}`, String(request.ip));
    return { updated: true };
});

app.delete("/api/team/users/:id", async (request, reply) => {
    const session = sessionFromRequest(request);
    if (!session) return reply.code(401).send({ error: "Connexion requise." });
    if (!["owner", "admin"].includes(session.role)) return reply.code(403).send({ error: "Accès réservé à l’administration." });
    const csrf = request.headers["x-csrf-token"];
    if (typeof csrf !== "string" || !safeEqualHex(digest(csrf), session.csrf_hash)) return reply.code(403).send({ error: "Jeton de sécurité invalide." });
    const member = db.prepare("SELECT id,role FROM users WHERE id=? AND workspace_id=? AND active=1").get(String(request.params.id), session.workspace_id);
    if (!member) return reply.code(404).send({ error: "Membre introuvable." });
    if (member.role === "owner" || member.id === session.user_id) return reply.code(400).send({ error: "Le compte propriétaire ne peut pas être retiré ici." });
    if (session.role === "admin" && member.role === "admin") return reply.code(403).send({ error: "Un administrateur ne peut pas retirer un autre administrateur." });
    db.prepare("UPDATE users SET active=0 WHERE id=? AND workspace_id=?").run(member.id, session.workspace_id);
    db.prepare("DELETE FROM sessions WHERE user_id=?").run(member.id);
    audit(session, "team.member.disable", `Compte ${member.id} désactivé et sessions révoquées`, String(request.ip));
    return reply.code(204).send();
});

app.post("/api/team/invitations", { config: { rateLimit: { max: 20, timeWindow: "1 hour" } } }, async (request, reply) => {
    const session = sessionFromRequest(request);
    if (!session) return reply.code(401).send({ error: "Connexion requise." });
    if (!["owner", "admin"].includes(session.role)) return reply.code(403).send({ error: "Accès réservé à l’administration." });
    const csrf = request.headers["x-csrf-token"];
    if (typeof csrf !== "string" || !safeEqualHex(digest(csrf), session.csrf_hash)) return reply.code(403).send({ error: "Jeton de sécurité invalide." });
    const parsed = inviteSchema.safeParse(request.body);
    if (!parsed.success || (session.role === "admin" && parsed.data?.role === "admin")) return reply.code(400).send({ error: "Rôle d’invitation invalide." });
    const token = randomToken(); const id = randomBytes(16).toString("hex"); const now = Date.now();
    db.prepare("INSERT INTO invitations (id,workspace_id,token_hash,role,created_by,created_at,expires_at) VALUES (?,?,?,?,?,?,?)")
        .run(id, session.workspace_id, digest(token), parsed.data.role, session.user_id, now, now + 7 * 24 * 60 * 60 * 1000);
    audit(session, "team.invitation.create", `Invitation du rôle ${parsed.data.role}`, String(request.ip));
    return reply.code(201).send({ id, token, role: parsed.data.role, expiresAt: now + 7 * 24 * 60 * 60 * 1000 });
});

app.delete("/api/team/invitations/:id", async (request, reply) => {
    const session = sessionFromRequest(request);
    if (!session) return reply.code(401).send({ error: "Connexion requise." });
    if (!["owner", "admin"].includes(session.role)) return reply.code(403).send({ error: "Accès réservé à l’administration." });
    const csrf = request.headers["x-csrf-token"];
    if (typeof csrf !== "string" || !safeEqualHex(digest(csrf), session.csrf_hash)) return reply.code(403).send({ error: "Jeton de sécurité invalide." });
    db.prepare("UPDATE invitations SET revoked_at=? WHERE id=? AND workspace_id=? AND accepted_at IS NULL AND revoked_at IS NULL").run(Date.now(), String(request.params.id), session.workspace_id);
    audit(session, "team.invitation.revoke", "Invitation révoquée", String(request.ip));
    return reply.code(204).send();
});

app.get("/api/backup", async (request, reply) => {
    const session = sessionFromRequest(request);
    if (!session) return reply.code(401).send({ error: "Connexion requise." });
    const rows = db.prepare("SELECT data_key,json_value FROM workspace_data WHERE workspace_id=?").all(session.workspace_id);
    const collections = Object.fromEntries(rows.map((row) => [row.data_key, JSON.parse(row.json_value)]));
    return reply.header("Content-Disposition", `attachment; filename=jokko-backup-${new Date().toISOString().slice(0, 10)}.json`).send({ schemaVersion: 1, exportedAt: new Date().toISOString(), collections });
});

app.post("/api/backup", async (request, reply) => {
    const session = sessionFromRequest(request);
    if (!session) return reply.code(401).send({ error: "Connexion requise." });
    if (!["owner", "admin"].includes(session.role)) return reply.code(403).send({ error: "Seule l’administration peut restaurer une sauvegarde." });
    const csrf = request.headers["x-csrf-token"];
    if (typeof csrf !== "string" || !safeEqualHex(digest(csrf), session.csrf_hash)) return reply.code(403).send({ error: "Jeton de sécurité invalide." });
    const parsed = snapshotSchema.safeParse(request.body);
    if (!parsed.success) return reply.code(400).send({ error: "Fichier de sauvegarde invalide." });
    const clean = new Map();
    for (const [key, value] of Object.entries(parsed.data.collections)) {
        const checked = validateData(key, value);
        if (!checked || !checked.success) return reply.code(400).send({ error: `Collection invalide : ${key.slice(0, 40)}.` });
        clean.set(key, checked.data);
    }
    const backupName = await createBackup();
    const restore = db.transaction(() => {
        db.prepare("DELETE FROM workspace_data WHERE workspace_id=?").run(session.workspace_id);
        const insert = db.prepare("INSERT INTO workspace_data (workspace_id,data_key,json_value,updated_at) VALUES (?,?,?,?)");
        for (const [key, value] of clean) insert.run(session.workspace_id, key, JSON.stringify(value), Date.now());
        db.prepare("UPDATE workspaces SET revision=revision+1 WHERE id=?").run(session.workspace_id);
        audit(session, "backup.restore", `Restauration ${backupName}`, String(request.ip));
    });
    restore();
    return { restored: true };
});

app.post("/api/admin/backup", async (request, reply) => {
    const session = sessionFromRequest(request);
    if (!session) return reply.code(401).send({ error: "Connexion requise." });
    if (session.role !== "owner") return reply.code(403).send({ error: "Action réservée au propriétaire." });
    const csrf = request.headers["x-csrf-token"];
    if (typeof csrf !== "string" || !safeEqualHex(digest(csrf), session.csrf_hash)) return reply.code(403).send({ error: "Jeton de sécurité invalide." });
    const filename = await createBackup();
    audit(session, "backup.create", "Sauvegarde manuelle", String(request.ip));
    return { filename };
});

if (production) {
    await app.register(fastifyStatic, { root: path.join(root, "dist"), wildcard: false, maxAge: "1 hour" });
    app.setNotFoundHandler((request, reply) => {
        if (request.method === "GET" && !request.url.startsWith("/api/") && request.headers.accept?.includes("text/html")) return reply.sendFile("index.html");
        return reply.code(404).send({ error: "Ressource introuvable." });
    });
}

const host = process.env.HOST ?? "127.0.0.1";
const port = Number(process.env.PORT ?? 3001);
if (!Number.isInteger(port) || port < 1 || port > 65_535) throw new Error("PORT invalide.");
await app.listen({ host, port });
const backupTimer = setInterval(() => createBackup().catch((error) => app.log.error({ err: error }, "Sauvegarde planifiée échouée")), 24 * 60 * 60 * 1000);
backupTimer.unref();
const sessionCleanupTimer = setInterval(() => {
    const now = Date.now();
    db.prepare("DELETE FROM sessions WHERE expires_at<=? OR last_seen_at<?").run(now, now - idleLifetimeMs);
}, 60 * 60 * 1000);
sessionCleanupTimer.unref();

async function shutdown(signal) {
    app.log.info({ signal }, "Arrêt du serveur");
    clearInterval(backupTimer);
    clearInterval(sessionCleanupTimer);
    await app.close();
    db.close();
    process.exit(0);
}
process.once("SIGINT", () => shutdown("SIGINT"));
process.once("SIGTERM", () => shutdown("SIGTERM"));
