import { useState } from "react";
import {
    AlertTriangle,
    ArrowRight,
    Boxes,
    CircleDollarSign,
    CreditCard,
    Lightbulb,
    Package,
    PackageCheck,
    Sparkles,
    TrendingUp,
} from "lucide-react";
import { Link } from "react-router-dom";
import { useProducts } from "../../context/useProducts";
import { purchaseRecordSchema, type PurchaseRecord } from "../../data/purchases";
import { saleRecordSchema, type SaleRecord } from "../../data/sales";
import { getOutstandingBalance, supplierCommitmentSchema, supplierPaymentSchema } from "../../data/supplierFinance";
import { formatCurrency } from "../../utils/currency";
import { getStockStatus, getStockStatusStyle } from "../../utils/stock";
import { readStoredArray } from "../../utils/storage";

const ANALYSIS_DAYS = 30;
const STOCK_ALERT_THRESHOLD = 20;
const DAY_IN_MS = 24 * 60 * 60 * 1000;

interface ProductSales {
    id: number;
    name: string;
    quantity: number;
    revenue: number;
}

interface CustomerSales {
    name: string;
    transactions: number;
    revenue: number;
}

function isInPeriod(date: string, start: number, end: number): boolean {
    const timestamp = Date.parse(date);
    return Number.isFinite(timestamp) && timestamp >= start && timestamp <= end;
}

function parseCatalogPrice(value: string): number | null {
    const normalized = value
        .trim()
        .replace(/[\s\u00a0\u202f]/g, "")
        .replace(/(?:FCFA|CFA)$/i, "");
    if (!/^\d+$/.test(normalized)) return null;
    const amount = Number(normalized);
    return Number.isSafeInteger(amount) && amount > 0 ? amount : null;
}

