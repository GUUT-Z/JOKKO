import { 
    LayoutDashboard,
    Package, 
    Boxes,
    ShoppingCart,
    Truck,
    Users,
    Building2,
    BarChart3,
    Sparkles,
    Settings,
     } from "lucide-react";
function Sidebar(){
    return(
        <aside className="fixed left-0 top-0 flex h-screen w-64 flex-col border-r border-slate-200 bg-white md:flex">
            {/* LOGO */}
            <div className="flex h-20 items-center border-b border-slate-200 px-6">
                <div className="flex items-center gap-3">
                    <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-teal-600 text-lg font-bold text-white">
                        J
                    </div>
                    <h1 className="text-xl font-bold text-gray-800">
                        JOKKO
                    </h1>
                </div>
            </div>

            {/* NAVIGATION */}
            <nav className="flex-1 px-4 py-6">
                <p className="mb-3 px-3 text-[11px] font-semibold uppercase tracking-wider text-slate-400">
                    Principal
                </p>

                <a href="/dashboard" 
                className="flex items-center gap-3 rounded-xl px-3 py-3 text-sm font-medium text-slate-600 transition hover:bg-slate-100 hover:text-slate-900"
                >
                    <LayoutDashboard size={19} />
                    <span>Tableau de bord</span>
                </a>

                <a href="/products" 
                className="flex items-center gap-3 rounded-xl px-3 py-3 text-sm font-medium text-slate-600 transition hover:bg-slate-100 hover:text-slate-900"
                >
                    <Package size={19} />
                    <span>Produits</span>
                </a>

                <a href="/inventory"
                className="flex items-center gap-3 rounded-xl px-3 py-3 text-sm font-medium text-slate-600 transition hover:bg-slate-100 hover:text-slate-900"
                >
                    <Boxes size={19} />
                    <span>Inventaire</span>
                </a> 

                <a href="/sales"
                className="flex items-center gap-3 rounded-xl px-3 py-3 text-sm font-medium text-slate-600 transition hover:bg-slate-100 hover:text-slate-900"
                >
                    <ShoppingCart size={19} />
                    <span>Ventes</span>
                </a>

                <a href="/purchases" 
                className="flex items-center gap-3 rounded-xl px-3 py-3 text-sm font-medium text-slate-600 transition hover:bg-slate-100 hover:text-slate-900"
                >
                    <Truck size={19} />
                    <span>Achats</span>
                </a>

                <a href="/customers" 
                className="flex items-center gap-3 rounded-xl px-3 py-3 text-sm font-medium text-slate-600 transition hover:bg-slate-100 hover:text-slate-900"
                >
                    <Users size={19} />
                    <span>Clients</span>
                </a>

                <a href="/suppliers"
                className="flex items-center gap-3 rounded-xl px-3 py-3 text-sm font-medium text-slate-600 transition hover:bg-slate-100 hover:text-slate-900"
                >
                    <Building2 size={19} />
                    <span>Fournisseurs</span>
                </a>

                <a href="/reports" 
                className="flex items-center gap-3 rounded-xl px-3 py-3 text-sm font-medium text-slate-600 transition hover:bg-slate-100 hover:text-slate-900"
                >
                    <BarChart3 size={19} />
                    <span>Rapports</span>
                </a>
            </nav>

            <div className="px-4">
                <p className="mb-3 px-3 text-[11px] font-semibold uppercase tracking-wider text-slate-400">
                    Intelligence
                </p>

                <a href="/ai" 
                className="flex items-center gap-3 rounded-xl px-3 py-3 text-sm font-medium text-slate-600 transition hover:bg-slate-100 hover:text-slate-900"
                >
                    <Sparkles size={19} />
                    <span>JOKKO Intelligence</span>
                </a>
            </div>

            <div className="mt-auto">
                {/* PARAMETRES */}
                <div className="border-t border-slate-100 p-4">
                <a href="/settings" 
                className="flex items-center gap-3 rounded-xl px-3 py-3 text-sm font-medium text-slate-600 transition hover:bg-slate-100 hover:text-slate-900"
                >
                    <Settings size={19} />
                    <span>Paramètres</span>
                </a>
                </div>

                {/* PROFIL */}
                <div className="border-t border-slate-100 p-4">
                    <div className="flex items-center gap-3 rounded-xl bg-slate-50 p-3">
                        <div className="flex h-9 w-9 items-center justify-center rounded-full bg-teal-100 font-semibold text-teal-700">
                            A
                        </div>

                        <div>
                            <p className="text-sm font-semibold text-slate-800">
                                Administrateur
                            </p>

                            <p className="text-xs text-slate-400">
                                Administrateur
                            </p>
                        </div>

                        <button type ="button"
                        className="ml-auto text-slate-400 hover:text-slate-700">
                            ⋮
                        </button>
                    </div>
                </div>
            </div>

            


        </aside>
    )
}

export default Sidebar