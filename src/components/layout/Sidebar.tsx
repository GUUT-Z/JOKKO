import NavItem from "./NavItem";
import { Link } from "react-router-dom";
import { useAppSettings } from "../../context/useAppSettings";
import {
    BarChart3,
    Sparkles,
    Boxes,
    Building2,
    LayoutDashboard,
    Package,
    Settings,
    ShoppingCart,
    Truck,
    Users,
} from "lucide-react";

interface SidebarProps {
    isOpen: boolean;
    onClose: () => void;
}

function Sidebar({ isOpen, onClose }: SidebarProps){
    const { settings } = useAppSettings();
    const initials = settings.profileName.trim().split(/\s+/).slice(0, 2).map((part) => part[0] ?? "").join("").toLocaleUpperCase("fr") || "J";
    return(
        <aside aria-label="Navigation principale" className={`fixed inset-y-0 left-0 z-50 flex w-[272px] flex-col overflow-y-auto border-r border-slate-200/80 bg-white text-slate-800 shadow-xl shadow-slate-900/5 transition-transform duration-300 md:translate-x-0 ${
            isOpen ? "translate-x-0" : "-translate-x-full"
        }`}>
            <div className="relative shrink-0 border-b border-slate-100 px-5 py-6">
                <div className="relative flex items-center justify-between">
                    <div className="flex items-center gap-3">
                        <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl bg-gradient-to-br from-teal-500 to-emerald-700 text-xl font-black leading-none text-white shadow-lg shadow-teal-900/15">
                            J
                        </div>
                        <div className="min-w-max">
                            <h1 className="whitespace-nowrap text-lg font-extrabold tracking-[0.08em] text-slate-900">JOKKO</h1>
                            <p className="mt-0.5 text-[10px] font-medium uppercase tracking-[0.16em] text-slate-400">
                                Gestion de stock
                            </p>
                        </div>
                    </div>
                    <button
                        type="button"
                        onClick={onClose}
                        className="rounded-lg p-2 text-slate-400 transition hover:bg-slate-100 hover:text-slate-800 md:hidden"
                        aria-label="Fermer la navigation"
                    >
                        ×
                    </button>
                </div>
            </div>

            <nav className="flex-1 px-3 py-6">
                <p className="mb-3 px-3 text-[10px] font-bold uppercase tracking-[0.2em] text-slate-400">
                    Espace de travail
                </p>

                <div className="space-y-1">
                    <NavItem icon={LayoutDashboard} label="Tableau de bord" path="/dashboard" variant="dark" onNavigate={onClose}/>
                    <NavItem icon={Package} label="Produits" path="/products" variant="dark" onNavigate={onClose}/>
                    <NavItem icon={Boxes} label="Inventaire" path="/inventory" variant="dark" onNavigate={onClose}/>
                    <NavItem icon={Sparkles} label="JOKKO Intelligence" path="/ai" variant="dark" onNavigate={onClose}/>
                </div>

                <p className="mb-3 mt-8 px-3 text-[10px] font-bold uppercase tracking-[0.2em] text-slate-400">
                    Opérations
                </p>

                <div className="space-y-1">
                    <NavItem icon={ShoppingCart} label="Ventes" path="/sales" variant="dark" onNavigate={onClose}/>
                    <NavItem icon={Truck} label="Achats" path="/purchases" variant="dark" onNavigate={onClose}/>
                    <NavItem icon={Users} label="Clients" path="/customers" variant="dark" onNavigate={onClose}/>
                    <NavItem icon={Building2} label="Fournisseurs" path="/suppliers" variant="dark" onNavigate={onClose}/>
                    <NavItem icon={BarChart3} label="Rapports" path="/reports" variant="dark" onNavigate={onClose}/>
                </div>
            </nav>

            <div className="border-t border-slate-100 p-4">
                <NavItem icon={Settings} label="Paramètres" path="/settings" variant="dark" onNavigate={onClose}/>

                <Link to="/settings" onClick={onClose} className="mt-4 flex items-center gap-3 rounded-2xl border border-slate-100 bg-slate-50/80 p-3 transition hover:border-teal-100 hover:bg-teal-50/60">
                    <div className="flex h-9 w-9 items-center justify-center rounded-full bg-white font-semibold text-teal-700 shadow-sm ring-1 ring-slate-200/70">
                        {initials}
                    </div>
                    <div className="min-w-0">
                        <p className="truncate text-sm font-semibold text-slate-800">{settings.profileName}</p>
                        <p className="truncate text-xs text-slate-400">Profil local · paramètres</p>
                    </div>
                </Link>
            </div>
        </aside>
    )
}

export default Sidebar
