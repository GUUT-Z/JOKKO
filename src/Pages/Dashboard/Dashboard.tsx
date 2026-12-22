import { AlertTriangle, ArrowUpRight, Boxes, Building2, CircleDollarSign, Package, ShoppingCart, Sparkles, Truck, Users } from "lucide-react";
import { useState } from "react";
import { Link } from "react-router-dom";
import { useProducts } from "../../context/useProducts";
import { useAuth } from "../../context/useAuth";
import { purchaseRecordSchema, type PurchaseRecord } from "../../data/purchases";
import { saleRecordSchema, type SaleRecord } from "../../data/sales";
import { supplierCommitmentSchema, supplierPaymentSchema } from "../../data/supplierFinance";
import QuickAction from "../../Dashboard/QuickAction";
import StatCard from "../../Dashboard/StatCard";
import { formatCurrency } from "../../utils/currency";
import { getStockAlert, getStockAlertStyle } from "../../utils/stock";
import { readStoredArray } from "../../utils/storage";
import { addDemoData } from "../../utils/demoData";

interface DashboardActivity {
    id: string;
    date: string;
    title: string;
    detail: string;
    amount?: string;
    type: "sale" | "purchase";
}

function Dashboard() {
    const { products } = useProducts();
    const { user, canEdit } = useAuth();
    const [sales] = useState<SaleRecord[]>(() => {
        return readStoredArray("sales", saleRecordSchema, []);
    });
    const [purchases] = useState<PurchaseRecord[]>(() => {
        return readStoredArray("purchases", purchaseRecordSchema, []);
    });
    const [supplierCommitments] = useState(() => readStoredArray("supplierCommitments", supplierCommitmentSchema, []));
    const [supplierPayments] = useState(() => readStoredArray("supplierPayments", supplierPaymentSchema, []));
    const [demoError, setDemoError] = useState("");

    const activeSales = sales.filter((sale) => sale.status !== "cancelled");
    const totalStock = products.reduce((total, product) => total + product.stock, 0);
    const lowStockProducts = products.filter((product) => getStockAlert(product.stock) !== null);
    const totalCategories = new Set(products.map((product) => product.category)).size;
    const totalRevenue = activeSales.reduce((total, sale) => total + sale.total, 0);
    const hasDemoSales = sales.some((sale) => sale.id.startsWith("DEMO-SALE-"));
    const demoFinancialDataReady = purchases.some((purchase) => purchase.id === "DEMO-PURCHASE-001" && purchase.unitCost !== undefined)
        && supplierCommitments.some((commitment) => commitment.id === "DEMO-COMMITMENT-LOAN")
        && supplierPayments.some((payment) => payment.id === "DEMO-PAYMENT-LOAN");
    const needsDemoData = !hasDemoSales || !demoFinancialDataReady;

    async function handleLoadDemoData() {
        const confirmed = window.confirm(
            "Ajouter ou compléter les exemples fictifs (produits, clients, fournisseurs, ventes, coûts, prêts et remboursements) dans cet espace serveur ? Vos propres données seront conservées."
        );
        if (!confirmed) return;

        const result = await addDemoData();
        if (!result.success) {
            setDemoError("L’enregistrement des exemples est incomplet. Certains éléments ont pu être ajoutés ; vérifiez les listes avant de réessayer.");
            return;
        }

        window.location.reload();
    }

    const activities: DashboardActivity[] = [
        ...activeSales.map((sale) => ({
            id: sale.id,
            date: sale.date,
            title: `Vente de ${sale.productName}`,
            detail: `${sale.quantity} unité${sale.quantity > 1 ? "s" : ""} · ${sale.customerName}`,
            amount: `+${formatCurrency(sale.total)}`,
            type: "sale" as const,
        })),
        ...purchases.map((purchase) => ({
            id: purchase.id,
            date: purchase.date,
            title: `Réception de ${purchase.productName}`,
            detail: `${purchase.quantity} unité${purchase.quantity > 1 ? "s" : ""} · ${purchase.supplierName}`,
            type: "purchase" as const,
        })),
    ]
        .sort((first, second) => second.date.localeCompare(first.date))
        .slice(0, 5);

    return (
        <div className="space-y-7">
            <section className="relative isolate overflow-hidden rounded-[28px] bg-gradient-to-br from-[#0f3f3c] via-[#0d5b53] to-[#0b7668] p-6 shadow-xl shadow-teal-950/10 sm:p-8 lg:p-10">
                <div aria-hidden="true" className="pointer-events-none absolute -right-16 -top-32 -z-10 h-96 w-96 rounded-full border border-white/10 bg-white/[0.04]" />
                <div aria-hidden="true" className="pointer-events-none absolute -bottom-48 right-1/4 -z-10 h-80 w-80 rounded-full border border-white/10" />
                <div className="flex flex-col gap-8 lg:flex-row lg:items-end lg:justify-between">
                    <div className="max-w-2xl">
                        <div className="mb-5 inline-flex items-center gap-2 rounded-full border border-white/15 bg-white/10 px-3 py-1.5 text-[11px] font-semibold uppercase tracking-[0.16em] text-teal-50">
                            <span className="h-1.5 w-1.5 rounded-full bg-emerald-300 shadow-[0_0_0_3px_rgba(110,231,183,0.15)]" />
                            Vue d'ensemble
                        </div>
                        <h1 className="text-3xl font-bold tracking-tight text-white sm:text-4xl lg:text-[44px]">
                            Bonjour, {user?.name ?? ""}.
                        </h1>
                        <p className="mt-4 max-w-xl text-sm leading-6 text-teal-50/75 md:text-base">
                            Voici l'état de votre activité et les éléments qui méritent votre attention aujourd'hui.
                        </p>
                    </div>
                    <div className="flex flex-wrap gap-3">
                        <Link
                            to="/sales"
                            className="inline-flex items-center gap-2 rounded-xl bg-white px-4 py-3 text-sm font-semibold text-teal-800 shadow-sm transition hover:bg-teal-50 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white"
                        >
                            Nouvelle vente
                            <ArrowUpRight size={17} />
                        </Link>
                        <Link
                            to="/inventory"
                            className="inline-flex items-center gap-2 rounded-xl border border-white/25 bg-white/5 px-4 py-3 text-sm font-semibold text-white transition hover:border-white/40 hover:bg-white/10"
                        >
                            Voir l'inventaire
                        </Link>
                        {needsDemoData && canEdit && (
                            <button
                                type="button"
                                onClick={handleLoadDemoData}
                                className="inline-flex items-center gap-2 rounded-xl border border-white/25 bg-white/5 px-4 py-3 text-sm font-semibold text-white transition hover:border-white/40 hover:bg-white/10"
                            >
                                <Sparkles size={17} />
                                {hasDemoSales ? "Compléter la démo financière" : "Charger la démo complète"}
                            </button>
                        )}
                    </div>
                </div>
                {needsDemoData && canEdit && (
                    <p className="mt-4 max-w-3xl text-xs leading-5 text-teal-50/70">
                        {hasDemoSales
                            ? "Ajoute les coûts d’achat aux exemples et des frais de service, un prêt et des remboursements pour illustrer les prévisions. Vos autres données restent conservées."
                            : "Ajoute 5 produits, 3 clients, 2 fournisseurs, 11 ventes, 5 réceptions et des engagements fictifs. Vos propres données restent conservées."}
                    </p>
                )}
                {demoError && <p role="alert" className="mt-4 text-sm font-medium text-amber-100">{demoError}</p>}
            </section>

            <div className="grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-4">
                <StatCard
                    title="Chiffre enregistré"
                    value={formatCurrency(totalRevenue)}
                    icon={CircleDollarSign}
                    iconBg="bg-teal-50"
                    iconColor="text-teal-600"
                    trend={`${activeSales.length} vente${activeSales.length > 1 ? "s" : ""}`}
                    description="dans JOKKO"
                />
                <StatCard
                    title="Unités en stock"
                    value={String(totalStock)}
                    icon={Boxes}
                    iconBg="bg-purple-50"
                    iconColor="text-purple-600"
                    trend={`${products.length} produit${products.length > 1 ? "s" : ""}`}
                    description={`${totalCategories} catégorie${totalCategories > 1 ? "s" : ""}`}
                />
                <StatCard
                    title="Réceptions"
                    value={String(purchases.length)}
                    icon={Truck}
                    iconBg="bg-blue-50"
                    iconColor="text-blue-600"
                    trend={String(purchases.reduce((total, purchase) => total + purchase.quantity, 0))}
                    description="unités reçues"
                />
                <StatCard
                    title="Alertes stock"
                    value={String(lowStockProducts.length)}
                    icon={AlertTriangle}
                    iconBg="bg-amber-50"
                    iconColor="text-amber-600"
                    trend={lowStockProducts.length > 0 ? "À surveiller" : "Tout va bien"}
                    description="niveau actuel"
                />
            </div>

            <section>
                <div className="mb-4 flex items-end justify-between gap-4">
                    <div>
                        <p className="text-[11px] font-semibold uppercase tracking-[0.18em] text-teal-700">Gagnez du temps</p>
                        <h2 className="mt-1 text-xl font-bold tracking-tight text-slate-900">Actions rapides</h2>
                    </div>
                    <Link to="/reports" className="hidden items-center gap-1 text-sm font-semibold text-teal-600 hover:text-teal-700 sm:flex">
                        Voir les rapports <ArrowUpRight size={16} />
                    </Link>
                </div>
                <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 xl:grid-cols-4">
                    <QuickAction title="Nouvelle vente" description="Enregistrer une sortie de stock" icon={ShoppingCart} to="/sales" />
                    <QuickAction title="Ajouter un produit" description="Créer une nouvelle référence" icon={Package} to="/products" />
                    <QuickAction title="Réception" description="Ajouter des unités au stock" icon={Truck} to="/purchases" />
                    <QuickAction title="Voir les alertes" description="Identifier les stocks faibles" icon={AlertTriangle} to="/inventory" />
                    <QuickAction title="Répertoire clients" description="Consulter vos clients" icon={Users} to="/customers" />
                    <QuickAction title="Fournisseurs" description="Gérer vos partenaires" icon={Building2} to="/suppliers" />
                </div>
            </section>

            <div className="grid grid-cols-1 gap-6 xl:grid-cols-[1.25fr_0.75fr]">
                <section className="overflow-hidden rounded-3xl border border-slate-200/80 bg-white shadow-sm">
                    <div className="flex items-center justify-between border-b border-slate-100 p-5 md:p-6">
                        <div>
                            <h2 className="font-semibold text-slate-800">Activité récente</h2>
                            <p className="mt-1 text-sm text-slate-500">Les derniers mouvements enregistrés.</p>
                        </div>
                        <Link to="/reports" className="rounded-xl p-2 text-slate-400 transition hover:bg-slate-100 hover:text-teal-600" aria-label="Voir toute l'activité">
                            <ArrowUpRight size={19} />
                        </Link>
                    </div>
                    {activities.length === 0 ? (
                        <div className="p-10 text-center">
                            <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-2xl bg-slate-100 text-slate-400">
                                <ActivityIcon />
                            </div>
                            <p className="mt-4 text-sm font-medium text-slate-700">Votre activité apparaîtra ici</p>
                            <p className="mt-1 text-sm text-slate-500">Enregistrez une vente ou une réception pour commencer.</p>
                        </div>
                    ) : (
                        <div className="divide-y divide-slate-100">
                            {activities.map((activity) => (
                                <div key={activity.id} className="flex items-center justify-between gap-4 p-5 md:px-6">
                                    <div className="flex min-w-0 items-center gap-3">
                                        <div className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-2xl ${activity.type === "sale" ? "bg-teal-50 text-teal-600" : "bg-blue-50 text-blue-600"}`}>
                                            {activity.type === "sale" ? <ShoppingCart size={18} /> : <Truck size={18} />}
                                        </div>
                                        <div className="min-w-0">
                                            <p className="truncate text-sm font-semibold text-slate-800">{activity.title}</p>
                                            <p className="mt-1 truncate text-xs text-slate-400">{activity.detail} · {new Date(activity.date).toLocaleDateString("fr-FR")}</p>
                                        </div>
                                    </div>
                                    {activity.amount && <p className="shrink-0 text-sm font-bold text-emerald-600">{activity.amount}</p>}
                                </div>
                            ))}
                        </div>
                    )}
                </section>

                <section className="overflow-hidden rounded-3xl border border-slate-200/80 bg-white shadow-sm">
                    <div className="flex items-center justify-between border-b border-slate-100 p-5 md:p-6">
                        <div>
                            <h2 className="font-semibold text-slate-800">À surveiller</h2>
                            <p className="mt-1 text-sm text-slate-500">Les produits qui demandent votre attention.</p>
                        </div>
                        <Link to="/inventory" className="rounded-xl p-2 text-slate-400 transition hover:bg-slate-100 hover:text-teal-600" aria-label="Voir l'inventaire">
                            <ArrowUpRight size={19} />
                        </Link>
                    </div>
                    <div className="space-y-3 p-5 md:p-6">
                        {lowStockProducts.length === 0 ? (
                            <div className="rounded-2xl bg-emerald-50 p-4">
                                <p className="text-sm font-semibold text-emerald-800">Stock en bonne santé</p>
                                <p className="mt-1 text-xs text-emerald-700">Aucune alerte à traiter pour le moment.</p>
                            </div>
                        ) : (
                            lowStockProducts.map((product) => {
                                const style = getStockAlertStyle(product.stock);
                                return (
                                    <div key={product.id} className={`rounded-2xl p-4 ${style.container}`}>
                                        <div className="flex items-start justify-between gap-3">
                                            <div>
                                                <p className={`text-sm font-semibold ${style.title}`}>{getStockAlert(product.stock)}</p>
                                                <p className={`mt-1 text-xs ${style.description}`}>{product.name}</p>
                                            </div>
                                            <span className={`rounded-full bg-white/70 px-2.5 py-1 text-xs font-bold ${style.title}`}>
                                                {product.stock} unité{product.stock > 1 ? "s" : ""}
                                            </span>
                                        </div>
                                    </div>
                                );
                            })
                        )}
                    </div>
                </section>
            </div>
        </div>
    );
}

function ActivityIcon() {
    return <CircleDollarSign size={21} />;
}

export default Dashboard;
