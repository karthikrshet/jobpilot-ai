import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/db";
import { requireUser } from "@/lib/auth/session";
import { generateText } from "@/lib/ai/gemini";

const BodySchema = z.object({
  jobId: z.string(),
  recruiterName: z.string().optional(),
  platform: z.enum(["linkedin", "email", "cold_email"]).default("linkedin"),
  applicationId: z.string().optional(),
});

const SYSTEM = `You are an expert at writing recruiter outreach messages that actually get replies.
Write a short, personalized message (LinkedIn: max 200 chars; email: max 150 words).
Be direct, mention the specific role, one relevant qualification, and ask a specific question or request.
No flattery, no "I hope this message finds you well", no copy-paste fluff.`;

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

  const prompt = `Platform: ${body.data.platform}
Recipient name: ${body.data.recruiterName ?? "(recruiter name unknown, use generic greeting)"}
Role: ${job.title} at ${job.companyNameRaw}
Candidate name: ${parsed.fullName ?? "the candidate"}
Candidate top skills: ${resume.parsedSkills.slice(0, 8).join(", ")}
Candidate recent role: ${parsed.experience?.[0]?.title ?? "N/A"} at ${parsed.experience?.[0]?.company ?? "N/A"}

Write the outreach message.`;

  const outreachMessage = await generateText(prompt, SYSTEM);

  if (body.data.applicationId) {
    await prisma.application.update({
      where: { id: body.data.applicationId },
      data: { outreachMessage },
    });
  }

  return NextResponse.json({ outreachMessage });
}
