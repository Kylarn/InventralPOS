import { createHash, randomBytes, scrypt as scryptCallback, timingSafeEqual } from "node:crypto";
import { promisify } from "node:util";

const scryptAsync = promisify(scryptCallback) as (
  password: string,
  salt: string,
  keylen: number
) => Promise<Buffer>;

const KEY_LENGTH = 64;

export function hashToken(token: string): string {
  return createHash("sha256").update(token).digest("hex");
}

export function hashIdentifier(value: string): string {
  return createHash("sha256").update(value.trim().toLowerCase()).digest("hex");
}

export function createOpaqueToken(): string {
  return randomBytes(32).toString("base64url");
}

export async function hashPassword(password: string): Promise<string> {
  if (password.length < 8) {
    throw new Error("Password must be at least 8 characters");
  }
  const salt = randomBytes(16).toString("hex");
  const pepper = process.env.PASSWORD_PEPPER ?? "";
  const derived = await scryptAsync(`${password}${pepper}`, salt, KEY_LENGTH);
  return `scrypt$1$${salt}$${derived.toString("hex")}`;
}

export async function verifyPassword(password: string, stored: string): Promise<boolean> {
  const parts = stored.split("$");
  if (parts.length !== 4 || parts[0] !== "scrypt" || parts[1] !== "1") {
    return false;
  }
  const salt = parts[2];
  const expected = Buffer.from(parts[3], "hex");
  if (!salt || expected.length !== KEY_LENGTH) {
    return false;
  }
  const pepper = process.env.PASSWORD_PEPPER ?? "";
  const derived = await scryptAsync(`${password}${pepper}`, salt, KEY_LENGTH);
  return timingSafeEqual(derived, expected);
}
