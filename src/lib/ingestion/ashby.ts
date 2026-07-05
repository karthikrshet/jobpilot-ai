import axios from "axios";
import { NormalizedJob } from "./types";

/**
 * Ashby exposes a public job board API per company:
 * https://api.ashbyhq.com/posting-api/job-board/{jobBoardName}
 * No auth required, explicitly public.
 */
export async function fetchAshbyJobs(jobBoardName: string): Promise<NormalizedJob[]> {
  const url = `https://api.ashbyhq.com/posting-api/job-board/${jobBoardName}`;
  const { data } = await axios.get(url, { timeout: 15000 });

  const jobs = data?.jobs ?? [];

  return jobs.map((j: any) => ({
    externalId: String(j.id),
    source: "ASHBY" as const,
    title: j.title,
    companyNameRaw: jobBoardName,
    location: j.location ?? null,
    remotePolicy: j.isRemote ? ("REMOTE" as const) : ("UNKNOWN" as const),
    description: stripHtml(j.descriptionPlain ?? j.descriptionHtml ?? ""),
    salaryMin: j.compensation?.summaryComponents?.[0]?.minValue ?? null,
    salaryMax: j.compensation?.summaryComponents?.[0]?.maxValue ?? null,
    salaryCurrency: j.compensation?.summaryComponents?.[0]?.currency ?? null,
    applyUrl: j.applyUrl ?? j.jobUrl,
    postedAt: j.publishedAt ? new Date(j.publishedAt) : null,
    tags: j.department ? [j.department] : [],
    rawJson: j,
  }));
}

function stripHtml(html: string): string {
  return html.replace(/<[^>]+>/g, " ").replace(/\s+/g, " ").trim();
}
