
import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useState
} from "react";

import type { ReactNode } from "react";

import {
  clearAuthTokens,
  getRefreshToken,
  refreshAccessToken,
  setAuthTokens
} from "../services/api";

import {
  getCurrentUser,
  loginUser,
  logoutUser,
  registerUser
} from "../services/auth.service";

import type { AuthUser } from "../services/auth.service";

interface AuthContextValue {
  user: AuthUser | null;
  loading: boolean;
  login: (email: string, password: string) => Promise<void>;
  register: (
    name: string,
    email: string,
    password: string
  ) => Promise<void>;
  logout: () => Promise<void>;
}

const AuthContext = createContext<AuthContextValue | undefined>(
  undefined
);

// Prevent duplicate refresh-token rotation during React StrictMode.
let initializationPromise: Promise<AuthUser | null> | null = null;

const initializeSession = (): Promise<AuthUser | null> => {
  if (!initializationPromise) {
    initializationPromise = (async () => {
      if (!getRefreshToken()) {
        return null;
      }

      try {
        await refreshAccessToken();

        const result = await getCurrentUser();

        return result.user;
      } catch {
        clearAuthTokens();
        return null;
      }
    })().finally(() => {
      initializationPromise = null;
    });
  }

  return initializationPromise;
};

export const AuthProvider = ({
  children
}: {
  children: ReactNode;
}) => {
  const [user, setUser] = useState<AuthUser | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let mounted = true;

    initializeSession().then((currentUser) => {
      if (mounted) {
        setUser(currentUser);
        setLoading(false);
      }
    });

    const handleExpiredSession = () => {
      setUser(null);
    };

    window.addEventListener("auth:expired", handleExpiredSession);

    return () => {
      mounted = false;
      window.removeEventListener(
        "auth:expired",
        handleExpiredSession
      );
    };
  }, []);

  const login = useCallback(
    async (email: string, password: string) => {
      const result = await loginUser(email, password);

      setAuthTokens(
        result.accessToken,
        result.refreshToken
      );

      setUser(result.user);
    },
    []
  );

    const register = useCallback(
    async (name: string, email: string, password: string) => {
        await registerUser(name, email, password);
    },
    []
    );

  const logout = useCallback(async () => {
    try {
      await logoutUser();
    } catch (error) {
      console.error("Logout request failed:", error);
    } finally {
      clearAuthTokens();
      setUser(null);
    }
  }, []);

  return (
    <AuthContext.Provider
      value={{
        user,
        loading,
        login,
        register,
        logout
      }}
    >
      {children}
    </AuthContext.Provider>
  );
};

export const useAuth = () => {
  const context = useContext(AuthContext);

  if (!context) {
    throw new Error(
      "useAuth must be used inside AuthProvider."
    );
  }

  return context;
};