import { useEffect, useState } from "react";
import type { FormEvent } from "react";
import { ArrowRight, KeyRound, LockKeyhole, ShieldCheck, Store, UsersRound } from "lucide-react";
import { useAuth } from "../../context/useAuth";

type Mode = "login" | "register" | "invite";

function AuthScreen() {
    const { authenticate, error, setError } = useAuth();
    const inviteToken = new URLSearchParams(window.location.search).get("invite") ?? "";
    const [mode, setMode] = useState<Mode>(inviteToken ? "invite" : "login");
    const [name, setName] = useState("");
    const [email, setEmail] = useState("");
    const [organizationName, setOrganizationName] = useState("");
    const [password, setPassword] = useState("");
    const [busy, setBusy] = useState(false);
    const [registrationAvailable, setRegistrationAvailable] = useState(true);

    useEffect(() => {
        let cancelled = false;
        void fetch("/api/auth/status", { cache: "no-store" }).then((response) => response.json() as Promise<{ registrationAvailable?: boolean }>).then((status) => {
            if (!cancelled) setRegistrationAvailable(status.registrationAvailable !== false);
        }).catch(() => undefined);
        return () => { cancelled = true; };
    }, []);

    async function handleSubmit(event: FormEvent<HTMLFormElement>) {
        event.preventDefault();
        setBusy(true);
        setError("");
        const authenticated = await authenticate(mode, { name, email, organizationName, password, ...(mode === "invite" ? { token: inviteToken } : {}) });
        if (authenticated && mode === "invite") window.history.replaceState(null, "", window.location.pathname);
        setBusy(false);
    }

    const title = mode === "login" ? "Bon retour sur JOKKO" : mode === "invite" ? "Rejoindre une équipe" : "Créer votre espace JOKKO";
    const submitLabel = mode === "login" ? "Se connecter" : mode === "invite" ? "Accepter l’invitation" : "Créer le compte propriétaire";

    return (
        <main className="min-h-screen bg-slate-950 px-4 py-10 text-slate-900 sm:px-8">
            <div className="mx-auto grid min-h-[calc(100vh-5rem)] max-w-6xl overflow-hidden rounded-[2rem] bg-white shadow-2xl shadow-black/30 lg:grid-cols-[1fr_0.9fr]">
                <section className="relative hidden overflow-hidden bg-gradient-to-br from-teal-700 via-emerald-800 to-slate-950 p-10 text-white lg:flex lg:flex-col lg:justify-between">
                    <div className="absolute -right-20 top-32 h-72 w-72 rounded-full border border-white/10" />
                    <div className="absolute -right-4 top-48 h-48 w-48 rounded-full border border-white/10" />
                    <div className="relative flex items-center gap-3">
                        <span className="flex h-11 w-11 items-center justify-center rounded-2xl bg-white text-lg font-black text-teal-800">J</span>
                        <span className="text-lg font-black tracking-[0.18em]">JOKKO</span>
                    </div>
                    <div className="relative max-w-lg">
                        <p className="mb-4 text-xs font-bold uppercase tracking-[0.24em] text-teal-100">Votre gestion, réunie</p>
                        <h1 className="text-4xl font-semibold leading-tight">Suivez vos produits, vos ventes et votre activité au même endroit.</h1>
                        <p className="mt-5 max-w-md text-sm leading-7 text-teal-50/80">Un espace privé pour votre équipe, avec des données sauvegardées sur votre serveur.</p>
                    </div>
                    <div className="relative flex items-center gap-3 text-xs text-teal-50/70"><ShieldCheck size={16} /> Mots de passe protégés et rôles appliqués côté serveur</div>
                </section>

                <section className="flex flex-col justify-center px-6 py-10 sm:px-12 lg:px-16">
                    <div className="mb-8 flex items-center gap-3 lg:hidden">
                        <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-teal-700 font-black text-white">J</span>
                        <span className="font-black tracking-[0.18em] text-slate-900">JOKKO</span>
                    </div>
                    <div className="mb-8">
                        <p className="text-xs font-bold uppercase tracking-[0.18em] text-teal-700">Espace sécurisé</p>
                        <h2 className="mt-2 text-3xl font-bold tracking-tight text-slate-950">{title}</h2>
                        <p className="mt-3 text-sm leading-6 text-slate-500">{mode === "login" ? "Connectez-vous pour retrouver les données de votre espace." : mode === "invite" ? "Créez votre compte avec le lien d’invitation reçu." : "Le premier compte devient propriétaire de l’espace."}</p>
                    </div>

                    <form onSubmit={handleSubmit} className="space-y-4">
                        {mode !== "login" && <label className="block text-sm font-medium text-slate-700">Nom affiché
                            <input required minLength={2} maxLength={80} autoComplete="name" value={name} onChange={(event) => setName(event.target.value)} className="mt-2 w-full rounded-xl border border-slate-200 px-4 py-3 outline-none transition focus:border-teal-600 focus:ring-4 focus:ring-teal-100" />
                        </label>}
                        <label className="block text-sm font-medium text-slate-700">Adresse e-mail
                            <input required type="email" maxLength={254} autoComplete="email" value={email} onChange={(event) => setEmail(event.target.value)} className="mt-2 w-full rounded-xl border border-slate-200 px-4 py-3 outline-none transition focus:border-teal-600 focus:ring-4 focus:ring-teal-100" />
                        </label>
                        {mode === "register" && <label className="block text-sm font-medium text-slate-700">Nom de l’organisation
                            <input required minLength={2} maxLength={100} autoComplete="organization" value={organizationName} onChange={(event) => setOrganizationName(event.target.value)} className="mt-2 w-full rounded-xl border border-slate-200 px-4 py-3 outline-none transition focus:border-teal-600 focus:ring-4 focus:ring-teal-100" />
                        </label>}
                        <label className="block text-sm font-medium text-slate-700">Mot de passe
                            <input required type="password" minLength={mode === "login" ? 1 : 12} maxLength={128} autoComplete={mode === "login" ? "current-password" : "new-password"} value={password} onChange={(event) => setPassword(event.target.value)} className="mt-2 w-full rounded-xl border border-slate-200 px-4 py-3 outline-none transition focus:border-teal-600 focus:ring-4 focus:ring-teal-100" />
                            {mode !== "login" && <span className="mt-1.5 block text-xs text-slate-400">12 caractères minimum. Évite les mots de passe courants.</span>}
                        </label>
                        {error && <p role="alert" className="rounded-xl bg-red-50 px-4 py-3 text-sm leading-5 text-red-700">{error}</p>}
                        <button disabled={busy} type="submit" className="flex w-full items-center justify-center gap-2 rounded-xl bg-teal-700 px-5 py-3.5 text-sm font-semibold text-white transition hover:bg-teal-800 disabled:cursor-wait disabled:opacity-60">{busy ? "Connexion en cours…" : submitLabel}<ArrowRight size={17} /></button>
                    </form>

                    {!inviteToken && <div className="mt-6 border-t border-slate-100 pt-5 text-center text-sm text-slate-500">
                        {mode === "login" ? registrationAvailable ? <>Pas encore d’espace ? <button type="button" onClick={() => { setMode("register"); setError(""); }} className="font-semibold text-teal-700 hover:text-teal-900">Créer un espace</button></> : <span>Vous avez besoin d’un lien d’invitation pour rejoindre une équipe.</span> : <>Vous avez déjà un compte ? <button type="button" onClick={() => { setMode("login"); setError(""); }} className="font-semibold text-teal-700 hover:text-teal-900">Se connecter</button></>}
                    </div>}
                    <div className="mt-8 grid grid-cols-3 gap-2 text-center text-[11px] text-slate-400">
                        <span className="flex flex-col items-center gap-1.5"><LockKeyhole size={15} /> Session privée</span>
                        <span className="flex flex-col items-center gap-1.5"><UsersRound size={15} /> Rôles d’équipe</span>
                        <span className="flex flex-col items-center gap-1.5"><Store size={15} /> Données serveur</span>
                    </div>
                    <p className="mt-5 text-center text-[11px] text-slate-400"><KeyRound size={12} className="mr-1 inline" /> Si le serveur ne répond pas, lance <code>npm run dev</code>.</p>
                </section>
            </div>
        </main>
    );
}

export default AuthScreen;
