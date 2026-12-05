import { useCallback, useEffect, useState } from "react";
import { AuthContext } from "./auth-context";
import type { AuthProviderProps } from "./auth-context";
import { clearAuthTokens, getRefreshToken, refreshAccessToken, setAuthTokens } from "../services/api";
import { getCurrentUser, loginUser, logoutUser, registerUser,deleteAccount as deleteAccountRequest } from "../services/auth.service";

let initializationPromise: Promise<Awaited<ReturnType<typeof getCurrentUser>>["user"] | null> | null = null;

const initializeSession = () => {
  if (!initializationPromise) {
    initializationPromise = (async () => {
      if (!getRefreshToken()) return null;
      try {
        await refreshAccessToken();
        const result = await getCurrentUser();
        return result.user;
      } catch {
        clearAuthTokens();
        return null;
      }
    })().finally(() => { initializationPromise = null; });
  }
  return initializationPromise;
};

export const AuthProvider = ({ children }: AuthProviderProps) => {
  const [user, setUser] = useState<Awaited<ReturnType<typeof getCurrentUser>>["user"] | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let mounted = true;
    const handleExpiredSession = () => setUser(null);
    window.addEventListener("auth:expired", handleExpiredSession);
    void initializeSession().then((currentUser) => {
      if (mounted) { setUser(currentUser); setLoading(false); }
    });
    return () => {
      mounted = false;
      window.removeEventListener("auth:expired", handleExpiredSession);
    };
  }, []);

  const login = useCallback(async (email: string, password: string) => {
    const result = await loginUser(email, password);
    setAuthTokens(result.accessToken, result.refreshToken);
    setUser(result.user);
  }, []);

 const register = useCallback(async (name: string, email: string, password: string) => {
  return await registerUser(name, email, password);
}, []);

  const logout = useCallback(async () => {
    try { await logoutUser(); }
    catch (error) { console.error("Logout request failed:", error); }
    finally { clearAuthTokens(); setUser(null); }
  }, []);

  const deleteAccount = useCallback(async (password: string) => {
  await deleteAccountRequest(password);

  // Only clear the session after the backend confirms deletion.
  clearAuthTokens();
  setUser(null);
}, []);

  return <AuthContext.Provider value={{ user, loading, login, register, logout,deleteAccount }}>{children}</AuthContext.Provider>;
};
