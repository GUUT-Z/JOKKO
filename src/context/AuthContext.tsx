import { createContext } from "react";

export interface AuthUser {
    id: string;
    email: string;
    name: string;
    role: "owner" | "admin" | "editor" | "viewer";
    workspaceId: string;
    workspaceName: string;
}

export interface AuthContextValue {
    user: AuthUser | null;
    ready: boolean;
    error: string;
    csrfToken: string;
    canEdit: boolean;
    canAdmin: boolean;
    authenticate: (mode: "login" | "register" | "invite", values: { name: string; email: string; organizationName: string; password: string; token?: string }) => Promise<boolean>;
    logout: () => Promise<void>;
    setCsrfToken: (token: string) => void;
    setError: (message: string) => void;
}

export const AuthContext = createContext<AuthContextValue | null>(null);
