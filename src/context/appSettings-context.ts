import { createContext } from "react";
import type { AppSettings } from "./appSettings";

export interface AppSettingsContextValue {
    settings: AppSettings;
    saveSettings: (next: AppSettings) => boolean;
    storageWarning: boolean;
}

export const AppSettingsContext = createContext<AppSettingsContextValue | undefined>(undefined);
