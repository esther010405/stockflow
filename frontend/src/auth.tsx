import { createContext, useContext, useEffect, useState, type ReactNode } from "react";
import { api, post, token } from "./api";
import type { User } from "./types";

type Auth = {
  user: User | null;
  loading: boolean;
  login: (email: string, password: string) => Promise<void>;
  register: (data: Registration) => Promise<void>;
  logout: () => void;
};

export type Registration = { shop_name: string; full_name: string; email: string; password: string };
type Session = { access_token: string; user: User };

const AuthContext = createContext<Auth | null>(null);

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<User | null>(null);
  const [loading, setLoading] = useState(() => Boolean(token.get()));

  useEffect(() => {
    if (!token.get()) return;
    api<User>("/auth/me")
      .then(setUser)
      .catch(() => token.clear())
      .finally(() => setLoading(false));
  }, []);

  function start(session: Session) {
    token.set(session.access_token);
    setUser(session.user);
  }

  async function login(email: string, password: string) {
    const body = new URLSearchParams({ username: email, password });
    start(await api<Session>("/auth/login", { method: "POST", body }));
  }

  async function register(data: Registration) {
    start(await post<Session>("/auth/register", data));
  }

  function logout() {
    token.clear();
    setUser(null);
  }

  return (
    <AuthContext.Provider value={{ user, loading, login, register, logout }}>{children}</AuthContext.Provider>
  );
}

export function useAuth() {
  const context = useContext(AuthContext);
  if (!context) throw new Error("useAuth doit être utilisé dans AuthProvider");
  return context;
}
