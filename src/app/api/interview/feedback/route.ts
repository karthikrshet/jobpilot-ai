import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { requireUser } from "@/lib/auth/session";
import { generateJSON } from "@/lib/ai/gemini";

const BodySchema = z.object({
  question: z.string().min(5),
  answer: z.string().min(10),
  questionType: z.enum(["technical", "behavioral", "hr"]),
  jobTitle: z.string().optional(),
});

const SYSTEM = `You are a senior engineering interviewer evaluating a candidate's answer.
Return ONLY valid JSON:
{
  "score": number (1-10),
  "strengths": string[],
  "improvements": string[],
  "improvedAnswer": string,
  "verdict": "strong"|"good"|"needs_work"|"poor"
}
Be specific, honest, and constructive. Do not use generic praise.`;

export async function POST(req: NextRequest) {
  const { error } = await requireUser();
  if (error) return error;

  const body = BodySchema.safeParse(await req.json());
  if (!body.success) return NextResponse.json({ error: body.error.flatten() }, { status: 400 });

  const { question, answer, questionType, jobTitle } = body.data;

  const feedback = await generateJSON(
    `Question type: ${questionType}\nJob: ${jobTitle ?? "Software Engineer"}\nQuestion: ${question}\nAnswer: ${answer}\n\nEvaluate.`,
    SYSTEM
  );

  return NextResponse.json({ feedback });
}
