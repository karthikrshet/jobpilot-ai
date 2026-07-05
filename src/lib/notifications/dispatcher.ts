import { prisma } from "@/lib/db";
import { sendTelegram, formatJobAlert, formatStatusUpdate } from "./telegram";

type NotificationType =
  | "HIGH_MATCH_JOB"
  | "CRITICAL_JOB"
  | "APPLICATION_STATUS_CHANGED"
  | "INTERVIEW_REMINDER"
  | "WEEKLY_SUMMARY";

interface NotificationPayload {
  type: NotificationType;
  userId: string;
  data: any;
}

export async function dispatch(payload: NotificationPayload): Promise<void> {
  const prefs = await prisma.userPreference.findUnique({ where: { userId: payload.userId } });

  let message = "";

  switch (payload.type) {
    case "HIGH_MATCH_JOB":
    case "CRITICAL_JOB":
      message = formatJobAlert(payload.data);
      break;
    case "APPLICATION_STATUS_CHANGED":
      message = formatStatusUpdate(payload.data.job, payload.data.status);
      break;
    case "WEEKLY_SUMMARY":
      message = formatWeeklySummary(payload.data);
      break;
    case "INTERVIEW_REMINDER":
      message = formatInterviewReminder(payload.data);
      break;
    default:
      message = JSON.stringify(payload.data);
  }

  // Telegram
  if (prefs?.telegramChatId) {
    const success = await sendTelegram(message, prefs.telegramChatId);
    await prisma.notificationLog.create({
      data: {
        userId: payload.userId,
        channel: "telegram",
        type: payload.type,
        payload: payload.data,
        success,
      },
    });
  }
}

// Notify about new high/critical priority jobs found during ingestion
export async function notifyHighPriorityJobs(userId: string): Promise<void> {
  // Find jobs scored in the last 3 hours with critical/high priority not yet notified
  const since = new Date(Date.now() - 3 * 60 * 60 * 1000);

  const newHighPriority = await prisma.matchScore.findMany({
    where: {
      userId,
      priority: { in: ["critical", "high"] },
      createdAt: { gte: since },
    },
    include: { job: { select: { title: true, companyNameRaw: true, location: true, applyUrl: true } } },
    orderBy: { overallScore: "desc" },
    take: 5,
  });

  if (newHighPriority.length === 0) return;

  for (const ms of newHighPriority) {
    await dispatch({
      type: ms.priority === "critical" ? "CRITICAL_JOB" : "HIGH_MATCH_JOB",
      userId,
      data: {
        title: ms.job.title,
        companyNameRaw: ms.job.companyNameRaw,
        location: ms.job.location,
        applyUrl: ms.job.applyUrl,
        overallScore: ms.overallScore,
        priority: ms.priority,
        missingSkills: ms.missingSkills,
      },
    });
  }
}

function formatWeeklySummary(data: {
  jobsFound: number;
  scored: number;
  applied: number;
  interviews: number;
}): string {
  return [
    `📊 <b>JobPilot Weekly Summary</b>`,
    ``,
    `🔍 Jobs discovered: <b>${data.jobsFound}</b>`,
    `🎯 Jobs scored: <b>${data.scored}</b>`,
    `📨 Applications sent: <b>${data.applied}</b>`,
    `🎤 Interviews: <b>${data.interviews}</b>`,
    ``,
    `Keep going — consistency wins job searches.`,
  ].join("\n");
}

function formatInterviewReminder(data: { jobTitle: string; company: string; time: string }): string {
  return [
    `⏰ <b>Interview Tomorrow!</b>`,
    ``,
    `${data.jobTitle} at ${data.company}`,
    `🕐 ${data.time}`,
    ``,
    `Good luck! Check your Interview Prep in JobPilot.`,
  ].join("\n");
}
