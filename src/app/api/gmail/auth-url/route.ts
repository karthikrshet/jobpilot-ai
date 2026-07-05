import { NextRequest, NextResponse } from "next/server";
import { requireUser } from "@/lib/auth/session";
import { getGmailAuthUrl } from "@/lib/gmail/client";

export async function GET(req: NextRequest) {
  const { userId, error } = await requireUser();
  if (error) return error;

  const url = getGmailAuthUrl(userId);
  return NextResponse.redirect(url);
}
