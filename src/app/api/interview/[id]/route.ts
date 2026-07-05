import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { requireUser } from "@/lib/auth/session";
import { generateJSON } from "@/lib/ai/gemini";

const BodySchema = z.object({
  question: z.string(),
  answer: z.string().min(10),
  questionType: z.enum(["technical", "behavioral", "hr"]),
  jobTitle: z.string().optional(),
});

const SYSTEM = `You are a senior engineering interviewer evaluating a candidate's answer.
Score and give feedback. Return ONLY valid JSON:
{
  "score": number,              // 1-10
  "strengths": string[],        // 2-3 specific things done well
  "improvements": string[],     // 2-3 specific things to improve
  "improvedAnswer": string,     // A better version of their answer
  "verdict": "strong"|"good"|"needs_work"|"poor"
}
Be honest and specific. Don't pad with generic praise.`;

export async function POST(req: NextRequest) {
  const { error } = await requireUser();
  if (error) return error;

  const body = BodySchema.safeParse(await req.json());
  if (!body.success) return NextResponse.json({ error: body.error.flatten() }, { status: 400 });

  const { question, answer, questionType, jobTitle } = body.data;

  const prompt = `Question type: ${questionType}
Job: ${jobTitle ?? "Software Engineer"}
Question: ${question}
Candidate's answer: ${answer}

Evaluate this answer.`;

  const feedback = await generateJSON(prompt, SYSTEM);
  return NextResponse.json({ feedback });
}
