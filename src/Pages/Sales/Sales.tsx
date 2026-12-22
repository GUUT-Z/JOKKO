import { CircleDollarSign, FileText, RotateCcw, Search, ShoppingCart } from "lucide-react";
import { useEffect, useMemo, useState } from "react";
import type { FormEvent } from "react";
import { useAuth } from "../../context/useAuth";
import { useProducts } from "../../context/useProducts";
import { clientSchema, type Client } from "../../data/clients";
import { saleRecordSchema, type SaleRecord } from "../../data/sales";
import { salePaymentSchema, type SalePayment } from "../../data/salePayments";
import { stockMovementSchema, type StockMovement } from "../../data/stockMovements";
import { formatCurrency, parsePrice } from "../../utils/currency";
import { readStoredArray, writeStoredArray, writeStoredCollections } from "../../utils/storage";

function paidAmount(sale: SaleRecord) { return sale.paidAmount ?? (sale.status === "unpaid" ? 0 : sale.total); }
function saleStatus(sale: SaleRecord) {
    if (sale.status === "cancelled") return "Annulée / retournée";
    const paid = paidAmount(sale);
    return paid >= sale.total ? "Payée" : paid > 0 ? "Partiellement payée" : "À payer";
}

function Sales() {
    const { products, setProducts } = useProducts();
    const { canEdit } = useAuth();
    const [sales, setSales] = useState<SaleRecord[]>(() => readStoredArray("sales", saleRecordSchema, []));
    const [clients] = useState<Client[]>(() => readStoredArray("clients", clientSchema, []));
    const [movements, setMovements] = useState<StockMovement[]>(() => readStoredArray("stockMovements", stockMovementSchema, []));
    const [payments, setPayments] = useState<SalePayment[]>(() => readStoredArray("salePayments", salePaymentSchema, []));
    const [productId, setProductId] = useState("");
    const [quantity, setQuantity] = useState("1");
    const [customerId, setCustomerId] = useState("");
    const [amountPaid, setAmountPaid] = useState("0");
    const [search, setSearch] = useState("");
    const [error, setError] = useState("");
    const [success, setSuccess] = useState("");
    const [receiptSale, setReceiptSale] = useState<SaleRecord | null>(null);
    const [paymentSale, setPaymentSale] = useState<SaleRecord | null>(null);
    const [paymentAmount, setPaymentAmount] = useState("");
    const [paymentMethod, setPaymentMethod] = useState<SalePayment["method"]>("cash");

    useEffect(() => { writeStoredArray("sales", saleRecordSchema, sales); }, [sales]);
    useEffect(() => { writeStoredArray("stockMovements", stockMovementSchema, movements); }, [movements]);
    useEffect(() => { writeStoredArray("salePayments", salePaymentSchema, payments); }, [payments]);

    const selectedProduct = products.find((product) => String(product.id) === productId);
    const numericQuantity = Number(quantity);
    const total = selectedProduct ? parsePrice(selectedProduct.price) * numericQuantity : 0;
    const activeSales = sales.filter((sale) => sale.status !== "cancelled");
    const totalSales = activeSales.reduce((sum, sale) => sum + sale.total, 0);
    const dueTotal = activeSales.reduce((sum, sale) => sum + Math.max(0, sale.total - paidAmount(sale)), 0);
    const totalUnits = activeSales.reduce((sum, sale) => sum + sale.quantity, 0);
    const filteredSales = useMemo(() => sales.filter((sale) => `${sale.productName} ${sale.customerName} ${sale.id}`.toLocaleLowerCase("fr").includes(search.toLocaleLowerCase("fr"))), [sales, search]);

    async function handleSubmit(event: FormEvent<HTMLFormElement>) {
        event.preventDefault(); setError(""); setSuccess("");
        if (!selectedProduct) { setError("Sélectionnez un produit."); return; }
        if (!Number.isSafeInteger(numericQuantity) || numericQuantity <= 0 || numericQuantity > 1_000_000) { setError("La quantité doit être un nombre entier positif."); return; }
        if (numericQuantity > selectedProduct.stock) { setError(`Stock insuffisant : ${selectedProduct.stock} unité(s) disponible(s).`); return; }
        const unitPrice = parsePrice(selectedProduct.price);
        const saleTotal = unitPrice * numericQuantity;
        const received = Number(amountPaid);
        if (!Number.isSafeInteger(received) || received < 0 || received > saleTotal || saleTotal > 1_000_000_000_000) { setError("Le paiement doit être un montant entier entre 0 et le total."); return; }
        const client = clients.find((item) => item.id === customerId);
        const result = saleRecordSchema.safeParse({
            id: `V-${crypto.randomUUID()}`, date: new Date().toISOString(), customerName: client?.name ?? "Client comptant",
            ...(client ? { customerId: client.id } : {}), productId: selectedProduct.id, productName: selectedProduct.name,
            quantity: numericQuantity, unitPrice, total: saleTotal, paidAmount: received,
            status: received >= saleTotal ? "paid" : received > 0 ? "partially-paid" : "unpaid",
        });
        if (!result.success) { setError("Les informations de vente ne sont pas valides."); return; }
        const movement: StockMovement = { id: `M-${crypto.randomUUID()}`, productId: selectedProduct.id, productName: selectedProduct.name, type: "sale", delta: -numericQuantity, reason: "Vente enregistrée", date: result.data.date, referenceId: result.data.id };
        const nextPayments = received > 0 ? [{ id: `PAY-${crypto.randomUUID()}`, saleId: result.data.id, amount: received, direction: "receipt" as const, method: paymentMethod, date: result.data.date }, ...payments] : payments;
        const nextProducts = products.map((item) => item.id === selectedProduct.id ? { ...item, stock: item.stock - numericQuantity } : item);
        const nextSales = [result.data, ...sales];
        const nextMovements = [movement, ...movements];
        if (!await writeStoredCollections({ products: nextProducts, sales: nextSales, stockMovements: nextMovements, salePayments: nextPayments })) { setError("La vente n’a pas pu être enregistrée sur le serveur."); return; }
        setProducts(nextProducts); setSales(nextSales); setMovements(nextMovements); setPayments(nextPayments);
        setProductId(""); setQuantity("1"); setCustomerId(""); setAmountPaid("0");
        setSuccess("Vente enregistrée, paiement suivi et stock mis à jour.");
    }

    async function handleReturn(sale: SaleRecord) {
        if (sale.status === "cancelled" || !window.confirm(`Annuler ${sale.id} et remettre ${sale.quantity} unité(s) en stock ?`)) return;
        const refund = paidAmount(sale) > 0 && window.confirm(`Le client a versé ${formatCurrency(paidAmount(sale))}. Confirmer l’enregistrement de son remboursement intégral ?`);
        const product = products.find((item) => item.id === sale.productId);
        if (!product) { setError("Le produit de cette vente n’existe plus; le retour est impossible."); return; }
        if (product.stock + sale.quantity > 1_000_000_000) { setError("Le stock dépasserait la limite autorisée après ce retour."); return; }
        const nextProducts = products.map((item) => item.id === product.id ? { ...item, stock: item.stock + sale.quantity } : item);
        const nextSales = sales.map((item) => item.id === sale.id ? { ...item, status: "cancelled" as const } : item);
        const nextMovements = [{ id: `M-${crypto.randomUUID()}`, productId: sale.productId, productName: sale.productName, type: "return" as const, delta: sale.quantity, reason: `Retour de vente ${sale.id}`, date: new Date().toISOString(), referenceId: sale.id }, ...movements];
        const nextPayments = refund ? [{ id: `PAY-${crypto.randomUUID()}`, saleId: sale.id, amount: paidAmount(sale), direction: "refund" as const, method: "other" as const, date: new Date().toISOString() }, ...payments] : payments;
        if (!await writeStoredCollections({ products: nextProducts, sales: nextSales, stockMovements: nextMovements, salePayments: nextPayments })) { setError("Le retour n’a pas pu être enregistré sur le serveur."); return; }
        setProducts(nextProducts); setSales(nextSales); setMovements(nextMovements); setPayments(nextPayments);
        setSuccess(`Vente ${sale.id} annulée et stock rétabli.${paidAmount(sale) > 0 && !refund ? " Le remboursement reste à traiter." : ""}`);
    }

    async function handlePaymentSubmit(event: FormEvent<HTMLFormElement>) {
        event.preventDefault(); setError(""); setSuccess("");
        if (!paymentSale || paymentSale.status === "cancelled") return;
        const amount = Number(paymentAmount);
        const outstanding = Math.max(0, paymentSale.total - paidAmount(paymentSale));
        if (!Number.isSafeInteger(amount) || amount <= 0 || amount > outstanding) { setError(`Saisissez un montant entre 1 et ${outstanding} FCFA.`); return; }
        const nextSales = sales.map((sale) => sale.id === paymentSale.id ? { ...sale, paidAmount: paidAmount(sale) + amount, status: paidAmount(sale) + amount >= sale.total ? "paid" as const : "partially-paid" as const } : sale);
        const payment: SalePayment = { id: `PAY-${crypto.randomUUID()}`, saleId: paymentSale.id, amount, direction: "receipt", method: paymentMethod, date: new Date().toISOString() };
        const nextPayments = [payment, ...payments];
        if (!await writeStoredCollections({ sales: nextSales, salePayments: nextPayments })) { setError("Le paiement n’a pas pu être enregistré sur le serveur."); return; }
        setSales(nextSales); setPayments(nextPayments); setPaymentSale(null); setPaymentAmount("");
        setSuccess(`Paiement de ${formatCurrency(amount)} enregistré pour ${paymentSale.id}.`);
    }

    return <div>
        <style>{`@media print { body * { visibility: hidden !important; } .sale-receipt, .sale-receipt * { visibility: visible !important; } .sale-receipt { position: fixed; inset: 0; padding: 36px; background: white; color: #0f172a; } .screen-only { display: none !important; } }`}</style>
        <div className="screen-only mb-8 flex items-center justify-between"><div><h1 className="text-2xl font-bold text-slate-800">Ventes</h1><p className="mt-1 text-sm text-slate-500">Ventes reliées aux clients, suivi des paiements et retours en stock.</p></div><div className="flex h-11 w-11 items-center justify-center rounded-xl bg-teal-50 text-teal-600"><ShoppingCart size={21} /></div></div>
        <div className="screen-only grid grid-cols-1 gap-4 md:grid-cols-4">
            <div className="rounded-2xl border border-slate-200 bg-white p-5"><p className="text-sm font-medium text-slate-500">Ventes actives</p><p className="mt-2 text-2xl font-bold text-slate-800">{activeSales.length}</p></div>
            <div className="rounded-2xl border border-slate-200 bg-white p-5"><p className="text-sm font-medium text-slate-500">Unités vendues</p><p className="mt-2 text-2xl font-bold text-slate-800">{totalUnits}</p></div>
            <div className="rounded-2xl border border-slate-200 bg-white p-5"><p className="flex items-center justify-between text-sm font-medium text-slate-500">Chiffre d’affaires <CircleDollarSign size={17} className="text-teal-600" /></p><p className="mt-2 text-2xl font-bold text-slate-800">{formatCurrency(totalSales)}</p></div>
            <div className="rounded-2xl border border-amber-200 bg-amber-50 p-5"><p className="text-sm font-medium text-amber-800">Reste à encaisser</p><p className="mt-2 text-2xl font-bold text-amber-950">{formatCurrency(dueTotal)}</p></div>
        </div>

        {canEdit && <form onSubmit={handleSubmit} className="screen-only mt-6 rounded-2xl border border-slate-200 bg-white p-5">
            <div className="mb-5"><h2 className="font-semibold text-slate-800">Enregistrer une vente</h2><p className="mt-1 text-sm text-slate-500">Le stock est diminué automatiquement et chaque variation est ajoutée au journal.</p></div>
            <div className="grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-5">
                <label className="text-sm font-medium text-slate-700">Produit<select required value={productId} onChange={(event) => setProductId(event.target.value)} className="mt-2 w-full rounded-xl border border-slate-200 px-4 py-2.5"><option value="">Sélectionner un produit</option>{products.map((product) => <option key={product.id} value={product.id}>{product.name} — {product.stock} disponible(s)</option>)}</select></label>
                <label className="text-sm font-medium text-slate-700">Quantité<input required type="number" min="1" max="1000000" step="1" value={quantity} onChange={(event) => setQuantity(event.target.value)} className="mt-2 w-full rounded-xl border border-slate-200 px-4 py-2.5" /></label>
                <label className="text-sm font-medium text-slate-700">Client<select value={customerId} onChange={(event) => setCustomerId(event.target.value)} className="mt-2 w-full rounded-xl border border-slate-200 px-4 py-2.5"><option value="">Client comptant</option>{clients.map((client) => <option key={client.id} value={client.id}>{client.name}</option>)}</select></label>
                <label className="text-sm font-medium text-slate-700">Montant reçu (FCFA)<input required type="number" min="0" max={Math.max(0, total)} step="1" value={amountPaid} onChange={(event) => setAmountPaid(event.target.value)} className="mt-2 w-full rounded-xl border border-slate-200 px-4 py-2.5" /></label>
                <label className="text-sm font-medium text-slate-700">Mode de paiement<select value={paymentMethod} onChange={(event) => setPaymentMethod(event.target.value as SalePayment["method"])} className="mt-2 w-full rounded-xl border border-slate-200 px-4 py-2.5"><option value="cash">Espèces</option><option value="mobile">Mobile money</option><option value="bank">Virement</option><option value="other">Autre</option></select></label>
            </div>
            {selectedProduct && <p className="mt-4 text-sm text-slate-500">Total : {formatCurrency(total)} · Prix unitaire : {selectedProduct.price} · Reste à payer : {formatCurrency(Math.max(0, total - Number(amountPaid || 0)))}</p>}
            {(error || success) && <p className={`mt-4 text-sm font-medium ${error ? "text-red-600" : "text-emerald-600"}`} role={error ? "alert" : "status"}>{error || success}</p>}
            <div className="mt-5 flex justify-end"><button type="submit" className="rounded-xl bg-teal-700 px-4 py-2.5 text-sm font-semibold text-white">Enregistrer la vente</button></div>
        </form>}
        {canEdit && paymentSale && <form onSubmit={handlePaymentSubmit} className="screen-only mt-6 rounded-2xl border border-teal-200 bg-teal-50/60 p-5"><div className="mb-4"><h2 className="font-semibold text-slate-900">Encaisser un paiement</h2><p className="mt-1 text-sm text-slate-600">{paymentSale.id} · {paymentSale.customerName} · reste {formatCurrency(Math.max(0, paymentSale.total - paidAmount(paymentSale)))}</p></div><div className="grid gap-4 md:grid-cols-2"><label className="text-sm font-medium text-slate-700">Montant reçu<input required type="number" min="1" max={Math.max(1, paymentSale.total - paidAmount(paymentSale))} step="1" value={paymentAmount} onChange={(event) => setPaymentAmount(event.target.value)} className="mt-2 w-full rounded-xl border border-slate-200 bg-white px-4 py-2.5" /></label><label className="text-sm font-medium text-slate-700">Mode de paiement<select value={paymentMethod} onChange={(event) => setPaymentMethod(event.target.value as SalePayment["method"])} className="mt-2 w-full rounded-xl border border-slate-200 bg-white px-4 py-2.5"><option value="cash">Espèces</option><option value="mobile">Mobile money</option><option value="bank">Virement</option><option value="other">Autre</option></select></label></div><div className="mt-4 flex justify-end gap-2"><button type="button" onClick={() => setPaymentSale(null)} className="rounded-xl border border-slate-200 bg-white px-4 py-2.5 text-sm font-semibold text-slate-600">Annuler</button><button type="submit" className="rounded-xl bg-teal-700 px-4 py-2.5 text-sm font-semibold text-white">Enregistrer le paiement</button></div></form>}
        {!canEdit && <p className="screen-only mt-6 rounded-xl bg-slate-100 px-4 py-3 text-sm text-slate-600">Compte en lecture seule. Contactez un administrateur pour modifier les ventes.</p>}

        <section className="screen-only mt-6 overflow-hidden rounded-2xl border border-slate-200 bg-white">
            <div className="flex flex-col gap-4 border-b border-slate-100 p-5 md:flex-row md:items-center md:justify-between"><div><h2 className="font-semibold text-slate-800">Historique des ventes</h2><p className="mt-1 text-sm text-slate-500">Les ventes et paiements sont conservés dans l’espace serveur.</p></div><div className="flex items-center gap-3 rounded-xl border border-slate-200 px-4 py-2.5"><Search size={16} className="text-slate-400" /><input type="search" maxLength={100} placeholder="Produit, client ou numéro…" value={search} onChange={(event) => setSearch(event.target.value)} className="w-full text-sm outline-none md:w-56" /></div></div>
            {(error || success) && <p className={`mx-5 mt-4 text-sm font-medium ${error ? "text-red-600" : "text-emerald-600"}`} role={error ? "alert" : "status"}>{error || success}</p>}
            <div className="overflow-x-auto"><table className="w-full text-left text-sm"><thead className="border-b border-slate-100 bg-slate-50"><tr><th className="px-5 py-3 font-semibold text-slate-600">Date / vente</th><th className="px-5 py-3 font-semibold text-slate-600">Produit</th><th className="px-5 py-3 font-semibold text-slate-600">Client</th><th className="px-5 py-3 font-semibold text-slate-600">Qté</th><th className="px-5 py-3 font-semibold text-slate-600">Total</th><th className="px-5 py-3 font-semibold text-slate-600">Paiement</th><th className="px-5 py-3 font-semibold text-slate-600">Actions</th></tr></thead><tbody>
                {filteredSales.length === 0 ? <tr><td colSpan={7} className="px-5 py-10 text-center text-sm text-slate-500">Aucune vente enregistrée.</td></tr> : filteredSales.map((sale) => <tr key={sale.id} className={`border-b border-slate-100 ${sale.status === "cancelled" ? "opacity-60" : ""}`}><td className="px-5 py-4 text-slate-500"><span className="block">{new Date(sale.date).toLocaleDateString("fr-FR")}</span><span className="mt-1 block text-xs">{sale.id}</span></td><td className="px-5 py-4 font-medium text-slate-800">{sale.productName}</td><td className="px-5 py-4 text-slate-500">{sale.customerName}</td><td className="px-5 py-4 text-slate-700">{sale.quantity}</td><td className="px-5 py-4 font-semibold text-slate-800">{formatCurrency(sale.total)}</td><td className="px-5 py-4"><span className="block text-slate-700">{saleStatus(sale)}</span><span className="mt-1 block text-xs text-slate-400">Reçu : {formatCurrency(paidAmount(sale))}</span></td><td className="px-5 py-4"><div className="flex flex-wrap gap-3"><button type="button" onClick={() => { setReceiptSale(sale); window.setTimeout(() => window.print(), 100); }} className="inline-flex items-center gap-1 text-xs font-semibold text-teal-700"><FileText size={14} /> Reçu</button>{canEdit && sale.status !== "cancelled" && paidAmount(sale) < sale.total && <button type="button" onClick={() => { setPaymentSale(sale); setPaymentAmount(String(sale.total - paidAmount(sale))); }} className="text-xs font-semibold text-blue-700">Encaisser</button>}{canEdit && sale.status !== "cancelled" && <button type="button" onClick={() => void handleReturn(sale)} className="inline-flex items-center gap-1 text-xs font-semibold text-amber-700"><RotateCcw size={14} /> Retour</button>}</div></td></tr>)}
            </tbody></table></div>
        </section>

        <section className="screen-only mt-6 overflow-hidden rounded-2xl border border-slate-200 bg-white"><div className="border-b border-slate-100 p-5"><h2 className="font-semibold text-slate-800">Journal des paiements</h2><p className="mt-1 text-sm text-slate-500">Encaissements et remboursements associés à une vente.</p></div>{payments.length === 0 ? <p className="p-6 text-sm text-slate-500">Aucun paiement enregistré.</p> : <div className="divide-y divide-slate-100">{payments.slice(0, 20).map((payment) => <div key={payment.id} className="flex items-center justify-between gap-4 px-5 py-3 text-sm"><div><p className="font-medium text-slate-800">{payment.direction === "refund" ? "Remboursement" : "Encaissement"} · {sales.find((sale) => sale.id === payment.saleId)?.customerName ?? payment.saleId}</p><p className="mt-1 text-xs text-slate-400">{payment.saleId} · {payment.method === "cash" ? "Espèces" : payment.method === "mobile" ? "Mobile money" : payment.method === "bank" ? "Virement" : "Autre"}</p></div><div className="text-right"><p className={`font-semibold ${payment.direction === "refund" ? "text-amber-700" : "text-emerald-700"}`}>{payment.direction === "refund" ? "−" : "+"}{formatCurrency(payment.amount)}</p><p className="mt-1 text-xs text-slate-400">{new Date(payment.date).toLocaleString("fr-FR")}</p></div></div>)}</div>}</section>

        {receiptSale && <article className="sale-receipt hidden rounded-xl border border-slate-200 bg-white p-8 text-slate-900 print:block"><div className="flex items-start justify-between"><div><p className="text-xl font-black tracking-[0.16em]">JOKKO</p><p className="mt-2 text-sm text-slate-500">Reçu de vente</p></div><p className="text-right text-sm">N° {receiptSale.id}<br />{new Date(receiptSale.date).toLocaleString("fr-FR")}</p></div><hr className="my-8" /><p className="text-sm">Client : <strong>{receiptSale.customerName}</strong></p><div className="mt-6 grid grid-cols-4 border-b pb-3 text-sm font-semibold"><span className="col-span-2">Article</span><span>Quantité</span><span className="text-right">Total</span></div><div className="grid grid-cols-4 py-4 text-sm"><span className="col-span-2">{receiptSale.productName}<small className="mt-1 block text-slate-400">{formatCurrency(receiptSale.unitPrice)} / unité</small></span><span>{receiptSale.quantity}</span><span className="text-right">{formatCurrency(receiptSale.total)}</span></div><hr className="my-4" /><div className="ml-auto max-w-xs space-y-3 text-sm"><p className="flex justify-between font-bold"><span>Total</span><span>{formatCurrency(receiptSale.total)}</span></p><p className="flex justify-between"><span>Payé</span><span>{formatCurrency(paidAmount(receiptSale))}</span></p><p className="flex justify-between"><span>Reste à payer</span><span>{formatCurrency(Math.max(0, receiptSale.total - paidAmount(receiptSale)))}</span></p></div><p className="mt-12 text-center text-xs text-slate-400">Merci pour votre achat.</p></article>}
    </div>;
}

export default Sales;
