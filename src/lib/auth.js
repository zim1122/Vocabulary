import bcrypt from "bcryptjs";
import { SignJWT, jwtVerify } from "jose";
import { cookies } from "next/headers";

export const AUTH_COOKIE_NAME = "bd_vocab_token";

function getSecretKey() {
  const secret = process.env.JWT_SECRET || "bd-vocab-platform-dev-secret-key-2026-secure";
  return new TextEncoder().encode(secret);
}

export async function hashPassword(password) {
  const salt = await bcrypt.genSalt(10);
  return bcrypt.hash(password, salt);
}

export async function verifyPassword(password, hash) {
  return bcrypt.compare(password, hash);
}

export async function signToken(payload) {
  return new SignJWT(payload)
    .setProtectedHeader({ alg: "HS256" })
    .setIssuedAt()
    .setExpirationTime("30d")
    .sign(getSecretKey());
}

export async function verifyToken(token) {
  try {
    const { payload } = await jwtVerify(token, getSecretKey());
    return payload;
  } catch {
    return null;
  }
}

export async function getSessionUser() {
  try {
    const cookieStore = await cookies();
    const token = cookieStore.get(AUTH_COOKIE_NAME)?.value;
    if (!token) return null;
    const payload = await verifyToken(token);
    if (!payload || !payload.userId) return null;
    return {
      userId: payload.userId,
      email: payload.email,
      name: payload.name,
      role: payload.role || "learner",
    };
  } catch {
    return null;
  }
}

export function getPublicSessionFallback() {
  return {
    userId: "user-demo-learner",
    email: "learner@bdvocab.app",
    name: "Demo Candidate",
    role: "learner",
    isGuestFallback: true,
  };
}
