import { NextRequest, NextResponse } from "next/server";
import { v4 as uuid } from "uuid";
import { prisma } from "@/lib/db";
import { requireUser } from "@/lib/auth/session";
import { saveFile } from "@/lib/storage";

export async function GET() {
  const { userId, error } = await requireUser();
  if (error) return error;

  const resumes = await prisma.resume.findMany({
    where: { userId },
    orderBy: { createdAt: "desc" },
    select: {
      id: true,
      label: true,
      fileType: true,
      atsScore: true,
      isBase: true,
      version: true,
      parsedSkills: true,
      createdAt: true,
    },
  });

  return NextResponse.json({ resumes });
}

export async function POST(req: NextRequest) {
  const { userId, error } = await requireUser();
  if (error) return error;

  const formData = await req.formData();
  const file = formData.get("file") as File | null;
  const label = (formData.get("label") as string) || "Untitled Resume";
  const isBase = formData.get("isBase") === "true";

  if (!file) {
    return NextResponse.json({ error: "No file provided" }, { status: 400 });
  }

  const fileType = file.name.toLowerCase().endsWith(".docx") ? "docx" : "pdf";
  if (!file.name.toLowerCase().endsWith(".pdf") && !file.name.toLowerCase().endsWith(".docx")) {
    return NextResponse.json({ error: "Only PDF and DOCX files are supported" }, { status: 400 });
  }

  const MAX_SIZE = 10 * 1024 * 1024; // 10MB
  if (file.size > MAX_SIZE) {
    return NextResponse.json({ error: "File too large (max 10MB)" }, { status: 400 });
  }

  const buffer = Buffer.from(await file.arrayBuffer());
  const key = `${userId}/${uuid()}-${file.name.replace(/[^a-zA-Z0-9._-]/g, "_")}`;
  await saveFile(key, buffer);

  if (isBase) {
    await prisma.resume.updateMany({ where: { userId, isBase: true }, data: { isBase: false } });
  }

  const resume = await prisma.resume.create({
    data: {
      userId: userId as string,
      label,
      fileUrl: key,
      fileType,
      isBase,
    },
  });

  await prisma.activityLog.create({
    data: { userId: userId as string, action: "RESUME_UPLOADED", metadata: { resumeId: resume.id } },
  });

  return NextResponse.json({ resume }, { status: 201 });
}
