import { z } from "zod";

export const settingsSchema = z.object({
    profileName: z.string().trim().min(2).max(80),
    email: z.email().max(254),
    organizationName: z.string().trim().min(2).max(100),
    stockAlertThreshold: z.number().int().min(1).max(100_000),
    notificationsEnabled: z.boolean(),
});

export type AppSettings = z.infer<typeof settingsSchema>;

export const DEFAULT_SETTINGS: AppSettings = {
    profileName: "Administrateur",
    email: "admin@jokko.local",
    organizationName: "Mon espace JOKKO",
    stockAlertThreshold: 20,
    notificationsEnabled: true,
};
