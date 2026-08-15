import { CircleDollarSign,
        ShoppingCart,
        Package,
        AlertTriangle,
 } from "lucide-react";

import StatCard  from "../../Dashboard/StatCard";
import QuickAction from "../../Dashboard/QuickAction";

function Dashboard() {
    return(
        <div>
            {/* HEADER */}
            <div className="mb-8 flex items-center justify-between">
                <div>
                <h1 className="text-2xl font-bold text-slate-800">
                    Tableau de bord
                </h1>
                <p className="mt-1 text-sm text-slate-500">
                    Voici un aperçu de votre activité aujourd'hui.
                </p>
                </div>

                <button type="button" 
                className="rounded-xl bg-teal-600 px-4 py-2.5 text-sm font-semibold text-white transition hover:bg-teal-700">
                    + Nouvelle vente
                </button>
            </div>

            {/* STATISTIQUES */}
            <div className="grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-4">
                {/* CA */}
            <div className="rounded-2xl border border-slate-200 bg-white p-5">

            {/* TITRE + ICÔNE */}
                <StatCard
                title="Chiffre d'affaires"
                value="1 250 000 FCFA"
                icon={CircleDollarSign}
                iconBg="bg-teal-50"
                iconColor="text-teal-600"
                trend="+12,5%"
                description="vs mois dernier"
                />

            </div>

                {/* VENTES */}
                <div className="rounded-2xl border border-slate-200 bg-white p-5">
                    <StatCard
                        title="Ventes"
                        value="248"
                        icon={ShoppingCart}
                        iconBg="bg-blue-50"
                        iconColor="text-blue-600"
                        trend="+8,2%"
                        description="vs mois dernier"
                    />
                </div>

                {/* PRODUITS */}
                <div className="rounded-2xl border border-slate-200 bg-white p-5">
                    <StatCard
                    title="Produits en stock"
                    value="1542"
                    icon={Package}
                    iconBg="bg-purple-50"
                    iconColor="text-purple-600"
                    trend="32 catégories"
                    />
                </div>

                {/* ALERTES */}
                <div className="rounded-2xl border border-slate-200 bg-white p-5">
                    <StatCard
                        title="Alertes stock"
                        value="7"
                        icon={AlertTriangle}
                        iconBg="bg-amber-50"
                        iconColor="text-amber-600"
                        trend="Attention"
                        description="requise"
                    />
                </div>
            </div>

            {/* ACTIONS RAPIDES */}
            <div className="mt-6 rounded-2xl border border-slate-200 bg-white p-5">
                <div className="mb-5">
                    <h2 className="font-semibold text-slate-800">
                        Actions rapides
                    </h2>

                    <p className="mt-1 text-sm text-slate-500">
                        Accédez rapidement aux opérations principales.
                    </p>
                </div>

                <div className="grid grid-cols-2 gap-3 md:grid-cols-4">
                        <QuickAction
                        title="nouvelle vente"
                        description="Enregistrer une nouvelle vente"
                        icon={ShoppingCart}
                        />

                        <QuickAction
                            title="Ajouter un produit"
                            description="Ajouter un produit au stock"
                            icon={Package}
                        />

                        <QuickAction
                            title="Réception de marchandises"
                            description="Enregistrer une réception"
                            icon={Package}
                        />
                      
                        <QuickAction
                            title="Nouvel achat"
                            description="Créer une nouvelle commande"
                            icon={ShoppingCart}
                        />                
                </div>
            </div>

            <div className="mt-6 grid grid-cols-1 gap-6 xl:grid-cols-2">
                {/* ACTIVITÉS RÉCENTES */}
                <div className="rounded-2xl border border-slate-200 bg-white">
                    <div className="border-b border-slate-100 p-5">
                        <h2 className="font-semibold text-slate-800">
                            Activités récentes
                        </h2>

                        <p className="mt-1 text-sm text-slate-500">
                            Les dernières opérations effectuées.
                        </p>
                    </div>

                    <div className="divide-y divide-slate-100">
                        <div className="flex items-center justify-between p-5">
                            <div>
                                <p className="text-sm font-medium text-slate-800">
                                    Vente #JJK-1024
                                </p>

                                <p className="mt-1 text-xs text-slate-400">
                                    Il y'a 10 minutes
                                </p>
                            </div>

                            <p className="text-sm font-semibold text-emerald-600">
                                +125 000 FCFA
                            </p>
                        </div>

                        <div className="flex items-center justify-between p-5">
                            <div>
                                <p className="text-sm font-medium text-slate-800">
                                    Réception de marchandises
                                </p>

                                <p className="mt-1 text-xs text-slate-400">
                                    Il y'a 35 minutes
                                </p>
                            </div>
                            <p className="text-sm font-semibold text-slate-700">
                                +85 produits
                            </p>
                        </div>

                        <div className="flex items-center justify-between p-5">
                            <div>
                                <p className="text-sm font-medium text-slate-800">
                                    Nouveau client
                                </p>

                                <p className="mt-1 text-xs text-slate-400">
                                    Il y'a 1 heure
                                </p>
                            </div>

                            <p className="text-sm font-semibold text-slate-700">
                                Ibrahima Ndiaye
                            </p>
                        </div>
                    </div>
                </div>

                {/* ALERTES */}
                <div className="rounded-2xl border border-slate-200 bg-white">
                    <div className="border-b border-slate-100 p-5">
                        <h2 className="font-semibold text-slate-800">
                            Alertes
                        </h2>

                        <p className="mt-1 text-sm text-slate-500">
                            Les éléments nécessitant votre attention.
                        </p>
                    </div>

                    <div className="space-y-3 p-5">
                        <div className="rounded-xl bg-amber-50 p-4">
                            <p className="text-sm font-semibold text-amber-800">
                                Stock faible
                            </p>

                            <p className="mt-1 text-xs text-amber-700">
                                Riz parfumé - seulement 8 unités restantes.
                            </p>
                        </div>

                        <div className="rounded-xl bg-red-50 p-4">
                            <p className="text-sm font-semibold text-red-800">
                                Stock critique
                            </p>

                            <p className="mt-1 text-xs text-red-700">
                                Huile végétale - seulement 3 unités restantes.
                            </p>
                        </div>

                        <div className="">
                            <p className="text-sm font-semibold text-slate-700">
                                Inventaire
                            </p>

                            <p className="mt-1 text-xs text-slate-500">
                                12 produits doivent être vérifiés.
                            </p>
                        </div>
                    </div>
                </div>
            </div>
        </div>
    );
}
export default Dashboard;