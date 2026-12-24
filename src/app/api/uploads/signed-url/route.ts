import { NextResponse } from "next/server";
import { z } from "zod";
import { requireAuthenticatedUser } from "@/lib/supabase/server";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const schema = z.object({ path: z.string().min(5).max(500) });

export async function POST(request: Request) {
  const auth = await requireAuthenticatedUser();
  if (!auth) return NextResponse.json({ error: "Authentication required." }, { status: 401 });

  let path: string;
  try { path = schema.parse(await request.json()).path; }
  catch { return NextResponse.json({ error: "Invalid file reference." }, { status: 400 }); }

  if (!path.startsWith(`${auth.user.id}/`) || path.includes("..")) {
    return NextResponse.json({ error: "File not found." }, { status: 404 });
  }

  const { data, error } = await auth.supabase.storage.from("zenx-ai-uploads").createSignedUrl(path, 60);
  if (error || !data) return NextResponse.json({ error: "File not found." }, { status: 404 });
  return NextResponse.json({ url: data.signedUrl }, { headers: { "Cache-Control": "no-store" } });
}