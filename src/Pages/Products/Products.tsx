import { useEffect, useState } from "react";
import type { FormEvent } from "react";
import { useLocation } from "react-router-dom";
import { RotateCcw } from "lucide-react";
import { productSchema, type Product } from "../../data/products";
import { useProducts } from "../../context/useProducts";
import { useAuth } from "../../context/useAuth";
import { getStockStatus, getStockStatusStyle} from "../../utils/stock";
import { stockMovementSchema, type StockMovement } from "../../data/stockMovements";
import { readStoredArray, writeStoredArray, writeStoredCollections } from "../../utils/storage";

function normalizeSearch(value: string) {
    return value.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLocaleLowerCase("fr");
}

function getProductSearch(state: unknown) {
    if (!state || typeof state !== "object" || !("productSearch" in state)) {
        return "";
    }

    return typeof state.productSearch === "string" ? state.productSearch.slice(0, 100) : "";
}

function Products() {
    const location = useLocation();
    const {products, setProducts} = useProducts();
    const { canEdit } = useAuth();
    const [movements, setMovements] = useState<StockMovement[]>(() => readStoredArray("stockMovements", stockMovementSchema, []));
    useEffect(() => { writeStoredArray("stockMovements", stockMovementSchema, movements); }, [movements]);

    const [searchState, setSearchState] = useState(() => ({
        locationKey: location.key,
        value: getProductSearch(location.state),
    }));
    const search = searchState.locationKey === location.key
        ? searchState.value
        : getProductSearch(location.state);

    const [selectedCategory, setSelectedCategory] = useState("");

    const [selectedStatus, setSelectedStatus] = useState("");

    const categories = [
        ...new Set(products.map((product) => product.category)),
    ].sort((first, second) => first.localeCompare(second, "fr"));

    const [showForm, setShowForm] = useState(false);

    const hasActiveFilters = search !== "" || selectedCategory !== "" || selectedStatus !== "";

    const [editingProduct, setEditingProduct] =
        useState<Product | null>(null);

    const [name, setName] = useState("");
    const [category, setCategory] = useState("");
    const [stock, setStock] = useState("");
    const [price, setPrice] = useState("");
    const [error, setError] = useState("");

    function validateProductForm() {
        if (!name.trim() || !category.trim() || !stock.trim() || !price.trim()) {
            return "Veuillez remplir tous les champs.";
        }
        if (name.trim().length > 120 || category.trim().length > 60 || price.trim().length > 40) {
            return "Un champ dépasse la longueur maximale autorisée.";
        }
        const stockValue = Number(stock);
        if (!Number.isSafeInteger(stockValue) || stockValue < 0 || stockValue > 1_000_000_000) {
            return "Le stock doit être un nombre entier positif valide.";
        }
        return "";
    }

    const normalizedSearch = normalizeSearch(search.trim());
    const filteredProducts = products.filter((product) =>{
        const matchesSearch = normalizeSearch(product.name).includes(normalizedSearch) ||
                              normalizeSearch(product.category).includes(normalizedSearch);
        const matchesCategory = selectedCategory === "" || product.category === selectedCategory;
        const productStatus = getStockStatus(product.stock);
        const matchesStatus = selectedStatus === "" || productStatus === selectedStatus;
        
        return matchesSearch && matchesCategory && matchesStatus;
    });

    async function handleAddProduct() {
        if (products.length >= 10_000) {
            setError("La limite de produits enregistrés est atteinte.");
            return;
        }
        const validationError = validateProductForm();
        if (validationError) {
            setError(validationError);
            return;
        }

        const result = productSchema.safeParse({
            id: 1,
            name: name.trim(),
            category: category.trim(),
            stock: Number(stock),
            price: price.trim(),
        });
        if (!result.success) {
            setError("Les informations du produit ne sont pas valides.");
            return;
        }

        setError("");
        const nextId = products.reduce((maximum, product) => Math.max(maximum, product.id), 0) + 1;
        const newProduct = { ...result.data, id: nextId };
        const nextProducts = [...products, newProduct];
        const nextMovements = newProduct.stock > 0 ? [{ id: `M-${crypto.randomUUID()}`, productId: nextId, productName: newProduct.name, type: "adjustment" as const, delta: newProduct.stock, reason: "Stock initial du produit", date: new Date().toISOString() }, ...movements] : movements;
        if (!await writeStoredCollections({ products: nextProducts, stockMovements: nextMovements })) { setError("Le produit n’a pas pu être enregistré sur le serveur."); return; }
        setProducts(nextProducts); setMovements(nextMovements);

        setName("");
        setCategory("");
        setStock("");
        setPrice("");
        setShowForm(false);
    }

    async function handleEditProduct() {
        if (!editingProduct) return;
        const validationError = validateProductForm();
        if (validationError) {
            setError(validationError);
            return;
        }

        const result = productSchema.safeParse({
            id: editingProduct.id,
            name: name.trim(),
            category: category.trim(),
            stock: Number(stock),
            price: price.trim(),
        });
        if (!result.success) {
            setError("Les informations du produit ne sont pas valides.");
            return;
        }

        setError("");

        const nextProducts = products.map((product) => product.id === editingProduct.id ? result.data : product);
        const delta = result.data.stock - editingProduct.stock;
        const nextMovements = delta === 0 ? movements : [{ id: `M-${crypto.randomUUID()}`, productId: result.data.id, productName: result.data.name, type: "adjustment" as const, delta, reason: "Modification de la fiche produit", date: new Date().toISOString() }, ...movements];
        if (!await writeStoredCollections({ products: nextProducts, stockMovements: nextMovements })) { setError("Les modifications n’ont pas pu être enregistrées sur le serveur."); return; }
        setProducts(nextProducts); setMovements(nextMovements);

        setEditingProduct(null);
        setName("");
        setCategory("");
        setStock("");
        setPrice("");
        setShowForm(false);
    }

    async function handleDeleteProduct(id: number) {
        const confirmed = window.confirm(
            "Voulez-vous vraiment supprimer ce produit ?"
        );

        if (!confirmed) {
            return;
        }

        const deleted = products.find((product) => product.id === id);
        if (!deleted) return;
        const nextProducts = products.filter((product) => product.id !== id);
        const nextMovements = deleted.stock > 0 ? [{ id: `M-${crypto.randomUUID()}`, productId: deleted.id, productName: deleted.name, type: "adjustment" as const, delta: -deleted.stock, reason: "Produit supprimé du catalogue", date: new Date().toISOString() }, ...movements] : movements;
        if (!await writeStoredCollections({ products: nextProducts, stockMovements: nextMovements })) { setError("La suppression n’a pas pu être enregistrée sur le serveur."); return; }
        setProducts(nextProducts); setMovements(nextMovements);
    }

    function handleEditClick(product: Product) {
        setEditingProduct(product);

        setName(product.name);
        setCategory(product.category);
        setStock(String(product.stock));
        setPrice(product.price);

        setError("");
        setShowForm(true);
    }

    function handleCancelForm() {
        setShowForm(false);
        setEditingProduct(null);

        setName("");
        setCategory("");
        setStock("");
        setPrice("");
        setError("");
    }

    async function handleFormSubmit(event: FormEvent<HTMLFormElement>) {
        event.preventDefault();
        if (editingProduct) await handleEditProduct();
        else await handleAddProduct();
    }

    return (
        <div>

            {/* HEADER */}
            <div className="mb-8 flex items-center justify-between">
                <div>
                    <h1 className="text-2xl font-bold text-slate-800">
                        Produits
                    </h1>

                    <p className="mt-1 text-sm text-slate-500">
                        Gérez les produits disponibles dans votre stock.
                    </p>
                </div>

                {canEdit && <button
                    type="button"
                    onClick={() => {
                        setEditingProduct(null);
                        setName("");
                        setCategory("");
                        setStock("");
                        setPrice("");
                        setError("");
                        setShowForm(true);
                    }}
                    className="rounded-xl bg-teal-600 px-4 py-2.5 text-sm font-semibold text-white transition hover:bg-teal-700"
                >
                    + Ajouter un produit
                </button>}
            </div>

            {/* FORMULAIRE */}
            {canEdit && showForm && (
                <form onSubmit={handleFormSubmit} className="mb-6 rounded-2xl border border-slate-200 bg-white p-5">

                    <div className="mb-5">
                        <h2 className="font-semibold text-slate-800">
                            {editingProduct
                                ? "Modifier le produit"
                                : "Ajouter un produit"}
                        </h2>

                        <p className="mt-1 text-sm text-slate-500">
                            {editingProduct
                                ? "Modifiez les informations du produit."
                                : "Ajoutez un nouveau produit à votre stock."}
                        </p>
                    </div>

                    <div className="grid grid-cols-1 gap-4 md:grid-cols-2">

                        {/* NOM */}
                        <div>
                            <label className="text-sm font-medium text-slate-700">
                                Nom du produit
                            </label>

                            <input
                                type="text"
                                required
                                maxLength={120}
                                autoComplete="off"
                                placeholder="Ex : Riz parfumé"
                                value={name}
                                onChange={(e) => { setName(e.target.value); setError(""); }}
                                className="mt-2 w-full rounded-xl border border-slate-200 px-4 py-2.5 text-sm outline-none focus:border-teal-500 focus:ring-2 focus:ring-teal-100"
                            />
                        </div>

                        {/* CATEGORIE */}
                        <div>
                            <label className="text-sm font-medium text-slate-700">
                                Catégorie
                            </label>

                            <input
                                type="text"
                                required
                                maxLength={60}
                                autoComplete="off"
                                placeholder="Ex : Alimentaire"
                                value={category}
                                onChange={(e) => { setCategory(e.target.value); setError(""); }}
                                className="mt-2 w-full rounded-xl border border-slate-200 px-4 py-2.5 text-sm outline-none focus:border-teal-500 focus:ring-2 focus:ring-teal-100"
                            />
                        </div>

                        {/* STOCK */}
                        <div>
                            <label className="text-sm font-medium text-slate-700">
                                Stock initial
                            </label>

                            <input
                                type="number"
                                min="0"
                                max="1000000000"
                                step="1"
                                required
                                placeholder="Ex : 50"
                                value={stock}
                                onChange={(e) => { setStock(e.target.value); setError(""); }}
                                className="mt-2 w-full rounded-xl border border-slate-200 px-4 py-2.5 text-sm outline-none focus:border-teal-500 focus:ring-2 focus:ring-teal-100"
                            />
                        </div>

                        {/* PRIX */}
                        <div>
                            <label className="text-sm font-medium text-slate-700">
                                Prix
                            </label>

                            <input
                                type="text"
                                required
                                maxLength={40}
                                autoComplete="off"
                                placeholder="Ex : 15 000 FCFA"
                                value={price}
                                onChange={(e) => { setPrice(e.target.value); setError(""); }}
                                className="mt-2 w-full rounded-xl border border-slate-200 px-4 py-2.5 text-sm outline-none focus:border-teal-500 focus:ring-2 focus:ring-teal-100"
                            />
                        </div>
                    </div>

                    {/* ERREUR + BOUTONS */}
                    <div className="mt-5 flex items-center justify-between">

                        {error ? (
                            <p role="alert" className="text-sm font-medium text-red-600">
                                {error}
                            </p>
                        ) : (
                            <div />
                        )}

                        <div className="flex gap-3">
                            <button
                                type="button"
                                onClick={handleCancelForm}
                                className="rounded-xl border border-slate-200 px-4 py-2.5 text-sm font-semibold text-slate-600 hover:bg-slate-50"
                            >
                                Annuler
                            </button>

                            <button
                                type="submit"
                                className="rounded-xl bg-teal-600 px-4 py-2.5 text-sm font-semibold text-white hover:bg-teal-700"
                            >
                                {editingProduct
                                    ? "Enregistrer"
                                    : "Ajouter"}
                            </button>
                        </div>
                    </div>
                </form>
            )}

            {/* RECHERCHE */}
            <div className="mt-6 rounded-2xl border border-slate-200 bg-white p-5">
                <div className="flex flex-col gap-3 md:flex-row">
                    <input
                        type="search"
                        maxLength={100}
                        placeholder="Rechercher un produit..."
                        aria-label="Rechercher un produit par nom ou catégorie"
                        value={search}
                        onChange={(e) => setSearchState({
                            locationKey: location.key,
                            value: e.target.value.slice(0, 100),
                        })}
                        className="w-full rounded-xl border border-slate-200 px-4 py-2.5 text-sm outline-none transition focus:border-teal-500 focus:ring-2 focus:ring-teal-100"
                    />
                    <select
                        value={selectedCategory}
                        onChange={(e) => setSelectedCategory(e.target.value)}
                        aria-label="Filtrer par catégorie"
                        className="rounded-xl border border-slate-200 px-4 py-2.5 text-sm text-slate-700 outline-none focus:border-teal-500"
                    >
                        <option value="">Toutes les catégories</option>
                        {categories.map((category) => (
                            <option key={category} value={category}>
                                {category}
                            </option>
                        ))}
                    </select>
                    
                    <select
                    value={selectedStatus}
                    onChange={(e) => setSelectedStatus(e.target.value)}
                    aria-label="Filtrer par statut de stock"
                    className="rounded-xl border border-slate-200 px-4 py-2.5 text-sm text-slate-700 outline-none focus:border-teal-500"
                    >
                        <option value="">Tous les statuts</option>
                        <option value="En stock">En stock</option>
                        <option value="Stock faible">Stock faible</option>
                        <option value="Stock critique">Stock critique</option>
                        <option value="Rupture de stock">Rupture de stock</option>
                    </select>
                    {hasActiveFilters && (
                        <button type="button"
                        onClick={() => {
                            setSearchState({ locationKey: location.key, value: "" });
                            setSelectedCategory("");
                            setSelectedStatus("");
                        }}
                        className="flex items-center justify-center gap-2 whitespace-nowrap rounded-xl bg-slate-100 px-4 py-2.5 text-sm font-medium text-slate-600 transition hover:bg-slate-200 hover:text-slate-800"
                        >
                            <RotateCcw size={16} />
                            Réinitialiser
                        </button>
                    )}
                </div>
            </div>

            {/* LISTE DES PRODUITS */}
            <div className="mt-6 overflow-hidden rounded-2xl border border-slate-200 bg-white">

                <div className="border-b border-slate-100 p-5">
                    <div className="flex items-center justify-between">

                        <div>
                            <h2 className="font-semibold text-slate-800">
                                Liste des produits
                            </h2>

                            <p className="mt-1 text-sm text-slate-500">
                                Consultez et gérez vos produits.
                            </p>
                        </div>

                        <span className="rounded-full bg-slate-100 px-3 py-1 text-xs font-semibold text-slate-600">
                            {filteredProducts.length} produit
                            {filteredProducts.length > 1 ? "s" : ""}
                        </span>
                    </div>
                </div>

                <div className="overflow-x-auto">
                    <table className="w-full text-left text-sm">

                        <thead className="border-b border-slate-100 bg-slate-50">
                            <tr>
                                <th className="px-5 py-3 font-semibold text-slate-600">
                                    Produit
                                </th>

                                <th className="px-5 py-3 font-semibold text-slate-600">
                                    Catégorie
                                </th>

                                <th className="px-5 py-3 font-semibold text-slate-600">
                                    Stock
                                </th>

                                <th className="px-5 py-3 font-semibold text-slate-600">
                                    Prix
                                </th>

                                <th className="px-5 py-3 font-semibold text-slate-600">
                                    Statut
                                </th>

                                {canEdit && <th className="px-5 py-3 font-semibold text-slate-600">Actions</th>}
                            </tr>
                        </thead>

                        <tbody>
                            {filteredProducts.length === 0 ? (
                                <tr>
                                    <td
                                        colSpan={canEdit ? 6 : 5}
                                        className="px-5 py-10 text-center text-sm text-slate-500"
                                    >
                                        Aucun produit trouvé.
                                    </td>
                                </tr>
                            ) : (
                                filteredProducts.map((product) => (
                                    <tr
                                        key={product.id}
                                        className="border-b border-slate-100"
                                    >
                                        <td className="px-5 py-4 font-medium text-slate-800">
                                            {product.name}
                                        </td>

                                        <td className="px-5 py-4 text-slate-500">
                                            {product.category}
                                        </td>

                                        <td className="px-5 py-4 text-slate-700">
                                            {product.stock}
                                        </td>

                                        <td className="px-5 py-4 text-slate-700">
                                            {product.price}
                                        </td>

                                        {canEdit && <td className="px-5 py-4">
                                            <span
                                                className={`rounded-full px-3 py-1 text-xs font-semibold ${getStockStatusStyle(
                                                    product.stock
                                                )}`}
                                            >
                                                {getStockStatus(product.stock)}
                                            </span>
                                        </td>}

                                        <td className="px-5 py-4">
                                            <div className="flex items-center gap-3">

                                                <button
                                                    type="button"
                                                    aria-label={`Modifier ${product.name}`}
                                                    onClick={() =>
                                                        handleEditClick(product)
                                                    }
                                                    className="text-sm font-medium text-teal-600 hover:text-teal-700"
                                                >
                                                    Modifier
                                                </button>

                                                <button
                                                    type="button"
                                                    aria-label={`Supprimer ${product.name}`}
                                                    onClick={() =>
                                                        handleDeleteProduct(
                                                            product.id
                                                        )
                                                    }
                                                    className="text-sm font-medium text-red-600 hover:text-red-700"
                                                >
                                                    Supprimer
                                                </button>

                                            </div>
                                        </td>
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

export default Products;
