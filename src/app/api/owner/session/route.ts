import { NextResponse } from "next/server";
import { requireOwnerIdentity } from "@/lib/auth/owner";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function POST(request: Request) {
  const identity = await requireOwnerIdentity(request);
  if (!identity) return NextResponse.json({ error: "Owner identity or device token is invalid." }, { status: 403 });
  const token = request.headers.get("x-owner-device-token");
  if (!token) return NextResponse.json({ error: "Device token is required." }, { status: 400 });

  const response = NextResponse.json({ success: true, expiresInSeconds: 1800 });
  response.cookies.set("zenx_owner_device", token, {
    httpOnly: true,
    secure: process.env.NODE_ENV !== "development",
    sameSite: "strict",
    path: "/api/owner",
    maxAge: 1800,
  });
  return response;
}

export async function DELETE() {
  const response = NextResponse.json({ success: true });
  response.cookies.set("zenx_owner_device", "", {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "strict",
    path: "/api/owner",
    maxAge: 0,
  });
  return response;
}