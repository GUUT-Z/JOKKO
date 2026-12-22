import { z } from "zod";

export const stockMovementSchema = z.object({
    id: z.string().min(1).max(100),
    productId: z.number().int().positive(),
    productName: z.string().max(120),
    type: z.enum(["sale", "purchase", "adjustment", "return"]),
    delta: z.number().int().min(-1_000_000_000).max(1_000_000_000),
    reason: z.string().max(240),
    date: z.string().max(80),
    referenceId: z.string().max(100).optional(),
});

export type StockMovement = z.infer<typeof stockMovementSchema>;
