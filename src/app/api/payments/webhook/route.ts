import { NextResponse } from "next/server";
import { createSupabaseAdminClient } from "@/lib/supabase/admin";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

function toHex(buffer: ArrayBuffer) {
  return Array.from(new Uint8Array(buffer), byte => byte.toString(16).padStart(2,"0")).join("");
}
function constantTimeEqual(a:string,b:string) {
  if (a.length!==b.length) return false;
  let mismatch=0;
  for(let i=0;i<a.length;i++) mismatch|=a.charCodeAt(i)^b.charCodeAt(i);
  return mismatch===0;
}

export async function POST(request: Request) {
  const secret = process.env.RAZORPAY_WEBHOOK_SECRET;
  const signature = request.headers.get("x-razorpay-signature") ?? "";
  if (!secret || !signature) return NextResponse.json({ error: "Webhook is not configured." }, { status: 503 });

  const rawBody = await request.text();
  const key = await crypto.subtle.importKey(
    "raw", new TextEncoder().encode(secret), { name: "HMAC", hash: "SHA-256" }, false, ["sign"],
  );
  const digest = await crypto.subtle.sign("HMAC", key, new TextEncoder().encode(rawBody));
  if (!constantTimeEqual(toHex(digest), signature.toLowerCase())) {
    return NextResponse.json({ error: "Invalid webhook signature." }, { status: 401 });
  }

  let event: {
    event?: string;
    payload?: { payment?: { entity?: { id?:string;order_id?:string;amount?:number;currency?:string;status?:string } } };
  };
  try { event = JSON.parse(rawBody); }
  catch { return NextResponse.json({ error: "Invalid webhook payload." }, { status: 400 }); }

  const payment = event.payload?.payment?.entity;
  if (event.event === "payment.captured" && payment?.id && payment.order_id && Number.isInteger(payment.amount) && payment.currency) {
    try {
      const admin = createSupabaseAdminClient();
      const { error } = await admin.rpc("finalize_razorpay_payment", {
        input_order_id: payment.order_id,
        input_payment_id: payment.id,
        input_amount: payment.amount,
        input_currency: payment.currency,
      });
      if (error) return NextResponse.json({ error: "Payment settlement failed." }, { status: 409 });
    } catch {
      return NextResponse.json({ error: "Payment settlement is unavailable." }, { status: 503 });
    }
  } else if (event.event === "payment.failed" && payment?.order_id) {
    const admin = createSupabaseAdminClient();
    await admin.from("Payment").update({ status: "FAILED" })
      .eq("gatewayOrderId", payment.order_id).neq("status", "SUCCESS");
  }

  return NextResponse.json({ received: true });
}