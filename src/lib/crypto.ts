import {
  createHash,
  createHmac,
  randomBytes,
  timingSafeEqual,
} from "crypto";
import bcrypt from "bcryptjs";

export function hashToken(token: string): string {
  return createHash("sha256").update(token).digest("hex");
}

export function generateToken(bytes = 32): string {
  return randomBytes(bytes).toString("base64url");
}

/** Server secret for HMAC cookies / capability proofs. */
export function authSecret(): string {
  const secret = process.env.AUTH_SECRET?.trim();
  if (secret) return secret;
  if (process.env.NODE_ENV === "production") {
    throw new Error("AUTH_SECRET is required in production.");
  }
  // Matches docker-compose default for local/dev only.
  return "dev-change-me";
}

/** HMAC-SHA256 (base64url) — not forgeable without AUTH_SECRET. */
export function hmacSign(message: string, secret = authSecret()): string {
  return createHmac("sha256", secret).update(message).digest("base64url");
}

export function hmacVerify(
  message: string,
  signature: string,
  secret = authSecret(),
): boolean {
  const expected = hmacSign(message, secret);
  const a = Buffer.from(expected);
  const b = Buffer.from(signature);
  if (a.length !== b.length) return false;
  return timingSafeEqual(a, b);
}

export async function hashPassword(password: string): Promise<string> {
  return bcrypt.hash(password, 12);
}

export async function verifyPassword(
  password: string,
  passwordHash: string,
): Promise<boolean> {
  return bcrypt.compare(password, passwordHash);
}
