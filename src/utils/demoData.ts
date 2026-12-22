import { clientSchema, type Client } from "../data/clients";
import { initialProducts, productSchema, type Product } from "../data/products";
import { purchaseRecordSchema, type PurchaseRecord } from "../data/purchases";
import { saleRecordSchema, type SaleRecord } from "../data/sales";
import { salePaymentSchema, type SalePayment } from "../data/salePayments";
import { stockMovementSchema, type StockMovement } from "../data/stockMovements";
import { supplierCommitmentSchema, supplierPaymentSchema, type SupplierCommitment, type SupplierPayment } from "../data/supplierFinance";
import { supplierSchema, type Supplier } from "../data/suppliers";
import { flushStoredWrites, readStoredArray, writeStoredArray } from "./storage";

const DEMO_PRODUCTS: Product[] = [
    { id: 900001, name: "Riz parfumé 5 kg (exemple)", category: "Alimentaire", stock: 40, price: "18 000 FCFA" },
    { id: 900002, name: "Huile végétale 1 L (exemple)", category: "Alimentaire", stock: 28, price: "2 000 FCFA" },
    { id: 900003, name: "Café Touba 250 g (exemple)", category: "Boissons", stock: 30, price: "3 500 FCFA" },
    { id: 900004, name: "Savon liquide 1 L (exemple)", category: "Hygiène", stock: 16, price: "4 500 FCFA" },
    { id: 900005, name: "Pâtes alimentaires 500 g (exemple)", category: "Alimentaire", stock: 24, price: "1 200 FCFA" },
];

const DEMO_CLIENTS: Client[] = [
    { id: "DEMO-CLIENT-001", name: "Awa Boutique (exemple)", phone: "+221 77 000 00 01", email: "awa.boutique@example.com", notes: "Fiche fictive pour tester le répertoire clients." },
    { id: "DEMO-CLIENT-002", name: "Mamadou Ndiaye (exemple)", phone: "+221 76 000 00 02", email: "mamadou.ndiaye@example.com", notes: "Client régulier fictif." },
    { id: "DEMO-CLIENT-003", name: "Sokhna Épicerie (exemple)", phone: "+221 78 000 00 03", email: "sokhna.epicerie@example.com", notes: "Fiche fictive pour tester le suivi client." },
];

const DEMO_SUPPLIERS: Supplier[] = [
    { id: "DEMO-SUPPLIER-001", name: "Grossiste Alimentaire (exemple)", phone: "+221 77 100 00 01", email: "grossiste@example.com", notes: "Fournisseur fictif pour les données de démonstration." },
    { id: "DEMO-SUPPLIER-002", name: "Distribution Keur (exemple)", phone: "+221 76 100 00 02", email: "distribution@example.com", notes: "Fournisseur fictif pour les données de démonstration." },
];

function daysAgo(days: number, hour: number): string {
    const date = new Date();
    date.setDate(date.getDate() - days);
    date.setHours(hour, 0, 0, 0);
    return date.toISOString();
}

const DEMO_SALES: SaleRecord[] = [
    { id: "DEMO-SALE-001", date: daysAgo(1, 10), customerName: DEMO_CLIENTS[0].name, productId: 900001, productName: DEMO_PRODUCTS[0].name, quantity: 5, unitPrice: 18_000, total: 90_000 },
    { id: "DEMO-SALE-002", date: daysAgo(3, 11), customerName: DEMO_CLIENTS[1].name, productId: 900002, productName: DEMO_PRODUCTS[1].name, quantity: 2, unitPrice: 2_000, total: 4_000 },
    { id: "DEMO-SALE-003", date: daysAgo(4, 14), customerName: DEMO_CLIENTS[2].name, productId: 900003, productName: DEMO_PRODUCTS[2].name, quantity: 4, unitPrice: 3_500, total: 14_000 },
    { id: "DEMO-SALE-004", date: daysAgo(6, 9), customerName: DEMO_CLIENTS[0].name, productId: 900004, productName: DEMO_PRODUCTS[3].name, quantity: 1, unitPrice: 4_500, total: 4_500 },
    { id: "DEMO-SALE-005", date: daysAgo(8, 15), customerName: DEMO_CLIENTS[1].name, productId: 900001, productName: DEMO_PRODUCTS[0].name, quantity: 3, unitPrice: 18_000, total: 54_000 },
    { id: "DEMO-SALE-006", date: daysAgo(10, 12), customerName: DEMO_CLIENTS[2].name, productId: 900002, productName: DEMO_PRODUCTS[1].name, quantity: 1, unitPrice: 2_000, total: 2_000 },
    { id: "DEMO-SALE-007", date: daysAgo(13, 16), customerName: DEMO_CLIENTS[0].name, productId: 900003, productName: DEMO_PRODUCTS[2].name, quantity: 3, unitPrice: 3_500, total: 10_500 },
    { id: "DEMO-SALE-008", date: daysAgo(16, 10), customerName: DEMO_CLIENTS[2].name, productId: 900004, productName: DEMO_PRODUCTS[3].name, quantity: 2, unitPrice: 4_500, total: 9_000 },
    { id: "DEMO-SALE-009", date: daysAgo(18, 13), customerName: DEMO_CLIENTS[1].name, productId: 900003, productName: DEMO_PRODUCTS[2].name, quantity: 4, unitPrice: 3_500, total: 14_000 },
    { id: "DEMO-SALE-010", date: daysAgo(20, 17), customerName: DEMO_CLIENTS[0].name, productId: 900005, productName: DEMO_PRODUCTS[4].name, quantity: 5, unitPrice: 1_200, total: 6_000 },
    { id: "DEMO-SALE-011", date: daysAgo(24, 11), customerName: DEMO_CLIENTS[1].name, productId: 900001, productName: DEMO_PRODUCTS[0].name, quantity: 2, unitPrice: 18_000, total: 36_000 },
];

