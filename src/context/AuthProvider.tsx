import { useCallback, useEffect, useMemo, useState } from "react";
import type { ReactNode } from "react";
import { AuthContext } from "./AuthContext";
import type { AuthUser } from "./AuthContext";
import { clearStoredData, initializeStoredData, updateStorageCsrfToken } from "../utils/storage";

interface AuthResponse { user: AuthUser; csrfToken: string }
interface DataResponse { revision: number; collections: Record<string, unknown> }
interface ErrorResponse { error?: string }
interface LegacyBackup { schemaVersion: 1; collections: Record<string, unknown> }

async function responseError(response: Response, fallback: string) {
    const body = await response.json().catch(() => ({})) as ErrorResponse;
    return body.error || fallback;
}

function readLegacyBackup(): LegacyBackup | null {
    const collections: Record<string, unknown> = {};
    const keys = ["products", "sales", "salePayments", "purchases", "clients", "suppliers", "supplierCommitments", "supplierPayments", "stockMovements", "purchaseOrders"];
    try {
        for (const key of keys) {
            const raw = window.localStorage.getItem(key);
            if (raw && raw.length <= 1_000_000) collections[key] = JSON.parse(raw) as unknown;
        }
        if (window.localStorage.getItem("jokko:settings:v1")) collections.settings = {};
    } catch { return null; }
    return Object.keys(collections).length > 0 ? { schemaVersion: 1, collections } : null;
}

export function AuthProvider({ children }: { children: ReactNode }) {
    const [user, setUser] = useState<AuthUser | null>(null);
    const [csrfToken, setCsrfTokenState] = useState("");
    const [ready, setReady] = useState(false);
    const [error, setErrorState] = useState("");

    const hydrate = useCallback(async (auth: AuthResponse) => {
        const dataResponse = await fetch("/api/data", { credentials: "same-origin", cache: "no-store" });
        if (!dataResponse.ok) throw new Error(await responseError(dataResponse, "Impossible de charger l’espace de travail."));
        const data = await dataResponse.json() as DataResponse;
        initializeStoredData(data, auth.csrfToken, auth.user.role);
        setCsrfTokenState(auth.csrfToken);
        setUser(auth.user);
        setErrorState("");
    }, []);

    useEffect(() => {
        let cancelled = false;
        async function restoreSession() {
            try {
                const response = await fetch("/api/auth/me", { credentials: "same-origin", cache: "no-store" });
                if (!response.ok) return;
                const auth = await response.json() as AuthResponse;
                const dataResponse = await fetch("/api/data", { credentials: "same-origin", cache: "no-store" });
                if (!dataResponse.ok) throw new Error(await responseError(dataResponse, "Impossible de charger l’espace de travail."));
                const data = await dataResponse.json() as DataResponse;
                if (cancelled) return;
                initializeStoredData(data, auth.csrfToken, auth.user.role);
                setCsrfTokenState(auth.csrfToken);
                setUser(auth.user);
            } catch (requestError) {
                if (!cancelled) setErrorState(requestError instanceof Error ? requestError.message : "Serveur indisponible.");
            } finally { if (!cancelled) setReady(true); }
        }
        void restoreSession();
        return () => { cancelled = true; };
    }, []);

    const setCsrfToken = useCallback((token: string) => {
        setCsrfTokenState(token);
        updateStorageCsrfToken(token);
    }, []);
    const setError = useCallback((message: string) => setErrorState(message), []);

    const authenticate = useCallback(async (mode: "login" | "register" | "invite", values: { name: string; email: string; organizationName: string; password: string; token?: string }) => {
        setErrorState("");
        const legacyBackup = mode === "register" ? readLegacyBackup() : null;
        if (legacyBackup) {
            let oldSettings: Record<string, unknown> = {};
            try {
                const rawSettings = window.localStorage.getItem("jokko:settings:v1");
                if (rawSettings && rawSettings.length <= 10_000) oldSettings = JSON.parse(rawSettings) as Record<string, unknown>;
            } catch { oldSettings = {}; }
            legacyBackup.collections.settings = {
                profileName: values.name,
                email: values.email.trim().toLowerCase(),
                organizationName: mode === "register" ? values.organizationName : "Espace JOKKO",
                stockAlertThreshold: typeof oldSettings.stockAlertThreshold === "number" ? Math.max(1, Math.min(100_000, Math.floor(oldSettings.stockAlertThreshold))) : 20,
                notificationsEnabled: oldSettings.notificationsEnabled !== false,
            };
        }
        const endpoint = mode === "invite" ? "/api/auth/accept-invite" : `/api/auth/${mode}`;
        const payload = mode === "login"
            ? { email: values.email, password: values.password }
            : mode === "invite"
                ? { name: values.name, email: values.email, organizationName: "Espace invité", password: values.password, token: values.token }
                : values;
        try {
            const response = await fetch(endpoint, { method: "POST", credentials: "same-origin", headers: { "Content-Type": "application/json" }, body: JSON.stringify(payload) });
            if (!response.ok) { setErrorState(await responseError(response, "Connexion impossible.")); return false; }
            const auth = await response.json() as AuthResponse;
            let migrationWarning = "";
            if (legacyBackup) {
                const imported = await fetch("/api/backup", {
                    method: "POST", credentials: "same-origin",
                    headers: { "Content-Type": "application/json", "X-CSRF-Token": auth.csrfToken },
                    body: JSON.stringify(legacyBackup),
                });
                if (imported.ok) {
                    try {
                        for (const key of ["products", "sales", "salePayments", "purchases", "clients", "suppliers", "supplierCommitments", "supplierPayments", "stockMovements", "purchaseOrders", "jokko:settings:v1"]) window.localStorage.removeItem(key);
                    } catch { /* the server copy succeeded; restricted browser storage must not block login */ }
                } else {
                    migrationWarning = "Compte créé. Les anciennes données locales contiennent des éléments invalides; elles restent sur cet appareil et ne sont pas encore dans l’espace serveur.";
                }
            }
            await hydrate(auth);
            if (migrationWarning) setErrorState(migrationWarning);
            setReady(true);
            return true;
        } catch {
            setErrorState("Le serveur de données ne répond pas. Lance le projet avec npm run dev.");
            return false;
        }
    }, [hydrate]);

    const logout = useCallback(async () => {
        try {
            await fetch("/api/auth/logout", { method: "POST", credentials: "same-origin", headers: { "Content-Type": "application/json", "X-CSRF-Token": csrfToken }, body: "{}" });
        } finally {
            clearStoredData(); setUser(null); setCsrfTokenState(""); setErrorState("");
        }
    }, [csrfToken]);

    const value = useMemo(() => ({
        user, ready, error, csrfToken,
        canEdit: !!user && user.role !== "viewer",
        canAdmin: !!user && (user.role === "owner" || user.role === "admin"),
        authenticate, logout, setCsrfToken, setError,
    }), [user, ready, error, csrfToken, authenticate, logout, setCsrfToken, setError]);

    return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}
