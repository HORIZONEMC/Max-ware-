import { NextResponse } from "next/server";
import { z } from "zod";
import { requireOwner } from "@/lib/auth/owner";
import { createSupabaseAdminClient } from "@/lib/supabase/admin";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

type Context = { params: Promise<{ id: string }> };
const schema = z.object({ status: z.enum(["ACTIVE", "SUSPENDED"]) });

export async function PATCH(request: Request, context: Context) {
  const owner = await requireOwner(request);
  if (!owner) return NextResponse.json({ error: "Owner authorization failed." }, { status: 403 });
  const { id } = await context.params;
  if (id === owner.user.id) return NextResponse.json({ error: "The active owner account cannot be suspended here." }, { status: 400 });

  let input: z.infer<typeof schema>;
  try { input = schema.parse(await request.json()); }
  catch { return NextResponse.json({ error: "Invalid user status." }, { status: 400 }); }

  const admin = createSupabaseAdminClient();
  const { data, error } = await admin.from("profiles")
    .update({ status: input.status })
    .eq("id", id).eq("role", "USER")
    .select("id,status").maybeSingle();
  if (error || !data) return NextResponse.json({ error: "User not found or not eligible for this action." }, { status: 404 });
  await admin.from("AuditLog").insert({
    id: crypto.randomUUID(), actorUserId: owner.user.id,
    action: input.status === "SUSPENDED" ? "USER_SUSPENDED" : "USER_RESTORED",
    targetType: "User", targetId: id,
  });
  return NextResponse.json({ user: data });
}