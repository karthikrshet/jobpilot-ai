import { generateJSON } from "@/lib/ai/gemini";

export interface MatchInput {
  jobTitle: string;
  jobDescription: string;
  companyName: string;
  resumeSkills: string[];
  resumeSummary: string | null;
  resumeExperienceYears: number;
  targetRoles: string[];
}

export interface MatchResult {
  overallScore: number;
  skillMatch: number;
  atsCompatibility: number;
  hiringProbability: number;
  matchedSkills: string[];
  missingSkills: string[];
  priority: "critical" | "high" | "medium" | "low" | "ignore";
  reasoning: string;
}

const SYSTEM_INSTRUCTION = `You are a job-matching engine for a job seeker. Given a job posting and the candidate's resume profile,
score the fit. Be honest and discriminating — not every job is a good match. Return ONLY valid JSON:
{
  "overallScore": number (0-100),
  "skillMatch": number (0-100),
  "atsCompatibility": number (0-100, likelihood resume passes this job's ATS keyword filters),
  "hiringProbability": number (0-100, realistic probability of getting an interview given fit and seniority match),
  "matchedSkills": string[],
  "missingSkills": string[],
  "priority": "critical"|"high"|"medium"|"low"|"ignore",
  "reasoning": string (2-3 sentences, specific to this job)
}
Priority guide: critical = 85+ overall and role/seniority matches well, apply today.
high = 70-84. medium = 50-69. low = 30-49. ignore = below 30 or clear mismatch (wrong seniority, unrelated stack).`;

export async function computeMatchScore(input: MatchInput): Promise<MatchResult> {
  const prompt = `JOB:
Title: ${input.jobTitle}
Company: ${input.companyName}
Description: ${input.jobDescription.slice(0, 6000)}

CANDIDATE PROFILE:
Target roles: ${input.targetRoles.join(", ")}
Years of experience: ${input.resumeExperienceYears}
Summary: ${input.resumeSummary ?? "N/A"}
Skills: ${input.resumeSkills.join(", ")}

Score this match.`;

  const result = await generateJSON<MatchResult>(prompt, SYSTEM_INSTRUCTION);

  return {
    overallScore: clamp(result.overallScore),
    skillMatch: clamp(result.skillMatch),
    atsCompatibility: clamp(result.atsCompatibility),
    hiringProbability: clamp(result.hiringProbability),
    matchedSkills: result.matchedSkills ?? [],
    missingSkills: result.missingSkills ?? [],
    priority: result.priority ?? "medium",
    reasoning: result.reasoning ?? "",
  };
}

function clamp(n: number): number {
  if (typeof n !== "number" || Number.isNaN(n)) return 0;
  return Math.max(0, Math.min(100, Math.round(n)));
}
