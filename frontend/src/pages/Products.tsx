import { PackagePlus, Pencil, Plus, Search, Trash2 } from "lucide-react";
import { useCallback, useEffect, useState, type FormEvent } from "react";
import { useSearchParams } from "react-router-dom";
import { api, post } from "../api";
import { useAuth } from "../auth";
import { ErrorBanner, Modal, PageHeader, StockBadge } from "../components/ui";
import { fcfa } from "../format";
import type { Category, Product } from "../types";

type Dialog =
  | { kind: "create" }
  | { kind: "edit"; product: Product }
  | { kind: "restock"; product: Product }
  | { kind: "delete"; product: Product }
  | null;

export default function Products() {
  const isAdmin = useAuth().user?.role === "admin";
  const [params] = useSearchParams();
  const [products, setProducts] = useState<Product[]>([]);
  const [categories, setCategories] = useState<Category[]>([]);
  const [search, setSearch] = useState("");
  const [categoryId, setCategoryId] = useState("");
  const [lowOnly, setLowOnly] = useState(params.get("stock") === "bas");
  const [dialog, setDialog] = useState<Dialog>(null);
  const [error, setError] = useState("");
  const close = useCallback(() => setDialog(null), []);

  const load = useCallback(() => {
    const query = new URLSearchParams();
    if (search) query.set("search", search);
    if (categoryId) query.set("category_id", categoryId);
    if (lowOnly) query.set("low_stock", "true");
    api<Product[]>(`/products?${query}`)
      .then((list) => {
        setProducts(list);
        setError("");
      })
      .catch((err: Error) => setError(err.message));
  }, [search, categoryId, lowOnly]);

  useEffect(() => {
    const timer = setTimeout(load, 200); // évite un appel à chaque frappe
    return () => clearTimeout(timer);
  }, [load]);

  useEffect(() => {
    api<Category[]>("/categories").then(setCategories).catch(() => {});
  }, []);

  const done = () => {
    close();
    load();
  };

  return (
    <>
      <PageHeader
        title="Produits"
        subtitle={`${products.length} produit(s) affiché(s)`}
        action={
          isAdmin && (
            <button className="btn-primary" onClick={() => setDialog({ kind: "create" })}>
              <Plus size={18} /> Nouveau produit
            </button>
          )
        }
      />
      <ErrorBanner message={error} />
      <div className="card mb-4 flex flex-wrap items-center gap-3 p-4">
        <div className="relative min-w-56 flex-1">
          <Search size={16} className="absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400" />
          <input className="input pl-10" placeholder="Rechercher par nom ou code…" aria-label="Rechercher" value={search} onChange={(e) => setSearch(e.target.value)} />
        </div>
        <select className="input w-auto" aria-label="Catégorie" value={categoryId} onChange={(e) => setCategoryId(e.target.value)}>
          <option value="">Toutes les catégories</option>
          {categories.map((c) => (
            <option key={c.id} value={c.id}>{c.name}</option>
          ))}
        </select>
        <label className="flex items-center gap-2 text-sm">
          <input type="checkbox" className="h-4 w-4 accent-emerald-600" checked={lowOnly} onChange={(e) => setLowOnly(e.target.checked)} />
          Stock bas uniquement
        </label>
      </div>

      <div className="card overflow-x-auto">
        <table className="w-full min-w-[720px] text-left text-sm">
          <thead className="border-b border-slate-200 text-xs uppercase tracking-wider text-slate-500">
            <tr>
              <th className="px-5 py-3">Produit</th>
              <th className="px-5 py-3">Catégorie</th>
              <th className="px-5 py-3 text-right">Prix</th>
              <th className="px-5 py-3 text-right">Quantité</th>
              <th className="px-5 py-3">Statut</th>
              {isAdmin && <th className="px-5 py-3 text-right">Actions</th>}
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100">
            {products.map((p) => (
              <tr key={p.id} className="hover:bg-slate-50">
                <td className="px-5 py-3">
                  <p className="font-medium">{p.name}</p>
                  <p className="text-xs text-slate-400">{p.sku}</p>
                </td>
                <td className="px-5 py-3 text-slate-600">{p.category?.name ?? "—"}</td>
                <td className="px-5 py-3 text-right font-medium">{fcfa(p.price)}</td>
                <td className="px-5 py-3 text-right">{p.quantity}</td>
                <td className="px-5 py-3"><StockBadge quantity={p.quantity} threshold={p.low_stock_threshold} /></td>
                {isAdmin && (
                  <td className="whitespace-nowrap px-5 py-3 text-right">
                    {([
                      ["restock", "Réapprovisionner", PackagePlus],
                      ["edit", "Modifier", Pencil],
                      ["delete", "Supprimer", Trash2],
                    ] as const).map(([kind, label, Icon]) => (
                      <button key={kind} title={label} aria-label={`${label} ${p.name}`} className="rounded-lg p-2 text-slate-500 hover:bg-slate-200 hover:text-slate-900" onClick={() => setDialog({ kind, product: p })}>
                        <Icon size={16} />
                      </button>
                    ))}
                  </td>
                )}
              </tr>
            ))}
          </tbody>
        </table>
        {products.length === 0 && <p className="p-8 text-center text-sm text-slate-500">Aucun produit trouvé.</p>}
      </div>

      {(dialog?.kind === "create" || dialog?.kind === "edit") && (
        <Modal title={dialog.kind === "create" ? "Nouveau produit" : "Modifier le produit"} onClose={close}>
          <ProductForm product={dialog.kind === "edit" ? dialog.product : undefined} categories={categories} onDone={done} />
        </Modal>
      )}
      {dialog?.kind === "restock" && (
        <Modal title="Réapprovisionner" onClose={close}>
          <RestockForm product={dialog.product} onDone={done} />
        </Modal>
      )}
      {dialog?.kind === "delete" && (
        <Modal title="Supprimer le produit" onClose={close}>
          <DeleteConfirm product={dialog.product} onCancel={close} onDone={done} />
        </Modal>
      )}
    </>
  );
}

