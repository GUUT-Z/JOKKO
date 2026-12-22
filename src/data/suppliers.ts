import { z } from "zod";

export const supplierSchema = z.object({
    id: z.string().min(1).max(100),
    name: z.string().trim().min(1).max(120),
    phone: z.string().max(40),
    email: z.string().max(254).refine((value) => value === "" || z.email().safeParse(value).success),
    notes: z.string().max(2_000),
});

export interface Supplier {
    id: string;
    name: string;
    phone: string;
    email: string;
    notes: string;
}
