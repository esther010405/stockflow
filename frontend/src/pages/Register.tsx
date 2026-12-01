import { PackageOpen } from "lucide-react";
import { useState, type FormEvent } from "react";
import { Link, Navigate } from "react-router-dom";
import { useAuth } from "../auth";
import { ErrorBanner } from "../components/ui";

export default function Register() {
  const { user, register } = useAuth();
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  if (user) return <Navigate to="/" replace />;

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    const value = (name: string) => String(form.get(name));
    if (value("password") !== value("confirm")) {
      setError("Les deux mots de passe ne correspondent pas.");
      return;
    }
    setBusy(true);
    setError("");
    try {
      await register({
        shop_name: value("shop_name"),
        full_name: value("full_name"),
        email: value("email"),
        password: value("password"),
      });
    } catch (err) {
      setError((err as Error).message);
      setBusy(false);
    }
  }

  const field = (name: string, label: string, type: string, autoComplete: string, minLength = 2) => (
    <label className="mb-4 block text-sm font-medium">
      {label}
      <input name={name} type={type} autoComplete={autoComplete} required minLength={minLength} className="input mt-1.5" />
    </label>
  );

  return (
    <div className="flex min-h-screen items-center justify-center p-6">
      <form onSubmit={submit} className="card w-full max-w-md p-8">
        <div className="mb-6 flex items-center gap-2.5 text-xl font-bold">
          <span className="rounded-md bg-emerald-600 p-2 text-white">
            <PackageOpen size={22} />
          </span>
          StockFlow
        </div>
        <h1 className="text-2xl font-bold">Créer votre boutique</h1>
        <p className="mb-6 mt-1 text-sm text-slate-500">Vous serez le compte gérant de cette boutique.</p>
        <ErrorBanner message={error} />
        {field("shop_name", "Nom de la boutique", "text", "organization")}
        {field("full_name", "Votre nom complet", "text", "name")}
        {field("email", "Email", "email", "email")}
        {field("password", "Mot de passe (8 caractères minimum)", "password", "new-password", 8)}
        {field("confirm", "Confirmer le mot de passe", "password", "new-password", 8)}
        <button className="btn-primary mt-2 w-full" disabled={busy}>
          {busy ? "Création…" : "Créer mon compte"}
        </button>
        <p className="mt-5 text-center text-sm text-slate-500">
          Déjà inscrit ?{" "}
          <Link to="/connexion" className="font-semibold text-emerald-700 hover:underline">
            Se connecter
          </Link>
        </p>
      </form>
    </div>
  );
}
