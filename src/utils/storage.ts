import { z } from "zod";

const MAX_STORAGE_BYTES = 1_000_000;
const MAX_COLLECTION_ITEMS = 10_000;
const collections = new Map<string, unknown>();
const syncListeners = new Set<() => void>();
let csrfToken = "";
let revision = 0;
let role = "viewer";
let queue = Promise.resolve();
let syncError = "";

export interface ServerSnapshot {
    revision: number;
    collections: Record<string, unknown>;
}

/** Load the server-owned workspace snapshot before mounting business pages. */
export function initializeStoredData(snapshot: ServerSnapshot, csrf: string, userRole: string) {
    collections.clear();
    for (const [key, value] of Object.entries(snapshot.collections)) collections.set(key, value);
    revision = snapshot.revision;
    csrfToken = csrf;
    role = userRole;
    syncError = "";
    notifySyncListeners();
}

export function updateStorageCsrfToken(token: string) { csrfToken = token; }
export function clearStoredData() {
    collections.clear(); csrfToken = ""; revision = 0; role = "viewer"; queue = Promise.resolve(); syncError = "";
    notifySyncListeners();
}
export function getStorageSyncError() { return syncError; }
export async function flushStoredWrites() { await queue; return syncError === ""; }
export function subscribeStorageSync(listener: () => void) {
    syncListeners.add(listener);
    return () => { syncListeners.delete(listener); };
}

/** Treat server responses as untrusted too; validate their size and shape before render. */
export function readStoredArray<T>(key: string, itemSchema: z.ZodType<T>, fallback: T[]): T[] {
    try {
        const value = collections.get(key);
        if (value === undefined) return fallback;
        const result = z.array(itemSchema).max(MAX_COLLECTION_ITEMS).safeParse(value);
        return result.success ? result.data : fallback;
    } catch { return fallback; }
}

export function writeStoredArray<T>(key: string, itemSchema: z.ZodType<T>, value: T[]): boolean {
    const result = z.array(itemSchema).max(MAX_COLLECTION_ITEMS).safeParse(value);
    return result.success && writeCollection(key, result.data);
}

export function readStoredValue<T>(key: string, schema: z.ZodType<T>, fallback: T): T {
    const result = schema.safeParse(collections.get(key));
    return result.success ? result.data : fallback;
}

export function writeStoredValue<T>(key: string, schema: z.ZodType<T>, value: T): boolean {
    const result = schema.safeParse(value);
    return result.success && writeCollection(key, result.data);
}

function writeCollection(key: string, value: unknown): boolean {
    if (!/^[a-zA-Z][a-zA-Z0-9]{0,49}$/.test(key) || !["owner", "admin", "editor"].includes(role)) return false;
    void writeStoredCollections({ [key]: value });
    return true;
}

/** Persist related business changes in one workspace transaction. */
export async function writeStoredCollections(next: Record<string, unknown>): Promise<boolean> {
    if (!["owner", "admin", "editor"].includes(role)) return false;
    const entries = Object.entries(next);
    if (entries.length < 1 || entries.length > 10 || entries.some(([key]) => !/^[a-zA-Z][a-zA-Z0-9]{0,49}$/.test(key))) return false;
    let serialized: string;
    try { serialized = JSON.stringify(Object.fromEntries(entries)); } catch { return false; }
    if (serialized.length > MAX_STORAGE_BYTES) return false;
    for (const [key, value] of entries) collections.set(key, value);
    let saved = false;
    queue = queue.then(async () => {
        const response = await fetch("/api/data", {
            method: "PUT",
            credentials: "same-origin",
            headers: { "Content-Type": "application/json", "X-CSRF-Token": csrfToken, "If-Match": String(revision) },
            body: serialized,
        });
        if (!response.ok) {
            const body = await response.json().catch(() => ({})) as { error?: string; revision?: number };
            if (response.status === 409) {
                const current = await fetch("/api/data", { credentials: "same-origin", cache: "no-store" });
                if (current.ok) {
                    const snapshot = await current.json() as ServerSnapshot;
                    revision = snapshot.revision;
                    for (const [serverKey, serverValue] of Object.entries(snapshot.collections)) collections.set(serverKey, serverValue);
                }
            }
            throw new Error(body.error ?? "Synchronisation impossible.");
        }
        const result = await response.json() as { revision?: number };
        if (typeof result.revision === "number") revision = result.revision;
        saved = true;
        if (syncError) { syncError = ""; notifySyncListeners(); }
    }).catch((error: unknown) => {
        syncError = error instanceof Error ? error.message : "Synchronisation impossible.";
        notifySyncListeners();
    });
    await queue;
    return saved;
}

function notifySyncListeners() { for (const listener of syncListeners) listener(); }
