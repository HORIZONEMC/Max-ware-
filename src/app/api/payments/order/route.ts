import { NextResponse } from "next/server";
import { z } from "zod";
import { requireAuthenticatedUser } from "@/lib/supabase/server";
import { createSupabaseAdminClient } from "@/lib/supabase/admin";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const schema = z.object({ planId: z.enum(["credits_100", "pro_monthly"]) });

export async function POST(request: Request) {
  const auth = await requireAuthenticatedUser();
  if (!auth) return NextResponse.json({ error: "Authentication required." }, { status: 401 });

  const { data: allowed, error: limitError } = await auth.supabase.rpc("consume_user_rate_limit", {
    bucket_name: "payment-order",
    max_requests: 5,
    window_seconds: 600,
  });
  if (limitError) return NextResponse.json({ error: "Payment rate limit is unavailable." }, { status: 503 });
  if (!allowed) return NextResponse.json({ error: "Too many payment attempts. Try again later." }, { status: 429 });

  let planId: "credits_100" | "pro_monthly";
  try { planId = schema.parse(await request.json()).planId; }
  catch { return NextResponse.json({ error: "Invalid payment plan." }, { status: 400 }); }

  const keyId = process.env.RAZORPAY_KEY_ID;
  const keySecret = process.env.RAZORPAY_KEY_SECRET;
  const amountPaise = Number(planId === "credits_100"
    ? process.env.PAYMENT_PLAN_CREDITS_100_PRICE_PAISE
    : process.env.PAYMENT_PLAN_PRO_MONTHLY_PRICE_PAISE);

  if (!keyId || !keySecret || !Number.isSafeInteger(amountPaise) || amountPaise <= 0) {
    return NextResponse.json({ error: "Payments are not configured yet." }, { status: 503 });
  }

  const paymentId = crypto.randomUUID();
  const idempotencyKey = crypto.randomUUID();
  const creditAmount = planId === "credits_100" ? 100 : null;
  const durationDays = planId === "pro_monthly" ? 30 : null;
  const admin = createSupabaseAdminClient();

  const { error: insertError } = await admin.from("Payment").insert({
    id: paymentId,
    userId: auth.user.id,
    gateway: "razorpay",
    amountPaise,
    currency: "INR",
    status: "CREATED",
    idempotencyKey,
    planId,
    creditAmount,
    durationDays,
  });
  if (insertError) return NextResponse.json({ error: "Unable to create payment record." }, { status: 503 });

  try {
    const response = await fetch("https://api.razorpay.com/v1/orders", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Basic ${btoa(`${keyId}:${keySecret}`)}`,
      },
      body: JSON.stringify({
        amount: amountPaise,
        currency: "INR",
        receipt: paymentId,
        notes: { userId: auth.user.id, planId },
      }),
      cache: "no-store",
    });
    const order = await response.json() as { id?: string; amount?: number; currency?: string };
    if (!response.ok || !order.id || order.amount !== amountPaise || order.currency !== "INR") {
      await admin.from("Payment").update({ status: "FAILED" }).eq("id", paymentId);
      return NextResponse.json({ error: "Payment provider could not create the order." }, { status: 502 });
    }

    const { error: updateError } = await admin.from("Payment")
      .update({ gatewayOrderId: order.id, status: "PENDING" }).eq("id", paymentId);
    if (updateError) return NextResponse.json({ error: "Payment order could not be recorded." }, { status: 503 });

    return NextResponse.json({
      keyId,
      orderId: order.id,
      amount: amountPaise,
      currency: "INR",
      planId,
    }, { headers: { "Cache-Control": "no-store" } });
  } catch {
    await admin.from("Payment").update({ status: "FAILED" }).eq("id", paymentId);
    return NextResponse.json({ error: "Payment provider is temporarily unavailable." }, { status: 502 });
  }
}