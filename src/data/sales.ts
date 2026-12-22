import { z } from "zod";

export const saleRecordSchema = z.object({
    id: z.string().min(1).max(100),
    date: z.string().max(80),
    customerName: z.string().max(120),
    customerId: z.string().max(100).optional(),
    productId: z.number().int().positive(),
    productName: z.string().max(120),
    quantity: z.number().int().positive().max(1_000_000),
    unitPrice: z.number().finite().min(0).max(1_000_000_000),
    total: z.number().finite().min(0).max(1_000_000_000_000),
    paidAmount: z.number().finite().min(0).max(1_000_000_000_000).optional(),
    status: z.enum(["unpaid", "partially-paid", "paid", "cancelled"]).optional(),
});

export interface SaleRecord {
    id: string;
    date: string;
    customerName: string;
    customerId?: string;
    productId: number;
    productName: string;
    quantity: number;
    unitPrice: number;
    total: number;
    paidAmount?: number;
    status?: "unpaid" | "partially-paid" | "paid" | "cancelled";
}
