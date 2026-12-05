
import {
  apiRequest,
  publicAuthRequest,
  getRefreshToken,
  refreshAccessToken
} from "./api";

export interface AuthUser {
  id: string;
  name: string;
  email: string;
}

interface AuthResponse {
  success: boolean;
  message: string;
  accessToken: string;
  refreshToken: string;
  user: AuthUser;
}

export interface RegisterResponse {
  success: boolean;
  message: string;
  requiresVerification?: boolean;
}

interface MeResponse {
  success: boolean;
  user: AuthUser;
}

interface MessageResponse {
  success: boolean;
  message: string;
}

export const registerUser = async (
  name: string,
  email: string,
  password: string
) => {
  return publicAuthRequest<RegisterResponse>("/register", {
    name,
    email,
    password
  });
};

export const loginUser = async (
  email: string,
  password: string
) => {
  return publicAuthRequest<AuthResponse>("/login", {
    email,
    password
  });
};

export const getCurrentUser = async () => {
  return apiRequest<MeResponse>("/api/auth/me");
};

export const refreshSession = async () => {
  const refreshToken = getRefreshToken();

  if (!refreshToken) {
    throw new Error("No refresh token found.");
  }

  return refreshAccessToken();
};

export const logoutUser = async () => {
  const refreshToken = getRefreshToken();

  if (!refreshToken) return;

  await publicAuthRequest<{ success: boolean }>(
    "/logout",
    { refreshToken }
  );
};

export const verifyEmail = async (token: string) => {
  return publicAuthRequest<MessageResponse>("/verify-email", {
    token
  });
};

export const resendVerification = async (email: string) => {
  return publicAuthRequest<MessageResponse>(
    "/resend-verification",
    { email }
  );
};

export const requestPasswordReset = async (email: string) => {
  return publicAuthRequest<MessageResponse>(
    "/forgot-password",
    { email }
  );
};

export const resetPassword = async (
  token: string,
  password: string
) => {
  return publicAuthRequest<MessageResponse>(
    "/reset-password",
    { token, password }
  );
};

export const deleteAccount = async (password: string) => {
  return apiRequest<MessageResponse>("/api/auth/me", {
    method: "DELETE",
    body: JSON.stringify({ password })
  });
};
