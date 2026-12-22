import { Building2, Mail, Pencil, Phone, Plus, Search, Trash2, X } from "lucide-react";
import { useEffect, useState } from "react";
import type { FormEvent } from "react";
import { supplierCommitmentSchema, supplierPaymentSchema, getOutstandingBalance, type SupplierCommitment, type SupplierPayment } from "../../data/supplierFinance";
import { supplierSchema, type Supplier } from "../../data/suppliers";
import { formatCurrency } from "../../utils/currency";
import { readStoredArray, writeStoredArray } from "../../utils/storage";
import { useAuth } from "../../context/useAuth";

const commitmentTypeLabels = {
    service: "Service récurrent",
    loan: "Prêt",
    other: "Autre somme à rembourser",
} as const;

function nextMonth(date: string): string {
    if (!date) return "";
    const parts = date.split("-").map(Number);
    if (parts.length !== 3 || parts.some((part) => !Number.isInteger(part))) return "";
    const [year, month, day] = parts;
    const lastDayOfNextMonth = new Date(Date.UTC(year, month + 1, 0)).getUTCDate();
    const nextDate = new Date(Date.UTC(year, month, Math.min(day, lastDayOfNextMonth)));
    return nextDate.toISOString().slice(0, 10);
}

function Suppliers() {
    const { canEdit } = useAuth();
    const [suppliers, setSuppliers] = useState<Supplier[]>(() => {
        return readStoredArray("suppliers", supplierSchema, []);
    });
    const [showForm, setShowForm] = useState(false);
    const [editingSupplier, setEditingSupplier] = useState<Supplier | null>(null);
    const [name, setName] = useState("");
    const [phone, setPhone] = useState("");
    const [email, setEmail] = useState("");
    const [notes, setNotes] = useState("");
    const [search, setSearch] = useState("");
    const [error, setError] = useState("");
    const [commitments, setCommitments] = useState<SupplierCommitment[]>(() => {
        return readStoredArray("supplierCommitments", supplierCommitmentSchema, []);
    });
    const [payments, setPayments] = useState<SupplierPayment[]>(() => {
        return readStoredArray("supplierPayments", supplierPaymentSchema, []);
    });
    const [showCommitmentForm, setShowCommitmentForm] = useState(false);
    const [commitmentSupplierId, setCommitmentSupplierId] = useState("");
    const [commitmentType, setCommitmentType] = useState<SupplierCommitment["type"]>("service");
    const [commitmentLabel, setCommitmentLabel] = useState("");
    const [commitmentAmount, setCommitmentAmount] = useState("");
    const [monthlyPayment, setMonthlyPayment] = useState("");
    const [annualInterestRate, setAnnualInterestRate] = useState("");
    const [nextDueDate, setNextDueDate] = useState("");
    const [commitmentNotes, setCommitmentNotes] = useState("");
    const [commitmentError, setCommitmentError] = useState("");
    const [payingCommitmentId, setPayingCommitmentId] = useState<string | null>(null);
    const [paymentAmount, setPaymentAmount] = useState("");
    const [paymentInterest, setPaymentInterest] = useState("0");
    const [paymentDate, setPaymentDate] = useState(() => new Date().toISOString().slice(0, 10));
    const [paymentError, setPaymentError] = useState("");

    useEffect(() => {
        writeStoredArray("suppliers", supplierSchema, suppliers);
    }, [suppliers]);

    const activeCommitments = commitments.filter((commitment) => commitment.active);
    const monthlyServiceCosts = activeCommitments
        .filter((commitment) => commitment.type === "service")
        .reduce((total, commitment) => total + commitment.amount, 0);
    const outstandingDebt = activeCommitments
        .filter((commitment) => commitment.type !== "service")
        .reduce((total, commitment) => total + getOutstandingBalance(commitment, payments), 0);
    const orderedCommitments = [...commitments].sort((first, second) => {
        if (first.active !== second.active) return first.active ? -1 : 1;
        return (first.nextDueDate || "9999-12-31").localeCompare(second.nextDueDate || "9999-12-31");
    });

    const filteredSuppliers = suppliers.filter((supplier) => {
        const searchValue = search.toLowerCase();
        return (
            supplier.name.toLowerCase().includes(searchValue) ||
            supplier.phone.toLowerCase().includes(searchValue) ||
            supplier.email.toLowerCase().includes(searchValue)
        );
    });

    function resetForm() {
        setName("");
        setPhone("");
        setEmail("");
        setNotes("");
        setError("");
        setEditingSupplier(null);
        setShowForm(false);
    }

    function openCreateForm() {
        resetForm();
        setShowForm(true);
    }

    function openEditForm(supplier: Supplier) {
        setEditingSupplier(supplier);
        setName(supplier.name);
        setPhone(supplier.phone);
        setEmail(supplier.email);
        setNotes(supplier.notes);
        setError("");
        setShowForm(true);
    }

    function handleSubmit(event: FormEvent<HTMLFormElement>) {
        event.preventDefault();

        if (!name.trim() || name.trim().length > 120 || phone.trim().length > 40 || email.trim().length > 254 || notes.trim().length > 2_000) {
            setError("Le nom du fournisseur est obligatoire.");
            return;
        }

        const supplierResult = supplierSchema.safeParse({
            id: editingSupplier?.id ?? `F-${Date.now()}`,
            name: name.trim(),
            phone: phone.trim(),
            email: email.trim(),
            notes: notes.trim(),
        });
        if (!supplierResult.success) {
            setError("Vérifiez les coordonnées du fournisseur et leur longueur.");
            return;
        }

        if (editingSupplier) {
            setSuppliers((currentSuppliers) =>
                currentSuppliers.map((supplier) =>
                    supplier.id === editingSupplier.id
                        ? supplierResult.data
                        : supplier
                )
            );
        } else {
            setSuppliers((currentSuppliers) => [supplierResult.data, ...currentSuppliers]);
        }

        resetForm();
    }

    function handleDelete(supplierId: string) {
        if (!window.confirm("Voulez-vous vraiment supprimer ce fournisseur ?")) {
            return;
        }

        setSuppliers((currentSuppliers) =>
            currentSuppliers.filter((supplier) => supplier.id !== supplierId)
        );
    }

    function resetCommitmentForm() {
        setCommitmentSupplierId("");
        setCommitmentType("service");
        setCommitmentLabel("");
        setCommitmentAmount("");
        setMonthlyPayment("");
        setAnnualInterestRate("");
        setNextDueDate("");
        setCommitmentNotes("");
        setCommitmentError("");
        setShowCommitmentForm(false);
    }

    function handleCommitmentSubmit(event: FormEvent<HTMLFormElement>) {
        event.preventDefault();
        setCommitmentError("");
        const supplier = suppliers.find((item) => item.id === commitmentSupplierId);
        const amount = Number(commitmentAmount);
        const plannedPayment = Number(monthlyPayment);
        const interestRate = Number(annualInterestRate);

        if (!supplier) {
            setCommitmentError("Sélectionnez un fournisseur enregistré.");
            return;
        }
        if (!commitmentLabel.trim() || commitmentLabel.trim().length > 120) {
            setCommitmentError("Ajoutez un intitulé valide pour cet engagement.");
            return;
        }
        if (!Number.isSafeInteger(amount) || amount <= 0 || amount > 1_000_000_000_000) {
            setCommitmentError(commitmentType === "service"
                ? "Le coût mensuel du service doit être un montant entier positif."
                : "Le montant de la dette doit être un montant entier positif.");
            return;
        }
        if (monthlyPayment.trim() && (!Number.isSafeInteger(plannedPayment) || plannedPayment <= 0 || plannedPayment > 1_000_000_000_000)) {
            setCommitmentError("Le montant mensuel prévu doit être un montant entier positif.");
            return;
        }
        if (commitmentType === "loan" && annualInterestRate.trim() && (!Number.isFinite(interestRate) || interestRate < 0 || interestRate > 100)) {
            setCommitmentError("Le taux annuel doit être compris entre 0 et 100 %.");
            return;
        }

        const result = supplierCommitmentSchema.safeParse({
            id: `ENG-${Date.now()}`,
            supplierId: supplier.id,
            supplierName: supplier.name,
            label: commitmentLabel.trim(),
            type: commitmentType,
            amount,
            monthlyPayment: monthlyPayment.trim() ? plannedPayment : 0,
            ...(commitmentType === "loan" && annualInterestRate.trim() ? { annualInterestRate: interestRate } : {}),
            nextDueDate,
            active: true,
            notes: commitmentNotes.trim(),
        });
        if (!result.success) {
            setCommitmentError("Vérifiez les montants et les informations de l’engagement.");
            return;
        }

        const nextCommitments = [result.data, ...commitments];
        if (!writeStoredArray("supplierCommitments", supplierCommitmentSchema, nextCommitments)) {
            setCommitmentError("Impossible d’enregistrer cet engagement dans l’espace serveur.");
            return;
        }
        setCommitments(nextCommitments);
        resetCommitmentForm();
    }

    function openPaymentForm(commitment: SupplierCommitment) {
        const balance = getOutstandingBalance(commitment, payments);
        setPayingCommitmentId(commitment.id);
        const suggestedPayment = commitment.monthlyPayment || balance;
        setPaymentAmount(String(commitment.type === "service" ? commitment.amount : Math.min(suggestedPayment, balance)));
        setPaymentInterest(commitment.type === "loan" && commitment.annualInterestRate !== undefined
            ? String(Math.min(Math.round(balance * commitment.annualInterestRate / 1200), suggestedPayment))
            : "0");
        setPaymentDate(new Date().toISOString().slice(0, 10));
        setPaymentError("");
    }

    function handlePaymentSubmit(event: FormEvent<HTMLFormElement>, commitment: SupplierCommitment) {
        event.preventDefault();
        setPaymentError("");
        const amount = Number(paymentAmount);
        const interestAmount = Number(paymentInterest);
        if (!Number.isSafeInteger(amount) || amount <= 0 || amount > 1_000_000_000_000) {
            setPaymentError("Le montant payé doit être un montant entier positif.");
            return;
        }
        if (!Number.isSafeInteger(interestAmount) || interestAmount < 0 || interestAmount > amount) {
            setPaymentError("Vérifiez la part des intérêts dans le paiement.");
            return;
        }
        if (!paymentDate || !Number.isFinite(Date.parse(paymentDate))) {
            setPaymentError("Choisissez une date de paiement valide.");
            return;
        }

        const paymentResult = supplierPaymentSchema.safeParse({
            id: `REG-${Date.now()}`,
            commitmentId: commitment.id,
            amount,
            interestAmount,
            date: `${paymentDate}T12:00:00.000Z`,
            notes: "",
        });
        if (!paymentResult.success) {
            setPaymentError("Les informations de paiement ne sont pas valides.");
            return;
        }
        if (commitment.type !== "service" && amount - interestAmount > getOutstandingBalance(commitment, payments)) {
            setPaymentError("La part remboursée dépasse le solde restant dû.");
            return;
        }

        const nextPayments = [...payments, paymentResult.data];
        const nextCommitments = commitments.map((item) => {
            if (item.id !== commitment.id) return item;
            const balance = getOutstandingBalance(item, nextPayments);
            return {
                ...item,
                nextDueDate: nextMonth(item.nextDueDate),
                active: item.type === "service" || balance > 0,
            };
        });
        const paymentsSaved = writeStoredArray("supplierPayments", supplierPaymentSchema, nextPayments);
        const commitmentsSaved = writeStoredArray("supplierCommitments", supplierCommitmentSchema, nextCommitments);
        if (!paymentsSaved || !commitmentsSaved) {
            setPaymentError("L’enregistrement du paiement ou du solde a échoué. Vérifiez les données avant de recommencer.");
            return;
        }
        setPayments(nextPayments);
        setCommitments(nextCommitments);
        setPayingCommitmentId(null);
    }

    function closeCommitment(commitment: SupplierCommitment) {
        if (!window.confirm(`Clôturer « ${commitment.label} » ? Il ne sera plus pris en compte dans les prévisions.`)) return;
        const nextCommitments = commitments.map((item) => (
            item.id === commitment.id ? { ...item, active: false } : item
        ));
        if (!writeStoredArray("supplierCommitments", supplierCommitmentSchema, nextCommitments)) {
            window.alert("Impossible d’enregistrer la clôture dans l’espace serveur.");
            return;
        }
        setCommitments(nextCommitments);
    }

    return (
        <div>
            <div className="mb-8 flex items-center justify-between">
                <div>
                    <p className="mb-2 text-xs font-semibold uppercase tracking-[0.2em] text-teal-600">
                        Partenaires
                    </p>
                    <h1 className="text-2xl font-bold text-slate-800">Fournisseurs</h1>
                    <p className="mt-1 text-sm text-slate-500">
                        Gardez les contacts de vos partenaires d'approvisionnement à portée de main.
                    </p>
                </div>
                {canEdit && <button
                    type="button"
                    onClick={openCreateForm}
                    className="flex items-center gap-2 rounded-xl bg-teal-600 px-4 py-2.5 text-sm font-semibold text-white transition hover:bg-teal-700"
                >
                    <Plus size={17} />
                    Ajouter un fournisseur
                </button>}
            </div>

            <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
                <div className="rounded-2xl border border-slate-200 bg-white p-5">
                    <div className="flex items-center justify-between">
                        <p className="text-sm font-medium text-slate-500">Fournisseurs enregistrés</p>
                        <Building2 size={20} className="text-teal-600" />
                    </div>
                    <p className="mt-2 text-2xl font-bold text-slate-800">{suppliers.length}</p>
                </div>
                <div className="rounded-2xl border border-slate-200 bg-white p-5">
                    <p className="text-sm font-medium text-slate-500">Résultats affichés</p>
                    <p className="mt-2 text-2xl font-bold text-slate-800">{filteredSuppliers.length}</p>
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
                                {editingSupplier ? "Modifier le fournisseur" : "Ajouter un fournisseur"}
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
                            <label className="text-sm font-medium text-slate-700" htmlFor="supplier-name">
                                Nom de l'entreprise
                            </label>
                            <input
                                id="supplier-name"
                                type="text"
                                maxLength={120}
                                value={name}
                                onChange={(event) => setName(event.target.value)}
                                placeholder="Ex : Distribution Sénégal"
                                className="mt-2 w-full rounded-xl border border-slate-200 px-4 py-2.5 text-sm outline-none focus:border-teal-500 focus:ring-2 focus:ring-teal-100"
                            />
                        </div>
                        <div>
                            <label className="text-sm font-medium text-slate-700" htmlFor="supplier-phone">
                                Téléphone
                            </label>
                            <input
                                id="supplier-phone"
                                type="tel"
                                maxLength={40}
                                value={phone}
                                onChange={(event) => setPhone(event.target.value)}
                                placeholder="Ex : 77 000 00 00"
                                className="mt-2 w-full rounded-xl border border-slate-200 px-4 py-2.5 text-sm outline-none focus:border-teal-500 focus:ring-2 focus:ring-teal-100"
                            />
                        </div>
                        <div>
                            <label className="text-sm font-medium text-slate-700" htmlFor="supplier-email">
                                E-mail
                            </label>
                            <input
                                id="supplier-email"
                                type="email"
                                maxLength={254}
                                value={email}
                                onChange={(event) => setEmail(event.target.value)}
                                placeholder="Ex : contact@example.com"
                                className="mt-2 w-full rounded-xl border border-slate-200 px-4 py-2.5 text-sm outline-none focus:border-teal-500 focus:ring-2 focus:ring-teal-100"
                            />
                        </div>
                        <div>
                            <label className="text-sm font-medium text-slate-700" htmlFor="supplier-notes">
                                Notes
                            </label>
                            <input
                                id="supplier-notes"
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
                            {editingSupplier ? "Enregistrer" : "Ajouter le fournisseur"}
                        </button>
                    </div>
                </form>
            )}

            <div className="mt-6 overflow-hidden rounded-2xl border border-slate-200 bg-white">
                <div className="flex flex-col gap-4 border-b border-slate-100 p-5 md:flex-row md:items-center md:justify-between">
                    <div>
                        <h2 className="font-semibold text-slate-800">Répertoire fournisseurs</h2>
                        <p className="mt-1 text-sm text-slate-500">
                            {filteredSuppliers.length} fournisseur{filteredSuppliers.length > 1 ? "s" : ""} affiché{filteredSuppliers.length > 1 ? "s" : ""}
                        </p>
                    </div>
                    <div className="flex items-center gap-3 rounded-xl border border-slate-200 px-4 py-2.5">
                        <Search size={16} className="text-slate-400" />
                        <input
                            type="text"
                            maxLength={100}
                            placeholder="Rechercher un fournisseur..."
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
                                <th className="px-5 py-3 font-semibold text-slate-600">Entreprise</th>
                                <th className="px-5 py-3 font-semibold text-slate-600">Téléphone</th>
                                <th className="px-5 py-3 font-semibold text-slate-600">E-mail</th>
                                <th className="px-5 py-3 font-semibold text-slate-600">Notes</th>
                                {canEdit && <th className="px-5 py-3 font-semibold text-slate-600">Actions</th>}
                            </tr>
                        </thead>
                        <tbody>
                            {filteredSuppliers.length === 0 ? (
                                <tr>
                                    <td colSpan={canEdit ? 5 : 4} className="px-5 py-10 text-center text-sm text-slate-500">
                                        Aucun fournisseur enregistré.
                                    </td>
                                </tr>
                            ) : (
                                filteredSuppliers.map((supplier) => (
                                    <tr key={supplier.id} className="border-b border-slate-100">
                                        <td className="px-5 py-4 font-medium text-slate-800">{supplier.name}</td>
                                        <td className="px-5 py-4 text-slate-500">
                                            <span className="inline-flex items-center gap-2">
                                                <Phone size={14} />
                                                {supplier.phone || "—"}
                                            </span>
                                        </td>
                                        <td className="px-5 py-4 text-slate-500">
                                            <span className="inline-flex items-center gap-2">
                                                <Mail size={14} />
                                                {supplier.email || "—"}
                                            </span>
                                        </td>
                                        <td className="px-5 py-4 text-slate-500">{supplier.notes || "—"}</td>
                                        {canEdit && <td className="px-5 py-4">
                                            <div className="flex items-center gap-3">
                                                <button
                                                    type="button"
                                                    onClick={() => openEditForm(supplier)}
                                                    className="inline-flex items-center gap-1 text-sm font-medium text-teal-600 hover:text-teal-700"
                                                >
                                                    <Pencil size={14} />
                                                    Modifier
                                                </button>
                                                <button
                                                    type="button"
                                                    onClick={() => handleDelete(supplier.id)}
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

            <section className="mt-8 space-y-5">
                <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
                    <div>
                        <p className="mb-1 text-xs font-semibold uppercase tracking-[0.18em] text-teal-700">Suivi financier</p>
                        <h2 className="text-xl font-bold text-slate-900">Services, prêts et remboursements</h2>
                        <p className="mt-1 max-w-2xl text-sm leading-5 text-slate-500">
                            Notez les coûts récurrents, les dettes et chaque règlement pour alimenter les prévisions de trésorerie et de bénéfice.
                        </p>
                    </div>
                    {canEdit && <button
                        type="button"
                        disabled={suppliers.length === 0}
                        onClick={() => {
                            resetCommitmentForm();
                            setCommitmentSupplierId(suppliers[0]?.id ?? "");
                            setShowCommitmentForm(true);
                        }}
                        className="inline-flex shrink-0 items-center justify-center gap-2 rounded-xl bg-teal-700 px-4 py-2.5 text-sm font-semibold text-white transition hover:bg-teal-800 disabled:cursor-not-allowed disabled:opacity-50"
                    >
                        <Plus size={17} />
                        Ajouter un engagement
                    </button>}
                </div>

                {suppliers.length === 0 && (
                    <p className="rounded-2xl border border-amber-200 bg-amber-50 p-4 text-sm text-amber-900">
                        Enregistrez d’abord un fournisseur pour lui associer un service, un prêt ou un remboursement.
                    </p>
                )}

                <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
                    <article className="rounded-2xl border border-slate-200 bg-white p-5">
                        <p className="text-sm font-medium text-slate-500">Services mensuels actifs</p>
                        <p className="mt-2 text-2xl font-bold text-slate-900">{formatCurrency(monthlyServiceCosts)}</p>
                    </article>
                    <article className="rounded-2xl border border-slate-200 bg-white p-5">
                        <p className="text-sm font-medium text-slate-500">Reste à rembourser</p>
                        <p className="mt-2 text-2xl font-bold text-slate-900">{formatCurrency(outstandingDebt)}</p>
                    </article>
                    <article className="rounded-2xl border border-slate-200 bg-white p-5">
                        <p className="text-sm font-medium text-slate-500">Engagements actifs</p>
                        <p className="mt-2 text-2xl font-bold text-slate-900">{activeCommitments.length}</p>
                    </article>
                </div>

                {canEdit && showCommitmentForm && (
                    <form onSubmit={handleCommitmentSubmit} className="rounded-2xl border border-slate-200 bg-white p-5 sm:p-6">
                        <div className="mb-5 flex items-start justify-between gap-4">
                            <div>
                                <h3 className="font-semibold text-slate-900">Nouvel engagement fournisseur</h3>
                                <p className="mt-1 text-sm text-slate-500">Les taux et montants servent aux estimations, pas à une comptabilité certifiée.</p>
                            </div>
                            <button type="button" onClick={resetCommitmentForm} className="rounded-lg p-2 text-slate-400 hover:bg-slate-100" aria-label="Fermer le formulaire d’engagement">
                                <X size={18} />
                            </button>
                        </div>
                        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-3">
                            <div>
                                <label htmlFor="commitment-supplier" className="text-sm font-medium text-slate-700">Fournisseur</label>
                                <select id="commitment-supplier" required value={commitmentSupplierId} onChange={(event) => setCommitmentSupplierId(event.target.value)} className="mt-2 w-full rounded-xl border border-slate-200 px-4 py-2.5 text-sm">
                                    <option value="">Choisir un fournisseur</option>
                                    {suppliers.map((supplier) => <option key={supplier.id} value={supplier.id}>{supplier.name}</option>)}
                                </select>
                            </div>
                            <div>
                                <label htmlFor="commitment-type" className="text-sm font-medium text-slate-700">Type d’engagement</label>
                                <select id="commitment-type" value={commitmentType} onChange={(event) => setCommitmentType(event.target.value as SupplierCommitment["type"])} className="mt-2 w-full rounded-xl border border-slate-200 px-4 py-2.5 text-sm">
                                    {Object.entries(commitmentTypeLabels).map(([value, label]) => <option key={value} value={value}>{label}</option>)}
                                </select>
                            </div>
                            <div>
                                <label htmlFor="commitment-label" className="text-sm font-medium text-slate-700">Intitulé</label>
                                <input id="commitment-label" required maxLength={120} value={commitmentLabel} onChange={(event) => setCommitmentLabel(event.target.value)} placeholder="Ex. livraison, avance de trésorerie" className="mt-2 w-full rounded-xl border border-slate-200 px-4 py-2.5 text-sm" />
                            </div>
                            <div>
                                <label htmlFor="commitment-amount" className="text-sm font-medium text-slate-700">
                                    {commitmentType === "service" ? "Coût mensuel (FCFA)" : "Montant initial dû (FCFA)"}
                                </label>
                                <input id="commitment-amount" required type="number" min="1" max="1000000000000" step="1" value={commitmentAmount} onChange={(event) => setCommitmentAmount(event.target.value)} className="mt-2 w-full rounded-xl border border-slate-200 px-4 py-2.5 text-sm" />
                            </div>
                            {commitmentType !== "service" && (
                                <div>
                                    <label htmlFor="commitment-monthly-payment" className="text-sm font-medium text-slate-700">Remboursement mensuel prévu (FCFA)</label>
                                    <input id="commitment-monthly-payment" type="number" min="1" max="1000000000000" step="1" value={monthlyPayment} onChange={(event) => setMonthlyPayment(event.target.value)} placeholder="Facultatif" className="mt-2 w-full rounded-xl border border-slate-200 px-4 py-2.5 text-sm" />
                                </div>
                            )}
                            {commitmentType === "loan" && (
                                <div>
                                    <label htmlFor="commitment-interest-rate" className="text-sm font-medium text-slate-700">Taux annuel du prêt (%)</label>
                                    <input id="commitment-interest-rate" type="number" min="0" max="100" step="0.01" value={annualInterestRate} onChange={(event) => setAnnualInterestRate(event.target.value)} placeholder="Laisser vide si inconnu" className="mt-2 w-full rounded-xl border border-slate-200 px-4 py-2.5 text-sm" />
                                </div>
                            )}
                            <div>
                                <label htmlFor="commitment-due-date" className="text-sm font-medium text-slate-700">Prochaine échéance</label>
                                <input id="commitment-due-date" type="date" value={nextDueDate} onChange={(event) => setNextDueDate(event.target.value)} className="mt-2 w-full rounded-xl border border-slate-200 px-4 py-2.5 text-sm" />
                            </div>
                            <div className="sm:col-span-2 xl:col-span-3">
                                <label htmlFor="commitment-notes" className="text-sm font-medium text-slate-700">Notes</label>
                                <input id="commitment-notes" maxLength={2000} value={commitmentNotes} onChange={(event) => setCommitmentNotes(event.target.value)} placeholder="Conditions, références ou précisions utiles" className="mt-2 w-full rounded-xl border border-slate-200 px-4 py-2.5 text-sm" />
                            </div>
                        </div>
                        {commitmentType === "service" && (
                            <p className="mt-3 text-xs leading-5 text-slate-400">Le coût mensuel actif est compté comme charge estimée de chaque mois. Clôturez l’engagement lorsqu’il prend fin.</p>
                        )}
                        {commitmentType === "loan" && (
                            <p className="mt-3 text-xs leading-5 text-slate-400">Séparez les intérêts du principal lors de chaque paiement. Sans taux annuel connu, l’intérêt du prêt ne sera pas inclus dans le bénéfice estimé.</p>
                        )}
                        {commitmentError && <p role="alert" className="mt-4 text-sm font-medium text-red-600">{commitmentError}</p>}
                        <div className="mt-5 flex justify-end gap-3">
                            <button type="button" onClick={resetCommitmentForm} className="rounded-xl border border-slate-200 px-4 py-2.5 text-sm font-semibold text-slate-600">Annuler</button>
                            <button type="submit" className="rounded-xl bg-teal-700 px-4 py-2.5 text-sm font-semibold text-white hover:bg-teal-800">Enregistrer l’engagement</button>
                        </div>
                    </form>
                )}

                {orderedCommitments.length === 0 ? (
                    <div className="rounded-2xl border border-dashed border-slate-300 bg-white p-8 text-center">
                        <p className="font-semibold text-slate-800">Aucun engagement fournisseur enregistré</p>
                        <p className="mt-1 text-sm text-slate-500">Ajoutez vos frais de service ou montants à rembourser pour les intégrer aux prévisions.</p>
                    </div>
                ) : (
                    <div className="grid grid-cols-1 gap-4 xl:grid-cols-2">
                        {orderedCommitments.map((commitment) => {
                            const balance = getOutstandingBalance(commitment, payments);
                            const commitmentPayments = payments
                                .filter((payment) => payment.commitmentId === commitment.id)
                                .sort((first, second) => second.date.localeCompare(first.date));
                            const debtIsSettled = commitment.type !== "service" && balance === 0;
                            return (
                                <article key={commitment.id} className="overflow-hidden rounded-2xl border border-slate-200 bg-white">
                                    <div className="p-5">
                                        <div className="flex flex-wrap items-start justify-between gap-3">
                                            <div>
                                                <span className={`inline-flex rounded-full px-2.5 py-1 text-xs font-semibold ${commitment.type === "loan" ? "bg-violet-50 text-violet-700" : commitment.type === "service" ? "bg-blue-50 text-blue-700" : "bg-amber-50 text-amber-800"}`}>
                                                    {commitmentTypeLabels[commitment.type]}
                                                </span>
                                                <h3 className="mt-2 font-semibold text-slate-900">{commitment.label}</h3>
                                                <p className="mt-1 text-sm text-slate-500">{commitment.supplierName}</p>
                                            </div>
                                            <span className={`rounded-full px-2.5 py-1 text-xs font-semibold ${commitment.active ? "bg-emerald-50 text-emerald-700" : "bg-slate-100 text-slate-500"}`}>
                                                {commitment.active ? "Actif" : debtIsSettled ? "Soldé" : "Clôturé"}
                                            </span>
                                        </div>

                                        <div className="mt-4 grid grid-cols-2 gap-3">
                                            <div className="rounded-xl bg-slate-50 p-3">
                                                <p className="text-xs text-slate-500">{commitment.type === "service" ? "Coût mensuel" : "Solde à rembourser"}</p>
                                                <p className="mt-1 font-semibold text-slate-900">{formatCurrency(commitment.type === "service" ? commitment.amount : balance)}</p>
                                            </div>
                                            <div className="rounded-xl bg-slate-50 p-3">
                                                <p className="text-xs text-slate-500">{commitment.type === "service" ? "Prochaine facture" : "Mensualité prévue"}</p>
                                                <p className="mt-1 font-semibold text-slate-900">
                                                    {commitment.type === "service"
                                                        ? (commitment.nextDueDate ? new Date(`${commitment.nextDueDate}T12:00:00`).toLocaleDateString("fr-FR") : "Non précisée")
                                                        : (commitment.monthlyPayment > 0 ? formatCurrency(commitment.monthlyPayment) : "Non précisée")}
                                                </p>
                                            </div>
                                        </div>
                                        {commitment.type !== "service" && (
                                            <p className="mt-3 text-xs text-slate-500">
                                                {commitment.type === "loan"
                                                    ? (commitment.annualInterestRate === undefined ? "Taux d’intérêt non renseigné" : `Taux annuel : ${commitment.annualInterestRate} %`)
                                                    : "Remboursement sans calcul d’intérêt"}
                                                {commitment.nextDueDate ? ` · Échéance : ${new Date(`${commitment.nextDueDate}T12:00:00`).toLocaleDateString("fr-FR")}` : ""}
                                            </p>
                                        )}
                                        {commitment.notes && <p className="mt-3 text-sm leading-5 text-slate-600">{commitment.notes}</p>}

                                        <div className="mt-4 flex flex-wrap gap-3">
                                            {commitment.active && canEdit && <button type="button" onClick={() => openPaymentForm(commitment)} className="rounded-lg bg-teal-50 px-3 py-2 text-sm font-semibold text-teal-800 hover:bg-teal-100">
                                                {commitment.type === "service" ? "Noter un paiement" : "Enregistrer un remboursement"}
                                            </button>}
                                            {commitment.type === "service" && commitment.active && canEdit && <button type="button" onClick={() => closeCommitment(commitment)} className="rounded-lg px-3 py-2 text-sm font-medium text-slate-500 hover:bg-slate-100">
                                                Clôturer le service
                                            </button>}
                                        </div>

                                        {canEdit && payingCommitmentId === commitment.id && (
                                            <form onSubmit={(event) => handlePaymentSubmit(event, commitment)} className="mt-4 rounded-xl border border-teal-100 bg-teal-50/50 p-4">
                                                <h4 className="text-sm font-semibold text-slate-800">{commitment.type === "service" ? "Noter un paiement de service" : "Enregistrer un remboursement"}</h4>
                                                <div className="mt-3 grid grid-cols-1 gap-3 sm:grid-cols-2">
                                                    <div>
                                                        <label htmlFor={`payment-amount-${commitment.id}`} className="text-xs font-medium text-slate-600">Montant payé (FCFA)</label>
                                                        <input id={`payment-amount-${commitment.id}`} required type="number" min="1" max="1000000000000" step="1" value={paymentAmount} onChange={(event) => setPaymentAmount(event.target.value)} className="mt-1.5 w-full rounded-lg border border-slate-200 px-3 py-2 text-sm" />
                                                    </div>
                                                    {commitment.type === "loan" && (
                                                        <div>
                                                            <label htmlFor={`payment-interest-${commitment.id}`} className="text-xs font-medium text-slate-600">Dont intérêts (FCFA)</label>
                                                            <input id={`payment-interest-${commitment.id}`} type="number" min="0" max="1000000000000" step="1" value={paymentInterest} onChange={(event) => setPaymentInterest(event.target.value)} className="mt-1.5 w-full rounded-lg border border-slate-200 px-3 py-2 text-sm" />
                                                        </div>
                                                    )}
                                                    <div>
                                                        <label htmlFor={`payment-date-${commitment.id}`} className="text-xs font-medium text-slate-600">Date du paiement</label>
                                                        <input id={`payment-date-${commitment.id}`} required type="date" value={paymentDate} onChange={(event) => setPaymentDate(event.target.value)} className="mt-1.5 w-full rounded-lg border border-slate-200 px-3 py-2 text-sm" />
                                                    </div>
                                                </div>
                                                {paymentError && <p role="alert" className="mt-3 text-sm font-medium text-red-600">{paymentError}</p>}
                                                <div className="mt-3 flex justify-end gap-2">
                                                    <button type="button" onClick={() => setPayingCommitmentId(null)} className="rounded-lg px-3 py-2 text-sm font-medium text-slate-600">Annuler</button>
                                                    <button type="submit" className="rounded-lg bg-teal-700 px-3 py-2 text-sm font-semibold text-white">Valider le paiement</button>
                                                </div>
                                            </form>
                                        )}
                                    </div>

                                    {commitmentPayments.length > 0 && (
                                        <div className="border-t border-slate-100 bg-slate-50/60 px-5 py-4">
                                            <h4 className="text-xs font-semibold uppercase tracking-wide text-slate-500">Derniers paiements</h4>
                                            <div className="mt-2 space-y-2">
                                                {commitmentPayments.slice(0, 3).map((payment) => (
                                                    <div key={payment.id} className="flex items-center justify-between gap-3 text-sm">
                                                        <span className="text-slate-500">{new Date(payment.date).toLocaleDateString("fr-FR")}{payment.interestAmount > 0 ? ` · ${formatCurrency(payment.interestAmount)} d’intérêts` : ""}</span>
                                                        <span className="shrink-0 font-medium text-slate-800">{formatCurrency(payment.amount)}</span>
                                                    </div>
                                                ))}
                                            </div>
                                        </div>
                                    )}
                                </article>
                            );
                        })}
                    </div>
                )}
            </section>
        </div>
    );
}

export default Suppliers;
