import { generateJSON } from "@/lib/ai/gemini";
import { prisma } from "@/lib/db";

export interface CompanyIntelligence {
  size: string | null;
  fundingStage: string | null;
  techStack: string[];
  remotePolicy: "REMOTE" | "HYBRID" | "ONSITE" | "UNKNOWN";
  glassdoorRating: number | null;
  hiringTrend: "growing" | "stable" | "declining" | "unknown";
  riskLevel: "low" | "medium" | "high" | "unknown";
  companyScore: number; // 0-100
  layoffRisk: boolean;
  notes: string;
  domain: string | null;
}

const SYSTEM = `You are a company intelligence analyst. Based on your knowledge of the company, provide a structured assessment.
If you don't know the company or are uncertain, use null/unknown rather than guessing.
Return ONLY valid JSON:
{
  "size": string|null,          // e.g. "1-10", "11-50", "51-200", "201-500", "500-1000", "1000+"
  "fundingStage": string|null,  // "Bootstrapped", "Seed", "Series A", "Series B", "Series C+", "Public", "Unknown"
  "techStack": string[],        // known technologies this company uses
  "remotePolicy": "REMOTE"|"HYBRID"|"ONSITE"|"UNKNOWN",
  "glassdoorRating": number|null, // 1.0-5.0 or null if unknown
  "hiringTrend": "growing"|"stable"|"declining"|"unknown",
  "riskLevel": "low"|"medium"|"high"|"unknown",
  "companyScore": number,        // 0-100 overall attractiveness score for a software engineer
  "layoffRisk": boolean,
  "notes": string,              // 2-3 sentence assessment
  "domain": string|null         // primary domain/website if known
}
Company score guide: 80+ = top employer (strong brand, growth, good comp); 60-79 = solid choice; 40-59 = okay; below 40 = concerning.`;

export async function enrichCompany(companyName: string): Promise<CompanyIntelligence> {
  const prompt = `Assess this company for a software engineering job seeker: "${companyName}"`;
  const result = await generateJSON<CompanyIntelligence>(prompt, SYSTEM);
  return {
    size: result.size ?? null,
    fundingStage: result.fundingStage ?? null,
    techStack: Array.isArray(result.techStack) ? result.techStack : [],
    remotePolicy: result.remotePolicy ?? "UNKNOWN",
    glassdoorRating: typeof result.glassdoorRating === "number" ? result.glassdoorRating : null,
    hiringTrend: result.hiringTrend ?? "unknown",
    riskLevel: result.riskLevel ?? "unknown",
    companyScore: typeof result.companyScore === "number" ? Math.max(0, Math.min(100, result.companyScore)) : 50,
    layoffRisk: result.layoffRisk ?? false,
    notes: result.notes ?? "",
    domain: result.domain ?? null,
  };
}

export async function enrichAndSaveCompany(companyId: string): Promise<void> {
  const company = await prisma.company.findUnique({ where: { id: companyId } });
  if (!company) return;

  // Don't re-enrich if done in last 7 days
  if (company.enrichedAt && Date.now() - company.enrichedAt.getTime() < 7 * 24 * 60 * 60 * 1000) return;

  try {
    const intel = await enrichCompany(company.name);
    await prisma.company.update({
      where: { id: companyId },
      data: {
        size: intel.size,
        fundingStage: intel.fundingStage,
        techStack: intel.techStack,
        remotePolicy: intel.remotePolicy,
        glassdoorRating: intel.glassdoorRating,
        domain: intel.domain,
        notes: `Score: ${intel.companyScore}/100 | Risk: ${intel.riskLevel} | Trend: ${intel.hiringTrend} | ${intel.notes}`,
        enrichedAt: new Date(),
      },
    });
  } catch (err) {
    console.error(`[enrichment] Failed to enrich ${company.name}:`, err);
  }
}
