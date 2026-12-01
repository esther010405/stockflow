import { PackageOpen } from "lucide-react";
import { useState, type FormEvent } from "react";
import { Link, Navigate } from "react-router-dom";
import { useAuth } from "../auth";
import LoginVisual from "../components/LoginVisual";
import { ErrorBanner } from "../components/ui";

const demo = [
  { label: "Compte gérant", email: "admin@stockflow.bj", password: "admin123" },
  { label: "Compte vendeur", email: "vendeur@stockflow.bj", password: "vendeur123" },
];

export default function Login() {
  const { user, login } = useAuth();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  if (user) return <Navigate to="/" replace />;

  async function submit(event: FormEvent) {
    event.preventDefault();
    setBusy(true);
    setError("");
    try {
      await login(email, password);
    } catch (err) {
      setError((err as Error).message);
      setBusy(false);
    }
  }

  return (
    <div className="grid min-h-screen md:grid-cols-2">
      <LoginVisual />
      <div className="flex items-center justify-center p-6">
        <form onSubmit={submit} className="w-full max-w-sm">
          <div className="mb-8 flex items-center gap-2.5 text-xl font-bold">
            <span className="rounded-xl bg-emerald-600 p-2 text-white">
              <PackageOpen size={22} />
            </span>
            StockFlow
          </div>
          <h1 className="mb-6 text-2xl font-bold">Connexion</h1>
          <ErrorBanner message={error} />
          <label className="mb-1.5 block text-sm font-medium" htmlFor="email">Email</label>
          <input id="email" type="email" required autoComplete="username" className="input mb-4" value={email} onChange={(e) => setEmail(e.target.value)} />
          <label className="mb-1.5 block text-sm font-medium" htmlFor="password">Mot de passe</label>
          <input id="password" type="password" required autoComplete="current-password" className="input mb-6" value={password} onChange={(e) => setPassword(e.target.value)} />
          <button className="btn-primary w-full" disabled={busy}>
            {busy ? "Connexion…" : "Se connecter"}
          </button>
          <p className="mt-5 text-center text-sm text-slate-500">
            Pas encore de compte ?{" "}
            <Link to="/inscription" className="font-semibold text-emerald-700 hover:underline">
              Créer ma boutique
            </Link>
          </p>
          <div className="mt-8 rounded-xl border border-dashed border-slate-300 p-4">
            <p className="mb-3 text-xs font-semibold uppercase tracking-wider text-slate-500">Essayer la démo</p>
            <div className="grid grid-cols-2 gap-2">
              {demo.map((account) => (
                <button
                  key={account.email}
                  type="button"
                  className="btn-ghost"
                  onClick={() => {
                    setEmail(account.email);
                    setPassword(account.password);
                  }}
                >
                  {account.label}
                </button>
              ))}
            </div>
          </div>
        </form>
      </div>
    </div>
  );
}
