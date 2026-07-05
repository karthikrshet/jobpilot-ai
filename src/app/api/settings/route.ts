import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/db";
import { requireUser } from "@/lib/auth/session";
import bcrypt from "bcryptjs";

const UpdateSchema = z.object({
  name: z.string().optional(),
  targetRoles: z.array(z.string()).optional(),
  skills: z.array(z.string()).optional(),
  locations: z.array(z.string()).optional(),
  minSalary: z.number().optional(),
  telegramChatId: z.string().optional(),
  greenhouseBoards: z.string().optional(),  // comma-separated — stored and injected at ingestion time
  leverSites: z.string().optional(),
  ashbyBoards: z.string().optional(),
  currentPassword: z.string().optional(),
  newPassword: z.string().min(8).optional(),
});

export async function GET() {
  const { userId, error } = await requireUser();
  if (error) return error;

  const [user, prefs, gmailToken] = await Promise.all([
    prisma.user.findUnique({ where: { id: userId }, select: { id: true, email: true, name: true } }),
    prisma.userPreference.findUnique({ where: { userId } }),
    prisma.gmailToken.findUnique({ where: { userId }, select: { email: true, expiresAt: true } }),
  ]);

  return NextResponse.json({ user, prefs, gmailConnected: !!gmailToken, gmailEmail: gmailToken?.email });
}

export async function PATCH(req: NextRequest) {
  const { userId, error } = await requireUser();
  if (error) return error;

  const body = UpdateSchema.safeParse(await req.json());
  if (!body.success) return NextResponse.json({ error: body.error.flatten() }, { status: 400 });

  const { name, currentPassword, newPassword, targetRoles, skills, locations, minSalary, telegramChatId } = body.data;

  // Password change
  if (newPassword) {
    if (!currentPassword) return NextResponse.json({ error: "Current password required" }, { status: 400 });
    const user = await prisma.user.findUnique({ where: { id: userId } });
    const valid = await bcrypt.compare(currentPassword, user!.passwordHash);
    if (!valid) return NextResponse.json({ error: "Current password is incorrect" }, { status: 400 });
    const newHash = await bcrypt.hash(newPassword, 10);
    await prisma.user.update({ where: { id: userId }, data: { passwordHash: newHash } });
  }

  // Profile
  if (name) await prisma.user.update({ where: { id: userId }, data: { name } });

  // Preferences
  const prefData: any = {};
  if (targetRoles) prefData.targetRoles = targetRoles;
  if (skills) prefData.skills = skills;
  if (locations) prefData.locations = locations;
  if (minSalary !== undefined) prefData.minSalary = minSalary;
  if (telegramChatId !== undefined) prefData.telegramChatId = telegramChatId;

  if (Object.keys(prefData).length > 0) {
    await prisma.userPreference.upsert({
      where: { userId },
      update: prefData,
      create: { userId, ...prefData },
    });
  }

  return NextResponse.json({ updated: true });
}
