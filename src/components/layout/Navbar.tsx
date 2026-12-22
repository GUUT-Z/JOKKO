import { useEffect, useMemo, useRef, useState } from "react";
import { Bell, CircleHelp, LogOut, Menu, Search, Settings2, X } from "lucide-react";
import { Link, useLocation, useNavigate } from "react-router-dom";
import { useProducts } from "../../context/useProducts";
import { useAppSettings } from "../../context/useAppSettings";
import { useAuth } from "../../context/useAuth";

interface NavbarProps {
    onMenuClick: () => void;
}

const pages = [
    { title: "Tableau de bord", path: "/dashboard", keywords: "accueil activité" },
    { title: "Produits", path: "/products", keywords: "catalogue stock" },
    { title: "Inventaire", path: "/inventory", keywords: "quantités stock" },
    { title: "Ventes", path: "/sales", keywords: "transactions clients" },
    { title: "Achats", path: "/purchases", keywords: "réceptions fournisseurs" },
    { title: "Clients", path: "/customers", keywords: "contacts" },
    { title: "Fournisseurs", path: "/suppliers", keywords: "contacts achats" },
    { title: "Rapports", path: "/reports", keywords: "statistiques activité" },
    { title: "JOKKO Intelligence", path: "/ai", keywords: "conseils alertes tendances ventes" },
    { title: "Paramètres", path: "/settings", keywords: "compte profil configuration alertes" },
    { title: "Centre d’aide", path: "/help", keywords: "assistance aide support" },
];

function normalize(value: string) {
    return value.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLocaleLowerCase("fr");
}

