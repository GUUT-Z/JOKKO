import { z } from "zod";

export const purchaseRecordSchema = z.object({
    id: z.string().min(1).max(100),
    date: z.string().max(80),
    supplierName: z.string().max(120),
    productId: z.number().int().positive(),
    productName: z.string().max(120),
    quantity: z.number().int().positive().max(1_000_000),
    unitCost: z.number().int().min(0).max(1_000_000_000_000).optional(),
    serviceCost: z.number().int().min(0).max(1_000_000_000_000).optional(),
    orderId: z.string().max(100).optional(),
});

export interface PurchaseRecord {
    id: string;
    date: string;
    supplierName: string;
    productId: number;
    productName: string;
    quantity: number;
    unitCost?: number;
    serviceCost?: number;
    orderId?: string;
}
