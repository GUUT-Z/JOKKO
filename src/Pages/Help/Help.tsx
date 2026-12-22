import { BookOpen, CircleHelp, Keyboard, Package, Search } from "lucide-react";
import { Link } from "react-router-dom";

const guides = [
    { title: "Comment retrouver un produit ?", text: "Ouvrez la recherche en haut de page ou utilisez Ctrl+K (⌘K sur Mac), puis saisissez son nom ou sa catégorie." },
    { title: "Comment fonctionnent les alertes ?", text: "La cloche regroupe les produits dont le stock est sous le seuil défini dans Paramètres. Vous pouvez ajuster ce seuil à tout moment." },
    { title: "Où sont enregistrées mes données ?", text: "Les données de l’espace sont conservées dans la base SQLite du serveur et partagées avec les membres autorisés. Utilisez Paramètres pour télécharger une sauvegarde JSON. Protégez les exports, car ils contiennent les données de l’organisation." },
    { title: "Puis-je créer plusieurs comptes ou rôles ?", text: "Pas dans cette version locale. La création de comptes, les rôles et les contrôles d’accès doivent être appliqués par un serveur avant un usage multi-utilisateur." },
];

function Help() {
    return (
        <div className="mx-auto max-w-5xl">
            <div className="mb-8">
                <p className="text-xs font-semibold uppercase tracking-[0.2em] text-teal-700">Assistance</p>
                <h1 className="mt-2 text-2xl font-bold text-slate-900">Centre d’aide</h1>
                <p className="mt-2 max-w-2xl text-sm leading-6 text-slate-500">Quelques repères pour utiliser les fonctions principales de JOKKO.</p>
            </div>
            <div className="grid gap-4 md:grid-cols-3">
                <Link to="/products" className="rounded-2xl border border-slate-200 bg-white p-5 transition hover:border-teal-200 hover:shadow-sm">
                    <Package className="text-teal-700" size={21} /><h2 className="mt-4 font-semibold text-slate-900">Gérer les produits</h2><p className="mt-2 text-sm leading-5 text-slate-500">Consulter, rechercher et modifier le stock.</p>
                </Link>
                <Link to="/settings" className="rounded-2xl border border-slate-200 bg-white p-5 transition hover:border-teal-200 hover:shadow-sm">
                    <CircleHelp className="text-teal-700" size={21} /><h2 className="mt-4 font-semibold text-slate-900">Configurer l’espace</h2><p className="mt-2 text-sm leading-5 text-slate-500">Mettre à jour le profil et les alertes.</p>
                </Link>
                <div className="rounded-2xl border border-slate-200 bg-white p-5">
                    <Keyboard className="text-teal-700" size={21} /><h2 className="mt-4 font-semibold text-slate-900">Raccourci recherche</h2><p className="mt-2 text-sm leading-5 text-slate-500">Ctrl+K sur Windows/Linux, ⌘K sur Mac. Échap ferme le panneau.</p>
                </div>
            </div>
            <section className="mt-8 rounded-2xl border border-slate-200 bg-white p-5 sm:p-7" aria-labelledby="faq-heading">
                <div className="mb-5 flex items-center gap-3"><BookOpen className="text-teal-700" size={20} /><h2 id="faq-heading" className="font-semibold text-slate-900">Questions fréquentes</h2></div>
                <div className="divide-y divide-slate-100">
                    {guides.map((guide) => <details key={guide.title} className="group py-4 first:pt-0 last:pb-0">
                        <summary className="cursor-pointer list-none pr-6 text-sm font-semibold text-slate-800 focus-visible:outline focus-visible:outline-2 focus-visible:outline-teal-600">
                            <span className="inline-flex items-center gap-2"><Search size={15} className="text-teal-600" />{guide.title}</span>
                        </summary>
                        <p className="mt-3 pl-6 text-sm leading-6 text-slate-500">{guide.text}</p>
                    </details>)}
                </div>
            </section>
        </div>
    );
}

export default Help;
