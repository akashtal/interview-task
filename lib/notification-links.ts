import { equal, hmac } from "./auth";

type Scope = "registration" | "receipt";
const lifetime = 90 * 24 * 3600_000;
function secret() {
  const value = process.env.NOTIFICATION_LINK_SECRET || "";
  if (value.length < 32) throw new Error("Notification link configuration required");
  return value;
}
export function linkToken(id: string, scope: Scope, now = Date.now()) {
  const expires = now + lifetime;
  return `v1.${expires}.${hmac(secret(), `${scope}:${id}:${expires}`)}`;
}
export function validLinkToken(id: string, scope: Scope, token: string, now = Date.now()) {
  const match = /^v1\.(\d{13})\.([a-f0-9]{64})$/.exec(token);
  if (!match || Number(match[1]) <= now || Number(match[1]) > now + lifetime) return false;
  try { return equal(match[2], hmac(secret(), `${scope}:${id}:${match[1]}`)); }
  catch { return false; }
}
export function notificationLinks(id: string) {
  const site = new URL(process.env.SITE_URL || "");
  if (site.protocol !== "https:" && site.hostname !== "localhost") throw new Error("Public HTTPS SITE_URL required");
  const suffix = `${id}.${linkToken(id, "registration")}`;
  return {
    suffix, visit: `${site.origin}/status#${suffix}`,
    receipt: `${site.origin}/api/receipt?id=${encodeURIComponent(id)}&token=${linkToken(id, "receipt")}`,
    admin: `${site.origin}/admin`,
  };
}
