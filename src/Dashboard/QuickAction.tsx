import type { LucideIcon } from "lucide-react";
import { Link } from "react-router-dom";

interface QuickActionProps{
    title: string;
    description: string;
    icon: LucideIcon;
    to?: string;
}

function QuickAction({
    title,
    description,
    icon: Icon,
    to,
}: QuickActionProps){
    const content = (
            <div className="flex items-center gap-3">
                <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl bg-teal-50 text-teal-600 transition group-hover:bg-teal-600 group-hover:text-white">
                    <Icon size={19}/>
                </div>
                <div className="min-w-0">
                    <p className="text-sm font-semibold text-slate-800">
                        {title}
                    </p>
                    <p className="mt-1 text-xs leading-5 text-slate-500">
                        {description}
                    </p>
                </div>
            </div>
    );

    if (to) {
        return (
            <Link
                to={to}
                className="group rounded-2xl border border-slate-200/70 bg-white p-4 text-left shadow-[0_2px_8px_rgba(15,23,42,0.025)] transition duration-200 hover:-translate-y-0.5 hover:border-teal-200 hover:bg-teal-50/40 hover:shadow-lg hover:shadow-teal-100/50"
            >
                {content}
            </Link>
        );
    }

    return (
        <button
            type="button"
            className="group rounded-2xl border border-slate-200/70 bg-white p-4 text-left shadow-[0_2px_8px_rgba(15,23,42,0.025)] transition duration-200 hover:-translate-y-0.5 hover:border-teal-200 hover:bg-teal-50/40 hover:shadow-lg hover:shadow-teal-100/50"
        >
            {content}
        </button>
    );
}
export default QuickAction;