function Navbar({ onMenuClick }: NavbarProps) {
    const location = useLocation();
    const navigate = useNavigate();
    const { products } = useProducts();
    const { settings } = useAppSettings();
    const { user, logout } = useAuth();
    const [panel, setPanel] = useState<"search" | "notifications" | "account" | null>(null);
    const [query, setQuery] = useState("");
    const [dismissedAlerts, setDismissedAlerts] = useState<Set<string>>(() => new Set());
    const headerRef = useRef<HTMLElement>(null);
    const searchRef = useRef<HTMLInputElement>(null);

    const pageTitle = pages.find((page) => page.path === location.pathname)?.title
        ?? (location.pathname === "/" ? "Tableau de bord" : "JOKKO");
    const initials = settings.profileName.trim().split(/\s+/).slice(0, 2).map((part) => part[0] ?? "").join("").toLocaleUpperCase("fr") || "J";

    const alertProducts = useMemo(() => {
        if (!settings.notificationsEnabled) return [];
        return products
            .filter((product) => product.stock <= settings.stockAlertThreshold)
            .sort((first, second) => first.stock - second.stock || first.name.localeCompare(second.name, "fr"))
            .slice(0, 30);
    }, [products, settings.notificationsEnabled, settings.stockAlertThreshold]);

    const visibleAlerts = alertProducts.filter((product) => !dismissedAlerts.has(`${product.id}:${product.stock}`));

    const searchResults = useMemo(() => {
        const normalizedQuery = normalize(query.trim().slice(0, 100));
        const matchingPages = pages
            .filter((page) => !normalizedQuery || normalize(`${page.title} ${page.keywords}`).includes(normalizedQuery))
            .slice(0, normalizedQuery ? 5 : 4)
            .map((page) => ({ title: page.title, detail: "Ouvrir cette section", path: page.path, productSearch: undefined as string | undefined }));
        const matchingProducts = normalizedQuery
            ? products
                .filter((product) => normalize(`${product.name} ${product.category}`).includes(normalizedQuery))
                .slice(0, 5)
                .map((product) => ({ title: product.name, detail: `${product.category} · stock ${product.stock}`, path: "/products", productSearch: product.name }))
            : [];
        return [...matchingProducts, ...matchingPages].slice(0, 8);
    }, [products, query]);

    useEffect(() => {
        if (panel === "search") searchRef.current?.focus();
    }, [panel]);

    useEffect(() => {
        function handleKeyDown(event: KeyboardEvent) {
            if ((event.ctrlKey || event.metaKey) && event.key.toLocaleLowerCase() === "k") {
                event.preventDefault();
                setPanel("search");
            } else if (event.key === "Escape") {
                setPanel(null);
            }
        }
        function handleOutsideClick(event: PointerEvent) {
            if (event.target instanceof Node && !headerRef.current?.contains(event.target)) setPanel(null);
        }
        document.addEventListener("keydown", handleKeyDown);
        document.addEventListener("pointerdown", handleOutsideClick);
        return () => {
            document.removeEventListener("keydown", handleKeyDown);
            document.removeEventListener("pointerdown", handleOutsideClick);
        };
    }, []);

    function goTo(path: string, productSearch?: string) {
        setPanel(null);
        setQuery("");
        navigate(path, { state: productSearch ? { productSearch: productSearch.slice(0, 100) } : null });
    }

    return (
        <header ref={headerRef} className="sticky top-0 z-30 flex h-[72px] items-center justify-between border-b border-slate-200/70 bg-[#f5f7f8]/90 px-4 backdrop-blur-xl md:px-6 lg:px-8">
            <div className="flex min-w-0 items-center gap-3">
                <button type="button" onClick={onMenuClick} className="rounded-xl p-2.5 text-slate-500 transition hover:bg-white hover:text-slate-800 md:hidden" aria-label="Ouvrir la navigation">
                    <Menu size={21} />
                </button>
                <Link to="/dashboard" aria-label="JOKKO — Tableau de bord" className="flex min-w-max shrink-0 items-center gap-2 whitespace-nowrap md:hidden">
                    <span className="flex h-8 w-8 items-center justify-center rounded-xl bg-gradient-to-br from-teal-500 to-emerald-700 text-sm font-black text-white shadow-sm">
                        J
                    </span>
                    <span className="whitespace-nowrap text-sm font-extrabold tracking-[0.08em] text-slate-900">JOKKO</span>
                </Link>
                <div className="hidden min-w-0 md:block">
                    <p className="hidden text-[10px] font-semibold uppercase tracking-[0.18em] text-slate-400 md:block">{settings.organizationName}</p>
                    <p className="truncate text-sm font-semibold text-slate-800 md:mt-0.5 md:text-base">{pageTitle}</p>
                </div>
            </div>

            <div className="hidden w-72 items-center gap-3 rounded-xl border border-slate-200/80 bg-white/80 px-4 py-2.5 shadow-sm shadow-slate-900/[0.02] lg:flex xl:w-96">
                <Search size={16} className="shrink-0 text-slate-400" aria-hidden="true" />
                <input ref={panel === "search" ? searchRef : undefined} type="search" maxLength={100} value={query} onChange={(event) => setQuery(event.target.value)} onFocus={() => setPanel("search")} placeholder="Rechercher un produit ou une section..." className="w-full bg-transparent text-sm text-slate-700 outline-none placeholder:text-slate-400" aria-label="Rechercher un produit ou une section" aria-expanded={panel === "search"} aria-controls="global-search-results" />
                <kbd className="hidden whitespace-nowrap rounded border border-slate-200 px-1.5 py-0.5 text-[10px] text-slate-400 xl:inline">Ctrl K</kbd>
            </div>

            <div className="flex items-center gap-1.5 sm:gap-2">
                <button type="button" onClick={() => setPanel(panel === "search" ? null : "search")} className="rounded-xl p-2.5 text-slate-500 transition hover:bg-white hover:text-slate-700 lg:hidden" aria-label="Ouvrir la recherche" aria-expanded={panel === "search"}>
                    <Search size={19} />
                </button>
                <button type="button" onClick={() => setPanel(panel === "notifications" ? null : "notifications")} className="relative rounded-xl p-2.5 text-slate-500 transition hover:bg-white hover:text-slate-700" aria-label={`Notifications${visibleAlerts.length ? `, ${visibleAlerts.length} alertes de stock` : ""}`} aria-expanded={panel === "notifications"} aria-controls="notification-panel">
                    <Bell size={20} />
                    {visibleAlerts.length > 0 && <span className="absolute right-1.5 top-1.5 flex h-4 min-w-4 items-center justify-center rounded-full bg-red-600 px-1 text-[9px] font-bold text-white" aria-hidden="true">{visibleAlerts.length > 9 ? "9+" : visibleAlerts.length}</span>}
                </button>
                <button type="button" onClick={() => goTo("/help")} className="rounded-xl p-2.5 text-slate-500 transition hover:bg-white hover:text-slate-700" aria-label="Ouvrir le centre d’aide">
                    <CircleHelp size={20} />
                </button>

                <button type="button" onClick={() => setPanel(panel === "account" ? null : "account")} className="ml-1 flex items-center gap-2 border-l border-slate-200 pl-3 sm:ml-2 sm:gap-3 sm:pl-4" aria-label={`Profil de ${settings.profileName}`} aria-expanded={panel === "account"}>
                    <span className="flex h-9 w-9 items-center justify-center rounded-full border border-teal-100 bg-white text-sm font-semibold text-teal-700 shadow-sm">{initials}</span>
                    <span className="hidden text-left sm:block">
                        <span className="block max-w-32 truncate text-sm font-semibold text-slate-800">{user?.name ?? settings.profileName}</span>
                        <span className="block text-xs capitalize text-slate-400">{user?.role ?? "Compte"}</span>
                    </span>
                </button>
            </div>

            {panel === "search" && <section id="global-search-results" className="absolute right-4 top-[64px] z-50 w-[min(92vw,28rem)] overflow-hidden rounded-2xl border border-slate-200 bg-white p-3 shadow-xl shadow-slate-900/10" aria-label="Résultats de recherche">
                <div className="mb-2 flex items-center gap-2 rounded-xl border border-slate-200 px-3 py-2 lg:hidden">
                    <Search size={16} className="text-slate-400" />
                    <input ref={searchRef} type="search" maxLength={100} value={query} onChange={(event) => setQuery(event.target.value)} placeholder="Nom, catégorie ou section" className="w-full bg-transparent text-sm outline-none" aria-label="Rechercher dans JOKKO" />
                    <button type="button" onClick={() => { setQuery(""); searchRef.current?.focus(); }} aria-label="Effacer la recherche" className="rounded p-1 text-slate-400 hover:bg-slate-100"><X size={15} /></button>
                </div>
                <p className="px-2 py-1 text-[10px] font-bold uppercase tracking-[0.16em] text-slate-400">{query.trim() ? "Résultats" : "Accès rapide"}</p>
                <div className="max-h-80 overflow-y-auto" role="list">
                    {searchResults.map((result, index) => <button key={`${result.path}-${result.title}-${index}`} type="button" role="listitem" onClick={() => goTo(result.path, result.productSearch)} className="flex w-full items-center justify-between gap-3 rounded-xl px-3 py-2.5 text-left transition hover:bg-teal-50 focus-visible:bg-teal-50 focus-visible:outline-none">
                        <span className="min-w-0"><span className="block truncate text-sm font-semibold text-slate-800">{result.title}</span><span className="mt-0.5 block truncate text-xs text-slate-500">{result.detail}</span></span>
                        <span className="shrink-0 text-xs text-slate-400">Ouvrir</span>
                    </button>)}
                    {searchResults.length === 0 && <p className="px-3 py-6 text-center text-sm text-slate-500">Aucun résultat. Essayez un autre terme.</p>}
                </div>
                <p className="mt-2 border-t border-slate-100 px-2 pt-2 text-[11px] text-slate-400">Échap pour fermer · Ctrl+K pour ouvrir</p>
            </section>}

            {panel === "notifications" && <section id="notification-panel" className="absolute right-4 top-[64px] z-50 w-[min(92vw,24rem)] overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-xl shadow-slate-900/10" aria-label="Notifications de stock">
                <div className="flex items-center justify-between border-b border-slate-100 px-4 py-3">
                    <div><h2 className="text-sm font-semibold text-slate-900">Notifications</h2><p className="mt-0.5 text-xs text-slate-500">{visibleAlerts.length} alerte{visibleAlerts.length === 1 ? "" : "s"} de stock</p></div>
                    {visibleAlerts.length > 0 && <button type="button" onClick={() => setDismissedAlerts(new Set([...dismissedAlerts, ...visibleAlerts.map((product) => `${product.id}:${product.stock}`)]))} className="text-xs font-medium text-teal-700 hover:text-teal-900">Tout marquer comme lu</button>}
                </div>
                {!settings.notificationsEnabled ? <p className="px-5 py-7 text-center text-sm text-slate-500">Les alertes sont désactivées dans les paramètres.</p> : visibleAlerts.length === 0 ? <p className="px-5 py-7 text-center text-sm text-slate-500">Aucune nouvelle alerte. Votre stock est à jour.</p> : <div className="max-h-80 overflow-y-auto">
                    {visibleAlerts.map((product) => <button key={product.id} type="button" onClick={() => goTo("/products", product.name)} className="flex w-full items-start gap-3 border-b border-slate-100 px-4 py-3 text-left transition last:border-0 hover:bg-slate-50">
                        <span className={`mt-1 h-2.5 w-2.5 shrink-0 rounded-full ${product.stock === 0 ? "bg-red-700" : product.stock <= 5 ? "bg-red-500" : "bg-amber-500"}`} />
                        <span className="min-w-0"><span className="block truncate text-sm font-semibold text-slate-800">{product.name}</span><span className="mt-1 block text-xs text-slate-500">{product.stock === 0 ? "Rupture de stock" : product.stock <= 5 ? "Stock critique" : "Stock faible"} · {product.stock} en stock</span></span>
                    </button>)}
                </div>}
                <div className="border-t border-slate-100 p-3"><button type="button" onClick={() => goTo("/settings")} className="inline-flex items-center gap-2 text-xs font-medium text-slate-500 hover:text-teal-700"><Settings2 size={14} /> Régler le seuil d’alerte</button></div>
            </section>}

            {panel === "account" && <section className="absolute right-4 top-[64px] z-50 w-[min(92vw,18rem)] rounded-2xl border border-slate-200 bg-white p-4 shadow-xl shadow-slate-900/10" aria-label="Compte">
                <p className="truncate text-sm font-semibold text-slate-900">{user?.name ?? settings.profileName}</p>
                <p className="mt-1 truncate text-xs text-slate-500">{user?.email ?? settings.email}</p>
                <p className="mt-3 rounded-lg bg-teal-50 px-3 py-2 text-xs leading-5 text-teal-800">Espace {user?.workspaceName ?? settings.organizationName} · rôle {user?.role ?? "membre"}</p>
                <button type="button" onClick={() => goTo("/settings")} className="mt-3 flex w-full items-center gap-2 rounded-xl px-3 py-2 text-left text-sm font-medium text-slate-700 hover:bg-slate-50"><Settings2 size={16} /> Paramètres du compte</button>
                <button type="button" onClick={() => void logout()} className="mt-1 flex w-full items-center gap-2 rounded-xl px-3 py-2 text-left text-sm font-medium text-red-700 hover:bg-red-50"><LogOut size={16} /> Se déconnecter</button>
            </section>}
        </header>
    );
}

export default Navbar;
