import { NextResponse } from "next/server";
import { z } from "zod";
import { requireAuthenticatedUser } from "@/lib/supabase/server";
import { createSupabaseAdminClient } from "@/lib/supabase/admin";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const schema = z.object({ code: z.string().trim().min(4).max(64).regex(/^[a-zA-Z0-9_-]+$/) });

export async function POST(request: Request) {
  const auth = await requireAuthenticatedUser();
  if (!auth) return NextResponse.json({ error: "Authentication required." }, { status: 401 });

  const { data: allowed, error: limitError } = await auth.supabase.rpc("consume_user_rate_limit", {
    bucket_name: "redeem",
    max_requests: 5,
    window_seconds: 3600,
  });
  if (limitError) return NextResponse.json({ error: "Rate limit service unavailable." }, { status: 503 });
  if (!allowed) return NextResponse.json({ error: "Too many attempts. Try again later." }, { status: 429 });

  let code: string;
  try { code = schema.parse(await request.json()).code.toUpperCase(); }
  catch { return NextResponse.json({ error: "Enter a valid redeem code." }, { status: 400 }); }

  const admin = createSupabaseAdminClient();
  const { data, error } = await admin.rpc("redeem_code", { input_code: code, input_user_id: auth.user.id });
  if (error) {
    const safeMessages: Record<string,string> = {
      invalid_code: "This code is invalid.",
      code_unavailable: "This code is currently unavailable.",
      code_not_started: "This code is not active yet.",
      code_expired: "This code has expired.",
      code_fully_redeemed: "This code has reached its redemption limit.",
      already_redeemed: "You have already used this code.",
      invalid_reward: "This code is not configured correctly.",
      authentication_required: "Please sign in again.",
    };
    const key = Object.keys(safeMessages).find((item) => error.message.includes(item));
    return NextResponse.json({ error: key ? safeMessages[key] : "Unable to redeem this code." }, { status: 400 });
  }
  return NextResponse.json({ result: data });
}