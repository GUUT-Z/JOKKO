import { useState } from "react";
import { RotateCcw } from "lucide-react";
import type { Product } from "../../data/products";
import { useProducts } from "../../context/ProductContext";
import { getStockStatus, getStockStatusStyle} from "../../utils/stock";

function Products() {
    const {products, setProducts} = useProducts();

    const [search, setSearch] = useState("");

    const [selectedCategory, setSelectedCategory] = useState("Toutes");

    const [selectedStatus, setSelectedStatus] = useState("Tous");

    const categories = [
        "Toutes", 
        ...new Set(products.map((product) => product.category)),
    ];

    const [showForm, setShowForm] = useState(false);

    const hasActiveFilters = search !== "" || selectedCategory !== "Toutes" || selectedStatus !== "Tous";

    const [editingProduct, setEditingProduct] =
        useState<Product | null>(null);

    const [name, setName] = useState("");
    const [category, setCategory] = useState("");
    const [stock, setStock] = useState("");
    const [price, setPrice] = useState("");
    const [error, setError] = useState("");

    const filteredProducts = products.filter((product) =>{
        const matchesSearch = product.name.toLowerCase().includes(search.toLowerCase()) ||
                              product.category.toLowerCase().includes(search.toLowerCase());
        const matchesCategory = selectedCategory === "Toutes" || product.category === selectedCategory;
        const productStatus = getStockStatus(product.stock);
        const matchesStatus = selectedStatus === "Tous" || productStatus === selectedStatus;
        
        return matchesSearch && matchesCategory && matchesStatus;
    });

    function handleAddProduct() {
        if (
            !name.trim() ||
            !category.trim() ||
            !stock ||
            !price.trim()
        ) {
            setError("Veuillez remplir tous les champs.");
            return;
        }

        setError("");

        const newProduct: Product = {
            id: products.length > 0 ? Math.max(...products.map((product) => product.id)) + 1 : 1,
            name: name.trim(),
            category: category.trim(),
            stock: Number(stock),
            price: price.trim(),
        };

        setProducts([...products, newProduct]);

        setName("");
        setCategory("");
        setStock("");
        setPrice("");
        setShowForm(false);
    }

    function handleEditProduct() {
        if (
            !editingProduct ||
            !name.trim() ||
            !category.trim() ||
            !stock ||
            !price.trim()
        ) {
            setError("Veuillez remplir tous les champs.");
            return;
        }

        setError("");

        const updatedProducts = products.map((product) =>
            product.id === editingProduct.id
                ? {
                      ...product,
                      name: name.trim(),
                      category: category.trim(),
                      stock: Number(stock),
                      price: price.trim(),
                      status: getStockStatus(Number(stock)),
                  }
                : product
        );

        setProducts(updatedProducts);

        setEditingProduct(null);
        setName("");
        setCategory("");
        setStock("");
        setPrice("");
        setShowForm(false);
    }

    function handleDeleteProduct(id: number) {
        const confirmed = window.confirm(
            "Voulez-vous vraiment supprimer ce produit ?"
        );

        if (!confirmed) {
            return;
        }

        setProducts(
            products.filter((product) => product.id !== id)
        );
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

                <button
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
                </button>
            </div>

            {/* FORMULAIRE */}
            {showForm && (
                <div className="mb-6 rounded-2xl border border-slate-200 bg-white p-5">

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
                                placeholder="Ex : Riz parfumé"
                                value={name}
                                onChange={(e) => setName(e.target.value)}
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
                                placeholder="Ex : Alimentaire"
                                value={category}
                                onChange={(e) =>
                                    setCategory(e.target.value)
                                }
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
                                placeholder="Ex : 50"
                                value={stock}
                                onChange={(e) =>
                                    setStock(e.target.value)
                                }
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
                                placeholder="Ex : 15 000 FCFA"
                                value={price}
                                onChange={(e) =>
                                    setPrice(e.target.value)
                                }
                                className="mt-2 w-full rounded-xl border border-slate-200 px-4 py-2.5 text-sm outline-none focus:border-teal-500 focus:ring-2 focus:ring-teal-100"
                            />
                        </div>
                    </div>

                    {/* ERREUR + BOUTONS */}
                    <div className="mt-5 flex items-center justify-between">

                        {error ? (
                            <p className="text-sm font-medium text-red-600">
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
                                type="button"
                                onClick={
                                    editingProduct
                                        ? handleEditProduct
                                        : handleAddProduct
                                }
                                className="rounded-xl bg-teal-600 px-4 py-2.5 text-sm font-semibold text-white hover:bg-teal-700"
                            >
                                {editingProduct
                                    ? "Enregistrer"
                                    : "Ajouter"}
                            </button>
                        </div>
                    </div>
                </div>
            )}

            {/* RECHERCHE */}
            <div className="mt-6 rounded-2xl border border-slate-200 bg-white p-5">
                <div className="flex flex-col gap-3 md:flex-row">
                    <input
                        type="text"
                        placeholder="Rechercher un produit..."
                        value={search}
                        onChange={(e) => setSearch(e.target.value)}
                        className="w-full rounded-xl border border-slate-200 px-4 py-2.5 text-sm outline-none transition focus:border-teal-500 focus:ring-2 focus:ring-teal-100"
                    />
                    <select
                        value={selectedCategory}
                        onChange={(e) => setSelectedCategory(e.target.value)}
                        className="rounded-xl border border-slate-200 px-4 py-2.5 text-sm text-slate-700 outline-none focus:border-teal-500"
                    >
                        {categories.map((category) => (
                            <option key={category} value={category}>
                                {category}
                            </option>
                        ))}
                    </select>
                    
                    <select
                    value={selectedStatus}
                    onChange={(e) => setSelectedStatus(e.target.value)}
                    className="rounded-xl border border-slate-200 px-4 py-2.5 text-sm text-slate-700 outline-none focus:border-teal-500"
                    >
                        <option value="Tous">Tous les statuts</option>
                        <option value="En stock">En stock</option>
                        <option value="Stock faible">Stock faible</option>
                        <option value="Stock critique">Stock critique</option>
                        <option value="Rupture de stock">Rupture de stock</option>
                    </select>
                    {hasActiveFilters && (
                        <button type="button"
                        onClick={() => {
                            setSearch("");
                            setSelectedCategory("Toutes");
                            setSelectedStatus("Tous");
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

                                <th className="px-5 py-3 font-semibold text-slate-600">
                                    Actions
                                </th>
                            </tr>
                        </thead>

                        <tbody>
                            {filteredProducts.length === 0 ? (
                                <tr>
                                    <td
                                        colSpan={6}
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

                                        <td className="px-5 py-4">
                                            <span
                                                className={`rounded-full px-3 py-1 text-xs font-semibold ${getStockStatusStyle(
                                                    product.stock
                                                )}`}
                                            >
                                                {getStockStatus(product.stock)}
                                            </span>
                                        </td>

                                        <td className="px-5 py-4">
                                            <div className="flex items-center gap-3">

                                                <button
                                                    type="button"
                                                    onClick={() =>
                                                        handleEditClick(product)
                                                    }
                                                    className="text-sm font-medium text-teal-600 hover:text-teal-700"
                                                >
                                                    Modifier
                                                </button>

                                                <button
                                                    type="button"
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