function Intelligence() {
    const { products } = useProducts();
    const [sales] = useState<SaleRecord[]>(() => readStoredArray("sales", saleRecordSchema, []));
    const [purchases] = useState<PurchaseRecord[]>(() => readStoredArray("purchases", purchaseRecordSchema, []));
    const [supplierCommitments] = useState(() => readStoredArray("supplierCommitments", supplierCommitmentSchema, []));
    const [supplierPayments] = useState(() => readStoredArray("supplierPayments", supplierPaymentSchema, []));
    const [analysisTime] = useState(() => Date.now());

    const activeSales = sales.filter((sale) => sale.status !== "cancelled");
    const periodStart = analysisTime - ANALYSIS_DAYS * DAY_IN_MS;
    const recentSales = activeSales.filter((sale) => isInPeriod(sale.date, periodStart, analysisTime));
    const lowStockProducts = products
        .filter((product) => getStockStatus(product.stock) !== "En stock")
        .sort((first, second) => first.stock - second.stock || first.name.localeCompare(second.name, "fr"));

    const currentDate = new Date(analysisTime);
    const currentMonthStart = new Date(currentDate.getFullYear(), currentDate.getMonth(), 1);
    const currentMonthDays = new Date(currentDate.getFullYear(), currentDate.getMonth() + 1, 0).getDate();
    const elapsedMonthDays = currentDate.getDate();
    const monthSales = activeSales.filter((sale) => isInPeriod(sale.date, currentMonthStart.getTime(), analysisTime));
    const monthRevenue = monthSales.reduce((total, sale) => total + sale.total, 0);
    const distinctSalesDays = new Set(monthSales.map((sale) => new Date(sale.date).toISOString().slice(0, 10)));
    const canForecastRevenue = elapsedMonthDays >= 7 && distinctSalesDays.size >= 3;
    const projectedRevenue = canForecastRevenue
        ? Math.round((monthRevenue / elapsedMonthDays) * currentMonthDays)
        : null;

    const previousMonthStart = new Date(currentDate.getFullYear(), currentDate.getMonth() - 1, 1);
    const previousMonthDays = new Date(currentDate.getFullYear(), currentDate.getMonth(), 0).getDate();
    const comparisonDays = Math.min(elapsedMonthDays, previousMonthDays);
    const previousMonthEnd = new Date(previousMonthStart);
    previousMonthEnd.setDate(previousMonthEnd.getDate() + comparisonDays);
    previousMonthEnd.setMilliseconds(previousMonthEnd.getMilliseconds() - 1);
    const previousComparableRevenue = activeSales
        .filter((sale) => isInPeriod(sale.date, previousMonthStart.getTime(), previousMonthEnd.getTime()))
        .reduce((total, sale) => total + sale.total, 0);

    const productSales = new Map<number, ProductSales>();
    for (const sale of recentSales) {
        const current = productSales.get(sale.productId) ?? {
            id: sale.productId,
            name: sale.productName,
            quantity: 0,
            revenue: 0,
        };
        current.quantity += sale.quantity;
        current.revenue += sale.total;
        productSales.set(sale.productId, current);
    }

    const purchaseCosts = new Map<number, { units: number; totalCost: number; complete: boolean }>();
    for (const purchase of purchases) {
        const current = purchaseCosts.get(purchase.productId) ?? { units: 0, totalCost: 0, complete: true };
        current.units += purchase.quantity;
        if (purchase.unitCost === undefined || purchase.serviceCost === undefined) {
            current.complete = false;
        } else {
            current.totalCost += purchase.quantity * purchase.unitCost + purchase.serviceCost;
        }
        purchaseCosts.set(purchase.productId, current);
    }
    const averageUnitCost = new Map<number, number>();
    for (const [productId, costs] of purchaseCosts) {
        if (costs.complete && costs.units > 0) {
            averageUnitCost.set(productId, costs.totalCost / costs.units);
        }
    }
    const costedMonthSales = monthSales.filter((sale) => averageUnitCost.has(sale.productId));
    const costedRevenue = costedMonthSales.reduce((total, sale) => total + sale.total, 0);
    const estimatedCostOfGoods = costedMonthSales.reduce(
        (total, sale) => total + sale.quantity * (averageUnitCost.get(sale.productId) ?? 0),
        0,
    );
    const costCoverage = monthRevenue > 0 ? Math.min(1, costedRevenue / monthRevenue) : 0;
    const allSalesHaveCost = monthSales.length > 0 && costedMonthSales.length === monthSales.length;

    const activeCommitments = supplierCommitments.filter((commitment) => commitment.active);
    const monthlySupplierServiceCosts = activeCommitments
        .filter((commitment) => commitment.type === "service")
        .reduce((total, commitment) => total + commitment.amount, 0);
    const activeLoans = activeCommitments.filter((commitment) => commitment.type === "loan");
    const loanInterestIsKnown = activeLoans.every((commitment) => commitment.annualInterestRate !== undefined);
    const monthlyLoanInterest = activeLoans.reduce((total, commitment) => {
        if (commitment.annualInterestRate === undefined) return total;
        const balance = getOutstandingBalance(commitment, supplierPayments);
        return total + Math.round(balance * commitment.annualInterestRate / 1200);
    }, 0);
    const accruedServiceCosts = Math.round(monthlySupplierServiceCosts * elapsedMonthDays / currentMonthDays);
    const accruedLoanInterest = Math.round(monthlyLoanInterest * elapsedMonthDays / currentMonthDays);
    const loanCommitmentIds = new Set(supplierCommitments
        .filter((commitment) => commitment.type === "loan")
        .map((commitment) => commitment.id));
    const loanInterestPaidThisMonth = supplierPayments
        .filter((payment) => loanCommitmentIds.has(payment.commitmentId)
            && isInPeriod(payment.date, currentMonthStart.getTime(), analysisTime))
        .reduce((total, payment) => total + payment.interestAmount, 0);
    const currentLoanInterestCost = Math.max(accruedLoanInterest, loanInterestPaidThisMonth);
    const outstandingSupplierDebt = activeCommitments
        .filter((commitment) => commitment.type !== "service")
        .reduce((total, commitment) => total + getOutstandingBalance(commitment, supplierPayments), 0);
    const canEstimateProfit = allSalesHaveCost && loanInterestIsKnown;
    const estimatedMonthlyProfit = canEstimateProfit
        ? Math.round(monthRevenue - estimatedCostOfGoods - accruedServiceCosts - currentLoanInterestCost)
        : null;
    const projectedProfit = canEstimateProfit && projectedRevenue !== null && monthRevenue > 0
        ? Math.round(projectedRevenue * (1 - estimatedCostOfGoods / monthRevenue) - monthlySupplierServiceCosts - monthlyLoanInterest)
        : null;

    const dueHorizon = analysisTime + 30 * DAY_IN_MS;
    const isDueWithinHorizon = (date: string) => {
        if (!date) return false;
        const dueTime = Date.parse(`${date}T00:00:00`);
        return Number.isFinite(dueTime) && dueTime >= new Date(analysisTime).setHours(0, 0, 0, 0) && dueTime <= dueHorizon;
    };
    const dueSupplierCommitments = activeCommitments
        .filter((commitment) => commitment.type === "service"
            ? !commitment.nextDueDate || isDueWithinHorizon(commitment.nextDueDate)
            : getOutstandingBalance(commitment, supplierPayments) > 0
                && (isDueWithinHorizon(commitment.nextDueDate) || (!commitment.nextDueDate && commitment.monthlyPayment > 0)))
        .sort((first, second) => (first.nextDueDate || "9999-12-31").localeCompare(second.nextDueDate || "9999-12-31"));
    const cashDueWithinMonth = dueSupplierCommitments.reduce((total, commitment) => {
        if (commitment.type === "service") return total + commitment.amount;
        const balance = getOutstandingBalance(commitment, supplierPayments);
        if (commitment.monthlyPayment > 0) return total + Math.min(commitment.monthlyPayment, balance + (commitment.type === "loan" ? Math.round(balance * (commitment.annualInterestRate ?? 0) / 1200) : 0));
        return total + balance;
    }, 0);

    const topProducts = [...productSales.values()]
        .sort((first, second) => second.quantity - first.quantity || second.revenue - first.revenue)
        .slice(0, 5);

    const customerSales = new Map<string, CustomerSales>();
    for (const sale of recentSales) {
        const name = sale.customerName.trim();
        if (!name || name.toLocaleLowerCase("fr") === "client comptant") continue;
        const key = name.toLocaleLowerCase("fr");
        const current = customerSales.get(key) ?? { name, transactions: 0, revenue: 0 };
        current.transactions += 1;
        current.revenue += sale.total;
        customerSales.set(key, current);
    }
    const topCustomers = [...customerSales.values()]
        .sort((first, second) => second.revenue - first.revenue || second.transactions - first.transactions)
        .slice(0, 3);

    const promotionCandidates = recentSales.length > 0
        ? products
            .filter((product) => product.stock > STOCK_ALERT_THRESHOLD && !productSales.has(product.id))
            .sort((first, second) => second.stock - first.stock)
            .slice(0, 3)
        : [];
    const promotionRecommendations = promotionCandidates.map((product) => {
        const catalogPrice = parseCatalogPrice(product.price);
        const averageCost = averageUnitCost.get(product.id);
        if (catalogPrice === null) {
            return { product, offer: null, reason: "Prix catalogue manquant ou illisible." };
        }
        if (averageCost === undefined) {
            return { product, offer: null, reason: "Coût unitaire ou frais incomplets sur une réception enregistrée." };
        }

        const unitCost = Math.ceil(averageCost);
        const grossMargin = catalogPrice - unitCost;
        const discount = Math.floor(grossMargin / 2);
        if (discount < 1) {
            return { product, offer: null, reason: "La marge brute actuelle ne permet pas une remise chiffrée prudente." };
        }

        return {
            product,
            reason: "",
            offer: {
                discount,
                discountPercent: discount / catalogPrice * 100,
                discountedPrice: catalogPrice - discount,
                remainingGrossMargin: catalogPrice - discount - unitCost,
            },
        };
    });
    const productMargins = products.flatMap((product) => {
        const averageCost = averageUnitCost.get(product.id);
        const catalogPrice = parseCatalogPrice(product.price);
        if (averageCost === undefined) return [];

        const productSalesInPeriod = productSales.get(product.id);
        const averageSellingPrice = productSalesInPeriod && productSalesInPeriod.quantity > 0
            ? Math.round(productSalesInPeriod.revenue / productSalesInPeriod.quantity)
            : null;
        const referencePrice = averageSellingPrice ?? catalogPrice;
        if (referencePrice === null) return [];

        const unitCost = Math.ceil(averageCost);
        const grossMargin = referencePrice - unitCost;
        return [{
            id: product.id,
            name: product.name,
            referencePrice,
            unitCost,
            grossMargin,
            grossMarginPercent: referencePrice > 0 ? grossMargin / referencePrice * 100 : null,
            priceLabel: averageSellingPrice === null ? "Prix catalogue" : "Prix moyen vendu · 30 j",
            quantitySold: productSalesInPeriod?.quantity ?? 0,
        }];
    })
        .sort((first, second) => second.quantitySold - first.quantitySold || first.name.localeCompare(second.name, "fr"))
        .slice(0, 5);
    const totalStock = products.reduce((total, product) => total + product.stock, 0);
    const recentPurchaseCount = purchases.filter((purchase) => isInPeriod(purchase.date, periodStart, analysisTime)).length;
    const maxProductSales = topProducts[0]?.quantity ?? 0;

    return (
        <div className="space-y-6">
            <section className="relative isolate overflow-hidden rounded-[28px] bg-gradient-to-br from-[#0f3f3c] via-[#0d5b53] to-[#0b7668] p-6 shadow-xl shadow-teal-950/10 sm:p-8 lg:p-10">
                <div aria-hidden="true" className="pointer-events-none absolute -right-16 -top-32 -z-10 h-96 w-96 rounded-full border border-white/10 bg-white/[0.04]" />
                <div aria-hidden="true" className="pointer-events-none absolute -bottom-48 right-1/4 -z-10 h-80 w-80 rounded-full border border-white/10" />
                <div className="relative max-w-3xl">
                    <div className="mb-5 inline-flex items-center gap-2 rounded-full border border-white/15 bg-white/10 px-3 py-1.5 text-[11px] font-semibold uppercase tracking-[0.16em] text-teal-50">
                        <Sparkles size={14} />
                        Analyse locale · 30 derniers jours
                    </div>
                    <h1 className="text-3xl font-bold tracking-tight text-white sm:text-4xl lg:text-[44px]">
                        JOKKO Intelligence
                    </h1>
                    <p className="mt-4 max-w-2xl text-sm leading-6 text-teal-50/80 md:text-base">
                        Des repères et recommandations calculés à partir des stocks et mouvements de votre espace.
                    </p>
                </div>
            </section>

            <section aria-label="Résumé de l'activité" className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
                <MetricCard
                    icon={CircleDollarSign}
                    label="Chiffre d’affaires ce mois"
                    value={formatCurrency(monthRevenue)}
                    detail={`${monthSales.length} vente${monthSales.length === 1 ? "" : "s"} depuis le 1er`}
                    color="teal"
                />
                <MetricCard
                    icon={TrendingUp}
                    label="Projection de fin de mois"
                    value={projectedRevenue === null ? "À confirmer" : formatCurrency(projectedRevenue)}
                    detail={projectedRevenue === null ? "Historique insuffisant pour prévoir" : "Au rythme actuel · estimation"}
                    color="blue"
                />
                <MetricCard
                    icon={PackageCheck}
                    label="Produit le plus vendu"
                    value={topProducts[0]?.name ?? "—"}
                    detail={topProducts[0] ? `${topProducts[0].quantity} unité${topProducts[0].quantity === 1 ? "" : "s"} en 30 jours` : "Aucune vente récente"}
                    color="violet"
                />
                <MetricCard
                    icon={AlertTriangle}
                    label="Stocks à surveiller"
                    value={String(lowStockProducts.length)}
                    detail={`${totalStock} unités · ${recentPurchaseCount} réception${recentPurchaseCount === 1 ? "" : "s"} récente${recentPurchaseCount === 1 ? "" : "s"}`}
                    color="amber"
                />
            </section>

            <section aria-label="Prévision financière" className="grid grid-cols-1 gap-6 xl:grid-cols-2">
                <article className="overflow-hidden rounded-3xl border border-slate-200/80 bg-white shadow-sm">
                    <div className="flex items-start gap-3 border-b border-slate-100 p-5 sm:p-6">
                        <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-emerald-50 text-emerald-700">
                            <CircleDollarSign size={19} />
                        </div>
                        <div>
                            <h2 className="font-semibold text-slate-900">Bénéfice estimé</h2>
                            <p className="mt-1 text-sm text-slate-500">Chiffre d’affaires moins coûts d’acquisition et charges fournisseur suivies.</p>
                        </div>
                    </div>
                    <div className="space-y-4 p-5 sm:p-6">
                        {monthSales.length === 0 ? (
                            <p className="rounded-2xl bg-slate-50 p-4 text-sm leading-5 text-slate-600">
                                Enregistrez des ventes ce mois-ci et leurs coûts d’achat pour estimer le bénéfice.
                            </p>
                        ) : !allSalesHaveCost ? (
                            <div className="rounded-2xl bg-amber-50 p-4">
                                <p className="text-sm font-semibold text-amber-900">Coûts d’achat incomplets : bénéfice non calculé</p>
                                <p className="mt-1 text-sm leading-5 text-amber-800">
                                    Les coûts saisis couvrent environ {Math.round(costCoverage * 100)} % du CA de ce mois. Complétez le coût unitaire des réceptions des produits vendus.
                                </p>
                            </div>
                        ) : !loanInterestIsKnown ? (
                            <p className="rounded-2xl bg-amber-50 p-4 text-sm leading-5 text-amber-900">
                                Le taux annuel d’au moins un prêt actif manque. Renseignez-le dans Fournisseurs pour inclure les intérêts dans l’estimation du bénéfice.
                            </p>
                        ) : (
                            <>
                                <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                                    <div className="rounded-2xl bg-emerald-50 p-4">
                                        <p className="text-xs font-medium uppercase tracking-wide text-emerald-800">Mois en cours · estimation</p>
                                        <p className={`mt-2 text-2xl font-bold tracking-tight ${estimatedMonthlyProfit !== null && estimatedMonthlyProfit < 0 ? "text-red-700" : "text-emerald-900"}`}>
                                            {estimatedMonthlyProfit === null ? "—" : formatCurrency(estimatedMonthlyProfit)}
                                        </p>
                                        <p className="mt-1 text-xs text-emerald-800">Avant salaires, loyer, impôts et autres charges non saisies.</p>
                                    </div>
                                    <div className="rounded-2xl bg-teal-50 p-4">
                                        <p className="text-xs font-medium uppercase tracking-wide text-teal-800">Fin de mois · projection</p>
                                        <p className={`mt-2 text-2xl font-bold tracking-tight ${projectedProfit !== null && projectedProfit < 0 ? "text-red-700" : "text-teal-900"}`}>
                                            {projectedProfit === null ? "À confirmer" : formatCurrency(projectedProfit)}
                                        </p>
                                        <p className="mt-1 text-xs text-teal-800">{projectedProfit === null ? "Historique de ventes insuffisant" : "Au rythme du mois et aux coûts saisis."}</p>
                                    </div>
                                </div>
                                <p className="text-xs leading-5 text-slate-400">
                                    Coût d’acquisition moyen pondéré, frais de réception saisis répartis par unité, services actifs et intérêts. Le remboursement du principal réduit la trésorerie, pas le bénéfice. Salaires, loyers, impôts et coûts non enregistrés exclus.
                                </p>
                            </>
                        )}
                        <div className="flex flex-wrap gap-4 pt-1">
                            <Link to="/purchases" className="inline-flex items-center gap-1.5 text-sm font-semibold text-teal-700 hover:text-teal-900">
                                Renseigner les coûts d’achat <ArrowRight size={15} />
                            </Link>
                            <Link to="/suppliers" className="inline-flex items-center gap-1.5 text-sm font-semibold text-teal-700 hover:text-teal-900">
                                Suivre les frais et prêts <ArrowRight size={15} />
                            </Link>
                        </div>
                    </div>
                </article>

                <article className="overflow-hidden rounded-3xl border border-slate-200/80 bg-white shadow-sm">
                    <div className="flex items-start gap-3 border-b border-slate-100 p-5 sm:p-6">
                        <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-violet-50 text-violet-700">
                            <CreditCard size={19} />
                        </div>
                        <div>
                            <h2 className="font-semibold text-slate-900">Dettes et échéances fournisseurs</h2>
                            <p className="mt-1 text-sm text-slate-500">Vision de trésorerie sur les 30 prochains jours.</p>
                        </div>
                    </div>
                    <div className="p-5 sm:p-6">
                        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                            <div className="rounded-xl bg-slate-50 p-4">
                                <p className="text-xs text-slate-500">Reste à rembourser</p>
                                <p className="mt-1 text-xl font-bold text-slate-900">{formatCurrency(outstandingSupplierDebt)}</p>
                            </div>
                            <div className="rounded-xl bg-amber-50 p-4">
                                <p className="text-xs text-amber-800">Paiements prévus sous 30 jours</p>
                                <p className="mt-1 text-xl font-bold text-amber-950">{formatCurrency(cashDueWithinMonth)}</p>
                            </div>
                        </div>
                        {dueSupplierCommitments.length === 0 ? (
                            <p className="mt-4 text-sm text-slate-500">Aucune échéance enregistrée dans les 30 prochains jours.</p>
                        ) : (
                            <div className="mt-4 divide-y divide-slate-100">
                                {dueSupplierCommitments.slice(0, 3).map((commitment) => (
                                    <div key={commitment.id} className="flex items-center justify-between gap-3 py-3">
                                        <div className="min-w-0">
                                            <p className="truncate text-sm font-medium text-slate-800">{commitment.label}</p>
                                            <p className="mt-0.5 text-xs text-slate-500">
                                                {commitment.supplierName}{commitment.nextDueDate ? ` · ${new Date(`${commitment.nextDueDate}T12:00:00`).toLocaleDateString("fr-FR")}` : ""}
                                            </p>
                                        </div>
                                        <p className="shrink-0 text-sm font-semibold tabular-nums text-slate-900">
                                            {commitment.type === "service"
                                                ? formatCurrency(commitment.amount)
                                                : formatCurrency(Math.min(
                                                    commitment.monthlyPayment || getOutstandingBalance(commitment, supplierPayments),
                                                    getOutstandingBalance(commitment, supplierPayments),
                                                ))}
                                        </p>
                                    </div>
                                ))}
                            </div>
                        )}
                        <Link to="/suppliers" className="mt-3 inline-flex items-center gap-1.5 text-sm font-semibold text-teal-700 hover:text-teal-900">
                            Gérer les engagements et remboursements <ArrowRight size={15} />
                        </Link>
                    </div>
                </article>
            </section>

            <div className="grid grid-cols-1 gap-6 xl:grid-cols-2">
                <section className="overflow-hidden rounded-3xl border border-slate-200/80 bg-white shadow-sm">
                    <div className="flex items-start gap-3 border-b border-slate-100 p-5 sm:p-6">
                        <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-blue-50 text-blue-700">
                            <TrendingUp size={19} />
                        </div>
                        <div>
                            <h2 className="font-semibold text-slate-900">Prévision du chiffre d’affaires</h2>
                            <p className="mt-1 text-sm text-slate-500">Projection jusqu’à la fin du mois en cours.</p>
                        </div>
                    </div>
                    <div className="p-5 sm:p-6">
                        {projectedRevenue === null ? (
                            <div className="rounded-2xl bg-blue-50/70 p-4">
                                <p className="text-sm font-semibold text-blue-900">Encore trop peu d’historique</p>
                                <p className="mt-1 text-sm leading-5 text-blue-800">
                                    Enregistrez des ventes sur au moins 3 jours différents et laissez passer 7 jours pour obtenir une projection.
                                </p>
                            </div>
                        ) : (
                            <>
                                <p className="text-xs font-medium uppercase tracking-wide text-slate-400">Estimation au rythme moyen actuel</p>
                                <p className="mt-2 text-3xl font-bold tracking-tight text-slate-900">{formatCurrency(projectedRevenue)}</p>
                                <p className="mt-2 text-sm text-slate-500">
                                    {formatCurrency(monthRevenue)} enregistrés en {elapsedMonthDays} jour{elapsedMonthDays === 1 ? "" : "s"} sur {currentMonthDays}.
                                </p>
                                <div className={`mt-4 rounded-xl px-4 py-3 text-sm ${
                                    previousComparableRevenue > 0 && monthRevenue >= previousComparableRevenue
                                        ? "bg-emerald-50 text-emerald-800"
                                        : previousComparableRevenue > 0
                                            ? "bg-amber-50 text-amber-800"
                                            : "bg-slate-50 text-slate-600"
                                }`}>
                                    {previousComparableRevenue > 0
                                        ? `${monthRevenue >= previousComparableRevenue ? "+" : ""}${Math.round(((monthRevenue - previousComparableRevenue) / previousComparableRevenue) * 100)} % par rapport aux ${comparisonDays} premiers jours du mois précédent.`
                                        : "Pas de chiffre comparable pour la même période du mois précédent."}
                                </div>
                            </>
                        )}
                        <p className="mt-4 text-xs leading-5 text-slate-400">
                            Estimation simple par extrapolation du CA déjà réalisé, pas une garantie de résultat.
                        </p>
                    </div>
                </section>

                <section className="overflow-hidden rounded-3xl border border-slate-200/80 bg-white shadow-sm">
                    <div className="flex items-start gap-3 border-b border-slate-100 p-5 sm:p-6">
                        <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-teal-50 text-teal-700">
                            <TrendingUp size={19} />
                        </div>
                        <div>
                            <h2 className="font-semibold text-slate-900">Ce que vos clients achètent le plus</h2>
                            <p className="mt-1 text-sm text-slate-500">Classement selon les quantités vendues sur 30 jours.</p>
                        </div>
                    </div>
                    {topProducts.length === 0 ? (
                        <div className="flex min-h-52 flex-col items-center justify-center p-8 text-center">
                            <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-slate-50 text-slate-400">
                                <Lightbulb size={22} />
                            </div>
                            <p className="mt-4 text-sm font-semibold text-slate-800">Il manque encore des données de vente</p>
                            <p className="mt-1 max-w-sm text-sm leading-5 text-slate-500">Enregistrez vos ventes pour faire apparaître les tendances de vos produits.</p>
                            <Link to="/sales" className="mt-4 inline-flex items-center gap-2 text-sm font-semibold text-teal-700 hover:text-teal-900">
                                Enregistrer une vente <ArrowRight size={15} />
                            </Link>
                        </div>
                    ) : (
                        <div className="space-y-5 p-5 sm:p-6">
                            {topProducts.map((product) => (
                                <div key={product.id}>
                                    <div className="mb-2 flex items-center justify-between gap-4 text-sm">
                                        <span className="min-w-0 truncate font-medium text-slate-700">{product.name}</span>
                                        <span className="shrink-0 font-semibold tabular-nums text-slate-900">{product.quantity} unité{product.quantity === 1 ? "" : "s"}</span>
                                    </div>
                                    <div className="h-2 overflow-hidden rounded-full bg-slate-100">
                                        <div
                                            className="h-full rounded-full bg-gradient-to-r from-teal-500 to-emerald-500"
                                            style={{ width: `${Math.max(8, (product.quantity / maxProductSales) * 100)}%` }}
                                        />
                                    </div>
                                    <p className="mt-1.5 text-xs text-slate-400">{formatCurrency(product.revenue)} de CA</p>
                                </div>
                            ))}
                        </div>
                    )}
                </section>
            </div>

            <div className="grid grid-cols-1 gap-6 xl:grid-cols-2">
                <section className="overflow-hidden rounded-3xl border border-slate-200/80 bg-white shadow-sm">
                    <div className="flex items-start gap-3 border-b border-slate-100 p-5 sm:p-6">
                        <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-violet-50 text-violet-700">
                            <Lightbulb size={19} />
                        </div>
                        <div>
                            <h2 className="font-semibold text-slate-900">Promotions à tester</h2>
                            <p className="mt-1 text-sm text-slate-500">Stock supérieur au seuil, sans vente sur les 30 derniers jours.</p>
                        </div>
                    </div>
                    {recentSales.length === 0 ? (
                        <div className="p-5 sm:p-6">
                            <p className="rounded-2xl bg-slate-50 p-4 text-sm leading-5 text-slate-600">
                                Je n’ai pas encore assez de ventes pour identifier les produits à promouvoir. Commencez par enregistrer chaque vente.
                            </p>
                        </div>
                    ) : promotionCandidates.length === 0 ? (
                        <div className="p-5 sm:p-6">
                            <p className="rounded-2xl bg-emerald-50 p-4 text-sm leading-5 text-emerald-800">
                                Aucun produit avec un stock supérieur au seuil n’est resté sans vente sur cette période.
                            </p>
                        </div>
                    ) : (
                        <>
                            <div className="divide-y divide-slate-100">
                                {promotionRecommendations.map(({ product, offer, reason }) => (
                                    <div key={product.id} className="flex flex-col gap-3 p-5 sm:flex-row sm:items-center sm:justify-between sm:px-6">
                                        <div className="min-w-0">
                                            <p className="truncate text-sm font-semibold text-slate-800">{product.name}</p>
                                            <p className="mt-1 text-xs text-slate-500">{product.stock} unités en stock · 0 vente sur 30 jours</p>
                                            {offer ? (
                                                <div className="mt-3 rounded-xl bg-emerald-50 p-3 text-sm text-emerald-900">
                                                    <p className="font-semibold">
                                                        Remise test : {formatCurrency(offer.discount)} ({offer.discountPercent.toLocaleString("fr-FR", { maximumFractionDigits: 1 })} %)
                                                    </p>
                                                    <p className="mt-1 text-xs">
                                                        Prix après remise : {formatCurrency(offer.discountedPrice)} · marge brute estimée : {formatCurrency(offer.remainingGrossMargin)} / unité
                                                    </p>
                                                </div>
                                            ) : (
                                                <p className="mt-2 text-xs leading-5 text-amber-800">{reason} Aucune remise chiffrée proposée.</p>
                                            )}
                                        </div>
                                        <Link
                                            to="/products"
                                            state={{ productSearch: product.name }}
                                            className="inline-flex shrink-0 items-center gap-1 text-sm font-semibold text-teal-700 hover:text-teal-900"
                                        >
                                            Voir <ArrowRight size={14} />
                                        </Link>
                                    </div>
                                ))}
                            </div>
                            <p className="border-t border-slate-100 px-5 py-3 text-xs leading-5 text-slate-400 sm:px-6">
                                La remise est calculée uniquement si chaque réception enregistrée a un coût unitaire et des frais renseignés. Elle préserve au moins la moitié de la marge brute estimée; aucun gain de ventes n’est garanti.
                            </p>
                        </>
                    )}
                </section>

                <section className="overflow-hidden rounded-3xl border border-slate-200/80 bg-white shadow-sm">
                    <div className="flex items-start gap-3 border-b border-slate-100 p-5 sm:p-6">
                        <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-blue-50 text-blue-700">
                            <CircleDollarSign size={19} />
                        </div>
                        <div>
                            <h2 className="font-semibold text-slate-900">Clients les plus actifs</h2>
                            <p className="mt-1 text-sm text-slate-500">Clients nommés, classés selon leur CA sur 30 jours.</p>
                        </div>
                    </div>
                    {topCustomers.length === 0 ? (
                        <p className="p-6 text-sm leading-5 text-slate-500">
                            Les ventes comptant ou sans nom de client ne permettent pas de repérer les clients fidèles. Renseignez le nom du client lors de la vente.
                        </p>
                    ) : (
                        <div className="divide-y divide-slate-100">
                            {topCustomers.map((customer) => (
                                <div key={customer.name} className="flex items-center justify-between gap-4 p-5 sm:px-6">
                                    <div className="min-w-0">
                                        <p className="truncate text-sm font-semibold text-slate-800">{customer.name}</p>
                                        <p className="mt-1 text-xs text-slate-500">{customer.transactions} transaction{customer.transactions === 1 ? "" : "s"} enregistrée{customer.transactions === 1 ? "" : "s"}</p>
                                    </div>
                                    <p className="shrink-0 text-sm font-semibold tabular-nums text-slate-900">{formatCurrency(customer.revenue)}</p>
                                </div>
                            ))}
                        </div>
                    )}
                </section>
            </div>

            <div className="grid grid-cols-1 gap-6 xl:grid-cols-2">
                <section className="overflow-hidden rounded-3xl border border-slate-200/80 bg-white shadow-sm">
                    <div className="flex items-start gap-3 border-b border-slate-100 p-5 sm:p-6">
                        <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-amber-50 text-amber-700">
                            <Package size={19} />
                        </div>
                        <div>
                            <h2 className="font-semibold text-slate-900">Priorités de réassort</h2>
                            <p className="mt-1 text-sm text-slate-500">Produits sous le seuil d’alerte actuel.</p>
                        </div>
                    </div>

                    {lowStockProducts.length === 0 ? (
                        <div className="p-6 sm:p-8">
                            <div className="flex items-start gap-3 rounded-2xl bg-emerald-50 p-4">
                                <PackageCheck size={20} className="mt-0.5 shrink-0 text-emerald-700" />
                                <div>
                                    <p className="text-sm font-semibold text-emerald-900">Aucun réassort prioritaire</p>
                                    <p className="mt-1 text-sm leading-5 text-emerald-800">Tous vos produits dépassent le seuil d’alerte de stock.</p>
                                </div>
                            </div>
                        </div>
                    ) : (
                        <div className="divide-y divide-slate-100">
                            {lowStockProducts.slice(0, 5).map((product) => {
                                const suggestedQuantity = Math.max(0, STOCK_ALERT_THRESHOLD + 1 - product.stock);
                                return (
                                    <div key={product.id} className="flex flex-col gap-3 p-5 sm:flex-row sm:items-center sm:justify-between sm:px-6">
                                        <div className="min-w-0">
                                            <div className="flex flex-wrap items-center gap-2">
                                                <p className="truncate text-sm font-semibold text-slate-800">{product.name}</p>
                                                <span className={`rounded-full px-2.5 py-1 text-[11px] font-semibold ${getStockStatusStyle(product.stock)}`}>
                                                    {getStockStatus(product.stock)}
                                                </span>
                                            </div>
                                            <p className="mt-1 text-xs text-slate-500">
                                                {product.stock} en stock · suggestion indicative : +{suggestedQuantity} unité{suggestedQuantity === 1 ? "" : "s"}
                                            </p>
                                        </div>
                                        <Link to="/purchases" className="inline-flex shrink-0 items-center gap-1.5 text-sm font-semibold text-teal-700 transition hover:text-teal-900">
                                            Enregistrer un achat <ArrowRight size={15} />
                                        </Link>
                                    </div>
                                );
                            })}
                            {lowStockProducts.length > 5 && (
                                <div className="px-6 py-4">
                                    <Link to="/inventory" className="text-sm font-semibold text-teal-700 hover:text-teal-900">
                                        Voir les {lowStockProducts.length - 5} autres alertes
                                    </Link>
                                </div>
                            )}
                        </div>
                    )}
                    <p className="border-t border-slate-100 px-5 py-3 text-xs leading-5 text-slate-400 sm:px-6">
                        Les quantités suggérées visent à repasser au-dessus du seuil de 20 unités ; elles ne remplacent pas votre estimation des besoins.
                    </p>
                </section>

                <section className="overflow-hidden rounded-3xl border border-slate-200/80 bg-white shadow-sm">
                    <div className="flex items-start gap-3 border-b border-slate-100 p-5 sm:p-6">
                        <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-teal-50 text-teal-700">
                            <Boxes size={19} />
                        </div>
                        <div>
                            <h2 className="font-semibold text-slate-900">Marge brute par produit</h2>
                            <p className="mt-1 text-sm text-slate-500">Prix vendu moyen sur 30 jours, sinon prix catalogue actuel.</p>
                        </div>
                    </div>
                    {productMargins.length === 0 ? (
                        <div className="p-5 sm:p-6">
                            <p className="rounded-2xl bg-amber-50 p-4 text-sm leading-5 text-amber-900">
                                Marge indisponible : renseignez le coût unitaire et les frais (ou 0 si aucun) de chaque réception du produit.
                            </p>
                        </div>
                    ) : (
                        <div className="divide-y divide-slate-100">
                            {productMargins.map((margin) => (
                                <div key={margin.id} className="flex items-start justify-between gap-4 p-5 sm:px-6">
                                    <div className="min-w-0">
                                        <p className="truncate text-sm font-semibold text-slate-800">{margin.name}</p>
                                        <p className="mt-1 text-xs leading-5 text-slate-500">
                                            {margin.priceLabel} : {formatCurrency(margin.referencePrice)} · coût d’acquisition : {formatCurrency(margin.unitCost)}
                                        </p>
                                    </div>
                                    <div className="shrink-0 text-right">
                                        <p className={`text-sm font-semibold tabular-nums ${margin.grossMargin < 0 ? "text-red-700" : "text-slate-900"}`}>
                                            {formatCurrency(margin.grossMargin)} / unité
                                        </p>
                                        <p className="mt-1 text-xs text-slate-500">
                                            {margin.grossMarginPercent === null
                                                ? "Prix vendu nul"
                                                : `${margin.grossMarginPercent.toLocaleString("fr-FR", { maximumFractionDigits: 1 })} % de marge brute`}
                                        </p>
                                    </div>
                                </div>
                            ))}
                        </div>
                    )}
                    <div className="space-y-3 border-t border-slate-100 p-5 sm:p-6">
                        <p className="text-xs leading-5 text-slate-500">
                            La marge brute par unité soustrait au prix le coût moyen pondéré d’achat et les frais de réception saisis. Elle n’inclut pas les services récurrents, intérêts, salaires, loyer, impôts ni frais non enregistrés : ce n’est pas le bénéfice net.
                        </p>
                        <div className="flex flex-wrap gap-3 pt-1">
                            <Link to="/purchases" className="inline-flex items-center gap-1.5 text-sm font-semibold text-teal-700 hover:text-teal-900">
                                Gérer les achats <ArrowRight size={15} />
                            </Link>
                            <Link to="/reports" className="inline-flex items-center gap-1.5 text-sm font-semibold text-teal-700 hover:text-teal-900">
                                Explorer les rapports <ArrowRight size={15} />
                            </Link>
                        </div>
                    </div>
                </section>
            </div>

        </div>
    );
}

interface MetricCardProps {
    icon: typeof AlertTriangle;
    label: string;
    value: string;
    detail: string;
    color: "amber" | "teal" | "blue" | "violet";
}

const metricColors: Record<MetricCardProps["color"], string> = {
    amber: "bg-amber-50 text-amber-700",
    teal: "bg-teal-50 text-teal-700",
    blue: "bg-blue-50 text-blue-700",
    violet: "bg-violet-50 text-violet-700",
};

function MetricCard({ icon: Icon, label, value, detail, color }: MetricCardProps) {
    return (
        <article className="rounded-2xl border border-slate-200/70 bg-white p-5 shadow-sm">
            <div className="flex items-center justify-between gap-3">
                <p className="text-sm font-medium text-slate-500">{label}</p>
                <span className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-xl ${metricColors[color]}`}>
                    <Icon size={19} />
                </span>
            </div>
            <p className="mt-3 truncate text-2xl font-bold tracking-tight text-slate-900">{value}</p>
            <p className="mt-2 truncate text-xs text-slate-500">{detail}</p>
        </article>
    );
}

export default Intelligence;
