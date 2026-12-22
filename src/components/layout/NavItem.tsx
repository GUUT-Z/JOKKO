import type { LucideIcon } from "lucide-react";
import { NavLink, useLocation } from "react-router-dom";
interface NavItemProps{
    icon: LucideIcon;
    label: string;
    path: string;
    variant?: "light" | "dark";
    badge?: string;
    onNavigate?: () => void;
}

function NavItem({
    icon: Icon,
    label,
    path,
    variant = "light",
    badge,
    onNavigate,
}: NavItemProps){
    const location = useLocation();

    return(
        <NavLink
        to={path}
        onClick={onNavigate}
        className={({isActive}) => `flex items-center gap-3 rounded-xl px-3 py-3 text-sm font-medium transition ${
            variant === "dark"
                ? isActive || (path === "/dashboard" && location.pathname === "/")
                    ? "bg-teal-50 text-teal-800 ring-1 ring-inset ring-teal-100"
                    : "text-slate-500 hover:bg-slate-50 hover:text-slate-900"
                : isActive
                    ? "bg-slate-50 text-slate-700"
                    : "text-slate-600 hover:bg-slate-100 hover:text-slate-900"
        }`}
        >
            <span className={`flex h-8 w-8 items-center justify-center rounded-lg transition ${
                variant === "dark" ? "bg-white text-slate-500" : "text-current"
            }`}>
                <Icon size={18} />
            </span>
            <span className="flex-1">{label}</span>
            {badge && (
                <span className={`rounded-full px-2 py-0.5 text-[10px] font-semibold ${
                    variant === "dark"
                        ? "bg-slate-100 text-slate-500"
                        : "bg-slate-100 text-slate-500"
                }`}>
                    {badge}
                </span>
            )}
        </NavLink>
    );
}
export default NavItem;
