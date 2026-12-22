import { z } from "zod";

export const supplierCommitmentSchema = z.object({
    id: z.string().min(1).max(100),
    supplierId: z.string().min(1).max(100),
    supplierName: z.string().trim().min(1).max(120),
    label: z.string().trim().min(1).max(120),
    type: z.enum(["service", "loan", "other"]),
    amount: z.number().int().min(0).max(1_000_000_000_000),
    monthlyPayment: z.number().int().min(0).max(1_000_000_000_000),
    annualInterestRate: z.number().finite().min(0).max(100).optional(),
    nextDueDate: z.string().max(80).refine((value) => {
        if (value === "") return true;
        if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
        const date = new Date(`${value}T00:00:00Z`);
        return Number.isFinite(date.getTime()) && date.toISOString().slice(0, 10) === value;
    }),
    active: z.boolean(),
    notes: z.string().max(2_000),
});

export interface SupplierCommitment {
    id: string;
    supplierId: string;
    supplierName: string;
    label: string;
    type: "service" | "loan" | "other";
    amount: number;
    monthlyPayment: number;
    annualInterestRate?: number;
    nextDueDate: string;
    active: boolean;
    notes: string;
}

export const supplierPaymentSchema = z.object({
    id: z.string().min(1).max(100),
    commitmentId: z.string().min(1).max(100),
    amount: z.number().int().positive().max(1_000_000_000_000),
    interestAmount: z.number().int().min(0).max(1_000_000_000_000),
    date: z.string().max(80),
    notes: z.string().max(2_000),
}).refine((payment) => payment.interestAmount <= payment.amount, {
    message: "La part des intérêts ne peut pas dépasser le montant payé.",
});

export interface SupplierPayment {
    id: string;
    commitmentId: string;
    amount: number;
    interestAmount: number;
    date: string;
    notes: string;
}

export function getOutstandingBalance(
    commitment: SupplierCommitment,
    payments: SupplierPayment[],
): number {
    if (commitment.type === "service") return 0;
    const principalPaid = payments
        .filter((payment) => payment.commitmentId === commitment.id)
        .reduce((total, payment) => total + payment.amount - payment.interestAmount, 0);
    return Math.max(0, commitment.amount - principalPaid);
}