const DEMO_PURCHASES: PurchaseRecord[] = [
    { id: "DEMO-PURCHASE-001", date: daysAgo(2, 9), supplierName: DEMO_SUPPLIERS[0].name, productId: 900001, productName: DEMO_PRODUCTS[0].name, quantity: 20, unitCost: 12_000, serviceCost: 3_000 },
    { id: "DEMO-PURCHASE-002", date: daysAgo(7, 10), supplierName: DEMO_SUPPLIERS[1].name, productId: 900002, productName: DEMO_PRODUCTS[1].name, quantity: 12, unitCost: 1_500, serviceCost: 1_000 },
    { id: "DEMO-PURCHASE-003", date: daysAgo(12, 14), supplierName: DEMO_SUPPLIERS[0].name, productId: 900003, productName: DEMO_PRODUCTS[2].name, quantity: 18, unitCost: 2_500, serviceCost: 1_500 },
    { id: "DEMO-PURCHASE-004", date: daysAgo(17, 11), supplierName: DEMO_SUPPLIERS[1].name, productId: 900004, productName: DEMO_PRODUCTS[3].name, quantity: 8, unitCost: 3_000, serviceCost: 800 },
    { id: "DEMO-PURCHASE-005", date: daysAgo(21, 15), supplierName: DEMO_SUPPLIERS[0].name, productId: 900005, productName: DEMO_PRODUCTS[4].name, quantity: 15, unitCost: 700, serviceCost: 600 },
];

const LINKED_DEMO_SALES = DEMO_SALES.map((sale) => ({
    ...sale,
    customerId: DEMO_CLIENTS.find((client) => client.name === sale.customerName)?.id,
    paidAmount: sale.total,
    status: "paid" as const,
}));
const DEMO_SALE_PAYMENTS: SalePayment[] = LINKED_DEMO_SALES.map((sale) => ({
    id: `DEMO-SALE-PAYMENT-${sale.id.slice(-3)}`,
    saleId: sale.id,
    amount: sale.total,
    direction: "receipt" as const,
    method: "cash" as const,
    date: sale.date,
}));
const DEMO_STOCK_MOVEMENTS: StockMovement[] = [
    ...LINKED_DEMO_SALES.map((sale) => ({ id: `DEMO-MOVEMENT-${sale.id}`, productId: sale.productId, productName: sale.productName, type: "sale" as const, delta: -sale.quantity, reason: "Vente de démonstration", date: sale.date, referenceId: sale.id })),
    ...DEMO_PURCHASES.map((purchase) => ({ id: `DEMO-MOVEMENT-${purchase.id}`, productId: purchase.productId, productName: purchase.productName, type: "purchase" as const, delta: purchase.quantity, reason: "Réception de démonstration", date: purchase.date, referenceId: purchase.id })),
];

function dateAfterDays(days: number): string {
    const date = new Date();
    date.setDate(date.getDate() + days);
    return date.toISOString().slice(0, 10);
}

