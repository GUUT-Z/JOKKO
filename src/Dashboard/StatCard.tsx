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
        <div className="rounded-2xl border border-slate-200 bg-white p-5">
            <div className="flex items-center justify-between">
                <p className="text-sm font-medium text-slate-500">
                    {title}
                </p>
                <div className={`flex h-10 w-10 items-center justify-center rounded-xl ${iconBg} ${iconColor}`}>
                    <Icon size={20} />
                </div>
            </div>

            <p className="mt-2 text-2xl font-bold text-slate-800">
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