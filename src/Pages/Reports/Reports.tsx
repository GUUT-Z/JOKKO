import { useState } from "react";
import { Bar, BarChart, CartesianGrid, Cell, Legend, Pie, PieChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import { Download, FileBarChart2 } from "lucide-react";
import { useProducts } from "../../context/useProducts";
import { purchaseRecordSchema, type PurchaseRecord } from "../../data/purchases";
import { saleRecordSchema, type SaleRecord } from "../../data/sales";
import { formatCurrency } from "../../utils/currency";
import { getStockStatus } from "../../utils/stock";
import { readStoredArray } from "../../utils/storage";

interface Activity { id: string; date: string; title: string; detail: string; type: "sale" | "purchase" }
const stockColors: Record<string, string> = { "En stock": "#0d9488", "Stock faible": "#f59e0b", "Stock critique": "#ef4444", "Rupture de stock": "#991b1b" };

function csvCell(value: string | number) {
    let text = String(value);
    if (["=", "+", "-", "@"].includes(text.trimStart()[0] ?? "")) text = `'${text}`;
    return `"${text.replaceAll('"', '""')}"`;
}

function exportCsv(sales: SaleRecord[], purchases: PurchaseRecord[]) {
    const header = ["date", "type", "reference", "produit", "client_ou_fournisseur", "quantite", "total_fcfa", "paiement_ou_cout"].map(csvCell).join(",");
    const rows = [
        ...sales.filter((sale) => sale.status !== "cancelled").map((sale) => [sale.date, "vente", sale.id, sale.productName, sale.customerName, sale.quantity, sale.total, sale.paidAmount ?? (sale.status === "unpaid" ? 0 : sale.total)]),
        ...purchases.map((purchase) => [purchase.date, "réception", purchase.id, purchase.productName, purchase.supplierName, purchase.quantity, (purchase.unitCost ?? 0) * purchase.quantity + (purchase.serviceCost ?? 0), purchase.unitCost ?? ""]),
    ].map((row) => row.map(csvCell).join(","));
    const blob = new Blob(["\uFEFF", header, "\r\n", rows.join("\r\n")], { type: "text/csv;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a"); link.href = url; link.download = `jokko-rapport-${new Date().toISOString().slice(0, 10)}.csv`; link.click();
    window.setTimeout(() => URL.revokeObjectURL(url), 1_000);
}

function Reports() {
    const { products } = useProducts();
    const [sales] = useState<SaleRecord[]>(() => readStoredArray("sales", saleRecordSchema, []));
    const [purchases] = useState<PurchaseRecord[]>(() => readStoredArray("purchases", purchaseRecordSchema, []));
    const [fromDate, setFromDate] = useState("");
    const [toDate, setToDate] = useState("");
    const from = fromDate ? new Date(`${fromDate}T00:00:00`).getTime() : Number.NEGATIVE_INFINITY;
    const to = toDate ? new Date(`${toDate}T23:59:59.999`).getTime() : Number.POSITIVE_INFINITY;
    const inRange = (value: string) => { const time = new Date(value).getTime(); return Number.isFinite(time) && time >= from && time <= to; };
    const filteredSales = sales.filter((sale) => inRange(sale.date));
    const filteredPurchases = purchases.filter((purchase) => inRange(purchase.date));
    const liveSales = filteredSales.filter((sale) => sale.status !== "cancelled");
    const totalRevenue = liveSales.reduce((sum, sale) => sum + sale.total, 0);
    const totalPaid = liveSales.reduce((sum, sale) => sum + (sale.paidAmount ?? (sale.status === "unpaid" ? 0 : sale.total)), 0);
    const totalUnits = products.reduce((sum, product) => sum + product.stock, 0);
    const alertCount = products.filter((product) => product.stock <= 20).length;
    const totalReceived = filteredPurchases.reduce((sum, purchase) => sum + purchase.quantity, 0);

    const stockByStatus = ["En stock", "Stock faible", "Stock critique", "Rupture de stock"].map((name) => ({ name, value: products.filter((product) => getStockStatus(product.stock) === name).length }));
    const topProducts = [...liveSales.reduce((map, sale) => map.set(sale.productName, (map.get(sale.productName) ?? 0) + sale.quantity), new Map<string, number>())]
        .map(([name, value]) => ({ name, value })).sort((a, b) => b.value - a.value).slice(0, 6);
    const activities: Activity[] = [
        ...liveSales.map((sale) => ({ id: sale.id, date: sale.date, title: `Vente · ${sale.productName}`, detail: `${sale.quantity} unité(s) · ${sale.customerName} · ${formatCurrency(sale.total)}`, type: "sale" as const })),
        ...filteredPurchases.map((purchase) => ({ id: purchase.id, date: purchase.date, title: `Réception · ${purchase.productName}`, detail: `${purchase.quantity} unité(s) · ${purchase.supplierName}`, type: "purchase" as const })),
    ].sort((a, b) => b.date.localeCompare(a.date)).slice(0, 12);

    return <div>
        <div className="mb-8 flex flex-wrap items-end justify-between gap-4"><div><p className="text-xs font-semibold uppercase tracking-[0.18em] text-teal-700">Pilotage</p><h1 className="mt-2 text-2xl font-bold text-slate-900">Rapports</h1><p className="mt-2 text-sm text-slate-500">Filtrez une période et exportez les opérations en CSV.</p></div><div className="flex h-11 w-11 items-center justify-center rounded-xl bg-teal-50 text-teal-700"><FileBarChart2 size={21} /></div></div>

        <section className="mb-6 flex flex-col gap-4 rounded-2xl border border-slate-200 bg-white p-5 md:flex-row md:items-end md:justify-between"><div><h2 className="font-semibold text-slate-800">Période du rapport</h2><p className="mt-1 text-xs text-slate-500">Laissez vide pour inclure toutes les dates.</p></div><div className="flex flex-wrap items-end gap-3"><label className="text-xs font-semibold text-slate-600">Du<input type="date" value={fromDate} max={toDate || undefined} onChange={(event) => setFromDate(event.target.value)} className="mt-1 block rounded-lg border border-slate-200 px-3 py-2 text-sm" /></label><label className="text-xs font-semibold text-slate-600">Au<input type="date" value={toDate} min={fromDate || undefined} onChange={(event) => setToDate(event.target.value)} className="mt-1 block rounded-lg border border-slate-200 px-3 py-2 text-sm" /></label><button type="button" onClick={() => exportCsv(filteredSales, filteredPurchases)} className="inline-flex items-center gap-2 rounded-xl bg-teal-700 px-4 py-2.5 text-sm font-semibold text-white"><Download size={16} /> Exporter CSV</button></div></section>

        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4"><div className="rounded-2xl border border-slate-200 bg-white p-5"><p className="text-sm text-slate-500">Chiffre d’affaires filtré</p><p className="mt-2 text-2xl font-bold text-slate-900">{formatCurrency(totalRevenue)}</p></div><div className="rounded-2xl border border-slate-200 bg-white p-5"><p className="text-sm text-slate-500">Montant encaissé</p><p className="mt-2 text-2xl font-bold text-slate-900">{formatCurrency(totalPaid)}</p></div><div className="rounded-2xl border border-slate-200 bg-white p-5"><p className="text-sm text-slate-500">Unités réceptionnées</p><p className="mt-2 text-2xl font-bold text-slate-900">{totalReceived}</p></div><div className="rounded-2xl border border-slate-200 bg-white p-5"><p className="text-sm text-slate-500">Stock actuel · alertes</p><p className="mt-2 text-2xl font-bold text-slate-900">{totalUnits} <span className="text-sm font-medium text-amber-700">· {alertCount} alerte(s)</span></p></div></div>

        <div className="mt-6 grid grid-cols-1 gap-6 xl:grid-cols-2"><section className="rounded-2xl border border-slate-200 bg-white p-5"><div className="mb-5"><h2 className="font-semibold text-slate-800">Répartition du stock</h2><p className="mt-1 text-sm text-slate-500">Produits par niveau de disponibilité.</p></div><div className="h-72"><ResponsiveContainer width="100%" height="100%"><PieChart><Pie data={stockByStatus} dataKey="value" nameKey="name" cx="50%" cy="45%" innerRadius={58} outerRadius={88} paddingAngle={3} label={({ value }) => value > 0 ? value : ""}>{stockByStatus.map((entry) => <Cell key={entry.name} fill={stockColors[entry.name]} />)}</Pie><Tooltip /><Legend verticalAlign="bottom" height={36} /></PieChart></ResponsiveContainer></div></section>
            <section className="rounded-2xl border border-slate-200 bg-white p-5"><div className="mb-5"><h2 className="font-semibold text-slate-800">Produits les plus vendus</h2><p className="mt-1 text-sm text-slate-500">Classement sur la période choisie.</p></div>{topProducts.length === 0 ? <div className="flex h-72 items-center justify-center rounded-xl bg-slate-50 text-center text-sm text-slate-500">Aucune vente sur cette période.</div> : <div className="h-72"><ResponsiveContainer width="100%" height="100%"><BarChart data={topProducts} layout="vertical" margin={{ left: 12, right: 12 }}><CartesianGrid strokeDasharray="3 3" horizontal={false} stroke="#e2e8f0" /><XAxis type="number" allowDecimals={false} stroke="#94a3b8" /><YAxis type="category" dataKey="name" width={90} stroke="#94a3b8" tick={{ fontSize: 11 }} /><Tooltip /><Bar dataKey="value" name="Unités vendues" fill="#0d9488" radius={[0, 8, 8, 0]} /></BarChart></ResponsiveContainer></div>}</section>
        </div>

        <section className="mt-6 overflow-hidden rounded-2xl border border-slate-200 bg-white"><div className="border-b border-slate-100 p-5"><h2 className="font-semibold text-slate-800">Activité de la période</h2><p className="mt-1 text-sm text-slate-500">{liveSales.length} vente(s) et {filteredPurchases.length} réception(s).</p></div>{activities.length === 0 ? <p className="p-8 text-center text-sm text-slate-500">Aucune opération enregistrée sur cette période.</p> : <div className="divide-y divide-slate-100">{activities.map((activity) => <div key={activity.id} className="flex items-center justify-between gap-4 p-5"><div className="min-w-0"><p className="truncate text-sm font-medium text-slate-800">{activity.title}</p><p className="mt-1 truncate text-xs text-slate-400">{activity.detail}</p></div><time className="shrink-0 text-xs text-slate-400">{new Date(activity.date).toLocaleDateString("fr-FR")}</time></div>)}</div>}</section>
    </div>;
}

export default Reports;
