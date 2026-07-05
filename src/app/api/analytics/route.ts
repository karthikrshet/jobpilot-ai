import { NextResponse } from "next/server";
import { prisma } from "@/lib/db";
import { requireUser } from "@/lib/auth/session";
import { subDays, startOfDay } from "date-fns";

export async function GET() {
  const { userId, error } = await requireUser();
  if (error) return error;

  const now = new Date();
  const thirtyDaysAgo = startOfDay(subDays(now, 30));
  const sevenDaysAgo = startOfDay(subDays(now, 7));

  const [
    totalJobs,
    jobsThisWeek,
    totalScored,
    highPriorityCount,
    appsByStatus,
    weeklyApps,
    sourceBreakdown,
    recentActivity,
  ] = await Promise.all([
    prisma.job.count({ where: { isActive: true } }),
    prisma.job.count({ where: { fetchedAt: { gte: sevenDaysAgo } } }),
    prisma.matchScore.count({ where: { userId } }),
    prisma.matchScore.count({ where: { userId, priority: { in: ["critical", "high"] } } }),
    prisma.application.groupBy({
      by: ["status"],
      where: { userId },
      _count: { status: true },
    }),
    prisma.application.findMany({
      where: { userId, createdAt: { gte: thirtyDaysAgo } },
      select: { createdAt: true, status: true },
      orderBy: { createdAt: "asc" },
    }),
    prisma.job.groupBy({
      by: ["source"],
      where: { isActive: true },
      _count: { source: true },
    }),
    prisma.activityLog.findMany({
      where: { userId },
      orderBy: { createdAt: "desc" },
      take: 20,
      select: { action: true, metadata: true, createdAt: true },
    }),
  ]);

  // Funnel metrics
  const statusMap = Object.fromEntries(appsByStatus.map((r) => [r.status, r._count.status]));
  const totalApps = Object.values(statusMap).reduce((a, b) => a + b, 0);

  const funnel = {
    saved: statusMap["SAVED"] ?? 0,
    applied: (statusMap["APPLIED"] ?? 0) + (statusMap["OA_RECEIVED"] ?? 0) + (statusMap["INTERVIEW"] ?? 0) + (statusMap["OFFER"] ?? 0) + (statusMap["REJECTED"] ?? 0),
    oa: (statusMap["OA_RECEIVED"] ?? 0) + (statusMap["INTERVIEW"] ?? 0) + (statusMap["OFFER"] ?? 0),
    interview: (statusMap["INTERVIEW"] ?? 0) + (statusMap["OFFER"] ?? 0),
    offer: statusMap["OFFER"] ?? 0,
  };

  const rates = {
    applyRate: funnel.applied > 0 && totalApps > 0 ? Math.round((funnel.applied / totalApps) * 100) : 0,
    oaRate: funnel.applied > 0 ? Math.round((funnel.oa / funnel.applied) * 100) : 0,
    interviewRate: funnel.oa > 0 ? Math.round((funnel.interview / funnel.oa) * 100) : 0,
    offerRate: funnel.interview > 0 ? Math.round((funnel.offer / funnel.interview) * 100) : 0,
  };

  // Weekly trend: group applications by day for last 30 days
  const weeklyTrend = buildDailyTrend(weeklyApps, thirtyDaysAgo, now);

  return NextResponse.json({
    overview: {
      totalJobs,
      jobsThisWeek,
      totalScored,
      highPriorityCount,
      totalApplications: totalApps,
    },
    funnel,
    rates,
    statusBreakdown: statusMap,
    sourceBreakdown: sourceBreakdown.map((s) => ({ source: s.source, count: s._count.source })),
    weeklyTrend,
    recentActivity,
  });
}

function buildDailyTrend(
  apps: { createdAt: Date; status: string }[],
  from: Date,
  to: Date
): { date: string; count: number }[] {
  const map = new Map<string, number>();
  for (let d = new Date(from); d <= to; d = new Date(d.getTime() + 86400000)) {
    map.set(d.toISOString().slice(0, 10), 0);
  }
  for (const app of apps) {
    const key = app.createdAt.toISOString().slice(0, 10);
    map.set(key, (map.get(key) ?? 0) + 1);
  }
  return Array.from(map.entries()).map(([date, count]) => ({ date, count }));
}
