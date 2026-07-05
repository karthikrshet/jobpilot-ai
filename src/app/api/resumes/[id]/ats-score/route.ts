import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/db";
import { requireUser } from "@/lib/auth/session";
import { computeAtsScore } from "@/lib/scoring/atsScore";

const TARGET_SKILLS = [
  "React", "Next.js", "TypeScript", "JavaScript", "Node.js", "Express.js",
  "PostgreSQL", "MongoDB", "REST APIs", "Git", "Docker", "Tailwind CSS",
];

export async function POST(req: NextRequest, { params }: { params:  Promise<{ id: string }> }) {
  const { userId, error } = await requireUser();
  if (error) return error;

  const resume = await prisma.resume.findFirst({ where: { id: (await params).id, userId } });
  if (!resume) return NextResponse.json({ error: "Resume not found" }, { status: 404 });
  if (!resume.rawText) {
    return NextResponse.json({ error: "Resume not yet parsed. Call /parse first." }, { status: 422 });
  }

  const parsed = resume.parsedJson as any;
  const bulletCount = (resume.rawText.match(/^[\s\u2022\-\*•].{10,}/gm) ?? []).length;

  const result = computeAtsScore({
    rawText: resume.rawText,
    skills: resume.parsedSkills,
    experienceYears: resume.parsedExperienceYears ?? 0,
    hasEmail: !!parsed?.email,
    hasPhone: !!parsed?.phone,
    bulletCount,
    targetSkills: TARGET_SKILLS,
  });

  await prisma.resume.update({ where: { id: resume.id }, data: { atsScore: result.score } });

  return NextResponse.json({ score: result.score, breakdown: result.breakdown, suggestions: result.suggestions });
}
