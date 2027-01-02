import axios from "axios";
import { NormalizedJob } from "./types";

/**
 * YC Jobs board itself (workatastartup.com) requires an authenticated session and
 * has no public API, so scraping it would violate ToS. Instead we use Hacker News's
 * official, public Algolia API (https://hn.algolia.com/api) to pull the monthly
 * "Who is Hiring" thread, which is YC-run, public, and explicitly designed for
 * programmatic consumption. This gives YC-ecosystem job signal without ToS risk.
 */
export async function fetchYcWhoIsHiringJobs(): Promise<NormalizedJob[]> {
  // The monthly thread is always posted by the account "whoishiring". Anybody else can use the same words in a title.
  const searchRes = await axios.get("https://hn.algolia.com/api/v1/search_by_date", {
    params: { query: "Who is hiring", tags: "story,author_whoishiring", hitsPerPage: 5 },
    timeout: 15000,
  });

  const hits = searchRes.data?.hits ?? [];
  const thread = hits.find((h: any) => /who is hiring/i.test(h.title ?? ""));
  if (!thread) return [];

  const itemRes = await axios.get(`https://hn.algolia.com/api/v1/items/${thread.objectID}`, {
    timeout: 20000,
  });

  const comments = itemRes.data?.children ?? [];

  return comments
    .filter((c: any) => c.text && !c.deleted && !c.dead)
    .slice(0, 200) // cap volume
    .map((c: any) => {
      const text: string = stripHtml(c.text);
      const firstLine = text.split("\n")[0].slice(0, 140);
      return {
        externalId: String(c.id),
        source: "YCOMBINATOR" as const,
        title: firstLine || "Untitled Role (see description)",
        companyNameRaw: extractCompanyGuess(firstLine),
        location: /remote/i.test(text) ? "Remote" : null,
        remotePolicy: /remote/i.test(text) ? ("REMOTE" as const) : ("UNKNOWN" as const),
        description: text,
        salaryMin: null,
        salaryMax: null,
        salaryCurrency: null,
        applyUrl: `https://news.ycombinator.com/item?id=${c.id}`,
        postedAt: c.created_at ? new Date(c.created_at) : null,
        tags: ["yc", "hn-hiring"],
        rawJson: c,
      };
    });
}

function stripHtml(html: string): string {
  return html
    .replace(/<p>/g, "\n")
    .replace(/<[^>]+>/g, "")
    .replace(/&amp;/g, "&")
    .replace(/&gt;/g, ">")
    .replace(/&lt;/g, "<")
    .replace(/&quot;/g, '"')
    .replace(/&#x27;/g, "'")
    .replace(/&#x2F;/g, "/")
    .trim();
}

function extractCompanyGuess(firstLine: string): string {
  const parts = firstLine.split(/[\|\-–]/);
  return parts[0]?.trim().slice(0, 80) || "Unknown";
}