const DEMO_COMMITMENTS: SupplierCommitment[] = [
    {
        id: "DEMO-COMMITMENT-SERVICE",
        supplierId: DEMO_SUPPLIERS[1].id,
        supplierName: DEMO_SUPPLIERS[1].name,
        label: "Livraison et manutention mensuelles (exemple)",
        type: "service",
        amount: 5_000,
        monthlyPayment: 0,
        nextDueDate: dateAfterDays(7),
        active: true,
        notes: "Engagement fictif, à remplacer par vos montants réels.",
    },
    {
        id: "DEMO-COMMITMENT-LOAN",
        supplierId: DEMO_SUPPLIERS[0].id,
        supplierName: DEMO_SUPPLIERS[0].name,
        label: "Avance de trésorerie (exemple)",
        type: "loan",
        amount: 120_000,
        monthlyPayment: 15_000,
        annualInterestRate: 12,
        nextDueDate: dateAfterDays(4),
        active: true,
        notes: "Prêt fictif avec intérêts séparés pour illustrer le suivi.",
    },
    {
        id: "DEMO-COMMITMENT-OTHER",
        supplierId: DEMO_SUPPLIERS[0].id,
        supplierName: DEMO_SUPPLIERS[0].name,
        label: "Facture fournisseur à régler (exemple)",
        type: "other",
        amount: 30_000,
        monthlyPayment: 5_000,
        nextDueDate: dateAfterDays(12),
        active: true,
        notes: "Reste à payer fictif, non considéré comme une nouvelle charge dans le bénéfice.",
    },
];

const DEMO_PAYMENTS: SupplierPayment[] = [
    { id: "DEMO-PAYMENT-SERVICE", commitmentId: "DEMO-COMMITMENT-SERVICE", amount: 5_000, interestAmount: 0, date: daysAgo(2, 12), notes: "Règlement d’exemple." },
    { id: "DEMO-PAYMENT-LOAN", commitmentId: "DEMO-COMMITMENT-LOAN", amount: 15_000, interestAmount: 1_200, date: daysAgo(3, 12), notes: "Remboursement d’exemple." },
    { id: "DEMO-PAYMENT-OTHER", commitmentId: "DEMO-COMMITMENT-OTHER", amount: 5_000, interestAmount: 0, date: daysAgo(5, 12), notes: "Règlement d’exemple." },
];

function mergeById<T extends { id: number | string }>(current: T[], examples: T[]) {
    const ids = new Set(current.map((item) => item.id));
    const additions = examples.filter((item) => !ids.has(item.id));
    return { items: [...current, ...additions], added: additions.length };
}

export async function addDemoData() {
    const products = mergeById(readStoredArray("products", productSchema, initialProducts), DEMO_PRODUCTS);
    const clients = mergeById(readStoredArray("clients", clientSchema, []), DEMO_CLIENTS);
    const suppliers = mergeById(readStoredArray("suppliers", supplierSchema, []), DEMO_SUPPLIERS);
    const sales = mergeById(readStoredArray("sales", saleRecordSchema, []), LINKED_DEMO_SALES);
    const salePayments = mergeById(readStoredArray("salePayments", salePaymentSchema, []), DEMO_SALE_PAYMENTS);
    const stockMovements = mergeById(readStoredArray("stockMovements", stockMovementSchema, []), DEMO_STOCK_MOVEMENTS);
    const currentPurchases = readStoredArray("purchases", purchaseRecordSchema, []);
    const mergedPurchases = mergeById(currentPurchases, DEMO_PURCHASES);
    const purchases = {
        ...mergedPurchases,
        items: mergedPurchases.items.map((purchase) => {
            const example = DEMO_PURCHASES.find((item) => item.id === purchase.id);
            return example
                ? {
                    ...purchase,
                    unitCost: purchase.unitCost ?? example.unitCost,
                    serviceCost: purchase.serviceCost ?? example.serviceCost,
                }
                : purchase;
        }),
    };
    const commitments = mergeById(
        readStoredArray("supplierCommitments", supplierCommitmentSchema, []),
        DEMO_COMMITMENTS,
    );
    const payments = mergeById(
        readStoredArray("supplierPayments", supplierPaymentSchema, []),
        DEMO_PAYMENTS,
    );

    const saved = [
        writeStoredArray("products", productSchema, products.items),
        writeStoredArray("clients", clientSchema, clients.items),
        writeStoredArray("suppliers", supplierSchema, suppliers.items),
        writeStoredArray("sales", saleRecordSchema, sales.items),
        writeStoredArray("salePayments", salePaymentSchema, salePayments.items),
        writeStoredArray("stockMovements", stockMovementSchema, stockMovements.items),
        writeStoredArray("purchases", purchaseRecordSchema, purchases.items),
        writeStoredArray("supplierCommitments", supplierCommitmentSchema, commitments.items),
        writeStoredArray("supplierPayments", supplierPaymentSchema, payments.items),
    ];

    const success = saved.every(Boolean) && await flushStoredWrites();
    return {
        success,
        added: products.added + clients.added + suppliers.added + sales.added + salePayments.added + stockMovements.added + purchases.added + commitments.added + payments.added,
    };
}
