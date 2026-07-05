import { NextResponse } from "next/server";
import { requireUser } from "@/lib/auth/session";
import { ingestionQueue } from "@/lib/queue/queues";

export async function POST() {
  const { error } = await requireUser();
  if (error) return error;

  try {
    const job = await ingestionQueue.add("manual-ingestion", {}, { removeOnComplete: true });
    return NextResponse.json({ message: "Ingestion job queued", jobId: job.id });
  } catch {
    // If Redis isn't available (e.g. local dev without redis), run inline
    const { runFullIngestion } = await import("@/lib/ingestion/orchestrator");
    const summaries = await runFullIngestion();
    return NextResponse.json({ message: "Ingestion complete (inline)", summaries });
  }
}
