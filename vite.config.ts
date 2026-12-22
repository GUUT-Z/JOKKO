import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";
import tailwindcss from "@tailwindcss/vite";

const securityHeaders: Record<string, string> = {
    "Content-Security-Policy": [
        "default-src 'self'",
        "base-uri 'self'",
        "object-src 'none'",
        "frame-src 'none'",
        "child-src 'none'",
        "frame-ancestors 'none'",
        "form-action 'self'",
        "script-src 'self'",
        "style-src 'self' 'unsafe-inline'",
        "img-src 'self' data:",
        "font-src 'self' data:",
        "connect-src 'self'",
    ].join("; "),
    "X-Content-Type-Options": "nosniff",
    "X-Frame-Options": "DENY",
    "Referrer-Policy": "no-referrer",
    "Permissions-Policy": "camera=(), microphone=(), geolocation=(), payment=(), usb=()",
};

export default defineConfig(({ command }) => ({
    plugins: [react(), tailwindcss()],
    server: {
        proxy: { "/api": "http://127.0.0.1:3001" },
        headers: {
            ...securityHeaders,
            // Vite HMR uses a WebSocket in development only.
            "Content-Security-Policy": command === "serve"
                ? securityHeaders["Content-Security-Policy"]
                    .replace("script-src 'self'", "script-src 'self' 'unsafe-inline'")
                    .replace("connect-src 'self'", "connect-src 'self' ws: wss:")
                : securityHeaders["Content-Security-Policy"],
        },
    },
    preview: { headers: securityHeaders, proxy: { "/api": "http://127.0.0.1:3001" } },
}));
