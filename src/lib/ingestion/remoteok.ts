import axios from "axios";
import { NormalizedJob } from "./types";

// RemoteOK exposes a public JSON API at https://remoteok.com/api — no auth required, ToS-compliant.
export async function fetchRemoteOkJobs(): Promise<NormalizedJob[]> {
  const { data } = await axios.get("https://remoteok.com/api", {
    headers: { "User-Agent": "JobPilotAI-PersonalUse/1.0" },
    timeout: 15000,
  });

  if (!Array.isArray(data)) return [];

  // First element is a metadata object, skip it.
  const jobs = data.filter((item: any) => item && item.id && item.position);

  return jobs.map((j: any) => ({
    externalId: String(j.id),
    source: "REMOTEOK" as const,
    title: j.position,
    companyNameRaw: j.company ?? "Unknown",
    location: j.location || "Remote",
    remotePolicy: "REMOTE" as const,
    description: j.description ?? "",
    salaryMin: j.salary_min ?? null,
    salaryMax: j.salary_max ?? null,
    salaryCurrency: j.salary_min ? "USD" : null,
    applyUrl: j.url ?? `https://remoteok.com/remote-jobs/${j.id}`,
    postedAt: j.date ? new Date(j.date) : null,
    tags: Array.isArray(j.tags) ? j.tags : [],
    rawJson: j,
  }));
}
