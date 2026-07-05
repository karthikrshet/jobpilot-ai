import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/db";
import { requireUser } from "@/lib/auth/session";
import { generateInterviewPrep } from "@/lib/ai/interviewPrep";

const BodySchema = z.object({ jobId: z.string() });

export async function POST(req: NextRequest) {
  const { userId, error } = await requireUser();
  if (error) return error;

  const body = BodySchema.safeParse(await req.json());
  if (!body.success) return NextResponse.json({ error: "jobId required" }, { status: 400 });

  const [job, resume] = await Promise.all([
    prisma.job.findUnique({ where: { id: body.data.jobId } }),
    prisma.resume.findFirst({ where: { userId, isBase: true } }),
  ]);

  if (!job) return NextResponse.json({ error: "Job not found" }, { status: 404 });
  if (!resume?.parsedJson) return NextResponse.json({ error: "Parse your base resume first" }, { status: 422 });

  const parsed = resume.parsedJson as any;

  const prep = await generateInterviewPrep({
    jobTitle: job.title,
    companyName: job.companyNameRaw,
    jobDescription: job.description,
    resumeSkills: resume.parsedSkills,
    resumeExperience: parsed.experience ?? [],
    experienceYears: resume.parsedExperienceYears ?? 0,
  });

  const record = await prisma.interviewPrep.upsert({
    where: { userId_jobId: { userId, jobId: job.id } },
    update: {
      companyResearch: prep.companyResearch,
      technicalQs: prep.technicalQs as any,
      hrQs: prep.hrQs as any,
      behavioralQs: prep.behavioralQs as any,
      starAnswers: prep.starAnswers as any,
    },
    create: {
      userId,
      jobId: job.id,
      companyResearch: prep.companyResearch,
      technicalQs: prep.technicalQs as any,
      hrQs: prep.hrQs as any,
      behavioralQs: prep.behavioralQs as any,
      starAnswers: prep.starAnswers as any,
    },
  });

  return NextResponse.json({ prep: record });
}

export async function GET(req: NextRequest) {
  const { userId, error } = await requireUser();
  if (error) return error;

  const { searchParams } = new URL(req.url);
  const jobId = searchParams.get("jobId");

  const where: any = { userId };
  if (jobId) where.jobId = jobId;

  const preps = await prisma.interviewPrep.findMany({
    where,
    orderBy: { createdAt: "desc" },
    take: 20,
  });

  // Fetch job details for each prep
  const jobIds = [...new Set(preps.map((p) => p.jobId))];
  const jobs = await prisma.job.findMany({
    where: { id: { in: jobIds } },
    select: { id: true, title: true, companyNameRaw: true },
  });
  const jobMap = Object.fromEntries(jobs.map((j) => [j.id, j]));

  return NextResponse.json({
    preps: preps.map((p) => ({ ...p, job: jobMap[p.jobId] ?? null })),
  });
}
