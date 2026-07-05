import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/db";
import { requireUser } from "@/lib/auth/session";

export async function GET(req: NextRequest) {
  const { userId, error } = await requireUser();
  if (error) return error;

  const { searchParams } = new URL(req.url);
  const page = Math.max(1, parseInt(searchParams.get("page") ?? "1"));
  const limit = Math.min(100, parseInt(searchParams.get("limit") ?? "25"));
  const skip = (page - 1) * limit;

  const priority = searchParams.get("priority");   // critical|high|medium|low|ignore
  const source = searchParams.get("source");
  const remote = searchParams.get("remote");
  const search = searchParams.get("q")?.trim();
  const sortBy = searchParams.get("sort") ?? "score"; // score | date

  // Build where clause
  const where: any = { isActive: true, isDuplicate: false };
  if (source) where.source = source;
  if (remote === "true") where.remotePolicy = "REMOTE";
  if (search) {
    where.OR = [
      { title: { contains: search, mode: "insensitive" } },
      { companyNameRaw: { contains: search, mode: "insensitive" } },
      { description: { contains: search, mode: "insensitive" } },
    ];
  }

  // Filter by match score priority
  const matchScoreFilter = priority
    ? { some: { userId, priority } }
    : { some: { userId } };

  const [jobs, total] = await Promise.all([
    prisma.job.findMany({
      where: {
        ...where,
        matchScores: matchScoreFilter,
      },
      include: {
        matchScores: { where: { userId }, select: { overallScore: true, priority: true, skillMatch: true, missingSkills: true, matchedSkills: true, reasoning: true } },
        applications: { where: { userId }, select: { id: true, status: true } },
        company: { select: { name: true, glassdoorRating: true, remotePolicy: true } },
      },
      orderBy: sortBy === "score"
        ? { matchScores: { _count: "desc" } }
        : { postedAt: "desc" },
      skip,
      take: limit,
    }),
    prisma.job.count({ where: { ...where, matchScores: matchScoreFilter } }),
  ]);

  return NextResponse.json({
    jobs,
    pagination: { page, limit, total, totalPages: Math.ceil(total / limit) },
  });
}
