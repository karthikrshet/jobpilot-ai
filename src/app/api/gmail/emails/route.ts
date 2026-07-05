import { NextRequest, NextResponse } from "next/server";
import { requireUser } from "@/lib/auth/session";
import { fetchAndProcessEmails } from "@/lib/gmail/client";
import { prisma } from "@/lib/db";

export async function GET(req: NextRequest) {
  const { userId, error } = await requireUser();
  if (error) return error;

  const token = await prisma.gmailToken.findUnique({ where: { userId } });
  if (!token) return NextResponse.json({ error: "Gmail not connected" }, { status: 400 });

  try {
    const emails = await fetchAndProcessEmails(userId);
    return NextResponse.json({ emails });
  } catch (err: any) {
    return NextResponse.json({ error: err.message }, { status: 500 });
  }
}
