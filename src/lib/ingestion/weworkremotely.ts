import Parser from "rss-parser";
import { NormalizedJob } from "./types";

const parser = new Parser();

// WWR publishes public RSS feeds per category — no scraping, ToS-compliant.
const FEEDS = [
  "https://weworkremotely.com/categories/remote-programming-jobs.rss",
  "https://weworkremotely.com/categories/remote-full-stack-programming-jobs.rss",
  "https://weworkremotely.com/categories/remote-front-end-programming-jobs.rss",
  "https://weworkremotely.com/categories/remote-back-end-programming-jobs.rss",
];

export async function fetchWeWorkRemotelyJobs(): Promise<NormalizedJob[]> {
  const results: NormalizedJob[] = [];

  for (const feedUrl of FEEDS) {
    try {
      const feed = await parser.parseURL(feedUrl);
      for (const item of feed.items) {
        if (!item.link || !item.title) continue;
        const idMatch = item.link.match(/\/listings\/([^/]+)/) || item.link.match(/\/(\d+)$/);
        const externalId = idMatch ? idMatch[1] : item.link;

        // WWR RSS titles are typically "Company: Job Title"
        const [companyPart, ...titleParts] = item.title.split(":");
        const title = titleParts.length > 0 ? titleParts.join(":").trim() : item.title;
        const companyNameRaw = titleParts.length > 0 ? companyPart.trim() : "Unknown";

        results.push({
          externalId,
          source: "WEWORKREMOTELY",
          title,
          companyNameRaw,
          location: "Remote",
          remotePolicy: "REMOTE",
          description: item.contentSnippet || item.content || "",
          salaryMin: null,
          salaryMax: null,
          salaryCurrency: null,
          applyUrl: item.link,
          postedAt: item.pubDate ? new Date(item.pubDate) : null,
          tags: item.categories ?? [],
          rawJson: item,
        });
      }
    } catch (err) {
      // eslint-disable-next-line no-console
      console.error(`[ingestion] WWR feed failed: ${feedUrl}`, err);
    }
  }

  return results;
}
