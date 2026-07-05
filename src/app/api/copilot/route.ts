import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { requireUser } from "@/lib/auth/session";
import { chatWithCopilot } from "@/lib/ai/copilot";
import { prisma } from "@/lib/db";

const BodySchema = z.object({ message: z.string().min(1).max(4000) });

export async function POST(req: NextRequest) {
  const { userId, error } = await requireUser();
  if (error) return error;

  const body = BodySchema.safeParse(await req.json());
  if (!body.success) return NextResponse.json({ error: "message required" }, { status: 400 });

  const reply = await chatWithCopilot(userId, body.data.message);
  return NextResponse.json({ reply });
}

export async function GET(req: NextRequest) {
  const { userId, error } = await requireUser();
  if (error) return error;

  const messages = await prisma.copilotMessage.findMany({
    where: { userId },
    orderBy: { createdAt: "asc" },
    take: 100,
  });

  return NextResponse.json({ messages });
}

export async function DELETE(req: NextRequest) {
  const { userId, error } = await requireUser();
  if (error) return error;

  await prisma.copilotMessage.deleteMany({ where: { userId } });
  return NextResponse.json({ cleared: true });
}
