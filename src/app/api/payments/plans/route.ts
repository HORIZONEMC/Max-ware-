import { NextResponse } from "next/server";

export const runtime = "nodejs";

export async function GET() {
  const credits = Number(process.env.PAYMENT_PLAN_CREDITS_100_PRICE_PAISE ?? 0);
  const pro = Number(process.env.PAYMENT_PLAN_PRO_MONTHLY_PRICE_PAISE ?? 0);
  return NextResponse.json({
    currency: "INR",
    plans: [
      ...(Number.isSafeInteger(credits) && credits > 0 ? [{ id: "credits_100", name: "100 credits", amountPaise: credits }] : []),
      ...(Number.isSafeInteger(pro) && pro > 0 ? [{ id: "pro_monthly", name: "Pro monthly", amountPaise: pro }] : []),
    ],
  }, { headers: { "Cache-Control": "no-store" } });
}