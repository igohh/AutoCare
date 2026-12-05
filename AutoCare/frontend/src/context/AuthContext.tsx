import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
} from "react";
import type { ReactNode } from "react";

interface AuthUser {
  id: string;
  email: string;
}

interface AuthSession {
  user: AuthUser;
}

interface AuthContextValue {
  session: AuthSession | null;
  user: AuthUser | null;
  loading: boolean;
  signIn: (email: string, password: string) => Promise<string | null>;
  signUp: (email: string, password: string) => Promise<string | null>;
  signOut: () => Promise<void>;
}

const AuthContext = createContext<AuthContextValue | undefined>(undefined);

export function AuthProvider({ children }: { children: ReactNode }) {
  const [session, setSession] = useState<AuthSession | null>(null);
  const [loading, setLoading] = useState(true);
  const apiUrl =
    (import.meta.env.VITE_API_URL as string | undefined)?.replace(/\/$/, "") ||
    "/api";

  const readSession = useCallback(async () => {
    const token = localStorage.getItem("auth_token");
    if (!token) {
      setSession(null);
      setLoading(false);
      return;
    }

    try {
      const response = await fetch(`${apiUrl}/auth/session`, {
        headers: { Authorization: `Bearer ${token}` },
      });
      if (!response.ok) throw new Error("Session expired");
      const data = await response.json();
      setSession({ user: data.user });
    } catch {
      localStorage.removeItem("auth_token");
      setSession(null);
    } finally {
      setLoading(false);
    }
  }, [apiUrl]);

  useEffect(() => {
    void readSession();
  }, [readSession]);

  const authenticate = useCallback(
    async (
      path: "/api/auth/signin" | "/api/auth/signup",
      email: string,
      password: string,
    ) => {
      try {
        const response = await fetch(`${apiUrl}${path}`, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ email, password }),
        });
        const data = await response.json();
        if (!response.ok) return data.error || "Authentication failed.";
        localStorage.setItem("auth_token", data.token);
        setSession({ user: data.user });
        return null;
      } catch {
        return "Could not connect to the Flask backend.";
      }
    },
    [apiUrl],
  );

  const signIn = useCallback(
    async (email: string, password: string): Promise<string | null> =>
      authenticate("/api/auth/signin", email, password),
    [authenticate],
  );

  const signUp = useCallback(
    async (email: string, password: string): Promise<string | null> =>
      authenticate("/api/auth/signup", email, password),
    [authenticate],
  );

  const signOut = useCallback(async () => {
    localStorage.removeItem("auth_token");
    setSession(null);
  }, []);

  const value = useMemo(
    () => ({
      session,
      user: session?.user ?? null,
      loading,
      signIn,
      signUp,
      signOut,
    }),
    [session, loading, signIn, signUp, signOut],
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth(): AuthContextValue {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error("useAuth must be used within AuthProvider");
  return ctx;
}
