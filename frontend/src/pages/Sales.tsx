import { Eye } from "lucide-react";
import { useCallback, useEffect, useState } from "react";
import { api } from "../api";
import { useAuth } from "../auth";
import Receipt from "../components/Receipt";
import { ErrorBanner, Modal, PageHeader } from "../components/ui";
import { dateTime, fcfa, paymentLabel } from "../format";
import type { Sale } from "../types";

export default function Sales() {
  const isAdmin = useAuth().user?.role === "admin";
  const [sales, setSales] = useState<Sale[]>([]);
  const [selected, setSelected] = useState<Sale | null>(null);
  const [error, setError] = useState("");
  const close = useCallback(() => setSelected(null), []);

  useEffect(() => {
    api<Sale[]>("/sales?limit=100").then(setSales).catch((err: Error) => setError(err.message));
  }, []);

  return (
    <>
      <PageHeader title="Historique des ventes" subtitle={isAdmin ? "Les 100 dernières ventes" : "Vos 100 dernières ventes"} />
      <ErrorBanner message={error} />
      <div className="card relative overflow-x-auto">
        <table className="w-full min-w-[680px] text-left text-sm">
          <thead className="border-b border-slate-200 text-xs uppercase tracking-wider text-slate-500">
            <tr>
              <th className="px-5 py-3">N°</th>
              <th className="px-5 py-3">Date</th>
              <th className="px-5 py-3">Vendeur</th>
              <th className="px-5 py-3">Paiement</th>
              <th className="px-5 py-3 text-right">Total</th>
              <th className="px-5 py-3"><span className="sr-only">Reçu</span></th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100">
            {sales.map((sale) => (
              <tr key={sale.id} className="hover:bg-slate-50">
                <td className="px-5 py-3 font-medium">#{sale.id}</td>
                <td className="px-5 py-3 text-slate-600">{dateTime(sale.created_at)}</td>
                <td className="px-5 py-3">{sale.seller.full_name}</td>
                <td className="px-5 py-3">{paymentLabel[sale.payment_method]}</td>
                <td className="px-5 py-3 text-right font-semibold">{fcfa(sale.total)}</td>
                <td className="px-5 py-3 text-right">
                  <button aria-label={`Voir le reçu ${sale.id}`} className="rounded-lg p-2 text-slate-500 hover:bg-slate-200" onClick={() => setSelected(sale)}>
                    <Eye size={16} />
                  </button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
        {sales.length === 0 && !error && <p className="p-8 text-center text-sm text-slate-500">Aucune vente pour le moment.</p>}
      </div>
      {selected && (
        <Modal title={`Vente #${selected.id}`} onClose={close}>
          <Receipt sale={selected} />
        </Modal>
      )}
    </>
  );
}
