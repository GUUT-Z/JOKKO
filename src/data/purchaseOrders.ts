import { z } from "zod";

export const purchaseOrderLineSchema = z.object({
    productId: z.number().int().positive(),
    productName: z.string().max(120),
    quantity: z.number().int().positive().max(1_000_000),
    receivedQuantity: z.number().int().min(0).max(1_000_000),
    unitCost: z.number().int().min(0).max(1_000_000_000_000),
});

export const purchaseOrderSchema = z.object({
    id: z.string().min(1).max(100),
    supplierId: z.string().max(100).optional(),
    supplierName: z.string().max(120),
    createdAt: z.string().max(80),
    expectedDate: z.string().max(80),
    status: z.enum(["draft", "ordered", "partial", "received", "cancelled"]),
    lines: z.array(purchaseOrderLineSchema).min(1).max(200),
    notes: z.string().max(2_000),
});

export type PurchaseOrder = z.infer<typeof purchaseOrderSchema>;
