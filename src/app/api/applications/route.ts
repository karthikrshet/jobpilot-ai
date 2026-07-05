import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/db";
import { requireUser } from "@/lib/auth/session";

const CreateSchema = z.object({
  jobId: z.string(),
  resumeId: z.string().optional(),
  status: z.enum(["NEW", "SAVED", "READY_TO_APPLY", "APPLIED", "OA_RECEIVED", "INTERVIEW", "OFFER", "REJECTED", "ARCHIVED"]).default("SAVED"),
  notes: z.string().optional(),
  recruiterName: z.string().optional(),
  recruiterEmail: z.string().optional(),
});

export async function GET(req: NextRequest) {
  const { userId, error } = await requireUser();
  if (error) return error;

  const { searchParams } = new URL(req.url);
  const status = searchParams.get("status");
  const page = Math.max(1, parseInt(searchParams.get("page") ?? "1"));
  const limit = Math.min(100, parseInt(searchParams.get("limit") ?? "25"));

  const where: any = { userId };
  if (status) where.status = status;

  const [applications, total] = await Promise.all([
    prisma.application.findMany({
      where,
      include: {
        job: {
          select: {
            id: true, title: true, companyNameRaw: true, location: true,
            remotePolicy: true, salaryMin: true, salaryMax: true, applyUrl: true, source: true,
          },
        },
        resume: { select: { id: true, label: true, atsScore: true } },
        tailoredResume: { select: { id: true, atsScore: true } },
      },
      orderBy: { updatedAt: "desc" },
      skip: (page - 1) * limit,
      take: limit,
    }),
    prisma.application.count({ where }),
  ]);

  return NextResponse.json({ applications, pagination: { page, limit, total, totalPages: Math.ceil(total / limit) } });
}

export async function POST(req: NextRequest) {
  const { userId, error } = await requireUser();
  if (error) return error;

  const body = CreateSchema.safeParse(await req.json());
  if (!body.success) return NextResponse.json({ error: body.error.flatten() }, { status: 400 });

  const existing = await prisma.application.findUnique({
    where: { userId_jobId: { userId, jobId: body.data.jobId } },
  });
  if (existing) return NextResponse.json({ application: existing, created: false });

  const application = await prisma.application.create({
    data: { userId, ...body.data },
    include: { job: true },
  });

  await prisma.activityLog.create({
    data: { userId, action: "APPLICATION_CREATED", metadata: { applicationId: application.id, jobId: body.data.jobId } },
  });

  return NextResponse.json({ application, created: true }, { status: 201 });
}
