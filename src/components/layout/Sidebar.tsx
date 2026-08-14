import NavItem from "./NavItem";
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
            <nav className="mt-auto">
                <p className="mb-3 px-3 text-[11px] font-semibold uppercase tracking-wider text-slate-400">
                    Principal
                </p>

                <NavItem icon={LayoutDashboard} label="Tableau de bord" path="/dashboard"/>
                <NavItem icon={Package} label="Produits" path="/products" />
                <NavItem icon={Boxes} label="Inventaire" path="/inventory" />
                <NavItem icon={ShoppingCart} label="Ventes" path="/sales" />
                <NavItem icon={Truck} label="Achats" path="/purchases" />
                <NavItem icon={Users} label="Clients" path="/customers" />
                <NavItem icon={Building2} label="Fournisseurs" path="/suppliers" />
                <NavItem icon={BarChart3} label="Rapports" path="/reports" />
            </nav>

            <div className="px-4">
                <p className="mb-3 px-3 text-[11px] font-semibold uppercase tracking-wider text-slate-400">
                    Intelligence
                </p>

                <NavItem icon={Sparkles} label="JOKKO Intelligence" path="/ai" />
            </div>

            <div className="mt-auto">
                {/* PARAMETRES */}
                <div className="border-t border-slate-100 p-4">
                <NavItem icon={Settings} label="Paramètres" path="/settings" />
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