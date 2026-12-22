import { useCallback, useEffect, useState } from "react";
import type { FormEvent } from "react";
import { Building2, CircleAlert, Copy, Download, KeyRound, LogOut, Save, ShieldCheck, Trash2, Upload, UserRound, UsersRound } from "lucide-react";
import { z } from "zod";
import { useAuth } from "../../context/useAuth";
import { useAppSettings } from "../../context/useAppSettings";

const formSchema = z.object({
    profileName: z.string().trim().min(2, "Saisissez au moins 2 caractères.").max(80),
    email: z.email("Saisissez une adresse e-mail valide.").max(254),
    organizationName: z.string().trim().min(2, "Saisissez au moins 2 caractères.").max(100),
    stockAlertThreshold: z.number().int().min(1).max(100_000),
    notificationsEnabled: z.boolean(),
});

interface TeamUser { id: string; email: string; name: string; role: string; createdAt: number }
interface TeamInvite { id: string; role: string; createdAt: number; expiresAt: number }
interface AuditEvent { id: string; action: string; detail: string; userName: string | null; createdAt: number }
interface TeamResponse { users: TeamUser[]; invitations: TeamInvite[] }
interface AuditResponse { events: AuditEvent[] }
interface ErrorResponse { error?: string }

async function errorMessage(response: Response) {
    const body = await response.json().catch(() => ({})) as ErrorResponse;
    return body.error ?? "La requête n’a pas abouti.";
}