function ProductForm({ product, categories, onDone }: { product?: Product; categories: Category[]; onDone: () => void }) {
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    const body = {
      name: String(form.get("name")).trim(),
      category_id: form.get("category_id") ? Number(form.get("category_id")) : null,
      price: Number(form.get("price")),
      cost: Number(form.get("cost")),
      low_stock_threshold: Number(form.get("low_stock_threshold")),
    };
    setBusy(true);
    try {
      if (product) {
        await api(`/products/${product.id}`, { method: "PUT", body: JSON.stringify(body) });
      } else {
        await post("/products", { ...body, sku: String(form.get("sku")).trim(), quantity: Number(form.get("quantity")) });
      }
      onDone();
    } catch (err) {
      setError((err as Error).message);
      setBusy(false);
    }
  }

  const number = (name: string, label: string, value: number) => (
    <label className="block text-sm font-medium">
      {label}
      <input name={name} type="number" min={0} step={1} required defaultValue={value} className="input mt-1.5" />
    </label>
  );

  return (
    <form onSubmit={submit} className="space-y-4">
      <ErrorBanner message={error} />
      <label className="block text-sm font-medium">
        Nom
        <input name="name" required minLength={2} defaultValue={product?.name} className="input mt-1.5" />
      </label>
      <div className="grid grid-cols-2 gap-4">
        {!product && (
          <label className="block text-sm font-medium">
            Code (SKU)
            <input name="sku" required minLength={2} className="input mt-1.5" />
          </label>
        )}
        <label className="block text-sm font-medium">
          Catégorie
          <select name="category_id" defaultValue={product?.category_id ?? ""} className="input mt-1.5">
            <option value="">Aucune</option>
            {categories.map((c) => (
              <option key={c.id} value={c.id}>{c.name}</option>
            ))}
          </select>
        </label>
        {number("price", "Prix de vente (FCFA)", product?.price ?? 0)}
        {number("cost", "Prix d'achat (FCFA)", product?.cost ?? 0)}
        {!product && number("quantity", "Quantité initiale", 0)}
        {number("low_stock_threshold", "Seuil d'alerte", product?.low_stock_threshold ?? 5)}
      </div>
      <button className="btn-primary w-full" disabled={busy}>{product ? "Enregistrer" : "Ajouter le produit"}</button>
    </form>
  );
}

function RestockForm({ product, onDone }: { product: Product; onDone: () => void }) {
  const [quantity, setQuantity] = useState(10);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  async function submit(event: FormEvent) {
    event.preventDefault();
    setBusy(true);
    try {
      await post(`/products/${product.id}/restock`, { quantity });
      onDone();
    } catch (err) {
      setError((err as Error).message);
      setBusy(false);
    }
  }

  return (
    <form onSubmit={submit} className="space-y-4">
      <ErrorBanner message={error} />
      <p className="text-sm text-slate-600">{product.name} · stock actuel : <strong>{product.quantity}</strong></p>
      <label className="block text-sm font-medium">
        Quantité reçue
        <input type="number" min={1} step={1} required className="input mt-1.5" value={quantity} onChange={(e) => setQuantity(Number(e.target.value))} />
      </label>
      <button className="btn-primary w-full" disabled={busy}>Ajouter au stock</button>
    </form>
  );
}

function DeleteConfirm({ product, onCancel, onDone }: { product: Product; onCancel: () => void; onDone: () => void }) {
  const [error, setError] = useState("");
  return (
    <div className="space-y-4">
      <ErrorBanner message={error} />
      <p className="text-sm text-slate-600">
        Supprimer <strong>{product.name}</strong> du catalogue ? L'historique des ventes sera conservé.
      </p>
      <div className="flex justify-end gap-2">
        <button className="btn-ghost" onClick={onCancel}>Annuler</button>
        <button
          className="btn bg-red-600 text-white hover:bg-red-700"
          onClick={() => api(`/products/${product.id}`, { method: "DELETE" }).then(onDone).catch((err: Error) => setError(err.message))}
        >
          Supprimer
        </button>
      </div>
    </div>
  );
}
