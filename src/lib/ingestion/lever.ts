import axios from "axios";
import { NormalizedJob } from "./types";

/**
 * Lever exposes a public job postings API per company:
 * https://api.lever.co/v0/postings/{site}?mode=json
 * No auth required, explicitly built for external consumption.
 */
export async function fetchLeverJobs(site: string): Promise<NormalizedJob[]> {
  const url = `https://api.lever.co/v0/postings/${site}`;
  const { data } = await axios.get(url, { params: { mode: "json" }, timeout: 15000 });

  if (!Array.isArray(data)) return [];

  return data.map((j: any) => ({
    externalId: String(j.id),
    source: "LEVER" as const,
    title: j.text,
    companyNameRaw: site,
    location: j.categories?.location ?? null,
    remotePolicy: /remote/i.test(j.categories?.location ?? "") ? ("REMOTE" as const) : ("UNKNOWN" as const),
    description: stripHtml(j.descriptionPlain ?? j.description ?? ""),
    salaryMin: j.salaryRange?.min ?? null,
    salaryMax: j.salaryRange?.max ?? null,
    salaryCurrency: j.salaryRange?.currency ?? null,
    applyUrl: j.hostedUrl ?? j.applyUrl,
    postedAt: j.createdAt ? new Date(j.createdAt) : null,
    tags: [j.categories?.team, j.categories?.department].filter(Boolean),
    rawJson: j,
  }));
}

function stripHtml(html: string): string {
  return html.replace(/<[^>]+>/g, " ").replace(/\s+/g, " ").trim();
}
