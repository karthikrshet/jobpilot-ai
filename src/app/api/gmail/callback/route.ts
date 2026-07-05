import { NextRequest, NextResponse } from "next/server";
import { exchangeGmailCode } from "@/lib/gmail/client";

export async function GET(req: NextRequest) {
  const { searchParams } = new URL(req.url);
  const code = searchParams.get("code");
  const userId = searchParams.get("state");
  const errorParam = searchParams.get("error");

  if (errorParam) {
    return NextResponse.redirect(new URL(`/settings?error=gmail_denied`, req.url));
  }
  if (!code || !userId) {
    return NextResponse.redirect(new URL(`/settings?error=invalid_callback`, req.url));
  }

  try {
    await exchangeGmailCode(code, userId);
    return NextResponse.redirect(new URL(`/settings?success=gmail_connected`, req.url));
  } catch (err) {
    console.error("[gmail] OAuth exchange failed", err);
    return NextResponse.redirect(new URL(`/settings?error=gmail_failed`, req.url));
  }
}
