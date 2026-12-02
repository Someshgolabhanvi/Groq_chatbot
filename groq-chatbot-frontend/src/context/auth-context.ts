import { createContext } from "react";
import type { ReactNode } from "react";
import type { AuthUser } from "../services/auth.service";

export interface AuthContextValue {
  user: AuthUser | null;
  loading: boolean;
  login: (email: string, password: string) => Promise<void>;
  register: (name: string, email: string, password: string) => Promise<void>;
  logout: () => Promise<void>;
}

export const AuthContext = createContext<AuthContextValue | undefined>(undefined);
export type AuthProviderProps = { children: ReactNode };
