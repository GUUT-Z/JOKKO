import { useContext } from "react";
import { AppSettingsContext } from "./appSettings-context";

export function useAppSettings() {
    const context = useContext(AppSettingsContext);
    if (!context) throw new Error("useAppSettings doit être utilisé dans AppSettingsProvider");
    return context;
}
