import { prisma } from "@/lib/db";
import { generateJSON } from "@/lib/ai/gemini";

export interface SkillDemand {
  skill: string;
  frequency: number;
  percentOfJobs: number;
}

export interface MissingSkillRecommendation {
  skill: string;
  priority: "critical" | "high" | "medium";
  demandPercent: number;
  learningResources: string[];
  estimatedLearningWeeks: number;
}

export interface SkillGapResult {
  userSkills: string[];
  demandedSkills: SkillDemand[];
  missingSkills: MissingSkillRecommendation[];
  coveragePercent: number;
  recommendations: string[];
}

const SYSTEM = `You are a tech career advisor analyzing skill gaps for a software engineer job seeker.
Given the user's skills and market demand data, generate learning recommendations.
Return ONLY valid JSON:
{
  "missingSkills": [
    {
      "skill": string,
      "priority": "critical"|"high"|"medium",
      "demandPercent": number,
      "learningResources": string[],   // 2-3 specific resource names (course, docs, book)
      "estimatedLearningWeeks": number
    }
  ],
  "recommendations": string[]  // 3-5 actionable advice strings
}
Priority: critical = appears in 60%+ of target jobs; high = 30-59%; medium = 15-29%.
Be realistic about learning times. Focus on skills most likely to unlock more jobs.`;

export async function analyzeSkillGap(userId: string): Promise<SkillGapResult> {
  const [resume, prefs] = await Promise.all([
    prisma.resume.findFirst({ where: { userId, isBase: true } }),
    prisma.userPreference.findUnique({ where: { userId } }),
  ]);

  const userSkills = resume?.parsedSkills ?? prefs?.skills ?? [];

  // Aggregate skill frequency from last 500 ingested jobs
  const recentJobs = await prisma.job.findMany({
    where: { isActive: true },
    select: { skillsExtracted: true },
    orderBy: { fetchedAt: "desc" },
    take: 500,
  });

  const skillCount = new Map<string, number>();
  for (const job of recentJobs) {
    for (const skill of job.skillsExtracted) {
      skillCount.set(skill, (skillCount.get(skill) ?? 0) + 1);
    }
  }

  const totalJobs = recentJobs.length || 1;
  const demandedSkills: SkillDemand[] = Array.from(skillCount.entries())
    .map(([skill, frequency]) => ({ skill, frequency, percentOfJobs: Math.round((frequency / totalJobs) * 100) }))
    .sort((a, b) => b.frequency - a.frequency)
    .slice(0, 40);

  const userSkillsLower = new Set(userSkills.map((s) => s.toLowerCase()));
  const missing = demandedSkills.filter((d) => !userSkillsLower.has(d.skill.toLowerCase()) && d.percentOfJobs >= 10);

  const coveragePercent =
    demandedSkills.length > 0
      ? Math.round((demandedSkills.filter((d) => userSkillsLower.has(d.skill.toLowerCase())).length / demandedSkills.length) * 100)
      : 0;

  // AI generates learning resources + recommendations
  const prompt = `Target roles: ${prefs?.targetRoles?.join(", ") ?? "Software Engineer"}
User skills: ${userSkills.join(", ")}
Top demanded skills in current job market: ${demandedSkills.map((d) => `${d.skill} (${d.percentOfJobs}%)`).join(", ")}
Missing skills with demand: ${missing.map((m) => `${m.skill} (${m.percentOfJobs}%)`).join(", ")}

Generate specific learning recommendations.`;

  const aiResult = await generateJSON<{ missingSkills: MissingSkillRecommendation[]; recommendations: string[] }>(
    prompt,
    SYSTEM
  );

  return {
    userSkills,
    demandedSkills,
    missingSkills: aiResult.missingSkills ?? [],
    coveragePercent,
    recommendations: aiResult.recommendations ?? [],
  };
}
