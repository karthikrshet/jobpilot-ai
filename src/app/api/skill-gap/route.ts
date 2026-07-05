import { NextResponse } from "next/server";
import { prisma } from "@/lib/db";
import { requireUser } from "@/lib/auth/session";
import { analyzeSkillGap } from "@/lib/scoring/skillGap";

export async function GET() {
  const { userId, error } = await requireUser();
  if (error) return error;

  // Return cached report if less than 24h old
  const cached = await prisma.skillGapReport.findFirst({
    where: { userId },
    orderBy: { generatedAt: "desc" },
  });
  if (cached && Date.now() - cached.generatedAt.getTime() < 24 * 60 * 60 * 1000) {
    return NextResponse.json({ report: cached, cached: true });
  }

  const result = await analyzeSkillGap(userId);

  const resume = await prisma.resume.findFirst({ where: { userId, isBase: true } });
  const prefs = await prisma.userPreference.findUnique({ where: { userId } });

  const report = await prisma.skillGapReport.create({
    data: {
      userId,
      resumeId: resume?.id ?? "none",
      targetRoles: prefs?.targetRoles ?? [],
      userSkills: result.userSkills,
      demandedSkills: result.demandedSkills as any,
      missingSkills: result.missingSkills as any,
      recommendations: result.recommendations,
    },
  });

  return NextResponse.json({ report: { ...report, coveragePercent: result.coveragePercent }, cached: false });
}
