import { MODEL_NAME } from "./gemini";
import { GoogleGenerativeAI } from "@google/generative-ai";
import { prisma } from "@/lib/db";

const genAI = new GoogleGenerativeAI(process.env.GEMINI_API_KEY ?? "");

const SYSTEM_INSTRUCTION = `You are JobPilot Copilot, an expert AI career advisor specializing in software engineering job searches.
You help with: resume advice, cover letter feedback, salary negotiation, company research, interview preparation, career strategy, and application decisions.
Be direct, specific, and actionable. Use the candidate's profile context when available.
Do not be generic — every answer should feel personalized to their background and target roles.
Keep responses concise (under 300 words unless a detailed breakdown is requested).`;

export async function chatWithCopilot(
  userId: string,
  userMessage: string
): Promise<string> {
  // Fetch profile context
  const [resume, prefs, recentApps] = await Promise.all([
    prisma.resume.findFirst({ where: { userId, isBase: true }, select: { parsedSkills: true, parsedExperienceYears: true, parsedJson: true } }),
    prisma.userPreference.findUnique({ where: { userId } }),
    prisma.application.findMany({
      where: { userId },
      include: { job: { select: { title: true, companyNameRaw: true } } },
      orderBy: { updatedAt: "desc" },
      take: 5,
    }),
  ]);

  const profileContext = resume
    ? `CANDIDATE CONTEXT:
Skills: ${resume.parsedSkills.join(", ")}
Experience: ${resume.parsedExperienceYears ?? "unknown"} years
Target roles: ${prefs?.targetRoles?.join(", ") ?? "Software Engineer"}
Target locations: ${prefs?.locations?.join(", ") ?? "Remote"}
Recent applications: ${recentApps.map((a) => `${a.job.title} at ${a.job.companyNameRaw} (${a.status})`).join(" | ") || "none"}`
    : "No resume profile found yet.";

  // The newest 20 messages, oldest first. A question and its answer are saved together and can have
  // the same time, so the role decides between them.
  const history = (
    await prisma.copilotMessage.findMany({
      where: { userId },
      orderBy: [{ createdAt: "desc" }, { role: "asc" }],
      take: 20,
    })
  ).reverse();

  const model = genAI.getGenerativeModel({
    model: MODEL_NAME,
    systemInstruction: `${SYSTEM_INSTRUCTION}\n\n${profileContext}`,
  });

  const chat = model.startChat({
    history: history.map((m) => ({
      // We save "assistant", and Gemini only knows "model".
      role: m.role === "user" ? "user" : "model",
      parts: [{ text: m.content }],
    })),
  });

  const result = await chat.sendMessage(userMessage);
  const assistantReply = result.response.text();

  // Persist both messages
  await prisma.copilotMessage.createMany({
    data: [
      { userId, role: "user", content: userMessage },
      { userId, role: "assistant", content: assistantReply },
    ],
  });

  return assistantReply;
}
