import { prisma } from "@/lib/db";
import { fetchRemoteOkJobs } from "./remoteok";
import { fetchWeWorkRemotelyJobs } from "./weworkremotely";
import { fetchYcWhoIsHiringJobs } from "./ycombinator";
import { fetchGreenhouseJobs } from "./greenhouse";
import { fetchLeverJobs } from "./lever";
import { fetchAshbyJobs } from "./ashby";
import { NormalizedJob } from "./types";
import { extractSkillsFromText } from "./skillExtraction";

// Company boards to track — configure via env (comma-separated tokens) for Phase 1.
// e.g. GREENHOUSE_BOARDS="stripe,airbnb" LEVER_SITES="netflix" ASHBY_BOARDS="linear"
const GREENHOUSE_BOARDS = (process.env.GREENHOUSE_BOARDS ?? "").split(",").map((s) => s.trim()).filter(Boolean);
const LEVER_SITES = (process.env.LEVER_SITES ?? "").split(",").map((s) => s.trim()).filter(Boolean);
const ASHBY_BOARDS = (process.env.ASHBY_BOARDS ?? "").split(",").map((s) => s.trim()).filter(Boolean);

export interface IngestionSummary {
  source: string;
  fetched: number;
  created: number;
  duplicates: number;
  errors: number;
}

export async function runFullIngestion(): Promise<IngestionSummary[]> {
  const summaries: IngestionSummary[] = [];

  summaries.push(await ingestSource("REMOTEOK", () => fetchRemoteOkJobs()));
  summaries.push(await ingestSource("WEWORKREMOTELY", () => fetchWeWorkRemotelyJobs()));
  summaries.push(await ingestSource("YCOMBINATOR", () => fetchYcWhoIsHiringJobs()));

  for (const board of GREENHOUSE_BOARDS) {
    summaries.push(await ingestSource(`GREENHOUSE:${board}`, () => fetchGreenhouseJobs(board)));
  }
  for (const site of LEVER_SITES) {
    summaries.push(await ingestSource(`LEVER:${site}`, () => fetchLeverJobs(site)));
  }
  for (const board of ASHBY_BOARDS) {
    summaries.push(await ingestSource(`ASHBY:${board}`, () => fetchAshbyJobs(board)));
  }

  return summaries;
}

async function ingestSource(
  label: string,
  fetcher: () => Promise<NormalizedJob[]>
): Promise<IngestionSummary> {
  const summary: IngestionSummary = { source: label, fetched: 0, created: 0, duplicates: 0, errors: 0 };

  let jobs: NormalizedJob[] = [];
  try {
    jobs = await fetcher();
    summary.fetched = jobs.length;
  } catch (err) {
    // eslint-disable-next-line no-console
    console.error(`[ingestion] ${label} fetch failed`, err);
    summary.errors += 1;
    return summary;
  }

  for (const job of jobs) {
    try {
      const existing = await prisma.job.findUnique({
        where: { source_externalId: { source: job.source, externalId: job.externalId } },
      });
      if (existing) {
        summary.duplicates += 1;
        continue;
      }

      const company = await upsertCompany(job.companyNameRaw);
      const skills = extractSkillsFromText(`${job.title} ${job.description}`);

      await prisma.job.create({
        data: {
          externalId: job.externalId,
          source: job.source,
          title: job.title,
          companyId: company?.id,
          companyNameRaw: job.companyNameRaw,
          location: job.location,
          remotePolicy: job.remotePolicy,
          description: job.description,
          salaryMin: job.salaryMin,
          salaryMax: job.salaryMax,
          salaryCurrency: job.salaryCurrency,
          applyUrl: job.applyUrl,
          postedAt: job.postedAt,
          skillsExtracted: skills,
          rawJson: job.rawJson ?? undefined,
        },
      });
      summary.created += 1;
    } catch (err) {
      // eslint-disable-next-line no-console
      console.error(`[ingestion] ${label} job persist failed`, err);
      summary.errors += 1;
    }
  }

  return summary;
}

async function upsertCompany(name: string) {
  if (!name || name === "Unknown") return null;
  return prisma.company.upsert({
    where: { name },
    update: {},
    create: { name },
  });
}
