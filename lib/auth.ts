import { createHash, createHmac, timingSafeEqual } from "node:crypto";

export const hash = (value: string) => createHash("sha256").update(value).digest("hex");
export const equal = (a: string, b: string) => timingSafeEqual(Buffer.from(hash(a)), Buffer.from(hash(b)));
export const hmac = (secret: string, text: string) => createHmac("sha256", secret).update(text).digest("hex");

// The admin cookie is "expiry.signature", so no session table is needed.
export function sessionCookie(secure: boolean) {
  const expires = Date.now() + 8 * 3600_000;
  const value = `${expires}.${hmac(process.env.ADMIN_PASSWORD!, String(expires))}`;
  return `mazel_admin=${value}; HttpOnly; SameSite=Strict; Path=/; Max-Age=28800${secure ? "; Secure" : ""}`;
}

export function isAdmin(req: Request) {
  const password = process.env.ADMIN_PASSWORD || "";
  const match = req.headers.get("cookie")?.match(/mazel_admin=(\d+)\.([a-f0-9]{64})/);
  if (password.length < 12 || !match) return false;
  return Number(match[1]) > Date.now() && equal(match[2], hmac(password, match[1]));
}

// Slows password guessing. Counted per visitor, kept in memory.
const failures = new Map<string, { count: number; until: number }>();
export const blocked = (ip: string) => {
  const f = failures.get(ip);
  return !!f && f.count >= 10 && f.until > Date.now();
};
export function recordFailure(ip: string) {
  const f = failures.get(ip);
  const count = f && f.until > Date.now() ? f.count + 1 : 1;
  failures.set(ip, { count, until: Date.now() + 900_000 });
}
