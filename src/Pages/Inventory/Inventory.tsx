import { AlertTriangle, Boxes, ClipboardCheck, PackageCheck, PackageX, Search } from "lucide-react";
import { useEffect, useState } from "react";
import type { FormEvent } from "react";
import { useAuth } from "../../context/useAuth";
import { useProducts } from "../../context/useProducts";
import { stockMovementSchema, type StockMovement } from "../../data/stockMovements";
import { getStockStatus, getStockStatusStyle } from "../../utils/stock";
import { readStoredArray, writeStoredArray, writeStoredCollections } from "../../utils/storage";

function Inventory() {
    const { products, setProducts } = useProducts();
    const { canEdit } = useAuth();
    const [movements, setMovements] = useState<StockMovement[]>(() => readStoredArray("stockMovements", stockMovementSchema, []));
    const [search, setSearch] = useState("");
    const [selectedStatus, setSelectedStatus] = useState("Tous");
    const [productId, setProductId] = useState("");
    const [countedStock, setCountedStock] = useState("");
    const [reason, setReason] = useState("");
    const [message, setMessage] = useState("");
    const [error, setError] = useState("");
    useEffect(() => { writeStoredArray("stockMovements", stockMovementSchema, movements); }, [movements]);

    const totalUnits = products.reduce((total, product) => total + product.stock, 0);
    const alertCount = products.filter((product) => product.stock <= 20).length;
    const outOfStockCount = products.filter((product) => product.stock === 0).length;
    const filteredProducts = products.filter((product) => {
        const normalizedSearch = search.toLocaleLowerCase("fr");
        const matchesSearch = `${product.name} ${product.category}`.toLocaleLowerCase("fr").includes(normalizedSearch);
        const matchesStatus = selectedStatus === "Tous" || getStockStatus(product.stock) === selectedStatus;
        return matchesSearch && matchesStatus;
    });
    const selectedProduct = products.find((product) => String(product.id) === productId);

    async function handleAdjustment(event: FormEvent<HTMLFormElement>) {
        event.preventDefault(); setError(""); setMessage("");
        const actual = Number(countedStock);
        if (!selectedProduct) { setError("Sélectionnez un produit."); return; }
        if (!Number.isSafeInteger(actual) || actual < 0 || actual > 1_000_000_000) { setError("La quantité comptée doit être un nombre entier positif ou nul."); return; }
        if (reason.trim().length < 3 || reason.trim().length > 240) { setError("Expliquez l’ajustement en 3 à 240 caractères."); return; }
        const delta = actual - selectedProduct.stock;
        if (delta === 0) { setError("Le comptage correspond déjà au stock enregistré."); return; }
        const movement: StockMovement = { id: `M-${crypto.randomUUID()}`, productId: selectedProduct.id, productName: selectedProduct.name, type: "adjustment", delta, reason: reason.trim(), date: new Date().toISOString() };
        const nextProducts = products.map((item) => item.id === selectedProduct.id ? { ...item, stock: actual } : item);
        const nextMovements = [movement, ...movements];
        if (!await writeStoredCollections({ products: nextProducts, stockMovements: nextMovements })) { setError("L’ajustement n’a pas pu être sauvegardé sur le serveur."); return; }
        setProducts(nextProducts); setMovements(nextMovements);
        setCountedStock(""); setReason(""); setProductId("");
        setMessage(`Inventaire ajusté : ${delta > 0 ? "+" : ""}${delta} unité(s).`);
    }

    return <div>
        <div className="mb-8"><h1 className="text-2xl font-bold text-slate-800">Inventaire</h1><p className="mt-1 text-sm text-slate-500">Consultez les quantités, corrigez un comptage physique et suivez chaque mouvement.</p></div>
        <div className="grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-4">
            <div className="rounded-2xl border border-slate-200 bg-white p-5"><div className="flex items-center justify-between"><p className="text-sm font-medium text-slate-500">Produits suivis</p><Boxes className="text-teal-600" size={20} /></div><p className="mt-3 text-2xl font-bold text-slate-800">{products.length}</p></div>
            <div className="rounded-2xl border border-slate-200 bg-white p-5"><div className="flex items-center justify-between"><p className="text-sm font-medium text-slate-500">Unités disponibles</p><PackageCheck className="text-emerald-600" size={20} /></div><p className="mt-3 text-2xl font-bold text-slate-800">{totalUnits}</p></div>
            <div className="rounded-2xl border border-slate-200 bg-white p-5"><div className="flex items-center justify-between"><p className="text-sm font-medium text-slate-500">Alertes de stock</p><AlertTriangle className="text-amber-600" size={20} /></div><p className="mt-3 text-2xl font-bold text-slate-800">{alertCount}</p></div>
            <div className="rounded-2xl border border-slate-200 bg-white p-5"><div className="flex items-center justify-between"><p className="text-sm font-medium text-slate-500">Ruptures</p><PackageX className="text-red-600" size={20} /></div><p className="mt-3 text-2xl font-bold text-slate-800">{outOfStockCount}</p></div>
        </div>

        {canEdit && <form onSubmit={handleAdjustment} className="mt-6 rounded-2xl border border-teal-200 bg-teal-50/60 p-5">
            <div className="mb-4 flex items-start gap-3"><span className="flex h-10 w-10 items-center justify-center rounded-xl bg-white text-teal-700"><ClipboardCheck size={19} /></span><div><h2 className="font-semibold text-slate-900">Comptage physique</h2><p className="mt-1 text-sm text-slate-600">Saisissez la quantité réellement comptée. JOKKO calcule l’écart et le garde dans le journal.</p></div></div>
            <div className="grid gap-4 md:grid-cols-3">
                <label className="text-sm font-medium text-slate-700">Produit<select required value={productId} onChange={(event) => setProductId(event.target.value)} className="mt-2 w-full rounded-xl border border-slate-200 bg-white px-4 py-2.5"><option value="">Sélectionner un produit</option>{products.map((product) => <option key={product.id} value={product.id}>{product.name} · stock système {product.stock}</option>)}</select></label>
                <label className="text-sm font-medium text-slate-700">Quantité comptée<input required type="number" min="0" max="1000000000" step="1" value={countedStock} onChange={(event) => setCountedStock(event.target.value)} className="mt-2 w-full rounded-xl border border-slate-200 bg-white px-4 py-2.5" /></label>
                <label className="text-sm font-medium text-slate-700">Motif<input required minLength={3} maxLength={240} placeholder="Ex. inventaire de fin de mois" value={reason} onChange={(event) => setReason(event.target.value)} className="mt-2 w-full rounded-xl border border-slate-200 bg-white px-4 py-2.5" /></label>
            </div>
            {selectedProduct && countedStock !== "" && <p className="mt-3 text-sm text-slate-600">Écart calculé : <strong>{Number(countedStock) - selectedProduct.stock > 0 ? "+" : ""}{Number(countedStock) - selectedProduct.stock}</strong></p>}
            {(error || message) && <p role={error ? "alert" : "status"} className={`mt-3 text-sm font-medium ${error ? "text-red-700" : "text-teal-800"}`}>{error || message}</p>}
            <div className="mt-4 flex justify-end"><button type="submit" className="rounded-xl bg-teal-700 px-4 py-2.5 text-sm font-semibold text-white">Valider le comptage</button></div>
        </form>}
        {!canEdit && <p className="mt-6 rounded-xl bg-slate-100 px-4 py-3 text-sm text-slate-600">Compte en lecture seule. Contactez un administrateur pour ajuster le stock.</p>}

        <div className="mt-6 rounded-2xl border border-slate-200 bg-white p-5"><div className="flex flex-col gap-3 md:flex-row"><div className="flex w-full items-center gap-3 rounded-xl border border-slate-200 px-4 py-2.5 focus-within:border-teal-500 focus-within:ring-2 focus-within:ring-teal-100"><Search size={16} className="text-slate-400" /><input type="search" maxLength={100} placeholder="Rechercher un produit…" value={search} onChange={(event) => setSearch(event.target.value)} className="w-full text-sm outline-none" /></div><select value={selectedStatus} onChange={(event) => setSelectedStatus(event.target.value)} className="rounded-xl border border-slate-200 px-4 py-2.5 text-sm text-slate-700 outline-none focus:border-teal-500"><option value="Tous">Tous les statuts</option><option value="En stock">En stock</option><option value="Stock faible">Stock faible</option><option value="Stock critique">Stock critique</option><option value="Rupture de stock">Rupture de stock</option></select></div></div>

        <div className="mt-6 overflow-hidden rounded-2xl border border-slate-200 bg-white"><div className="flex items-center justify-between border-b border-slate-100 p-5"><div><h2 className="font-semibold text-slate-800">État du stock</h2><p className="mt-1 text-sm text-slate-500">{filteredProducts.length} produit(s) affiché(s)</p></div></div><div className="overflow-x-auto"><table className="w-full text-left text-sm"><thead className="border-b border-slate-100 bg-slate-50"><tr><th className="px-5 py-3 font-semibold text-slate-600">Produit</th><th className="px-5 py-3 font-semibold text-slate-600">Catégorie</th><th className="px-5 py-3 font-semibold text-slate-600">Quantité</th><th className="px-5 py-3 font-semibold text-slate-600">Statut</th></tr></thead><tbody>{filteredProducts.length === 0 ? <tr><td colSpan={4} className="px-5 py-10 text-center text-sm text-slate-500">Aucun produit trouvé.</td></tr> : filteredProducts.map((product) => <tr key={product.id} className="border-b border-slate-100"><td className="px-5 py-4 font-medium text-slate-800">{product.name}</td><td className="px-5 py-4 text-slate-500">{product.category}</td><td className="px-5 py-4 font-semibold text-slate-800">{product.stock}</td><td className="px-5 py-4"><span className={`rounded-full px-3 py-1 text-xs font-semibold ${getStockStatusStyle(product.stock)}`}>{getStockStatus(product.stock)}</span></td></tr>)}</tbody></table></div></div>

        <section className="mt-6 overflow-hidden rounded-2xl border border-slate-200 bg-white"><div className="border-b border-slate-100 p-5"><h2 className="font-semibold text-slate-800">Journal des mouvements</h2><p className="mt-1 text-sm text-slate-500">Ventes, réceptions, retours et corrections physiques.</p></div><div className="overflow-x-auto"><table className="w-full text-left text-sm"><thead className="border-b border-slate-100 bg-slate-50"><tr><th className="px-5 py-3 font-semibold text-slate-600">Date</th><th className="px-5 py-3 font-semibold text-slate-600">Produit</th><th className="px-5 py-3 font-semibold text-slate-600">Type</th><th className="px-5 py-3 font-semibold text-slate-600">Écart</th><th className="px-5 py-3 font-semibold text-slate-600">Motif / référence</th></tr></thead><tbody>{movements.length === 0 ? <tr><td colSpan={5} className="px-5 py-8 text-center text-sm text-slate-500">Aucun mouvement enregistré.</td></tr> : movements.slice(0, 100).map((movement) => <tr key={movement.id} className="border-b border-slate-100"><td className="px-5 py-4 text-slate-500">{new Date(movement.date).toLocaleString("fr-FR")}</td><td className="px-5 py-4 font-medium text-slate-800">{movement.productName}</td><td className="px-5 py-4 capitalize text-slate-500">{movement.type === "sale" ? "Vente" : movement.type === "purchase" ? "Réception" : movement.type === "return" ? "Retour" : "Ajustement"}</td><td className={`px-5 py-4 font-semibold ${movement.delta < 0 ? "text-red-700" : "text-emerald-700"}`}>{movement.delta > 0 ? "+" : ""}{movement.delta}</td><td className="px-5 py-4 text-slate-500">{movement.reason}{movement.referenceId ? ` · ${movement.referenceId}` : ""}</td></tr>)}</tbody></table></div></section>
    </div>;
}

export default Inventory;
