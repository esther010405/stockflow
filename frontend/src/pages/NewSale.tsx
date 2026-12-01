import { Minus, Plus, Search, ShoppingCart, Trash2 } from "lucide-react";
import { useCallback, useEffect, useState } from "react";
import { api, post } from "../api";
import Receipt from "../components/Receipt";
import { ErrorBanner, Modal, PageHeader } from "../components/ui";
import { fcfa, paymentLabel } from "../format";
import type { PaymentMethod, Product, Sale } from "../types";

export default function NewSale() {
  const [products, setProducts] = useState<Product[]>([]);
  const [search, setSearch] = useState("");
  const [cart, setCart] = useState<Record<number, number>>({});
  const [payment, setPayment] = useState<PaymentMethod>("cash");
  const [receipt, setReceipt] = useState<Sale | null>(null);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const closeReceipt = useCallback(() => setReceipt(null), []);

  const load = useCallback(
    () => api<Product[]>("/products").then(setProducts).catch((err: Error) => setError(err.message)),
    [],
  );
  useEffect(() => {
    load();
  }, [load]);

  const term = search.trim().toLowerCase();
  const visible = products.filter((p) => `${p.name} ${p.sku}`.toLowerCase().includes(term));
  const lines = products.filter((p) => cart[p.id]).map((p) => ({ product: p, quantity: cart[p.id] }));
  const total = lines.reduce((sum, line) => sum + line.product.price * line.quantity, 0);

  function setQuantity(product: Product, quantity: number) {
    setCart((current) => {
      const next = { ...current };
      if (quantity <= 0) delete next[product.id];
      else next[product.id] = Math.min(quantity, product.quantity);
      return next;
    });
  }

  async function checkout() {
    setBusy(true);
    setError("");
    try {
      const sale = await post<Sale>("/sales", {
        payment_method: payment,
        items: lines.map((l) => ({ product_id: l.product.id, quantity: l.quantity })),
      });
      setCart({});
      setReceipt(sale);
    } catch (err) {
      setError((err as Error).message);
    } finally {
      setBusy(false);
      load(); // le stock a pu changer, même en cas d'échec
    }
  }

  return (
    <>
      <PageHeader title="Nouvelle vente" subtitle="Cliquez sur un produit pour l'ajouter au panier" />
      <ErrorBanner message={error} />
      <div className="grid gap-6 xl:grid-cols-[1fr_380px]">
        <div>
          <div className="relative mb-4">
            <Search size={16} className="absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400" />
            <input className="input pl-10" placeholder="Rechercher un produit…" aria-label="Rechercher un produit" value={search} onChange={(e) => setSearch(e.target.value)} />
          </div>
          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
            {visible.map((p) => {
              const inCart = cart[p.id] ?? 0;
              return (
                <button
                  key={p.id}
                  onClick={() => setQuantity(p, inCart + 1)}
                  disabled={inCart >= p.quantity}
                  className={`card relative p-4 text-left transition hover:border-emerald-500 disabled:cursor-not-allowed disabled:opacity-50 ${inCart ? "border-emerald-500 ring-2 ring-emerald-500/20" : ""}`}
                >
                  {inCart > 0 && (
                    <span className="absolute -right-2 -top-2 flex h-6 min-w-6 items-center justify-center rounded-full bg-emerald-600 px-1.5 text-xs font-bold text-white">
                      {inCart}
                    </span>
                  )}
                  <p className="text-xs text-slate-400">{p.category?.name}</p>
                  <p className="mt-1 font-semibold leading-snug">{p.name}</p>
                  <p className="mt-3 font-bold text-emerald-700">{fcfa(p.price)}</p>
                  <p className="text-xs text-slate-500">{p.quantity === 0 ? "Rupture de stock" : `${p.quantity} en stock`}</p>
                </button>
              );
            })}
          </div>
        </div>

        <aside className="card h-fit p-5 xl:sticky xl:top-8">
          <h2 className="mb-4 flex items-center gap-2 font-bold">
            <ShoppingCart size={18} /> Panier
          </h2>
          {lines.length === 0 ? (
            <p className="py-8 text-center text-sm text-slate-400">Le panier est vide.</p>
          ) : (
            <ul className="space-y-4">
              {lines.map(({ product, quantity }) => (
                <li key={product.id}>
                  <div className="flex justify-between gap-3 text-sm">
                    <span className="font-medium">{product.name}</span>
                    <span className="shrink-0 font-semibold">{fcfa(product.price * quantity)}</span>
                  </div>
                  <div className="mt-2 flex items-center gap-2">
                    <button aria-label="Diminuer" className="rounded-lg border p-1 hover:bg-slate-100" onClick={() => setQuantity(product, quantity - 1)}>
                      <Minus size={14} />
                    </button>
                    <span className="w-8 text-center text-sm">{quantity}</span>
                    <button aria-label="Augmenter" className="rounded-lg border p-1 hover:bg-slate-100 disabled:opacity-40" disabled={quantity >= product.quantity} onClick={() => setQuantity(product, quantity + 1)}>
                      <Plus size={14} />
                    </button>
                    <button aria-label="Retirer" className="ml-auto rounded-lg p-1.5 text-slate-400 hover:bg-red-50 hover:text-red-600" onClick={() => setQuantity(product, 0)}>
                      <Trash2 size={15} />
                    </button>
                  </div>
                </li>
              ))}
            </ul>
          )}
          <div className="mt-5 border-t border-slate-200 pt-4">
            <p className="mb-2 text-sm font-medium">Mode de paiement</p>
            <div className="grid grid-cols-3 gap-2">
              {(Object.keys(paymentLabel) as PaymentMethod[]).map((method) => (
                <button
                  key={method}
                  aria-pressed={payment === method}
                  onClick={() => setPayment(method)}
                  className={`rounded-md border px-2 py-2 text-xs font-semibold ${payment === method ? "border-emerald-600 bg-emerald-50 text-emerald-700" : "border-slate-200 text-slate-600"}`}
                >
                  {paymentLabel[method]}
                </button>
              ))}
            </div>
            <div className="my-4 flex items-baseline justify-between">
              <span className="text-slate-500">Total</span>
              <span className="text-2xl font-bold">{fcfa(total)}</span>
            </div>
            <button className="btn-primary w-full py-3" disabled={busy || lines.length === 0} onClick={checkout}>
              {busy ? "Enregistrement…" : "Encaisser"}
            </button>
          </div>
        </aside>
      </div>

      {receipt && (
        <Modal title="Vente enregistrée" onClose={closeReceipt}>
          <Receipt sale={receipt} />
        </Modal>
      )}
    </>
  );
}
