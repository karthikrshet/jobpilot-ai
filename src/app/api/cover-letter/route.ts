import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/db";
import { requireUser } from "@/lib/auth/session";
import { generateText } from "@/lib/ai/gemini";

const BodySchema = z.object({ jobId: z.string(), applicationId: z.string().optional() });

const SYSTEM = `You are an expert cover letter writer. Write a concise, genuine, and specific cover letter (max 3 paragraphs, ~250 words).
Do not use generic clichés like "I am excited to apply" or "I would be a great fit."
Be specific about the company's work, the role requirements, and the candidate's relevant experience.
Write in first person, professional but not robotic tone. Do not include address blocks or date headers — body text only.`;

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
  if (!resume?.parsedJson) return NextResponse.json({ error: "Upload and parse a base resume first" }, { status: 422 });

  const parsed = resume.parsedJson as any;

  const prompt = `CANDIDATE PROFILE:
Name: ${parsed.fullName ?? "the candidate"}
Skills: ${resume.parsedSkills.join(", ")}
Years of experience: ${resume.parsedExperienceYears ?? "unknown"}
Summary: ${parsed.summary ?? "N/A"}
Recent role: ${parsed.experience?.[0]?.title ?? "N/A"} at ${parsed.experience?.[0]?.company ?? "N/A"}

JOB:
Title: ${job.title}
Company: ${job.companyNameRaw}
Description:
${job.description.slice(0, 5000)}

Write the cover letter body.`;

  const coverLetter = await generateText(prompt, SYSTEM);

  // Optionally save to application
  if (body.data.applicationId) {
    await prisma.application.update({
      where: { id: body.data.applicationId },
      data: { coverLetter },
    });
  }

  return NextResponse.json({ coverLetter });
}
