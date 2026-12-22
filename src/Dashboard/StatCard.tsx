import type { LucideIcon } from "lucide-react";
interface StatCardProps {
    title: string;
    value: string;
    icon: LucideIcon;
    iconBg: string;
    iconColor: string;
    trend?: string;
    description?: string;
}

function StatCard({
    title,
    value,
    icon: Icon,
    iconBg,
    iconColor,
    trend,
    description,
}: StatCardProps){
    return(
        <div className="group rounded-2xl border border-slate-200/70 bg-white p-5 shadow-[0_2px_8px_rgba(15,23,42,0.025)] transition duration-200 hover:-translate-y-0.5 hover:border-slate-300 hover:shadow-lg hover:shadow-slate-200/60">
            <div className="flex items-center justify-between">
                <p className="text-[13px] font-medium text-slate-500">
                    {title}
                </p>
                <div className={`flex h-10 w-10 items-center justify-center rounded-xl transition group-hover:scale-105 ${iconBg} ${iconColor}`}>
                    <Icon size={20} />
                </div>
            </div>

            <p className="mt-3 text-[26px] font-bold tracking-tight text-slate-900">
                {value}
            </p>

            {(trend || description) && (
                <div className="mt-3 flex items-center gap-2">
                    {
                        trend && (
                            <span className="text-xs font-semibold text-emerald-600">
                                {trend}
                            </span>
                        )
                    }
                    {
                        description && (
                            <span className="text-xs text-slate-400">
                                {description}
                            </span>
                        )
                    }
                </div>
            )}
        </div>
    )
}
export default StatCard;
