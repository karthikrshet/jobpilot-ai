import { Queue, Worker } from "bullmq";
import { redisConnection, ingestionQueue, matchScoringQueue } from "./queues";
import { runFullIngestion } from "@/lib/ingestion/orchestrator";
import { prisma } from "@/lib/db";
import { computeMatchScore } from "@/lib/scoring/matchScore";
import { notifyHighPriorityJobs, dispatch } from "@/lib/notifications/dispatcher";
import { enrichAndSaveCompany } from "@/lib/enrichment/company";

// ── Ingestion worker ──────────────────────────────────────────────────────────
const ingestionWorker = new Worker(
  "job-ingestion",
  async () => {
    console.log("[worker] Running job ingestion...");
    const summaries = await runFullIngestion();
    const created = summaries.reduce((a, s) => a + s.created, 0);
    console.log(`[worker] Ingestion done: ${created} new jobs`);

    if (created > 0) {
      await matchScoringQueue.add("score-new-jobs", {}, { removeOnComplete: true });
    }
    return summaries;
  },
  { connection: redisConnection }
);

// ── Match scoring worker ──────────────────────────────────────────────────────
const matchWorker = new Worker(
  "match-scoring",
  async () => {
    const user = await prisma.user.findFirst({ include: { preferences: true } });
    if (!user) return;

    const baseResume = await prisma.resume.findFirst({
      where: { userId: user.id, isBase: true },
    });
    if (!baseResume?.parsedJson) {
      console.log("[worker] No parsed base resume — skipping match scoring");
      return;
    }

    // Score up to 100 unscored jobs per run
    const unscoredJobs = await prisma.job.findMany({
      where: { isActive: true, matchScores: { none: { userId: user.id } } },
      take: 100,
      orderBy: { fetchedAt: "desc" },
    });

    console.log(`[worker] Scoring ${unscoredJobs.length} jobs...`);

    let scored = 0;
    for (const job of unscoredJobs) {
      try {
        const result = await computeMatchScore({
          jobTitle: job.title,
          jobDescription: job.description,
          companyName: job.companyNameRaw,
          resumeSkills: baseResume.parsedSkills,
          resumeSummary: (baseResume.parsedJson as any)?.summary ?? null,
          resumeExperienceYears: baseResume.parsedExperienceYears ?? 0,
          targetRoles: user.preferences?.targetRoles ?? [],
        });

        await prisma.matchScore.upsert({
          where: { jobId_userId: { jobId: job.id, userId: user.id } },
          update: { ...result },
          create: { jobId: job.id, userId: user.id, ...result },
        });
        scored++;
      } catch (err) {
        console.error(`[worker] Scoring failed for job ${job.id}:`, err);
      }
    }

    console.log(`[worker] Scored ${scored} jobs`);

    // Notify for high-priority new jobs
    await notifyHighPriorityJobs(user.id);

    // Enrich companies that haven't been enriched yet (batch: 5 per run to control AI cost)
    const unenrichedCompanies = await prisma.company.findMany({
      where: { enrichedAt: null, name: { not: "Unknown" } },
      take: 5,
    });
    for (const company of unenrichedCompanies) {
      await enrichAndSaveCompany(company.id);
    }
  },
  { connection: redisConnection }
);

// ── Daily summary worker ──────────────────────────────────────────────────────
const dailySummaryQueue = new Queue("daily-summary", {
  connection: redisConnection,
});

const dailySummaryWorker = new Worker(
  "daily-summary",
  async () => {
    const user = await prisma.user.findFirst();
    if (!user) return;

    const since = new Date(Date.now() - 24 * 60 * 60 * 1000);

    const [jobsFound, scored, applied, interviews] = await Promise.all([
      prisma.job.count({ where: { fetchedAt: { gte: since } } }),
      prisma.matchScore.count({ where: { userId: user.id, createdAt: { gte: since } } }),
      prisma.application.count({ where: { userId: user.id, appliedAt: { gte: since } } }),
      prisma.application.count({
        where: { userId: user.id, status: "INTERVIEW", updatedAt: { gte: since } },
      }),
    ]);

    if (jobsFound > 0 || applied > 0) {
      await dispatch({
        type: "WEEKLY_SUMMARY",
        userId: user.id,
        data: { jobsFound, scored, applied, interviews },
      });
    }
  },
  { connection: redisConnection }
);

// ── Interview reminder worker ─────────────────────────────────────────────────
const reminderWorker = new Worker(
  "interview-reminder",
  async () => {
    const user = await prisma.user.findFirst();
    if (!user) return;

    const tomorrow = new Date();
    tomorrow.setDate(tomorrow.getDate() + 1);
    const dayAfter = new Date(tomorrow);
    dayAfter.setDate(dayAfter.getDate() + 1);

    const upcomingInterviews = await prisma.application.findMany({
      where: {
        userId: user.id,
        status: "INTERVIEW",
        interviewAt: { gte: tomorrow, lt: dayAfter },
      },
      include: { job: { select: { title: true, companyNameRaw: true } } },
    });

    for (const app of upcomingInterviews) {
      await dispatch({
        type: "INTERVIEW_REMINDER",
        userId: user.id,
        data: {
          jobTitle: app.job.title,
          company: app.job.companyNameRaw,
          time: app.interviewAt?.toLocaleString() ?? "Tomorrow",
        },
      });
    }
  },
  { connection: redisConnection }
);

// ── Error handlers ────────────────────────────────────────────────────────────
for (const [name, worker] of [
  ["ingestion", ingestionWorker],
  ["match-scoring", matchWorker],
  ["daily-summary", dailySummaryWorker],
  ["reminder", reminderWorker],
] as const) {
  (worker as any).on("failed", (_job: any, err: Error) => {
    console.error(`[worker:${name}] job failed:`, err.message);
  });
  (worker as any).on("completed", (_job: any) => {
    console.log(`[worker:${name}] job completed`);
  });
}

// ── Recurring schedules ───────────────────────────────────────────────────────
async function scheduleAll() {
  // Job ingestion every 3 hours
  await ingestionQueue.upsertJobScheduler(
    "scheduled-ingestion",
    { every: 3 * 60 * 60 * 1000 },
    { opts: { removeOnComplete: true } }
  );

  // Match scoring every 3 hours (after ingestion finishes it queues this anyway,
  // but also run standalone in case of restarts)
  await matchScoringQueue.upsertJobScheduler(
    "scheduled-scoring",
    { every: 3 * 60 * 60 * 1000 },
    { opts: { removeOnComplete: true } }
  );

  // Daily summary at startup (repeats every 24h)
  await dailySummaryQueue.upsertJobScheduler(
    "daily-summary",
    { every: 24 * 60 * 60 * 1000 },
    { opts: { removeOnComplete: true } }
  );

  // Interview reminders every 12h
  const reminderQueue = new Queue("interview-reminder", {
    connection: redisConnection,
  });
  await reminderQueue.upsertJobScheduler(
    "check-reminders",
    { every: 12 * 60 * 60 * 1000 },
    { opts: { removeOnComplete: true } }
  );

  console.log("[worker] All recurring jobs scheduled");
}

console.log("[worker] JobPilot AI workers starting...");
scheduleAll().catch((err) => console.error("[worker] Schedule error:", err));
