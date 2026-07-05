import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/db";
import { requireUser } from "@/lib/auth/session";
import { enrichCompany } from "@/lib/enrichment/company";

export async function POST(req: NextRequest, { params }: { params:  Promise<{ id: string }> }) {
  const { error } = await requireUser();
  if (error) return error;

  const company = await prisma.company.findUnique({ where: { id: (await params).id } });
  if (!company) return NextResponse.json({ error: "Company not found" }, { status: 404 });

  const intel = await enrichCompany(company.name);

  const updated = await prisma.company.update({
    where: { id: (await params).id },
    data: {
      size: intel.size,
      fundingStage: intel.fundingStage,
      techStack: intel.techStack,
      remotePolicy: intel.remotePolicy,
      glassdoorRating: intel.glassdoorRating,
      domain: intel.domain,
      notes: `Score: ${intel.companyScore}/100 | Risk: ${intel.riskLevel} | Trend: ${intel.hiringTrend} | Layoff risk: ${intel.layoffRisk ? "yes" : "no"} | ${intel.notes}`,
      enrichedAt: new Date(),
    },
  });

  return NextResponse.json({ company: updated, intelligence: intel });
}
