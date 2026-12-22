import { useState } from "react";
import type { ReactNode } from "react";
import { DEFAULT_SETTINGS, settingsSchema } from "./appSettings";
import { AppSettingsContext } from "./appSettings-context";
import { readStoredValue, writeStoredValue } from "../utils/storage";

const SETTINGS_KEY = "jokko:settings:v1";

export function AppSettingsProvider({ children }: { children: ReactNode }) {
    const [settings, setSettings] = useState(() =>
        readStoredValue(SETTINGS_KEY, settingsSchema, DEFAULT_SETTINGS),
    );
    const [storageWarning, setStorageWarning] = useState(false);

    function saveSettings(next: typeof DEFAULT_SETTINGS) {
        const result = settingsSchema.safeParse(next);
        if (!result.success) return false;

        setSettings(result.data);
        setStorageWarning(!writeStoredValue(SETTINGS_KEY, settingsSchema, result.data));
        return true;
    }

    return (
        <AppSettingsContext.Provider value={{ settings, saveSettings, storageWarning }}>
            {children}
        </AppSettingsContext.Provider>
    );
}