function Settings() {
    const { settings, saveSettings } = useAppSettings();
    const { user, canAdmin, csrfToken, setCsrfToken, logout } = useAuth();
    const [form, setForm] = useState(settings);
    const [error, setError] = useState("");
    const [saved, setSaved] = useState(false);
    const [team, setTeam] = useState<TeamResponse>({ users: [], invitations: [] });
    const [audit, setAudit] = useState<AuditEvent[]>([]);
    const [teamError, setTeamError] = useState("");
    const [inviteRole, setInviteRole] = useState("editor");
    const [inviteLink, setInviteLink] = useState("");
    const [currentPassword, setCurrentPassword] = useState("");
    const [newPassword, setNewPassword] = useState("");
    const [passwordMessage, setPasswordMessage] = useState("");
    const [passwordError, setPasswordError] = useState("");
    const [busy, setBusy] = useState(false);

    const loadTeam = useCallback(async () => {
        const [teamResponse, auditResponse] = await Promise.all([
            fetch("/api/team", { credentials: "same-origin", cache: "no-store" }),
            fetch("/api/audit", { credentials: "same-origin", cache: "no-store" }),
        ]);
        if (teamResponse.ok) setTeam(await teamResponse.json() as TeamResponse);
        else setTeamError(await errorMessage(teamResponse));
        if (auditResponse.ok) setAudit((await auditResponse.json() as AuditResponse).events);
    }, []);
    useEffect(() => {
        if (!canAdmin) return;
        const timer = window.setTimeout(() => { void loadTeam(); }, 0);
        return () => window.clearTimeout(timer);
    }, [canAdmin, loadTeam]);

    function handleSubmit(event: FormEvent<HTMLFormElement>) {
        event.preventDefault(); setError(""); setSaved(false);
        const result = formSchema.safeParse(form);
        if (!result.success) { setError(result.error.issues[0]?.message ?? "Vérifiez les champs du formulaire."); return; }
        if (!saveSettings(result.data)) { setError("Les paramètres ne sont pas valides ou ce rôle ne peut pas les modifier."); return; }
        setForm(result.data); setSaved(true);
    }

    async function createInvite(event: FormEvent<HTMLFormElement>) {
        event.preventDefault(); setTeamError(""); setInviteLink("");
        const response = await fetch("/api/team/invitations", { method: "POST", credentials: "same-origin", headers: { "Content-Type": "application/json", "X-CSRF-Token": csrfToken }, body: JSON.stringify({ role: inviteRole }) });
        if (!response.ok) { setTeamError(await errorMessage(response)); return; }
        const invite = await response.json() as { token: string };
        setInviteLink(`${window.location.origin}/?invite=${encodeURIComponent(invite.token)}`);
        await loadTeam();
    }

    async function revokeInvite(inviteId: string) {
        const response = await fetch(`/api/team/invitations/${encodeURIComponent(inviteId)}`, { method: "DELETE", credentials: "same-origin", headers: { "Content-Type": "application/json", "X-CSRF-Token": csrfToken }, body: "{}" });
        if (!response.ok) setTeamError(await errorMessage(response));
        else await loadTeam();
    }

    async function updateMemberRole(memberId: string, role: string) {
        const response = await fetch(`/api/team/users/${encodeURIComponent(memberId)}`, { method: "PATCH", credentials: "same-origin", headers: { "Content-Type": "application/json", "X-CSRF-Token": csrfToken }, body: JSON.stringify({ role }) });
        if (!response.ok) setTeamError(await errorMessage(response));
        else await loadTeam();
    }

    async function deactivateMember(member: TeamUser) {
        if (!window.confirm(`Désactiver le compte de ${member.name} et fermer ses sessions ?`)) return;
        const response = await fetch(`/api/team/users/${encodeURIComponent(member.id)}`, { method: "DELETE", credentials: "same-origin", headers: { "Content-Type": "application/json", "X-CSRF-Token": csrfToken }, body: "{}" });
        if (!response.ok) setTeamError(await errorMessage(response));
        else await loadTeam();
    }

    async function changePassword(event: FormEvent<HTMLFormElement>) {
        event.preventDefault(); setPasswordError(""); setPasswordMessage(""); setBusy(true);
        const response = await fetch("/api/auth/password", { method: "POST", credentials: "same-origin", headers: { "Content-Type": "application/json", "X-CSRF-Token": csrfToken }, body: JSON.stringify({ currentPassword, newPassword }) });
        setBusy(false);
        if (!response.ok) { setPasswordError(await errorMessage(response)); return; }
        const result = await response.json() as { csrfToken: string };
        setCsrfToken(result.csrfToken); setCurrentPassword(""); setNewPassword(""); setPasswordMessage("Mot de passe modifié. Les autres sessions ont été déconnectées.");
    }

    async function downloadBackup() {
        const response = await fetch("/api/backup", { credentials: "same-origin", cache: "no-store" });
        if (!response.ok) { setTeamError(await errorMessage(response)); return; }
        const blob = await response.blob(); const url = URL.createObjectURL(blob);
        const link = document.createElement("a"); link.href = url; link.download = `jokko-sauvegarde-${new Date().toISOString().slice(0, 10)}.json`; link.click();
        window.setTimeout(() => URL.revokeObjectURL(url), 1_000);
    }

    async function restoreBackup(event: FormEvent<HTMLInputElement>) {
        const file = event.currentTarget.files?.[0]; event.currentTarget.value = "";
        if (!file) return;
        if (file.size > 1_000_000) { setTeamError("Le fichier dépasse la limite de 1 Mo."); return; }
        let contents: unknown;
        try { contents = JSON.parse(await file.text()) as unknown; }
        catch { setTeamError("Le fichier n’est pas un JSON valide."); return; }
        if (!window.confirm("Remplacer les données de cet espace par celles de la sauvegarde ? Une copie de sécurité sera créée avant la restauration.")) return;
        const response = await fetch("/api/backup", { method: "POST", credentials: "same-origin", headers: { "Content-Type": "application/json", "X-CSRF-Token": csrfToken }, body: JSON.stringify(contents) });
        if (!response.ok) { setTeamError(await errorMessage(response)); return; }
        window.location.reload();
    }

    async function createServerBackup() {
        const response = await fetch("/api/admin/backup", { method: "POST", credentials: "same-origin", headers: { "Content-Type": "application/json", "X-CSRF-Token": csrfToken }, body: "{}" });
        if (!response.ok) setTeamError(await errorMessage(response));
        else setTeamError("Sauvegarde serveur créée avec succès.");
    }

    async function copyInvite() {
        if (!inviteLink) return;
        try { await navigator.clipboard.writeText(inviteLink); setTeamError("Lien d’invitation copié. Il expire dans 7 jours et ne peut servir qu’une fois."); }
        catch { setTeamError("Copiez le lien affiché pour le partager manuellement."); }
    }

    return <div className="mx-auto max-w-5xl">
        <div className="mb-8"><p className="text-xs font-semibold uppercase tracking-[0.2em] text-teal-700">Configuration</p><h1 className="mt-2 text-2xl font-bold text-slate-900">Paramètres</h1><p className="mt-2 max-w-2xl text-sm leading-6 text-slate-500">Gérez votre espace, la sécurité du compte, l’équipe, les sauvegardes et les alertes.</p></div>

        <div className="space-y-6">
            <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm sm:p-7" aria-labelledby="account-heading">
                <div className="mb-6 flex items-start justify-between gap-4"><div className="flex items-start gap-3"><div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-teal-50 text-teal-700"><UserRound size={19} /></div><div><h2 id="account-heading" className="font-semibold text-slate-900">Compte connecté</h2><p className="mt-1 text-sm text-slate-500">{user?.email} · rôle <span className="capitalize">{user?.role}</span></p></div></div><button type="button" onClick={() => void logout()} className="inline-flex items-center gap-2 rounded-xl border border-red-100 px-3 py-2 text-sm font-semibold text-red-700 hover:bg-red-50"><LogOut size={15} /> Déconnexion</button></div>
                <form onSubmit={changePassword} className="grid gap-4 md:grid-cols-3"><label className="text-sm font-medium text-slate-700">Mot de passe actuel<input required type="password" autoComplete="current-password" value={currentPassword} onChange={(event) => setCurrentPassword(event.target.value)} className="mt-2 w-full rounded-xl border border-slate-200 px-4 py-3" /></label><label className="text-sm font-medium text-slate-700">Nouveau mot de passe<input required minLength={12} maxLength={128} type="password" autoComplete="new-password" value={newPassword} onChange={(event) => setNewPassword(event.target.value)} className="mt-2 w-full rounded-xl border border-slate-200 px-4 py-3" /></label><div className="flex items-end"><button disabled={busy} type="submit" className="inline-flex items-center gap-2 rounded-xl bg-slate-900 px-4 py-3 text-sm font-semibold text-white disabled:opacity-50"><KeyRound size={16} /> Modifier le mot de passe</button></div></form>
                {(passwordError || passwordMessage) && <p role={passwordError ? "alert" : "status"} className={`mt-4 text-sm ${passwordError ? "text-red-700" : "text-emerald-700"}`}>{passwordError || passwordMessage}</p>}
            </section>

            <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm sm:p-7" aria-labelledby="settings-heading">
                <div className="mb-6 flex items-start gap-3"><div className="flex h-10 w-10 items-center justify-center rounded-xl bg-blue-50 text-blue-700"><Building2 size={19} /></div><div><h2 id="settings-heading" className="font-semibold text-slate-900">Espace et notifications</h2><p className="mt-1 text-sm text-slate-500">Ces préférences sont enregistrées sur le serveur de votre organisation.</p></div></div>
                {!canAdmin && <p className="mb-4 rounded-lg bg-slate-50 px-3 py-2 text-sm text-slate-600">Seuls le propriétaire et les administrateurs peuvent modifier ces paramètres.</p>}
                <form onSubmit={handleSubmit} className="space-y-5">
                    <div className="grid gap-5 md:grid-cols-2"><label className="text-sm font-medium text-slate-700">Nom affiché<input disabled={!canAdmin} required maxLength={80} autoComplete="name" value={form.profileName} onChange={(event) => setForm({ ...form, profileName: event.target.value })} className="mt-2 w-full rounded-xl border border-slate-200 px-4 py-3 disabled:bg-slate-50" /></label><label className="text-sm font-medium text-slate-700">Adresse e-mail<input disabled value={form.email} readOnly className="mt-2 w-full rounded-xl border border-slate-200 bg-slate-50 px-4 py-3" /></label></div>
                    <label className="block max-w-xl text-sm font-medium text-slate-700">Nom de l’organisation<input disabled={!canAdmin} required maxLength={100} value={form.organizationName} onChange={(event) => setForm({ ...form, organizationName: event.target.value })} className="mt-2 w-full rounded-xl border border-slate-200 px-4 py-3 disabled:bg-slate-50" /></label>
                    <div className="grid gap-5 md:grid-cols-2 md:items-end"><label className="block text-sm font-medium text-slate-700">Alerter lorsque le stock est inférieur ou égal à<input disabled={!canAdmin} required type="number" min={1} max={100_000} step={1} value={form.stockAlertThreshold} onChange={(event) => setForm({ ...form, stockAlertThreshold: Number(event.target.value) })} className="mt-2 w-full rounded-xl border border-slate-200 px-4 py-3 disabled:bg-slate-50" /></label><label className="flex cursor-pointer items-center gap-3 rounded-xl border border-slate-200 p-4"><input disabled={!canAdmin} type="checkbox" checked={form.notificationsEnabled} onChange={(event) => setForm({ ...form, notificationsEnabled: event.target.checked })} className="h-4 w-4 accent-teal-600" /><span><span className="block text-sm font-medium text-slate-800">Notifications dans l’application</span><span className="mt-1 block text-xs text-slate-500">Alertes de stock sur la cloche.</span></span></label></div>
                    {(error || saved) && <p role={error ? "alert" : "status"} className={`text-sm ${error ? "text-red-700" : "text-emerald-700"}`}>{error || "Paramètres enregistrés."}</p>}
                    {canAdmin && <div className="flex justify-end"><button type="submit" className="inline-flex items-center gap-2 rounded-xl bg-teal-700 px-5 py-3 text-sm font-semibold text-white"><Save size={17} /> Enregistrer</button></div>}
                </form>
            </section>

            {canAdmin && <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm sm:p-7"><div className="mb-6 flex items-start gap-3"><div className="flex h-10 w-10 items-center justify-center rounded-xl bg-indigo-50 text-indigo-700"><UsersRound size={19} /></div><div><h2 className="font-semibold text-slate-900">Comptes et équipe</h2><p className="mt-1 text-sm text-slate-500">Les rôles sont contrôlés par l’API. Les liens d’invitation sont à transmettre manuellement.</p></div></div>
                <form onSubmit={createInvite} className="flex flex-col gap-3 sm:flex-row sm:items-end"><label className="text-sm font-medium text-slate-700">Rôle à inviter<select value={inviteRole} onChange={(event) => setInviteRole(event.target.value)} className="mt-2 block w-full rounded-xl border border-slate-200 px-4 py-3"><option value="editor">Éditeur · gérer les données</option><option value="viewer">Lecteur · consultation uniquement</option>{user?.role === "owner" && <option value="admin">Administrateur · équipe et espace</option>}</select></label><button type="submit" className="rounded-xl bg-indigo-700 px-4 py-3 text-sm font-semibold text-white">Créer une invitation</button></form>
                {inviteLink && <div className="mt-4 flex flex-col gap-3 rounded-xl bg-indigo-50 p-4 sm:flex-row sm:items-center"><input readOnly value={inviteLink} className="min-w-0 flex-1 bg-transparent text-xs text-indigo-900 outline-none" /><button type="button" onClick={() => void copyInvite()} className="inline-flex items-center justify-center gap-2 rounded-lg bg-white px-3 py-2 text-xs font-semibold text-indigo-800"><Copy size={14} /> Copier le lien</button></div>}
                {teamError && <p role="status" className="mt-3 text-sm text-amber-800">{teamError}</p>}
                <div className="mt-6 overflow-x-auto"><table className="w-full text-left text-sm"><thead><tr className="border-b border-slate-100 text-slate-500"><th className="py-3 pr-4">Membre</th><th className="py-3 pr-4">Rôle</th><th className="py-3 pr-4">Créé le</th><th className="py-3">Actions</th></tr></thead><tbody>{team.users.map((member) => <tr key={member.id} className="border-b border-slate-50"><td className="py-3 pr-4"><span className="block font-medium text-slate-800">{member.name}</span><span className="text-xs text-slate-400">{member.email}</span></td><td className="py-3 pr-4">{canAdmin && member.role !== "owner" && (user?.role === "owner" || member.role !== "admin") ? <select aria-label={`Rôle de ${member.name}`} value={member.role} onChange={(event) => void updateMemberRole(member.id, event.target.value)} className="rounded-lg border border-slate-200 px-2 py-1 text-xs"><option value="editor">Éditeur</option><option value="viewer">Lecteur</option>{user?.role === "owner" && <option value="admin">Administrateur</option>}</select> : <span className="capitalize text-slate-600">{member.role}</span>}</td><td className="py-3 pr-4 text-slate-500">{new Date(member.createdAt).toLocaleDateString("fr-FR")}</td><td className="py-3">{member.role !== "owner" && member.id !== user?.id && (user?.role === "owner" || member.role !== "admin") && <button type="button" onClick={() => void deactivateMember(member)} className="rounded-lg p-2 text-red-600 hover:bg-red-50" aria-label={`Désactiver ${member.name}`}><Trash2 size={15} /></button>}</td></tr>)}</tbody></table></div>
                {team.invitations.length > 0 && <div className="mt-5 space-y-2"><h3 className="text-xs font-bold uppercase tracking-wider text-slate-400">Invitations en attente</h3>{team.invitations.map((invite) => <div key={invite.id} className="flex items-center justify-between rounded-xl bg-slate-50 px-4 py-3"><span className="text-sm text-slate-700"><span className="capitalize">{invite.role}</span> · expire le {new Date(invite.expiresAt).toLocaleDateString("fr-FR")}</span><button type="button" onClick={() => void revokeInvite(invite.id)} aria-label="Révoquer l’invitation" className="rounded-lg p-2 text-red-600 hover:bg-red-50"><Trash2 size={16} /></button></div>)}</div>}
                {audit.length > 0 && <div className="mt-6 border-t border-slate-100 pt-5"><h3 className="text-sm font-semibold text-slate-800">Activité de sécurité récente</h3><div className="mt-3 space-y-2">{audit.slice(0, 8).map((event) => <p key={event.id} className="flex justify-between gap-3 text-xs text-slate-500"><span><strong className="font-medium text-slate-700">{event.userName ?? "Compte supprimé"}</strong> · {event.detail}</span><time className="shrink-0">{new Date(event.createdAt).toLocaleString("fr-FR")}</time></p>)}</div></div>}
            </section>}

            <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm sm:p-7"><div className="mb-5 flex items-start gap-3"><div className="flex h-10 w-10 items-center justify-center rounded-xl bg-emerald-50 text-emerald-700"><ShieldCheck size={19} /></div><div><h2 className="font-semibold text-slate-900">Sauvegardes et récupération</h2><p className="mt-1 text-sm text-slate-500">Export JSON de l’espace ou restauration d’une sauvegarde validée avant import.</p></div></div><div className="flex flex-wrap gap-3"><button type="button" onClick={() => void downloadBackup()} className="inline-flex items-center gap-2 rounded-xl border border-slate-200 px-4 py-3 text-sm font-semibold text-slate-700 hover:bg-slate-50"><Download size={16} /> Télécharger une sauvegarde</button>{canAdmin && <label className="inline-flex cursor-pointer items-center gap-2 rounded-xl border border-slate-200 px-4 py-3 text-sm font-semibold text-slate-700 hover:bg-slate-50"><Upload size={16} /> Restaurer un fichier<input type="file" accept="application/json,.json" onChange={(event) => void restoreBackup(event)} className="sr-only" /></label>}{user?.role === "owner" && <button type="button" onClick={() => void createServerBackup()} className="rounded-xl bg-emerald-700 px-4 py-3 text-sm font-semibold text-white">Créer une sauvegarde serveur</button>}</div><p className="mt-3 text-xs leading-5 text-slate-500">Le serveur crée aussi une sauvegarde SQLite chaque jour et en conserve jusqu’à 14. Garde une copie exportée dans un emplacement protégé.</p></section>

            <section className="rounded-2xl border border-amber-200 bg-amber-50/70 p-5 sm:p-6"><div className="flex items-start gap-3"><div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-white text-amber-700"><CircleAlert size={18} /></div><div><h2 className="font-semibold text-slate-900">À propos de la sécurité</h2><p className="mt-2 text-sm leading-6 text-slate-700">Les mots de passe sont hachés avec Argon2id. Les sessions utilisent des cookies protégés et expirent après 30 minutes d’inactivité ou 12 heures. Le serveur doit être accessible en HTTPS en production; les invitations sont des liens à usage unique et expirent après 7 jours.</p><p className="mt-2 text-sm leading-6 text-slate-700">La messagerie de vérification d’adresse et la récupération de mot de passe par e-mail nécessitent un fournisseur d’envoi configuré séparément.</p></div></div></section>
        </div>
    </div>;
}

export default Settings;
