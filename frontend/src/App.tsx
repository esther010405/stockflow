import { Navigate, Route, Routes } from "react-router-dom";
import { useAuth } from "./auth";
import Layout from "./components/Layout";
import Dashboard from "./pages/Dashboard";
import Login from "./pages/Login";
import NewSale from "./pages/NewSale";
import Products from "./pages/Products";
import Register from "./pages/Register";
import Sales from "./pages/Sales";
import Team from "./pages/Team";

export default function App() {
  const { user, loading } = useAuth();
  if (loading) return <p className="p-8 text-slate-500">Chargement…</p>;

  return (
    <Routes>
      <Route path="/connexion" element={<Login />} />
      <Route path="/inscription" element={<Register />} />
      <Route element={user ? <Layout /> : <Navigate to="/connexion" replace />}>
        <Route index element={user?.role === "admin" ? <Dashboard /> : <Navigate to="/vente" replace />} />
        <Route path="vente" element={<NewSale />} />
        <Route path="produits" element={<Products />} />
        <Route path="historique" element={<Sales />} />
        <Route path="equipe" element={user?.role === "admin" ? <Team /> : <Navigate to="/vente" replace />} />
      </Route>
      <Route path="*" element={<Navigate to="/" replace />} />
    </Routes>
  );
}
