import { Printer } from "lucide-react";
import { dateTime, fcfa, paymentLabel } from "../format";
import type { Sale } from "../types";

export default function Receipt({ sale }: { sale: Sale }) {
  return (
    <>
      <div id="receipt" className="rounded-md border border-dashed border-slate-300 p-5 text-sm">
        <p className="text-center text-base font-bold">{sale.seller.shop_name}</p>
        <p className="mb-4 text-center text-xs text-slate-500">
          Reçu n° {sale.id} · {dateTime(sale.created_at)}
        </p>
        <ul className="space-y-2">
          {sale.items.map((item) => (
            <li key={item.product_id} className="flex justify-between gap-3">
              <span>{item.quantity} × {item.product.name}</span>
              <span className="shrink-0">{fcfa(item.quantity * item.unit_price)}</span>
            </li>
          ))}
        </ul>
        <div className="mt-4 flex justify-between border-t border-slate-200 pt-3 text-base font-bold">
          <span>Total</span>
          <span>{fcfa(sale.total)}</span>
        </div>
        <p className="mt-3 text-xs text-slate-500">
          Paiement : {paymentLabel[sale.payment_method]} · Servi par {sale.seller.full_name}
        </p>
      </div>
      <button className="btn-ghost mt-4 w-full" onClick={() => window.print()}>
        <Printer size={16} /> Imprimer le reçu
      </button>
    </>
  );
}
