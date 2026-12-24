import { NextResponse } from "next/server";
import { requireAuthenticatedUser } from "@/lib/supabase/server";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const MAX_BYTES = 10 * 1024 * 1024;
const ALLOWED_TYPES = new Set([
  "image/jpeg", "image/png", "image/webp", "image/gif",
  "application/pdf", "text/plain", "text/markdown",
]);

function safeFilename(name: string) {
  return name.normalize("NFKC").replace(/[^a-zA-Z0-9._-]/g, "_").slice(-100) || "upload";
}

export async function POST(request: Request) {
  const auth = await requireAuthenticatedUser();
  if (!auth) return NextResponse.json({ error: "Authentication required." }, { status: 401 });

  const { data: allowed, error: limitError } = await auth.supabase.rpc("consume_user_rate_limit", {
    bucket_name: "upload",
    max_requests: 10,
    window_seconds: 600,
  });
  if (limitError) return NextResponse.json({ error: "Rate limit service unavailable." }, { status: 503 });
  if (!allowed) return NextResponse.json({ error: "Upload limit reached. Try again later." }, { status: 429 });

  let form: FormData;
  try { form = await request.formData(); }
  catch { return NextResponse.json({ error: "Invalid upload request." }, { status: 400 }); }

  const file = form.get("file");
  if (!(file instanceof File)) return NextResponse.json({ error: "Choose a file to upload." }, { status: 400 });
  if (file.size < 1 || file.size > MAX_BYTES) return NextResponse.json({ error: "Files must be smaller than 10 MB." }, { status: 413 });
  if (!ALLOWED_TYPES.has(file.type)) return NextResponse.json({ error: "This file type is not supported." }, { status: 415 });

  const path = `${auth.user.id}/${crypto.randomUUID()}-${safeFilename(file.name)}`;
  const { error } = await auth.supabase.storage.from("zenx-ai-uploads").upload(path, file, {
    contentType: file.type,
    cacheControl: "3600",
    upsert: false,
  });
  if (error) return NextResponse.json({ error: "Unable to store this file. Check storage setup." }, { status: 500 });

  return NextResponse.json({
    file: { path, name: safeFilename(file.name), mimeType: file.type, size: file.size },
  }, { status: 201, headers: { "Cache-Control": "no-store" } });
}