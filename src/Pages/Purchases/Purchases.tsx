import { PackagePlus, Search, Truck } from "lucide-react";
import { useEffect, useState } from "react";
import type { FormEvent } from "react";
import { useAuth } from "../../context/useAuth";
import { useProducts } from "../../context/useProducts";
import { purchaseRecordSchema, type PurchaseRecord } from "../../data/purchases";
import { purchaseOrderSchema, type PurchaseOrder } from "../../data/purchaseOrders";
import { stockMovementSchema, type StockMovement } from "../../data/stockMovements";
import { supplierSchema, type Supplier } from "../../data/suppliers";
import { formatCurrency } from "../../utils/currency";
import { readStoredArray, writeStoredArray, writeStoredCollections } from "../../utils/storage";

function Purchases() {
    const { products, setProducts } = useProducts();
    const { canEdit } = useAuth();
    const [purchases, setPurchases] = useState<PurchaseRecord[]>(() => {
        return readStoredArray("purchases", purchaseRecordSchema, []);
    });
    const [suppliers] = useState<Supplier[]>(() => readStoredArray("suppliers", supplierSchema, []));
    const [orders, setOrders] = useState<PurchaseOrder[]>(() => readStoredArray("purchaseOrders", purchaseOrderSchema, []));
    const [movements, setMovements] = useState<StockMovement[]>(() => readStoredArray("stockMovements", stockMovementSchema, []));
    const [productId, setProductId] = useState("");
    const [quantity, setQuantity] = useState("1");
    const [supplierName, setSupplierName] = useState("");
    const [unitCost, setUnitCost] = useState("");
    const [serviceCost, setServiceCost] = useState("0");
    const [search, setSearch] = useState("");
    const [error, setError] = useState("");
    const [success, setSuccess] = useState("");
    const [orderProductId, setOrderProductId] = useState("");
    const [orderQuantity, setOrderQuantity] = useState("1");
    const [orderSupplierName, setOrderSupplierName] = useState("");
    const [orderCost, setOrderCost] = useState("0");
    const [expectedDate, setExpectedDate] = useState("");
    const [receiptQuantities, setReceiptQuantities] = useState<Record<string, string>>({});

    useEffect(() => {
        writeStoredArray("purchases", purchaseRecordSchema, purchases);
    }, [purchases]);
    useEffect(() => { writeStoredArray("purchaseOrders", purchaseOrderSchema, orders); }, [orders]);
    useEffect(() => { writeStoredArray("stockMovements", stockMovementSchema, movements); }, [movements]);

    const selectedProduct = products.find(
        (product) => String(product.id) === productId
    );
    const selectedOrderProduct = products.find((product) => String(product.id) === orderProductId);
    const numericQuantity = Number(quantity);
    const totalUnitsReceived = purchases.reduce(
        (total, purchase) => total + purchase.quantity,
        0
    );
    const purchasesWithCost = purchases.filter(
        (purchase): purchase is PurchaseRecord & { unitCost: number; serviceCost: number } =>
            purchase.unitCost !== undefined && purchase.serviceCost !== undefined,
    );
    const documentedPurchaseCosts = purchasesWithCost.reduce(
        (total, purchase) => total + purchase.quantity * purchase.unitCost + purchase.serviceCost,
        0,
    );
    const filteredPurchases = purchases.filter((purchase) => {
        const searchValue = search.toLowerCase();
        return (
            purchase.productName.toLowerCase().includes(searchValue) ||
            purchase.supplierName.toLowerCase().includes(searchValue)
        );
    });

    async function handleSubmit(event: FormEvent<HTMLFormElement>) {
        event.preventDefault();
        setError("");
        setSuccess("");

        if (!selectedProduct) {
            setError("Sélectionnez un produit.");
            return;
        }

        if (!Number.isSafeInteger(numericQuantity) || numericQuantity <= 0 || numericQuantity > 1_000_000) {
            setError("La quantité doit être un nombre entier supérieur à zéro.");
            return;
        }

        if (supplierName.trim().length > 120) {
            setError("Le nom du fournisseur ne peut pas dépasser 120 caractères.");
            return;
        }
        const numericUnitCost = Number(unitCost);
        const numericServiceCost = Number(serviceCost);
        if (unitCost.trim() && (!Number.isSafeInteger(numericUnitCost) || numericUnitCost <= 0 || numericUnitCost * numericQuantity > 1_000_000_000_000)) {
            setError("Le coût d’achat unitaire doit être un montant entier positif valide.");
            return;
        }
        if (!serviceCost.trim() || !Number.isSafeInteger(numericServiceCost) || numericServiceCost < 0 || numericServiceCost > 1_000_000_000_000) {
            setError("Renseignez les frais de service, ou saisissez 0 s’il n’y en a pas.");
            return;
        }
        if (selectedProduct.stock + numericQuantity > 1_000_000_000) {
            setError("Le stock dépasserait la limite autorisée.");
            return;
        }

        const purchaseResult = purchaseRecordSchema.safeParse({
            id: `A-${Date.now()}`,
            date: new Date().toISOString(),
            supplierName: supplierName.trim() || "Fournisseur non renseigné",
            productId: selectedProduct.id,
            productName: selectedProduct.name,
            quantity: numericQuantity,
            ...(unitCost.trim() ? { unitCost: numericUnitCost } : {}),
            serviceCost: numericServiceCost,
        });
        if (!purchaseResult.success) {
            setError("Les informations de réception ne sont pas valides.");
            return;
        }

        const nextProducts = products.map((product) => product.id === selectedProduct.id ? { ...product, stock: product.stock + numericQuantity } : product);
        const nextPurchases = [purchaseResult.data, ...purchases];
        const nextMovements = [{
            id: `M-${crypto.randomUUID()}`, productId: selectedProduct.id, productName: selectedProduct.name,
            type: "purchase" as const, delta: numericQuantity, reason: "Réception directe", date: purchaseResult.data.date,
            referenceId: purchaseResult.data.id,
        }, ...movements];
        if (!await writeStoredCollections({ products: nextProducts, purchases: nextPurchases, stockMovements: nextMovements })) { setError("La réception n’a pas pu être enregistrée sur le serveur."); return; }
        setProducts(nextProducts); setPurchases(nextPurchases); setMovements(nextMovements);
        setProductId("");
        setQuantity("1");
        setSupplierName("");
        setUnitCost("");
        setServiceCost("0");
        setSuccess("Réception enregistrée et stock mis à jour.");
    }

    async function handleCreateOrder(event: FormEvent<HTMLFormElement>) {
        event.preventDefault(); setError(""); setSuccess("");
        const quantityValue = Number(orderQuantity);
        const costValue = Number(orderCost);
        if (!selectedOrderProduct) { setError("Sélectionnez un produit pour la commande."); return; }
        if (!Number.isSafeInteger(quantityValue) || quantityValue <= 0 || quantityValue > 1_000_000) { setError("La quantité commandée doit être un entier positif."); return; }
        if (!Number.isSafeInteger(costValue) || costValue < 0 || costValue > 1_000_000_000_000) { setError("Le coût unitaire doit être un montant entier positif ou nul."); return; }
        if (orderSupplierName.trim().length > 120) { setError("Le nom du fournisseur dépasse 120 caractères."); return; }
        const supplier = suppliers.find((item) => item.name === orderSupplierName.trim());
        const result = purchaseOrderSchema.safeParse({
            id: `CMD-${crypto.randomUUID()}`, ...(supplier ? { supplierId: supplier.id } : {}),
            supplierName: orderSupplierName.trim() || "Fournisseur non renseigné", createdAt: new Date().toISOString(),
            expectedDate, status: "ordered", notes: "", lines: [{ productId: selectedOrderProduct.id, productName: selectedOrderProduct.name, quantity: quantityValue, receivedQuantity: 0, unitCost: costValue }],
        });
        if (!result.success) { setError("Les informations de commande ne sont pas valides."); return; }
        const nextOrders = [result.data, ...orders];
        if (!await writeStoredCollections({ purchaseOrders: nextOrders })) { setError("La commande n’a pas pu être enregistrée sur le serveur."); return; }
        setOrders(nextOrders);
        setOrderProductId(""); setOrderQuantity("1"); setOrderSupplierName(""); setOrderCost("0"); setExpectedDate("");
        setSuccess(`Commande ${result.data.id} créée. Vous pourrez enregistrer des réceptions partielles.`);
    }

    async function receiveOrder(order: PurchaseOrder) {
        if (order.status === "cancelled" || order.status === "received") return;
        const line = order.lines[0];
        const product = products.find((item) => item.id === line.productId);
        const remaining = line.quantity - line.receivedQuantity;
        const received = Number(receiptQuantities[order.id] ?? "1");
        if (!product) { setError("Le produit de cette commande n’existe plus."); return; }
        if (!Number.isSafeInteger(received) || received <= 0 || received > remaining) { setError(`Saisissez une quantité entre 1 et ${remaining}.`); return; }
        if (product.stock + received > 1_000_000_000) { setError("Le stock dépasserait la limite autorisée."); return; }
        const purchase = purchaseRecordSchema.safeParse({
            id: `A-${crypto.randomUUID()}`, date: new Date().toISOString(), supplierName: order.supplierName,
            productId: line.productId, productName: line.productName, quantity: received, unitCost: line.unitCost,
            serviceCost: 0, orderId: order.id,
        });
        if (!purchase.success) { setError("La réception n’est pas valide."); return; }
        const totalReceived = line.receivedQuantity + received;
        const nextProducts = products.map((item) => item.id === product.id ? { ...item, stock: item.stock + received } : item);
        const nextPurchases = [purchase.data, ...purchases];
        const nextOrders = orders.map((item) => item.id === order.id ? {
            ...item, lines: [{ ...line, receivedQuantity: totalReceived }], status: totalReceived === line.quantity ? "received" as const : "partial" as const,
        } : item);
        const nextMovements = [{ id: `M-${crypto.randomUUID()}`, productId: product.id, productName: product.name, type: "purchase" as const, delta: received, reason: `Réception de commande ${order.id}`, date: purchase.data.date, referenceId: order.id }, ...movements];
        if (!await writeStoredCollections({ products: nextProducts, purchases: nextPurchases, purchaseOrders: nextOrders, stockMovements: nextMovements })) { setError("La réception de commande n’a pas pu être enregistrée sur le serveur."); return; }
        setProducts(nextProducts); setPurchases(nextPurchases); setOrders(nextOrders); setMovements(nextMovements);
        setReceiptQuantities((current) => ({ ...current, [order.id]: "1" }));
        setSuccess(`${received} unité(s) reçue(s) pour ${order.id}.`);
    }

    return (
        <div>
            <div className="mb-8 flex items-center justify-between">
                <div>
                    <h1 className="text-2xl font-bold text-slate-800">Achats</h1>
                    <p className="mt-1 text-sm text-slate-500">
                        Enregistrez les réceptions et augmentez les quantités en stock.
                    </p>
                </div>
                <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-blue-50 text-blue-600">
                    <Truck size={21} />
                </div>
            </div>

            <div className="grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-4">
                <div className="rounded-2xl border border-slate-200 bg-white p-5">
                    <p className="text-sm font-medium text-slate-500">Réceptions enregistrées</p>
                    <p className="mt-2 text-2xl font-bold text-slate-800">{purchases.length}</p>
                </div>
                <div className="rounded-2xl border border-slate-200 bg-white p-5">
                    <div className="flex items-center justify-between">
                        <p className="text-sm font-medium text-slate-500">Unités réceptionnées</p>
                        <PackagePlus size={20} className="text-blue-600" />
                    </div>
                    <p className="mt-2 text-2xl font-bold text-slate-800">{totalUnitsReceived}</p>
                </div>
                <div className="rounded-2xl border border-slate-200 bg-white p-5">
                    <p className="text-sm font-medium text-slate-500">Produits disponibles</p>
                    <p className="mt-2 text-2xl font-bold text-slate-800">{products.length}</p>
                </div>
                <div className="rounded-2xl border border-slate-200 bg-white p-5">
                    <p className="text-sm font-medium text-slate-500">Coûts d’achat complets</p>
                    <p className="mt-2 text-2xl font-bold text-slate-800">
                        {purchasesWithCost.length > 0 ? formatCurrency(documentedPurchaseCosts) : "—"}
                    </p>
                    <p className="mt-1 text-xs text-slate-500">{purchasesWithCost.length}/{purchases.length} réceptions avec coûts renseignés</p>
                </div>
            </div>

            {canEdit && <section className="mt-6 rounded-2xl border border-indigo-200 bg-indigo-50/50 p-5">
                <div className="mb-5"><h2 className="font-semibold text-slate-900">Nouvelle commande fournisseur</h2><p className="mt-1 text-sm text-slate-600">Créez une commande, puis enregistrez une ou plusieurs réceptions à mesure des livraisons.</p></div>
                <form onSubmit={handleCreateOrder} className="grid gap-4 md:grid-cols-2 xl:grid-cols-5">
                    <label className="text-sm font-medium text-slate-700">Produit<select required value={orderProductId} onChange={(event) => setOrderProductId(event.target.value)} className="mt-2 w-full rounded-xl border border-slate-200 bg-white px-4 py-2.5"><option value="">Sélectionner un produit</option>{products.map((product) => <option key={product.id} value={product.id}>{product.name} · stock {product.stock}</option>)}</select></label>
                    <label className="text-sm font-medium text-slate-700">Quantité commandée<input required type="number" min="1" max="1000000" step="1" value={orderQuantity} onChange={(event) => setOrderQuantity(event.target.value)} className="mt-2 w-full rounded-xl border border-slate-200 bg-white px-4 py-2.5" /></label>
                    <label className="text-sm font-medium text-slate-700">Fournisseur<input maxLength={120} list="purchase-suppliers" value={orderSupplierName} onChange={(event) => setOrderSupplierName(event.target.value)} className="mt-2 w-full rounded-xl border border-slate-200 bg-white px-4 py-2.5" /></label>
                    <label className="text-sm font-medium text-slate-700">Coût unitaire estimé<input required type="number" min="0" max="1000000000000" step="1" value={orderCost} onChange={(event) => setOrderCost(event.target.value)} className="mt-2 w-full rounded-xl border border-slate-200 bg-white px-4 py-2.5" /></label>
                    <label className="text-sm font-medium text-slate-700">Date prévue<input type="date" value={expectedDate} onChange={(event) => setExpectedDate(event.target.value)} className="mt-2 w-full rounded-xl border border-slate-200 bg-white px-4 py-2.5" /></label>
                    <div className="md:col-span-2 xl:col-span-5"><button type="submit" className="rounded-xl bg-indigo-700 px-4 py-2.5 text-sm font-semibold text-white">Créer la commande</button></div>
                </form>
                {selectedOrderProduct && <p className="mt-3 text-xs text-slate-500">Stock actuel : {selectedOrderProduct.stock} unité(s).</p>}
            </section>}

            <section className="mt-6 overflow-hidden rounded-2xl border border-slate-200 bg-white">
                <div className="border-b border-slate-100 p-5"><h2 className="font-semibold text-slate-800">Commandes en cours</h2><p className="mt-1 text-sm text-slate-500">Suivi des quantités commandées et reçues.</p></div>
                {orders.length === 0 ? <p className="px-5 py-8 text-center text-sm text-slate-500">Aucune commande fournisseur.</p> : <div className="divide-y divide-slate-100">{orders.map((order) => {
                    const line = order.lines[0];
                    const remaining = line.quantity - line.receivedQuantity;
                    return <div key={order.id} className="flex flex-col gap-3 p-5 lg:flex-row lg:items-center lg:justify-between">
                        <div className="min-w-0"><p className="font-semibold text-slate-800">{line.productName} · {order.supplierName}</p><p className="mt-1 text-xs text-slate-500">{order.id} · {line.receivedQuantity}/{line.quantity} reçu(s) · coût prévu {formatCurrency(line.unitCost)}{order.expectedDate ? ` · prévu le ${new Date(`${order.expectedDate}T00:00:00`).toLocaleDateString("fr-FR")}` : ""}</p></div>
                        <div className="flex flex-wrap items-center gap-2"><span className={`rounded-full px-3 py-1 text-xs font-semibold ${order.status === "received" ? "bg-emerald-50 text-emerald-700" : order.status === "partial" ? "bg-amber-50 text-amber-700" : "bg-indigo-50 text-indigo-700"}`}>{order.status === "received" ? "Reçue" : order.status === "partial" ? "Partiellement reçue" : order.status === "cancelled" ? "Annulée" : "Commandée"}</span>
                            {canEdit && remaining > 0 && order.status !== "cancelled" && <><input aria-label={`Quantité à réceptionner pour ${order.id}`} type="number" min="1" max={remaining} step="1" value={receiptQuantities[order.id] ?? "1"} onChange={(event) => setReceiptQuantities((current) => ({ ...current, [order.id]: event.target.value }))} className="w-24 rounded-lg border border-slate-200 px-3 py-2 text-sm" /><button type="button" onClick={() => receiveOrder(order)} className="rounded-lg bg-teal-700 px-3 py-2 text-xs font-semibold text-white">Réceptionner (reste {remaining})</button></>}</div>
                    </div>;
                })}</div>}
            </section>

            {(error || success) && <p role={error ? "alert" : "status"} className={`mt-4 text-sm font-medium ${error ? "text-red-600" : "text-emerald-600"}`}>{error || success}</p>}

            {canEdit && <form
                onSubmit={handleSubmit}
                className="mt-6 rounded-2xl border border-slate-200 bg-white p-5"
            >
                <div className="mb-5">
                    <h2 className="font-semibold text-slate-800">Enregistrer une réception</h2>
                    <p className="mt-1 text-sm text-slate-500">
                        La quantité reçue est ajoutée au stock. Pour des marges fiables, renseignez le coût unitaire et les frais (saisissez 0 s’il n’y en a pas).
                    </p>
                </div>

                <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-5">
                    <div>
                        <label className="text-sm font-medium text-slate-700" htmlFor="purchase-product">
                            Produit
                        </label>
                        <select
                            id="purchase-product"
                            value={productId}
                            onChange={(event) => setProductId(event.target.value)}
                            className="mt-2 w-full rounded-xl border border-slate-200 px-4 py-2.5 text-sm outline-none focus:border-teal-500 focus:ring-2 focus:ring-teal-100"
                        >
                            <option value="">Sélectionner un produit</option>
                            {products.map((product) => (
                                <option key={product.id} value={product.id}>
                                    {product.name} — {product.stock} en stock
                                </option>
                            ))}
                        </select>
                    </div>

                    <div>
                        <label className="text-sm font-medium text-slate-700" htmlFor="purchase-quantity">
                            Quantité reçue
                        </label>
                        <input
                            id="purchase-quantity"
                            type="number"
                            min="1"
                            max="1000000"
                            step="1"
                            value={quantity}
                            onChange={(event) => setQuantity(event.target.value)}
                            className="mt-2 w-full rounded-xl border border-slate-200 px-4 py-2.5 text-sm outline-none focus:border-teal-500 focus:ring-2 focus:ring-teal-100"
                        />
                    </div>

                    <div>
                        <label className="text-sm font-medium text-slate-700" htmlFor="purchase-supplier">
                            Fournisseur (facultatif)
                        </label>
                        <input
                            id="purchase-supplier"
                            type="text"
                            maxLength={120}
                            placeholder="Ex : Fournisseur principal"
                            list="purchase-suppliers"
                            value={supplierName}
                            onChange={(event) => setSupplierName(event.target.value)}
                            className="mt-2 w-full rounded-xl border border-slate-200 px-4 py-2.5 text-sm outline-none focus:border-teal-500 focus:ring-2 focus:ring-teal-100"
                        />
                        <datalist id="purchase-suppliers">
                            {suppliers.map((supplier) => <option key={supplier.id} value={supplier.name} />)}
                        </datalist>
                    </div>

                    <div>
                        <label className="text-sm font-medium text-slate-700" htmlFor="purchase-unit-cost">
                            Coût d’achat par unité (FCFA)
                        </label>
                        <input
                            id="purchase-unit-cost"
                            type="number"
                            min="1"
                            max="1000000000000"
                            step="1"
                            value={unitCost}
                            onChange={(event) => setUnitCost(event.target.value)}
                            placeholder="Facultatif"
                            className="mt-2 w-full rounded-xl border border-slate-200 px-4 py-2.5 text-sm outline-none focus:border-teal-500 focus:ring-2 focus:ring-teal-100"
                        />
                    </div>

                    <div>
                        <label className="text-sm font-medium text-slate-700" htmlFor="purchase-service-cost">
                            Frais de service / transport (FCFA, 0 si aucun)
                        </label>
                        <input
                            id="purchase-service-cost"
                            type="number"
                            required
                            min="0"
                            max="1000000000000"
                            step="1"
                            value={serviceCost}
                            onChange={(event) => setServiceCost(event.target.value)}
                            placeholder="0"
                            className="mt-2 w-full rounded-xl border border-slate-200 px-4 py-2.5 text-sm outline-none focus:border-teal-500 focus:ring-2 focus:ring-teal-100"
                        />
                    </div>
                </div>
                <p className="mt-3 text-xs leading-5 text-slate-400">
                    Le coût unitaire et les frais ponctuels servent au calcul de marge; saisissez 0 si aucun frais. N’incluez pas ici un service mensuel déjà suivi dans Fournisseurs.
                </p>

                {selectedProduct && (
                    <p className="mt-4 text-sm text-slate-500">
                        Stock actuel : {selectedProduct.stock} unité{selectedProduct.stock > 1 ? "s" : ""}
                    </p>
                )}

                {(error || success) && (
                    <p className={`mt-4 text-sm font-medium ${error ? "text-red-600" : "text-emerald-600"}`}>
                        {error || success}
                    </p>
                )}

                <div className="mt-5 flex justify-end">
                    <button
                        type="submit"
                        className="rounded-xl bg-teal-600 px-4 py-2.5 text-sm font-semibold text-white transition hover:bg-teal-700"
                    >
                        Enregistrer la réception
                    </button>
                </div>
            </form>}

            <div className="mt-6 overflow-hidden rounded-2xl border border-slate-200 bg-white">
                <div className="flex flex-col gap-4 border-b border-slate-100 p-5 md:flex-row md:items-center md:justify-between">
                    <div>
                        <h2 className="font-semibold text-slate-800">Historique des achats</h2>
                        <p className="mt-1 text-sm text-slate-500">
                            Les réceptions sont conservées dans l’espace serveur.
                        </p>
                    </div>
                    <div className="flex items-center gap-3 rounded-xl border border-slate-200 px-4 py-2.5">
                        <Search size={16} className="text-slate-400" />
                        <input
                            type="text"
                            maxLength={100}
                            placeholder="Rechercher..."
                            value={search}
                            onChange={(event) => setSearch(event.target.value)}
                            className="w-full text-sm outline-none md:w-56"
                        />
                    </div>
                </div>

                <div className="overflow-x-auto">
                    <table className="w-full text-left text-sm">
                        <thead className="border-b border-slate-100 bg-slate-50">
                            <tr>
                                <th className="px-5 py-3 font-semibold text-slate-600">Date</th>
                                <th className="px-5 py-3 font-semibold text-slate-600">Produit</th>
                                <th className="px-5 py-3 font-semibold text-slate-600">Fournisseur</th>
                                <th className="px-5 py-3 font-semibold text-slate-600">Quantité</th>
                                <th className="px-5 py-3 font-semibold text-slate-600">Coût / unité</th>
                                <th className="px-5 py-3 font-semibold text-slate-600">Frais de service</th>
                            </tr>
                        </thead>
                        <tbody>
                            {filteredPurchases.length === 0 ? (
                                <tr>
                                    <td colSpan={6} className="px-5 py-10 text-center text-sm text-slate-500">
                                        Aucune réception enregistrée.
                                    </td>
                                </tr>
                            ) : (
                                filteredPurchases.map((purchase) => (
                                    <tr key={purchase.id} className="border-b border-slate-100">
                                        <td className="px-5 py-4 text-slate-500">
                                            {new Date(purchase.date).toLocaleDateString("fr-FR")}
                                        </td>
                                        <td className="px-5 py-4 font-medium text-slate-800">{purchase.productName}</td>
                                        <td className="px-5 py-4 text-slate-500">{purchase.supplierName}</td>
                                        <td className="px-5 py-4 font-semibold text-slate-800">{purchase.quantity}</td>
                                        <td className="px-5 py-4 text-slate-500">{purchase.unitCost === undefined ? "Non renseigné" : formatCurrency(purchase.unitCost)}</td>
                                        <td className="px-5 py-4 text-slate-500">{purchase.serviceCost ? formatCurrency(purchase.serviceCost) : "—"}</td>
                                    </tr>
                                ))
                            )}
                        </tbody>
                    </table>
                </div>
            </div>
        </div>
    );
}

export default Purchases;
