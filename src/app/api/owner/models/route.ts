import { NextResponse } from "next/server";
import { z } from "zod";
import { requireOwner } from "@/lib/auth/owner";
import { createSupabaseAdminClient } from "@/lib/supabase/admin";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const keyRefs = ["ZENGPT_API_KEY", "BROXY_API_KEY", "PROXY_API_KEY"] as const;
const schema = z.object({
  type: z.enum(["ZENGPT", "BROXY", "PROXY"]),
  enabled: z.boolean(),
  displayName: z.string().trim().min(1).max(40),
  systemPrompt: z.string().trim().min(20).max(12000),
  temperature: z.number().min(0).max(2),
  maxTokens: z.number().int().min(256).max(16384),
  contextWindow: z.number().int().min(1024).max(131072),
  provider: z.string().trim().min(1).max(80),
  endpoint: z.string().url().max(500),
  modelIdentifier: z.string().trim().min(1).max(120),
  apiKeyRef: z.enum(keyRefs),
  requestsPerMin: z.number().int().min(1).max(120),
});

function publicConfig(row: Record<string, unknown>) {
  const type = String(row.type);
  const keyName = `${type}_API_KEY`;
  return {
    ...row,
    apiKeyRef: undefined,
    apiKeyConfigured: Boolean(process.env[keyName]),
  };
}

export async function GET(request: Request) {
  const owner = await requireOwner(request);
  if (!owner) return NextResponse.json({ error: "Owner authorization failed." }, { status: 403 });
  try {
    const admin = createSupabaseAdminClient();
    const { data, error } = await admin.from("ModelConfig")
      .select("id,type,enabled,displayName,systemPrompt,temperature,maxTokens,contextWindow,provider,endpoint,modelIdentifier,apiKeyRef,requestsPerMin")
      .order("type");
    if (error) return NextResponse.json({ error: "Unable to load model configuration." }, { status: 503 });
    return NextResponse.json({ models: (data ?? []).map(publicConfig) }, { headers: { "Cache-Control": "no-store" } });
  } catch {
    return NextResponse.json({ error: "Model configuration is unavailable." }, { status: 503 });
  }
}

export async function PUT(request: Request) {
  const owner = await requireOwner(request);
  if (!owner) return NextResponse.json({ error: "Owner authorization failed." }, { status: 403 });

  let input: z.infer<typeof schema>;
  try { input = schema.parse(await request.json()); }
  catch { return NextResponse.json({ error: "Invalid model configuration." }, { status: 400 }); }

  const expectedKey = `${input.type}_API_KEY`;
  if (input.apiKeyRef !== expectedKey) return NextResponse.json({ error: "Model key reference does not match this persona." }, { status: 400 });

  const endpoint = new URL(input.endpoint);
  const localHttp = process.env.NODE_ENV !== "production" && endpoint.protocol === "http:" &&
    ["localhost", "127.0.0.1"].includes(endpoint.hostname);
  if (endpoint.protocol !== "https:" && !localHttp) {
    return NextResponse.json({ error: "Production model endpoints must use HTTPS." }, { status: 400 });
  }

  try {
    const admin = createSupabaseAdminClient();
    const { data: existing, error: lookupError } = await admin.from("ModelConfig")
      .select("id").eq("type", input.type).maybeSingle();
    if (lookupError) return NextResponse.json({ error: "Unable to update model configuration." }, { status: 503 });

    const values = {
      ...input,
      updatedAt: new Date().toISOString(),
    };
    const result = existing
      ? await admin.from("ModelConfig").update(values).eq("id", existing.id).select("*").single()
      : await admin.from("ModelConfig").insert({ id: crypto.randomUUID(), ...values }).select("*").single();

    if (result.error || !result.data) return NextResponse.json({ error: "Unable to save model configuration." }, { status: 503 });
    return NextResponse.json({ model: publicConfig(result.data) });
  } catch {
    return NextResponse.json({ error: "Model configuration is unavailable." }, { status: 503 });
  }
}