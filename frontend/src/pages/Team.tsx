import { UserCheck, UserPlus, UserX } from "lucide-react";
import { useCallback, useEffect, useState, type FormEvent } from "react";
import { api, post } from "../api";
import { ErrorBanner, Modal, PageHeader } from "../components/ui";
import type { User } from "../types";

export default function Team() {
  const [members, setMembers] = useState<User[]>([]);
  const [open, setOpen] = useState(false);
  const [error, setError] = useState("");
  const [removing, setRemoving] = useState<User | null>(null);
  const close = useCallback(() => setOpen(false), []);
  const cancelRemove = useCallback(() => setRemoving(null), []);

  const load = useCallback(
    () => api<User[]>("/auth/team").then(setMembers).catch((err: Error) => setError(err.message)),
    [],
  );
  useEffect(() => {
    load();
  }, [load]);

  async function setActive(member: User, is_active: boolean) {
    setError("");
    try {
      await api(`/auth/team/${member.id}`, { method: "PATCH", body: JSON.stringify({ is_active }) });
      await load();
    } catch (err) {
      setError((err as Error).message);
    } finally {
      setRemoving(null);
    }
  }

  return (
    <>
      <PageHeader
        title="Équipe"
        subtitle="Les personnes qui ont accès à votre boutique"
        action={
          <button className="btn-primary" onClick={() => setOpen(true)}>
            <UserPlus size={18} /> Ajouter un compte vendeur
          </button>
        }
      />
      <ErrorBanner message={error} />
      <ul className="card divide-y divide-slate-100">
        {members.map((member) => (
          <li key={member.id} className="flex flex-wrap items-center justify-between gap-3 px-5 py-4">
            <div className={member.is_active ? "" : "opacity-50"}>
              <p className="font-medium">{member.full_name}</p>
              <p className="text-sm text-slate-500">{member.email}</p>
            </div>
            <div className="flex items-center gap-3">
              {!member.is_active && (
                <span className="rounded-full bg-red-100 px-3 py-1 text-xs font-semibold text-red-700">Accès retiré</span>
              )}
              <span className="rounded-full bg-slate-100 px-3 py-1 text-xs font-semibold text-slate-700">
                {member.role === "admin" ? "Gestion" : "Vente"}
              </span>
              {member.role === "seller" &&
                (member.is_active ? (
                  <button className="btn-ghost text-red-600" aria-label={`Retirer l'accès de ${member.full_name}`} onClick={() => setRemoving(member)}>
                    <UserX size={16} /> Retirer l'accès
                  </button>
                ) : (
                  <button className="btn-ghost" aria-label={`Réactiver ${member.full_name}`} onClick={() => setActive(member, true)}>
                    <UserCheck size={16} /> Réactiver
                  </button>
                ))}
            </div>
          </li>
        ))}
      </ul>
      {removing && (
        <Modal title="Retirer l'accès" onClose={cancelRemove}>
          <p className="text-sm text-slate-600">
            <strong>{removing.full_name}</strong> sera déconnecté et ne pourra plus accéder à la boutique. Ses
            ventes restent dans l'historique, et vous pourrez réactiver le compte à tout moment.
          </p>
          <div className="mt-5 flex justify-end gap-2">
            <button className="btn-ghost" onClick={cancelRemove}>Annuler</button>
            <button className="btn bg-red-600 text-white hover:bg-red-700" onClick={() => setActive(removing, false)}>
              Confirmer le retrait
            </button>
          </div>
        </Modal>
      )}
      {open && (
        <Modal title="Nouveau compte vendeur" onClose={close}>
          <SellerForm
            onDone={() => {
              close();
              load();
            }}
          />
        </Modal>
      )}
    </>
  );
}

function SellerForm({ onDone }: { onDone: () => void }) {
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const body = Object.fromEntries(new FormData(event.currentTarget));
    setBusy(true);
    try {
      await post("/auth/team", body);
      onDone();
    } catch (err) {
      setError((err as Error).message);
      setBusy(false);
    }
  }

  return (
    <form onSubmit={submit} className="space-y-4">
      <ErrorBanner message={error} />
      <label className="block text-sm font-medium">
        Nom complet
        <input name="full_name" required minLength={2} className="input mt-1.5" />
      </label>
      <label className="block text-sm font-medium">
        Email
        <input name="email" type="email" required autoComplete="off" className="input mt-1.5" />
      </label>
      <label className="block text-sm font-medium">
        Mot de passe provisoire (8 caractères minimum)
        <input name="password" type="password" required minLength={8} autoComplete="new-password" className="input mt-1.5" />
      </label>
      <button className="btn-primary w-full" disabled={busy}>Créer le compte</button>
    </form>
  );
}
