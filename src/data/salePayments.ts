import { z } from "zod";

export const salePaymentSchema = z.object({
    id: z.string().min(1).max(100),
    saleId: z.string().min(1).max(100),
    amount: z.number().int().positive().max(1_000_000_000_000),
    direction: z.enum(["receipt", "refund"]),
    method: z.enum(["cash", "mobile", "bank", "other"]),
    date: z.string().max(80),
});

export type SalePayment = z.infer<typeof salePaymentSchema>;
