import { LayoutDashboard, LogOut, Package, PackageOpen, Receipt, ShoppingCart, Users } from "lucide-react";
import { NavLink, Outlet } from "react-router-dom";
import { useAuth } from "../auth";

export default function Layout() {
  const { user, logout } = useAuth();
  const links = [
    ...(user?.role === "admin" ? [{ to: "/", label: "Tableau de bord", icon: LayoutDashboard }] : []),
    { to: "/vente", label: "Nouvelle vente", icon: ShoppingCart },
    { to: "/produits", label: "Produits", icon: Package },
    { to: "/historique", label: "Ventes", icon: Receipt },
    ...(user?.role === "admin" ? [{ to: "/equipe", label: "Équipe", icon: Users }] : []),
  ];

  return (
    <div className="min-h-screen lg:flex">
      <aside className="flex flex-col bg-slate-900 p-4 text-slate-300 lg:sticky lg:top-0 lg:h-screen lg:w-64">
        <div className="flex items-center justify-between gap-2 px-2 lg:mb-8">
          <div className="flex items-center gap-2.5 text-lg font-bold text-white">
            <span className="rounded-md bg-emerald-500 p-2">
              <PackageOpen size={20} />
            </span>
            StockFlow
          </div>
          <button onClick={logout} aria-label="Se déconnecter" className="rounded-lg p-2 hover:bg-white/10 lg:hidden">
            <LogOut size={18} />
          </button>
        </div>
        <nav className="mt-3 flex gap-1 overflow-x-auto lg:mt-0 lg:flex-col">
          {links.map(({ to, label, icon: Icon }) => (
            <NavLink
              key={to}
              to={to}
              end
              className={({ isActive }) =>
                `flex items-center gap-3 whitespace-nowrap rounded-md px-3 py-2.5 text-sm font-medium transition ${
                  isActive ? "bg-emerald-600 text-white" : "hover:bg-white/10"
                }`
              }
            >
              <Icon size={18} />
              {label}
            </NavLink>
          ))}
        </nav>
        <div className="mt-auto hidden border-t border-white/10 pt-4 lg:block">
          <p className="px-2 text-sm font-semibold text-white">{user?.full_name}</p>
          <p className="px-2 text-xs text-slate-400">
            {user?.shop_name} · {user?.role === "admin" ? "Gestion" : "Vente"}
          </p>
          <button onClick={logout} className="mt-3 flex w-full items-center gap-3 rounded-md px-2 py-2 text-sm hover:bg-white/10">
            <LogOut size={18} /> Se déconnecter
          </button>
        </div>
      </aside>
      <main className="min-w-0 flex-1 p-5 lg:p-8">
        <Outlet />
      </main>
    </div>
  );
}
