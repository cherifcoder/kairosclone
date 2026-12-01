"use client";

import { createContext, useCallback, useContext, useEffect, useMemo, useState } from "react";
import type { PublicUser } from "@/lib/types";

type AuthContextValue = {
  user: PublicUser | null;
  loading: boolean;
  online: boolean;
  login: (email: string, password: string) => Promise<string | null>;
  register: (data: { name: string; email: string; password: string; level: string; topics: string[] }) => Promise<string | null>;
  logout: () => Promise<void>;
  refresh: () => Promise<void>;
};

const AuthContext = createContext<AuthContextValue | null>(null);

export async function apiFetch<T>(url: string, options?: RequestInit): Promise<T> {
  const response = await fetch(url, {
    ...options,
    headers: { "Content-Type": "application/json", ...(options?.headers || {}) },
  });
  const data = (await response.json().catch(() => ({}))) as T & { error?: string };
  if (!response.ok) throw new Error(data.error || "Une erreur est survenue.");
  return data;
}

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [user, setUser] = useState<PublicUser | null>(null);
  const [loading, setLoading] = useState(true);
  const [online, setOnline] = useState(true);

  const refresh = useCallback(async () => {
    try {
      const data = await apiFetch<{ user: PublicUser | null; online: boolean }>("/api/auth/me");
      setUser(data.user);
      setOnline(data.online);
    } catch {
      setUser(null);
      setOnline(false);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => { void refresh(); }, [refresh]);

  const login = useCallback(async (email: string, password: string) => {
    try {
      const data = await apiFetch<{ user: PublicUser }>("/api/auth/login", {
        method: "POST",
        body: JSON.stringify({ email, password }),
      });
      setUser(data.user);
      return null;
    } catch (error) {
      return error instanceof Error ? error.message : "Connexion impossible.";
    }
  }, []);

  const register = useCallback(async (payload: { name: string; email: string; password: string; level: string; topics: string[] }) => {
    try {
      const data = await apiFetch<{ user: PublicUser }>("/api/auth/register", {
        method: "POST",
        body: JSON.stringify(payload),
      });
      setUser(data.user);
      return null;
    } catch (error) {
      return error instanceof Error ? error.message : "Inscription impossible.";
    }
  }, []);

  const logout = useCallback(async () => {
    await fetch("/api/auth/logout", { method: "POST" });
    setUser(null);
  }, []);

  const value = useMemo(() => ({ user, loading, online, login, register, logout, refresh }), [user, loading, online, login, register, logout, refresh]);
  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth() {
  const context = useContext(AuthContext);
  if (!context) throw new Error("useAuth doit être utilisé dans AuthProvider");
  return context;
}
