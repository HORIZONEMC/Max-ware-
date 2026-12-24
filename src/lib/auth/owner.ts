import "server-only";
import { requireAuthenticatedUser } from "@/lib/supabase/server";

function normalizePhone(value: string) {
  return value.replace(/[\s()-]/g, "");
}

function toHex(bytes: ArrayBuffer) {
  return Array.from(new Uint8Array(bytes), (byte) => byte.toString(16).padStart(2, "0")).join("");
}

async function verifyDeviceToken(token: string) {
  const expected = process.env.OWNER_DEVICE_TOKEN_HASH?.trim().toLowerCase();
  if (!expected || !token || token.length < 32 || token.length > 256) return false;
  const digest = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(token));
  const actual = toHex(digest);
  if (actual.length !== expected.length) return false;
  let mismatch = 0;
  for (let i = 0; i < actual.length; i++) mismatch |= actual.charCodeAt(i) ^ expected.charCodeAt(i);
  return mismatch === 0;
}

export async function requireOwnerIdentity(request: Request) {
  const auth = await requireAuthenticatedUser();
  if (!auth) return null;

  const ownerEmail = process.env.OWNER_EMAIL?.trim().toLowerCase();
  const ownerPhone = process.env.OWNER_PHONE?.trim();
  if (!ownerEmail || !ownerPhone) return null;

  const emailMatches = auth.user.email?.trim().toLowerCase() === ownerEmail;
  const phoneMatches = auth.user.phone && normalizePhone(auth.user.phone) === normalizePhone(ownerPhone);
  if (!emailMatches || !phoneMatches || !auth.user.email_confirmed_at || !auth.user.phone_confirmed_at) return null;

  const cookieHeader = request.headers.get("cookie") ?? "";
  const rawCookieToken = cookieHeader.split(";").map(part => part.trim()).find(part => part.startsWith("zenx_owner_device="))?.slice("zenx_owner_device=".length);
  let cookieToken = "";
  try { cookieToken = rawCookieToken ? decodeURIComponent(rawCookieToken) : ""; } catch { cookieToken = ""; }
  const { data: activeProfile, error: profileError } = await auth.supabase.from("profiles").select("status").eq("id", auth.user.id).maybeSingle();
  if (profileError || activeProfile?.status !== "ACTIVE") return null;

  const deviceToken = request.headers.get("x-owner-device-token") ?? cookieToken;
  if (!(await verifyDeviceToken(deviceToken))) return null;

  return auth;
}

export async function requireOwner(request: Request) {
  const auth = await requireOwnerIdentity(request);
  if (!auth) return null;

  const { data: profile, error } = await auth.supabase
    .from("profiles")
    .select("role,status")
    .eq("id", auth.user.id)
    .maybeSingle();

  if (error || profile?.role !== "OWNER" || profile.status !== "ACTIVE") return null;
  return { ...auth, profile };
}