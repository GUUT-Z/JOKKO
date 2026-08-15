import type { LucideIcon } from "lucide-react";

interface QuickActionProps{
    title: string;
    description: string;
    icon: LucideIcon;
}

function QuickAction({
    title,
    description,
    icon: Icon,
}: QuickActionProps){
    return(
        <button type="button" 
        className="rounded-xl border border-slate-200 p-4 text-left transition hover:border-teal-300 hover:bg-teal-50">
            <div className="flex items-center gap-3">
                <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-teal-50 text-teal-600">
                    <Icon size={19}/>
                </div>
                <div>
                    <p className="text-sm font-semibold text-slate-800">
                        {title}
                    </p>
                    <p className="mt-1 text-xs text-slate-500">
                        {description}
                    </p>
                </div>
            </div>
        </button>
    );
}
export default QuickAction;