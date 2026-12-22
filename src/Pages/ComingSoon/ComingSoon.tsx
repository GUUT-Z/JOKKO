import type { LucideIcon } from "lucide-react";

interface ComingSoonProps {
    eyebrow: string;
    title: string;
    description: string;
    icon: LucideIcon;
}

function ComingSoon({ eyebrow, title, description, icon: Icon }: ComingSoonProps) {
    return (
        <div className="flex min-h-[calc(100vh-11rem)] items-center justify-center rounded-3xl border border-slate-200 bg-white p-6 text-center shadow-sm md:p-10">
            <div className="max-w-xl">
                <div className="mx-auto flex h-16 w-16 items-center justify-center rounded-2xl bg-teal-50 text-teal-700">
                    <Icon size={28} />
                </div>
                <p className="mt-7 text-xs font-semibold uppercase tracking-[0.24em] text-teal-700">
                    {eyebrow}
                </p>
                <h1 className="mt-3 text-3xl font-bold tracking-tight text-slate-900 md:text-4xl">
                    {title}
                </h1>
                <p className="mt-4 text-sm leading-6 text-slate-500">
                    {description}
                </p>
                <div className="mx-auto mt-8 inline-flex items-center gap-2 rounded-full border border-slate-200 bg-slate-50 px-4 py-2 text-xs font-medium text-slate-500">
                    <span className="h-2 w-2 rounded-full bg-teal-600" />
                    Module en préparation
                </div>
            </div>
        </div>
    );
}

export default ComingSoon;
