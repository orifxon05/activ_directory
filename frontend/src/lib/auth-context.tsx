"use client";

import * as React from "react";
import { useRouter, usePathname } from "next/navigation";
import {
  clearTokens,
  fetchCurrentAdmin,
  getAccessToken,
  loginAdmin,
  logoutAdmin,
  refreshSession,
  type AdminUserProfile,
  type AdminUserWithPermissions,
} from "@/lib/auth-api";

interface AuthContextValue {
  user: AdminUserProfile | null;
  permissions: string[];
  isAuthenticated: boolean;
  isLoading: boolean;
  login: (username: string, password: string) => Promise<{ ok: boolean; error: string | null }>;
  logout: () => Promise<void>;
  hasPermission: (permission: string) => boolean;
  refreshUser: () => Promise<void>;
}

const AuthContext = React.createContext<AuthContextValue | null>(null);

export function useAuth(): AuthContextValue {
  const ctx = React.useContext(AuthContext);
  if (!ctx) {
    throw new Error("useAuth must be used within AuthProvider");
  }
  return ctx;
}

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const router = useRouter();
  const pathname = usePathname();
  const [user, setUser] = React.useState<AdminUserProfile | null>(null);
  const [permissions, setPermissions] = React.useState<string[]>([]);
  const [isLoading, setIsLoading] = React.useState(true);

  const refreshUser = React.useCallback(async () => {
    const token = getAccessToken();
    if (!token) {
      setUser(null);
      setPermissions([]);
      setIsLoading(false);
      return;
    }
    const result = await fetchCurrentAdmin();
    if (result.ok && result.data) {
      setUser(result.data);
    } else if (result.statusCode === 401) {
      const refreshed = await refreshSession();
      if (refreshed.ok) {
        const retry = await fetchCurrentAdmin();
        if (retry.ok && retry.data) {
          setUser(retry.data);
        } else {
          setUser(null);
          setPermissions([]);
        }
      } else {
        setUser(null);
        setPermissions([]);
      }
    } else {
      setUser(null);
      setPermissions([]);
    }
    setIsLoading(false);
  }, []);

  React.useEffect(() => {
    void refreshUser();
  }, [refreshUser]);

  React.useEffect(() => {
    if (!isLoading && !user && pathname !== "/login") {
      router.replace("/login");
    }
  }, [isLoading, user, pathname, router]);

  const login = React.useCallback(
    async (username: string, password: string) => {
      const result = await loginAdmin(username, password);
      if (result.ok && result.data) {
        const loginUser: AdminUserWithPermissions = result.data.user;
        setUser(loginUser);
        setPermissions(loginUser.permissions ?? []);
        router.push("/");
        return { ok: true, error: null };
      }
      return { ok: false, error: result.error ?? "Login failed." };
    },
    [router]
  );

  const logout = React.useCallback(async () => {
    await logoutAdmin();
    clearTokens();
    setUser(null);
    setPermissions([]);
    router.push("/login");
  }, [router]);

  const hasPermission = React.useCallback(
    (permission: string) => permissions.includes(permission),
    [permissions]
  );

  const value = React.useMemo<AuthContextValue>(
    () => ({
      user,
      permissions,
      isAuthenticated: user !== null,
      isLoading,
      login,
      logout,
      hasPermission,
      refreshUser,
    }),
    [user, permissions, isLoading, login, logout, hasPermission, refreshUser]
  );

  if (isLoading) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-background">
        <div className="flex flex-col items-center gap-3">
          <div className="h-8 w-8 animate-spin rounded-full border-2 border-primary border-t-transparent" />
          <p className="text-sm text-muted-foreground">Verifying session…</p>
        </div>
      </div>
    );
  }

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}
