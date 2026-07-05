import { generateJSON } from "@/lib/ai/gemini";

export interface ParsedResume {
  fullName: string | null;
  email: string | null;
  phone: string | null;
  summary: string | null;
  skills: string[];
  experience: {
    title: string;
    company: string;
    startDate: string | null;
    endDate: string | null;
    durationMonths: number | null;
    bullets: string[];
  }[];
  education: { degree: string; institution: string; year: string | null }[];
  totalExperienceYears: number;
}

const SYSTEM_INSTRUCTION = `You are a resume parsing engine. Extract structured data from raw resume text.
Return ONLY valid JSON matching this exact shape, no markdown fences, no commentary:
{
  "fullName": string|null,
  "email": string|null,
  "phone": string|null,
  "summary": string|null,
  "skills": string[],
  "experience": [{"title": string, "company": string, "startDate": string|null, "endDate": string|null, "durationMonths": number|null, "bullets": string[]}],
  "education": [{"degree": string, "institution": string, "year": string|null}],
  "totalExperienceYears": number
}
Normalize skill names (e.g. "ReactJS" -> "React", "node" -> "Node.js"). Be exhaustive with skills (languages, frameworks, tools, databases, cloud).`;

export async function parseResumeText(rawText: string): Promise<ParsedResume> {
  const prompt = `Parse the following resume text into the required JSON structure:\n\n---\n${rawText.slice(0, 15000)}\n---`;
  const parsed = await generateJSON<ParsedResume>(prompt, SYSTEM_INSTRUCTION);
  return {
    fullName: parsed.fullName ?? null,
    email: parsed.email ?? null,
    phone: parsed.phone ?? null,
    summary: parsed.summary ?? null,
    skills: Array.isArray(parsed.skills) ? parsed.skills : [],
    experience: Array.isArray(parsed.experience) ? parsed.experience : [],
    education: Array.isArray(parsed.education) ? parsed.education : [],
    totalExperienceYears: typeof parsed.totalExperienceYears === "number" ? parsed.totalExperienceYears : 0,
  };
}
