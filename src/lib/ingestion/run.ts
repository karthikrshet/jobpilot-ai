import { runFullIngestion } from "./orchestrator";

async function main() {
  console.log("[ingest] Starting job ingestion run...");
  const summaries = await runFullIngestion();
  console.table(summaries);
  const totalCreated = summaries.reduce((acc, s) => acc + s.created, 0);
  console.log(`[ingest] Done. ${totalCreated} new jobs created.`);
  process.exit(0);
}

main().catch((err) => {
  console.error("[ingest] Fatal error", err);
  process.exit(1);
});
