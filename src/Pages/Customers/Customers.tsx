import { Mail, Pencil, Phone, Plus, Search, Trash2, Users, X } from "lucide-react";
import { useEffect, useState } from "react";
import type { FormEvent } from "react";
import { clientSchema, type Client } from "../../data/clients";
import { readStoredArray, writeStoredArray } from "../../utils/storage";
import { useAuth } from "../../context/useAuth";

function Customers() {
    const { canEdit } = useAuth();
    const [clients, setClients] = useState<Client[]>(() => {
        return readStoredArray("clients", clientSchema, []);
    });
    const [showForm, setShowForm] = useState(false);
    const [editingClient, setEditingClient] = useState<Client | null>(null);
    const [name, setName] = useState("");
    const [phone, setPhone] = useState("");
    const [email, setEmail] = useState("");
    const [notes, setNotes] = useState("");
    const [search, setSearch] = useState("");
    const [error, setError] = useState("");

    useEffect(() => {
        writeStoredArray("clients", clientSchema, clients);
    }, [clients]);

    const filteredClients = clients.filter((client) => {
        const searchValue = search.toLowerCase();
        return (
            client.name.toLowerCase().includes(searchValue) ||
            client.phone.toLowerCase().includes(searchValue) ||
            client.email.toLowerCase().includes(searchValue)
        );
    });

    function resetForm() {
        setName("");
        setPhone("");
        setEmail("");
        setNotes("");
        setError("");
        setEditingClient(null);
        setShowForm(false);
    }

    function openCreateForm() {
        resetForm();
        setShowForm(true);
    }

    function openEditForm(client: Client) {
        setEditingClient(client);
        setName(client.name);
        setPhone(client.phone);
        setEmail(client.email);
        setNotes(client.notes);
        setError("");
        setShowForm(true);
    }

    function handleSubmit(event: FormEvent<HTMLFormElement>) {
        event.preventDefault();

        if (!name.trim() || name.trim().length > 120 || phone.trim().length > 40 || email.trim().length > 254 || notes.trim().length > 2_000) {
            setError("Le nom du client est obligatoire.");
            return;
        }

        const clientResult = clientSchema.safeParse({
            id: editingClient?.id ?? `C-${Date.now()}`,
            name: name.trim(),
            phone: phone.trim(),
            email: email.trim(),
            notes: notes.trim(),
        });
        if (!clientResult.success) {
            setError("Vérifiez les coordonnées du client et leur longueur.");
            return;
        }

        if (editingClient) {
            setClients((currentClients) =>
                currentClients.map((client) =>
                    client.id === editingClient.id
                        ? clientResult.data
                        : client
                )
            );
        } else {
            setClients((currentClients) => [clientResult.data, ...currentClients]);
        }

        resetForm();
    }

    function handleDelete(clientId: string) {
        if (!window.confirm("Voulez-vous vraiment supprimer ce client ?")) {
            return;
        }

        setClients((currentClients) =>
            currentClients.filter((client) => client.id !== clientId)
        );
    }

    return (
        <div>
            <div className="mb-8 flex items-center justify-between">
                <div>
                    <h1 className="text-2xl font-bold text-slate-800">Clients</h1>
                    <p className="mt-1 text-sm text-slate-500">
                        Centralisez les coordonnées de vos clients.
                    </p>
                </div>
                {canEdit && <button
                    type="button"
                    onClick={openCreateForm}
                    className="flex items-center gap-2 rounded-xl bg-teal-600 px-4 py-2.5 text-sm font-semibold text-white transition hover:bg-teal-700"
                >
                    <Plus size={17} />
                    Ajouter un client
                </button>}
            </div>

            <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
                <div className="rounded-2xl border border-slate-200 bg-white p-5">
                    <div className="flex items-center justify-between">
                        <p className="text-sm font-medium text-slate-500">Clients enregistrés</p>
                        <Users size={20} className="text-teal-600" />
                    </div>
                    <p className="mt-2 text-2xl font-bold text-slate-800">{clients.length}</p>
                </div>
                <div className="rounded-2xl border border-slate-200 bg-white p-5">
                    <p className="text-sm font-medium text-slate-500">Résultats affichés</p>
                    <p className="mt-2 text-2xl font-bold text-slate-800">{filteredClients.length}</p>
                </div>
            </div>

            {canEdit && showForm && (
                <form
                    onSubmit={handleSubmit}
                    className="mt-6 rounded-2xl border border-slate-200 bg-white p-5"
                >
                    <div className="mb-5 flex items-start justify-between">
                        <div>
                            <h2 className="font-semibold text-slate-800">
                                {editingClient ? "Modifier le client" : "Ajouter un client"}
                            </h2>
                            <p className="mt-1 text-sm text-slate-500">
                                Les informations sont enregistrées dans l’espace serveur.
                            </p>
                        </div>
                        <button
                            type="button"
                            onClick={resetForm}
                            className="rounded-lg p-2 text-slate-400 transition hover:bg-slate-100 hover:text-slate-700"
                            aria-label="Fermer le formulaire"
                        >
                            <X size={18} />
                        </button>
                    </div>

                    <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
                        <div>
                            <label className="text-sm font-medium text-slate-700" htmlFor="client-name">
                                Nom complet
                            </label>
                            <input
                                id="client-name"
                                type="text"
                                maxLength={120}
                                value={name}
                                onChange={(event) => setName(event.target.value)}
                                placeholder="Ex : Awa Diop"
                                className="mt-2 w-full rounded-xl border border-slate-200 px-4 py-2.5 text-sm outline-none focus:border-teal-500 focus:ring-2 focus:ring-teal-100"
                            />
                        </div>
                        <div>
                            <label className="text-sm font-medium text-slate-700" htmlFor="client-phone">
                                Téléphone
                            </label>
                            <input
                                id="client-phone"
                                type="tel"
                                maxLength={40}
                                value={phone}
                                onChange={(event) => setPhone(event.target.value)}
                                placeholder="Ex : 77 000 00 00"
                                className="mt-2 w-full rounded-xl border border-slate-200 px-4 py-2.5 text-sm outline-none focus:border-teal-500 focus:ring-2 focus:ring-teal-100"
                            />
                        </div>
                        <div>
                            <label className="text-sm font-medium text-slate-700" htmlFor="client-email">
                                E-mail
                            </label>
                            <input
                                id="client-email"
                                type="email"
                                maxLength={254}
                                value={email}
                                onChange={(event) => setEmail(event.target.value)}
                                placeholder="Ex : awa@example.com"
                                className="mt-2 w-full rounded-xl border border-slate-200 px-4 py-2.5 text-sm outline-none focus:border-teal-500 focus:ring-2 focus:ring-teal-100"
                            />
                        </div>
                        <div>
                            <label className="text-sm font-medium text-slate-700" htmlFor="client-notes">
                                Notes
                            </label>
                            <input
                                id="client-notes"
                                type="text"
                                maxLength={2000}
                                value={notes}
                                onChange={(event) => setNotes(event.target.value)}
                                placeholder="Informations complémentaires"
                                className="mt-2 w-full rounded-xl border border-slate-200 px-4 py-2.5 text-sm outline-none focus:border-teal-500 focus:ring-2 focus:ring-teal-100"
                            />
                        </div>
                    </div>

                    {error && <p className="mt-4 text-sm font-medium text-red-600">{error}</p>}

                    <div className="mt-5 flex justify-end gap-3">
                        <button
                            type="button"
                            onClick={resetForm}
                            className="rounded-xl border border-slate-200 px-4 py-2.5 text-sm font-semibold text-slate-600 transition hover:bg-slate-50"
                        >
                            Annuler
                        </button>
                        <button
                            type="submit"
                            className="rounded-xl bg-teal-600 px-4 py-2.5 text-sm font-semibold text-white transition hover:bg-teal-700"
                        >
                            {editingClient ? "Enregistrer" : "Ajouter le client"}
                        </button>
                    </div>
                </form>
            )}

            <div className="mt-6 overflow-hidden rounded-2xl border border-slate-200 bg-white">
                <div className="flex flex-col gap-4 border-b border-slate-100 p-5 md:flex-row md:items-center md:justify-between">
                    <div>
                        <h2 className="font-semibold text-slate-800">Répertoire clients</h2>
                        <p className="mt-1 text-sm text-slate-500">
                            {filteredClients.length} client{filteredClients.length > 1 ? "s" : ""} affiché{filteredClients.length > 1 ? "s" : ""}
                        </p>
                    </div>
                    <div className="flex items-center gap-3 rounded-xl border border-slate-200 px-4 py-2.5">
                        <Search size={16} className="text-slate-400" />
                        <input
                            type="text"
                            maxLength={100}
                            placeholder="Rechercher un client..."
                            value={search}
                            onChange={(event) => setSearch(event.target.value)}
                            className="w-full text-sm outline-none md:w-56"
                        />
                    </div>
                </div>

                <div className="overflow-x-auto">
                    <table className="w-full text-left text-sm">
                        <thead className="border-b border-slate-100 bg-slate-50">
                            <tr>
                                <th className="px-5 py-3 font-semibold text-slate-600">Client</th>
                                <th className="px-5 py-3 font-semibold text-slate-600">Téléphone</th>
                                <th className="px-5 py-3 font-semibold text-slate-600">E-mail</th>
                                <th className="px-5 py-3 font-semibold text-slate-600">Notes</th>
                                {canEdit && <th className="px-5 py-3 font-semibold text-slate-600">Actions</th>}
                            </tr>
                        </thead>
                        <tbody>
                            {filteredClients.length === 0 ? (
                                <tr>
                                    <td colSpan={canEdit ? 5 : 4} className="px-5 py-10 text-center text-sm text-slate-500">
                                        Aucun client enregistré.
                                    </td>
                                </tr>
                            ) : (
                                filteredClients.map((client) => (
                                    <tr key={client.id} className="border-b border-slate-100">
                                        <td className="px-5 py-4 font-medium text-slate-800">{client.name}</td>
                                        <td className="px-5 py-4 text-slate-500">
                                            <span className="inline-flex items-center gap-2">
                                                <Phone size={14} />
                                                {client.phone || "—"}
                                            </span>
                                        </td>
                                        <td className="px-5 py-4 text-slate-500">
                                            <span className="inline-flex items-center gap-2">
                                                <Mail size={14} />
                                                {client.email || "—"}
                                            </span>
                                        </td>
                                        <td className="px-5 py-4 text-slate-500">{client.notes || "—"}</td>
                                        {canEdit && <td className="px-5 py-4">
                                            <div className="flex items-center gap-3">
                                                <button
                                                    type="button"
                                                    onClick={() => openEditForm(client)}
                                                    className="inline-flex items-center gap-1 text-sm font-medium text-teal-600 hover:text-teal-700"
                                                >
                                                    <Pencil size={14} />
                                                    Modifier
                                                </button>
                                                <button
                                                    type="button"
                                                    onClick={() => handleDelete(client.id)}
                                                    className="inline-flex items-center gap-1 text-sm font-medium text-red-600 hover:text-red-700"
                                                >
                                                    <Trash2 size={14} />
                                                    Supprimer
                                                </button>
                                            </div>
                                        </td>}
                                    </tr>
                                ))
                            )}
                        </tbody>
                    </table>
                </div>
            </div>
        </div>
    );
}

export default Customers;
