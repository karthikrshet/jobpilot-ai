import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/db";
import { requireUser } from "@/lib/auth/session";
import { generateJSON } from "@/lib/ai/gemini";
import { computeAtsScore } from "@/lib/scoring/atsScore";

const BodySchema = z.object({ jobId: z.string() });

const SYSTEM = `You are an expert resume writer and ATS optimization specialist.
Given a candidate's parsed resume data and a job description, rewrite the resume sections to maximize ATS keyword match and relevance to this specific role.
Return ONLY valid JSON (no markdown, no fences):
{
  "summary": string,
  "skills": string[],
  "experience": [{"title": string, "company": string, "startDate": string|null, "endDate": string|null, "bullets": string[]}],
  "education": [{"degree": string, "institution": string, "year": string|null}],
  "keywords_injected": string[]
}
Rules:
- Do NOT fabricate any experience, titles, companies, or dates from the original.
- You MAY reframe existing bullets to highlight keywords relevant to the job.
- Inject exact keywords from the job description into summary and skills where truthful.
- Prioritize bullet points that match required skills. Remove irrelevant bullets if needed to stay concise.
- The output must still be factually accurate and honest.`;

export async function POST(req: NextRequest, { params }: { params:  Promise<{ id: string }>}) {
  const { userId, error } = await requireUser();
  if (error) return error;

  const body = BodySchema.safeParse(await req.json());
  if (!body.success) return NextResponse.json({ error: "jobId required" }, { status: 400 });

  const resume = await prisma.resume.findFirst({ where: { id: (await params).id, userId } });
  if (!resume?.parsedJson) {
    return NextResponse.json({ error: "Resume not parsed yet" }, { status: 422 });
  }

  const job = await prisma.job.findUnique({ where: { id: body.data.jobId } });
  if (!job) return NextResponse.json({ error: "Job not found" }, { status: 404 });

  const prompt = `ORIGINAL RESUME (structured):
${JSON.stringify(resume.parsedJson, null, 2)}

JOB POSTING:
Title: ${job.title}
Company: ${job.companyNameRaw}
Description:
${job.description.slice(0, 6000)}

Rewrite the resume to maximize fit for this role.`;

  const tailored = await generateJSON(prompt, SYSTEM);

  // Score the tailored version using extracted skills
  const skillsArr: string[] = Array.isArray(tailored.skills) ? tailored.skills : [];
  const atsResult = computeAtsScore({
    rawText: JSON.stringify(tailored),
    skills: skillsArr,
    experienceYears: resume.parsedExperienceYears ?? 0,
    hasEmail: true,
    hasPhone: true,
    bulletCount: (tailored.experience ?? []).flatMap((e: any) => e.bullets ?? []).length,
    targetSkills: job.skillsExtracted,
  });

  // Check if application already exists (upsert tailored resume)
  const application = await prisma.application.findFirst({ where: { userId, jobId: job.id } });
  const tailoredRecord = await prisma.tailoredResume.create({
    data: {
      baseResumeId: resume.id,
      applicationId: application?.id ?? null,
      content: tailored,
      atsScore: atsResult.score,
    },
  });

  return NextResponse.json({ tailored, atsScore: atsResult.score, tailoredResumeId: tailoredRecord.id });
}
