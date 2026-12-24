import { NextResponse } from "next/server";
import { z } from "zod";
import { requireAuthenticatedUser } from "@/lib/supabase/server";
import { createSupabaseAdminClient } from "@/lib/supabase/admin";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const schema = z.object({
  deviceId: z.string().uuid(),
  deviceName: z.string().trim().min(1).max(120),
});

async function hashToken(token: string) {
  const digest = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(token));
  return Array.from(new Uint8Array(digest), byte => byte.toString(16).padStart(2,"0")).join("");
}

export async function POST(request: Request) {
  const auth = await requireAuthenticatedUser();
  if (!auth) return NextResponse.json({ error: "Authentication required." }, { status: 401 });

  let input: z.infer<typeof schema>;
  try { input = schema.parse(await request.json()); }
  catch { return NextResponse.json({ error: "Invalid device details." }, { status: 400 }); }

  try {
    const admin = createSupabaseAdminClient();
    const { data: existing } = await admin.from("Device").select("id,userId").eq("id", input.deviceId).maybeSingle();
    if (existing && existing.userId !== auth.user.id) {
      return NextResponse.json({ error: "Device identifier is already registered." }, { status: 409 });
    }

    const deviceWrite = existing
      ? await admin.from("Device").update({ deviceName: input.deviceName, lastSeenAt: new Date().toISOString() }).eq("id", input.deviceId)
      : await admin.from("Device").insert({
          id: input.deviceId,
          userId: auth.user.id,
          deviceName: input.deviceName,
          status: "UNVERIFIED",
          lastSeenAt: new Date().toISOString(),
        });
    if (deviceWrite.error) return NextResponse.json({ error: "Unable to register device." }, { status: 503 });

    const { data: sessionData } = await auth.supabase.auth.getSession();
    const session = sessionData.session;
    if (session?.access_token) {
      const tokenHash = await hashToken(session.access_token);
      const expiresAt = new Date((session.expires_at ?? Math.floor(Date.now()/1000)+3600)*1000).toISOString();
      const { data: oldSession } = await admin.from("Session").select("id").eq("tokenHash", tokenHash).maybeSingle();
      if (oldSession) {
        await admin.from("Session").update({ deviceId: input.deviceId, expiresAt, revokedAt: null }).eq("id", oldSession.id);
      } else {
        await admin.from("Session").insert({
          id: crypto.randomUUID(), userId: auth.user.id, deviceId: input.deviceId, tokenHash, expiresAt,
        });
      }
    }

    return NextResponse.json({ success: true }, { headers: { "Cache-Control": "no-store" } });
  } catch {
    return NextResponse.json({ error: "Device tracking is unavailable." }, { status: 503 });
  }
}