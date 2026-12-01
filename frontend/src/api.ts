const BASE = import.meta.env.VITE_API_URL ?? "http://localhost:8000";
const TOKEN_KEY = "stockflow_token";

export const token = {
  get: () => localStorage.getItem(TOKEN_KEY),
  set: (value: string) => localStorage.setItem(TOKEN_KEY, value),
  clear: () => localStorage.removeItem(TOKEN_KEY),
};

export class ApiError extends Error {
  constructor(public status: number, message: string) {
    super(message);
  }
}

export async function api<T>(path: string, options: RequestInit = {}): Promise<T> {
  const headers = new Headers(options.headers);
  const current = token.get();
  if (current) headers.set("Authorization", `Bearer ${current}`);
  if (typeof options.body === "string") headers.set("Content-Type", "application/json");

  let response: Response;
  try {
    response = await fetch(BASE + path, { ...options, headers });
  } catch {
    throw new ApiError(0, "Impossible de joindre le serveur. Vérifiez que l'API est démarrée.");
  }

  if (response.status === 401 && path !== "/auth/login") {
    token.clear();
    window.location.assign("/connexion");
  }
  if (!response.ok) {
    const body = await response.json().catch(() => null);
    const detail = typeof body?.detail === "string" ? body.detail : "Une erreur est survenue.";
    throw new ApiError(response.status, detail);
  }
  return (response.status === 204 ? undefined : await response.json()) as T;
}

export const post = <T>(path: string, body: unknown) =>
  api<T>(path, { method: "POST", body: JSON.stringify(body) });
