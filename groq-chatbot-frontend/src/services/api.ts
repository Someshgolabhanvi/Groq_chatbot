const configuredBaseUrl = import.meta.env.VITE_API_BASE_URL?.trim();
const BASE_URL = (configuredBaseUrl || (import.meta.env.DEV ? "http://localhost:5000" : "")).replace(/\/+$/, "");

if (!BASE_URL) {
  throw new Error("VITE_API_BASE_URL must be configured for production builds.");
}

const AUTH_URL = `${BASE_URL}/api/auth`;
const REFRESH_TOKEN_KEY = "groq-refresh-token";

let accessToken: string | null = null;
let refreshPromise: Promise<string> | null = null;

const readResponse = async (response: Response): Promise<unknown> => {
  const contentType = response.headers.get("content-type") || "";
  if (contentType.includes("application/json")) {
    return response.json().catch(() => null);
  }
  return response.text().catch(() => "");
};

const getErrorMessage = (data: unknown, fallback: string): string => {
  if (data && typeof data === "object" && "message" in data) {
    const message = (data as { message?: unknown }).message;
    if (typeof message === "string" && message.trim()) return message;
  }
  return fallback;
};

export const setAuthTokens = (newAccessToken: string, newRefreshToken: string) => {
  accessToken = newAccessToken;
  localStorage.setItem(REFRESH_TOKEN_KEY, newRefreshToken);
};

export const getAccessToken = () => accessToken;
export const getRefreshToken = () => localStorage.getItem(REFRESH_TOKEN_KEY);

export const clearAuthTokens = () => {
  accessToken = null;
  localStorage.removeItem(REFRESH_TOKEN_KEY);
};

export const refreshAccessToken = async (): Promise<string> => {
  if (refreshPromise) return refreshPromise;

  refreshPromise = (async () => {
    const refreshToken = getRefreshToken();
    if (!refreshToken) throw new Error("Your session has expired. Please log in again.");

    const response = await fetch(`${AUTH_URL}/refresh`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ refreshToken })
    });
    const data = await readResponse(response) as {
      accessToken?: string;
      refreshToken?: string;
      message?: string;
    } | null;

    if (!response.ok || !data?.accessToken || !data.refreshToken) {
      throw new Error(getErrorMessage(data, "Unable to refresh session."));
    }

    setAuthTokens(data.accessToken, data.refreshToken);
    return data.accessToken;
  })();

  try {
    return await refreshPromise;
  } catch (error) {
    clearAuthTokens();
    if (typeof window !== "undefined") window.dispatchEvent(new Event("auth:expired"));
    throw error;
  } finally {
    refreshPromise = null;
  }
};

interface AuthorizedFetchOptions {
  retryOnUnauthorized?: boolean;
}

export const authorizedFetch = async (
  url: string,
  options: RequestInit = {},
  authOptions: AuthorizedFetchOptions = {}
): Promise<Response> => {
  const makeRequest = (token: string | null) => {
    const headers = new Headers(options.headers);
    if (token) headers.set("Authorization", `Bearer ${token}`);
    else headers.delete("Authorization");
    return fetch(url, { ...options, headers });
  };

  let response = await makeRequest(accessToken);
  if (response.status !== 401 || !authOptions.retryOnUnauthorized) return response;

  const newToken = await refreshAccessToken();
  response = await makeRequest(newToken);
  return response;
};

export const apiRequest = async <T>(endpoint: string, options: RequestInit = {}): Promise<T> => {
  const headers = new Headers(options.headers);
  if (!headers.has("Content-Type") && options.body !== undefined) {
    headers.set("Content-Type", "application/json");
  }

  const response = await authorizedFetch(`${BASE_URL}${endpoint}`, { ...options, headers }, {
    retryOnUnauthorized: true
  });
  const data = await readResponse(response);

  if (!response.ok) throw new Error(getErrorMessage(data, "Something went wrong."));
  return data as T;
};

export const publicAuthRequest = async <T>(endpoint: string, body: unknown): Promise<T> => {
  const response = await fetch(`${AUTH_URL}${endpoint}`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body)
  });
  const data = await readResponse(response);
  if (!response.ok) throw new Error(getErrorMessage(data, "Authentication request failed."));
  return data as T;
};
