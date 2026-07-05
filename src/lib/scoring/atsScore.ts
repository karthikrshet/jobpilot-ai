/**
 * Deterministic ATS scoring engine.
 * Scores 0-100 based on factors real ATS systems (Workday, Greenhouse, Lever) check:
 * structure, keyword density vs target role, contact info presence, quantified bullets,
 * length, and formatting red flags (tables/columns aren't checkable from text, so we
 * focus on what's verifiable from extracted text).
 */

export interface AtsScoreInput {
  rawText: string;
  skills: string[];
  experienceYears: number;
  hasEmail: boolean;
  hasPhone: boolean;
  bulletCount: number;
  targetSkills?: string[]; // skills relevant to target roles, for keyword match
}

export interface AtsScoreResult {
  score: number; // 0-100
  breakdown: {
    contactInfo: number;
    keywordCoverage: number;
    quantifiedImpact: number;
    lengthAndStructure: number;
    skillsListed: number;
  };
  suggestions: string[];
}

const QUANT_REGEX = /\b\d+(\.\d+)?\s*(%|percent|x|\+|k|K|million|users|ms|seconds?|hours?)\b/g;

export function computeAtsScore(input: AtsScoreInput): AtsScoreResult {
  const suggestions: string[] = [];

  // 1. Contact info (10 pts)
  let contactInfo = 0;
  if (input.hasEmail) contactInfo += 5;
  else suggestions.push("Add a professional email address near the top of your resume.");
  if (input.hasPhone) contactInfo += 5;
  else suggestions.push("Add a phone number for recruiter contact.");

  // 2. Keyword coverage vs target skills (35 pts)
  let keywordCoverage = 0;
  if (input.targetSkills && input.targetSkills.length > 0) {
    const normalizedResumeSkills = new Set(input.skills.map((s) => s.toLowerCase()));
    const matched = input.targetSkills.filter((s) => normalizedResumeSkills.has(s.toLowerCase()));
    keywordCoverage = Math.round((matched.length / input.targetSkills.length) * 35);
    const missing = input.targetSkills.filter((s) => !normalizedResumeSkills.has(s.toLowerCase()));
    if (missing.length > 0) {
      suggestions.push(`Consider adding these in-demand skills if you have them: ${missing.slice(0, 5).join(", ")}.`);
    }
  } else {
    keywordCoverage = Math.min(35, input.skills.length * 2);
  }

  // 3. Quantified impact bullets (20 pts)
  const quantMatches = input.rawText.match(QUANT_REGEX) ?? [];
  const quantifiedImpact = Math.min(20, quantMatches.length * 4);
  if (quantifiedImpact < 12) {
    suggestions.push("Add measurable outcomes to bullet points (e.g. 'reduced load time by 40%', 'scaled to 10k users').");
  }

  // 4. Length & structure (20 pts)
  const wordCount = input.rawText.split(/\s+/).filter(Boolean).length;
  let lengthAndStructure = 0;
  if (wordCount >= 250 && wordCount <= 900) lengthAndStructure += 12;
  else if (wordCount < 250) suggestions.push("Resume looks too short — add more detail on projects and experience.");
  else suggestions.push("Resume looks too long for ATS parsing — aim for 1-2 pages (250-900 words).");

  if (input.bulletCount >= 6) lengthAndStructure += 8;
  else suggestions.push("Use more bullet points to describe achievements (aim for 3-5 bullets per role).");

  // 5. Skills section presence (15 pts)
  const skillsListed = Math.min(15, input.skills.length);
  if (input.skills.length < 8) {
    suggestions.push("List more technical skills explicitly (languages, frameworks, tools, databases).");
  }

  const score = Math.round(contactInfo + keywordCoverage + quantifiedImpact + lengthAndStructure + skillsListed);

  return {
    score: Math.max(0, Math.min(100, score)),
    breakdown: { contactInfo, keywordCoverage, quantifiedImpact, lengthAndStructure, skillsListed },
    suggestions,
  };
}
