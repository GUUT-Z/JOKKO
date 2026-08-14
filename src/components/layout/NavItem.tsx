import type { LucideIcon } from "lucide-react";
import {NavLink} from "react-router-dom";
interface NavItemProps{
    icon: LucideIcon;
    label: string;
    path: string;
}

function NavItem({ icon: Icon, label, path}: NavItemProps){
    return(
        <NavLink
        to={path}
        className={({isActive}) => `flex items-center gap-3 rounded-xl px-3 py-3 text-sm font-medium transition ${
            isActive
            ? "bg-slate-50 text-slate-700"
            : "text-slate-600 hover:bg-slate-100 hover:text-slate-900"
        }`}
        >
            <Icon size={19} />
            <span>{label}</span>
        </NavLink>
    );
}
export default NavItem;