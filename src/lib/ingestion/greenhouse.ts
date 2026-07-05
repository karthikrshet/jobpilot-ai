import axios from "axios";
import { NormalizedJob } from "./types";

/**
 * Greenhouse exposes a public, documented job board API per company:
 * https://boards-api.greenhouse.io/v1/boards/{board_token}/jobs?content=true
 * No auth required, explicitly built for external consumption. The user configures
 * which company board tokens to track (see TRACKED_GREENHOUSE_BOARDS env var or DB config).
 */
export async function fetchGreenhouseJobs(boardToken: string): Promise<NormalizedJob[]> {
  const url = `https://boards-api.greenhouse.io/v1/boards/${boardToken}/jobs`;
  const { data } = await axios.get(url, { params: { content: true }, timeout: 15000 });

  const jobs = data?.jobs ?? [];

  return jobs.map((j: any) => ({
    externalId: String(j.id),
    source: "GREENHOUSE" as const,
    title: j.title,
    companyNameRaw: boardToken,
    location: j.location?.name ?? null,
    remotePolicy: /remote/i.test(j.location?.name ?? "") ? ("REMOTE" as const) : ("UNKNOWN" as const),
    description: stripHtml(j.content ?? ""),
    salaryMin: null,
    salaryMax: null,
    salaryCurrency: null,
    applyUrl: j.absolute_url,
    postedAt: j.updated_at ? new Date(j.updated_at) : null,
    tags: (j.departments ?? []).map((d: any) => d.name),
    rawJson: j,
  }));
}

function stripHtml(html: string): string {
  return html.replace(/<[^>]+>/g, " ").replace(/\s+/g, " ").trim();
}
