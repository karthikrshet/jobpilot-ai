import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/db";
import { requireUser } from "@/lib/auth/session";

const UpdateSchema = z.object({
  status: z.enum(["NEW","SAVED","READY_TO_APPLY","APPLIED","OA_RECEIVED","INTERVIEW","OFFER","REJECTED","ARCHIVED"]).optional(),
  notes: z.string().optional(),
  recruiterName: z.string().optional(),
  recruiterEmail: z.string().optional(),
  coverLetter: z.string().optional(),
  outreachMessage: z.string().optional(),
  appliedAt: z.string().datetime().optional(),
  oaReceivedAt: z.string().datetime().optional(),
  interviewAt: z.string().datetime().optional(),
  offerAt: z.string().datetime().optional(),
  rejectedAt: z.string().datetime().optional(),
  salaryOffered: z.number().optional(),
  followUpDate: z.string().datetime().optional(),
  resumeId: z.string().optional(),
});

export async function GET(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const { userId, error } = await requireUser();
  if (error) return error;

  const app = await prisma.application.findFirst({
    where: { id: (await params).id, userId },
    include: {
      job: true,
      resume: true,
      tailoredResume: true,
    },
  });
  if (!app) return NextResponse.json({ error: "Not found" }, { status: 404 });
  return NextResponse.json({ application: app });
}

export async function PATCH(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const { userId, error } = await requireUser();
  if (error) return error;

  const body = UpdateSchema.safeParse(await req.json());
  if (!body.success) return NextResponse.json({ error: body.error.flatten() }, { status: 400 });

  const existing = await prisma.application.findFirst({ where: { id: (await params).id, userId } });
  if (!existing) return NextResponse.json({ error: "Not found" }, { status: 404 });

  // Auto-set timestamps when status changes
  const data: any = { ...body.data };
  if (body.data.status === "APPLIED" && !existing.appliedAt) data.appliedAt = new Date();
  if (body.data.status === "OA_RECEIVED" && !existing.oaReceivedAt) data.oaReceivedAt = new Date();
  if (body.data.status === "INTERVIEW" && !existing.interviewAt) data.interviewAt = new Date();
  if (body.data.status === "OFFER" && !existing.offerAt) data.offerAt = new Date();
  if (body.data.status === "REJECTED" && !existing.rejectedAt) data.rejectedAt = new Date();

  const updated = await prisma.application.update({ where: { id: (await params).id }, data });

  if (body.data.status && body.data.status !== existing.status) {
    await prisma.activityLog.create({
      data: {
        userId,
        action: "APPLICATION_STATUS_CHANGED",
        metadata: { applicationId: (await params).id, from: existing.status, to: body.data.status },
      },
    });
  }

  return NextResponse.json({ application: updated });
}

export async function DELETE(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const { userId, error } = await requireUser();
  if (error) return error;

  const existing = await prisma.application.findFirst({ where: { id: (await params).id, userId } });
  if (!existing) return NextResponse.json({ error: "Not found" }, { status: 404 });

  await prisma.application.delete({ where: { id: (await params).id } });
  return NextResponse.json({ deleted: true });
}
