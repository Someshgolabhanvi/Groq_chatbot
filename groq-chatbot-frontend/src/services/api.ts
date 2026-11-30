
const BASE_URL = (
  import.meta.env.VITE_API_BASE_URL as string
).replace(/\/$/, "");

const AUTH_URL = `${BASE_URL}/api/auth`;

const REFRESH_TOKEN_KEY = "groq-refresh-token";

let accessToken: string | null = null;
let refreshPromise: Promise<string> | null = null;

export const setAuthTokens = (
  newAccessToken: string,
  newRefreshToken: string
) => {
  accessToken = newAccessToken;
  localStorage.setItem(REFRESH_TOKEN_KEY, newRefreshToken);
};

export const getAccessToken = () => accessToken;

export const getRefreshToken = () =>
  localStorage.getItem(REFRESH_TOKEN_KEY);

export const clearAuthTokens = () => {
  accessToken = null;
  localStorage.removeItem(REFRESH_TOKEN_KEY);
};

export const refreshAccessToken = async (): Promise<string> => {
  if (refreshPromise) {
    return refreshPromise;
  }

  refreshPromise = (async () => {
    const refreshToken = getRefreshToken();

    if (!refreshToken) {
      throw new Error("Your session has expired. Please log in again.");
    }

    const response = await fetch(`${AUTH_URL}/refresh`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json"
      },
      body: JSON.stringify({ refreshToken })
    });

    const data = await response.json();

    if (!response.ok || !data.accessToken || !data.refreshToken) {
      throw new Error(data.message || "Unable to refresh session.");
    }

    setAuthTokens(data.accessToken, data.refreshToken);

    return data.accessToken as string;
  })();

  try {
    return await refreshPromise;
  } catch (error) {
    clearAuthTokens();

    if (typeof window !== "undefined") {
      window.dispatchEvent(new Event("auth:expired"));
    }

    throw error;
  } finally {
    refreshPromise = null;
  }
};

export const authorizedFetch = async (
  url: string,
  options: RequestInit = {}
): Promise<Response> => {
  const makeRequest = (token: string | null) => {
    const headers = new Headers(options.headers);

    if (token) {
      headers.set("Authorization", `Bearer ${token}`);
    }

    return fetch(url, {
      ...options,
      headers
    });
  };

  let response = await makeRequest(accessToken);

  if (response.status !== 401) {
    return response;
  }

  try {
    const newToken = await refreshAccessToken();
    response = await makeRequest(newToken);
    return response;
  } catch {
    throw new Error("Your session has expired. Please log in again.");
  }
};

export const apiRequest = async <T>(
  endpoint: string,
  options: RequestInit = {}
): Promise<T> => {
  const response = await authorizedFetch(
    `${BASE_URL}${endpoint}`,
    {
      ...options,
      headers: {
        "Content-Type": "application/json",
        ...options.headers
      }
    }
  );

  const data = await response.json().catch(() => null);

  if (!response.ok) {
    throw new Error(
      data?.message || "Something went wrong."
    );
  }

  return data as T;
};

export const publicAuthRequest = async <T>(
  endpoint: string,
  body: unknown
): Promise<T> => {
  const response = await fetch(`${AUTH_URL}${endpoint}`, {
    method: "POST",
    headers: {
      "Content-Type": "application/json"
    },
    body: JSON.stringify(body)
  });

  const data = await response.json().catch(() => null);

  if (!response.ok) {
    throw new Error(
      data?.message || "Authentication request failed."
    );
  }

  return data as T;
};