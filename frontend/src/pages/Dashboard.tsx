import { AlertTriangle } from "lucide-react";
import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { Area, AreaChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import { api } from "../api";
import { ErrorBanner, PageHeader } from "../components/ui";
import { fcfa, shortDay } from "../format";
import type { Dashboard as Data } from "../types";

export default function Dashboard() {
  const [data, setData] = useState<Data | null>(null);
  const [error, setError] = useState("");

  useEffect(() => {
    api<Data>("/dashboard").then(setData).catch((err: Error) => setError(err.message));
  }, []);

  if (!data) return error ? <ErrorBanner message={error} /> : <p className="text-slate-500">Chargement…</p>;

  const cards = [
    { label: "Ventes du jour", value: fcfa(data.revenue_today), hint: `${data.sales_today} vente(s)` },
    { label: "Chiffre d'affaires (30 j)", value: fcfa(data.revenue_30d), hint: `Bénéfice : ${fcfa(data.profit_30d)}` },
    { label: "Valeur du stock", value: fcfa(data.stock_value), hint: "au prix d'achat" },
    { label: "Alertes de stock", value: String(data.low_stock_count), hint: `dont ${data.out_of_stock_count} en rupture` },
  ];
  const best = Math.max(1, ...data.top_products.map((p) => p.quantity));

  return (
    <>
      <PageHeader title="Tableau de bord" />
      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        {cards.map(({ label, value, hint }) => (
          <div key={label} className="card p-5">
            <p className="text-sm text-slate-500">{label}</p>
            <p className="mt-2 text-2xl font-bold">{value}</p>
            <p className="mt-1 text-xs text-slate-500">{hint}</p>
          </div>
        ))}
      </div>

      <div className="mt-6 grid gap-6 xl:grid-cols-3">
        <section className="card p-5 xl:col-span-2">
          <h2 className="mb-4 font-semibold">Chiffre d'affaires des 30 derniers jours</h2>
          <ResponsiveContainer width="100%" height={300}>
            <AreaChart data={data.daily} margin={{ left: 0, right: 8 }}>
              <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" vertical={false} />
              <XAxis dataKey="date" tickFormatter={shortDay} tick={{ fontSize: 12 }} minTickGap={24} />
              <YAxis tickFormatter={(v: number) => `${Math.round(v / 1000)}k`} tick={{ fontSize: 12 }} width={44} />
              <Tooltip formatter={(v: number) => [fcfa(v), "Ventes"]} labelFormatter={shortDay} />
              <Area type="linear" dataKey="revenue" stroke="#059669" strokeWidth={2} fill="#059669" fillOpacity={0.08} />
            </AreaChart>
          </ResponsiveContainer>
        </section>

        <section className="card p-5">
          <h2 className="mb-4 font-semibold">Meilleures ventes (30 j)</h2>
          <ul className="space-y-4">
            {data.top_products.map((product) => (
              <li key={product.product_id}>
                <div className="flex justify-between gap-3 text-sm">
                  <span className="truncate font-medium">{product.name}</span>
                  <span className="shrink-0 text-slate-500">{product.quantity} vendus</span>
                </div>
                <div className="mt-1.5 h-2 rounded-full bg-slate-100">
                  <div className="h-2 rounded-full bg-emerald-500" style={{ width: `${(product.quantity / best) * 100}%` }} />
                </div>
              </li>
            ))}
          </ul>
          {data.low_stock_count > 0 && (
            <Link to="/produits?stock=bas" className="btn-ghost mt-6 w-full">
              <AlertTriangle size={16} className="text-amber-600" /> Voir les produits à réapprovisionner
            </Link>
          )}
        </section>
      </div>
    </>
  );
}
