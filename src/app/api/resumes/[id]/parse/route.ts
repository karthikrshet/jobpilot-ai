import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/db";
import { requireUser } from "@/lib/auth/session";
import { loadFile } from "@/lib/storage";
import { extractTextFromBuffer } from "@/lib/parsing/extractText";
import { parseResumeText } from "@/lib/parsing/parseResume";

export async function POST(req: NextRequest, { params }: { params: Promise<{ id: string }>}) {
  const { userId, error } = await requireUser();
  if (error) return error;


const { id } = await params;

console.log("Route ID:", id);
console.log("User ID:", userId);
console.log("=== PARSE ROUTE HIT ===");
const resume = await prisma.resume.findUnique({
  where: {
    id,
  },
});

console.log("Resume Found:", resume);

console.log("Resume:", resume);
  if (!resume) return NextResponse.json({ error: "Resume not found" }, { status: 404 });

  try {
    const buffer = await loadFile(resume.fileUrl);
    const rawText = await extractTextFromBuffer(buffer, resume.fileType);

    if (!rawText || rawText.trim().length < 30) {
      return NextResponse.json(
        { error: "Could not extract readable text from file. Try re-exporting as a standard PDF." },
        { status: 422 }
      );
    }

    const parsed = await parseResumeText(rawText);

    const updated = await prisma.resume.update({
      where: { id: resume.id },
      data: {
        rawText,
        parsedSkills: parsed.skills,
        parsedExperienceYears: parsed.totalExperienceYears,
        parsedJson: parsed as any,
      },
    });

    return NextResponse.json({ resume: updated, parsed });
  } catch (err: any) {
    console.error("[resume-parse] failed", err);
    return NextResponse.json({ error: "Failed to parse resume", detail: err.message }, { status: 500 });
  }
}
