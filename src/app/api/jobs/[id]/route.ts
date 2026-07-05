import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/db";
import { requireUser } from "@/lib/auth/session";
import { computeMatchScore } from "@/lib/scoring/matchScore";

export async function GET(req: NextRequest, { params }: { params:  Promise<{ id: string }> }) {
  const { userId, error } = await requireUser();
  if (error) return error;

  const job = await prisma.job.findUnique({
    where: { id: (await params).id },
    include: {
      matchScores: { where: { userId } },
      applications: { where: { userId } },
      company: true,
    },
  });

  if (!job) return NextResponse.json({ error: "Job not found" }, { status: 404 });
  return NextResponse.json({ job });
}

// POST /api/jobs/:id — manually trigger match scoring for this job
export async function POST(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const { userId, error } = await requireUser();
  if (error) return error;

  const job = await prisma.job.findUnique({ where: { id: (await params).id } });
  if (!job) return NextResponse.json({ error: "Job not found" }, { status: 404 });

  const resume = await prisma.resume.findFirst({ where: { userId, isBase: true } });
  if (!resume?.parsedJson) {
    return NextResponse.json({ error: "Upload and parse a base resume first" }, { status: 422 });
  }

  const prefs = await prisma.userPreference.findUnique({ where: { userId } });

  const result = await computeMatchScore({
    jobTitle: job.title,
    jobDescription: job.description,
    companyName: job.companyNameRaw,
    resumeSkills: resume.parsedSkills,
    resumeSummary: (resume.parsedJson as any)?.summary ?? null,
    resumeExperienceYears: resume.parsedExperienceYears ?? 0,
    targetRoles: prefs?.targetRoles ?? [],
  });

  const matchScore = await prisma.matchScore.upsert({
    where: { jobId_userId: { jobId: job.id, userId } },
    update: { ...result },
    create: { jobId: job.id, userId, ...result },
  });

  return NextResponse.json({ matchScore });
}
