import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { requireUser } from "@/lib/auth/session";
import { sendTelegram } from "@/lib/notifications/telegram";
import { prisma } from "@/lib/db";

const TestSchema = z.object({ message: z.string().min(1).optional() });

export async function POST(req: NextRequest) {
  const { userId, error } = await requireUser();
  if (error) return error;

  const body = TestSchema.safeParse(await req.json());
  const message = body.success && body.data.message
    ? body.data.message
    : "✅ JobPilot AI notification test — Telegram is connected and working!";

  const prefs = await prisma.userPreference.findUnique({ where: { userId } });
  if (!prefs?.telegramChatId) {
    return NextResponse.json({ error: "Telegram Chat ID not configured in Settings" }, { status: 400 });
  }

  const success = await sendTelegram(message, prefs.telegramChatId);

  await prisma.notificationLog.create({
    data: { userId, channel: "telegram", type: "TEST", payload: { message }, success },
  });

  return NextResponse.json({ success, chatId: prefs.telegramChatId });
}

export async function GET(req: NextRequest) {
  const { userId, error } = await requireUser();
  if (error) return error;

  const logs = await prisma.notificationLog.findMany({
    where: { userId },
    orderBy: { sentAt: "desc" },
    take: 50,
  });

  return NextResponse.json({ logs });
}
