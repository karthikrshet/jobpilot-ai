import { generateJSON } from "@/lib/ai/gemini";

export interface InterviewPrepResult {
  companyResearch: string;
  technicalQs: { question: string; hint: string }[];
  hrQs: { question: string; guidance: string }[];
  behavioralQs: { question: string; starFramework: string }[];
  starAnswers: {
    question: string;
    situation: string;
    task: string;
    action: string;
    result: string;
  }[];
}

const SYSTEM = `You are a senior engineering interview coach. Generate a comprehensive interview prep guide.
Return ONLY valid JSON:
{
  "companyResearch": string,      // 3-4 paragraphs: business model, tech, culture, recent news, smart questions to ask
  "technicalQs": [{"question": string, "hint": string}],   // 8-10 role-specific technical questions
  "hrQs": [{"question": string, "guidance": string}],      // 5-6 HR/culture questions
  "behavioralQs": [{"question": string, "starFramework": string}],  // 5-6 behavioral questions
  "starAnswers": [
    {"question": string, "situation": string, "task": string, "action": string, "result": string}
  ]   // 3 fully written STAR answers based on the candidate's background
}
Technical questions must be specific to the job's stack and seniority level.
STAR answers must be realistic for the candidate's experience level — do NOT invent company names or metrics not in their profile.`;

export async function generateInterviewPrep(params: {
  jobTitle: string;
  companyName: string;
  jobDescription: string;
  resumeSkills: string[];
  resumeExperience: any[];
  experienceYears: number;
}): Promise<InterviewPrepResult> {
  const prompt = `ROLE: ${params.jobTitle} at ${params.companyName}

JOB DESCRIPTION (first 4000 chars):
${params.jobDescription.slice(0, 4000)}

CANDIDATE:
Years of experience: ${params.experienceYears}
Skills: ${params.resumeSkills.join(", ")}
Experience:
${params.resumeExperience
  .slice(0, 4)
  .map((e: any) => `- ${e.title} at ${e.company} (${e.startDate ?? "?"} to ${e.endDate ?? "present"})`)
  .join("\n")}

Generate the full interview prep package.`;

  const result = await generateJSON<InterviewPrepResult>(prompt, SYSTEM);

  return {
    companyResearch: result.companyResearch ?? "",
    technicalQs: Array.isArray(result.technicalQs) ? result.technicalQs : [],
    hrQs: Array.isArray(result.hrQs) ? result.hrQs : [],
    behavioralQs: Array.isArray(result.behavioralQs) ? result.behavioralQs : [],
    starAnswers: Array.isArray(result.starAnswers) ? result.starAnswers : [],
  };
}
