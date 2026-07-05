import { PrismaClient } from "@prisma/client";
import bcrypt from "bcryptjs";

const prisma = new PrismaClient();

async function main() {
  // ── User ──
  const passwordHash = await bcrypt.hash(process.env.SEED_PASSWORD ?? "jobpilot123", 10);

  const user = await prisma.user.upsert({
    where: { email: process.env.SEED_EMAIL ?? "admin@jobpilot.local" },
    update: {},
    create: {
      email: process.env.SEED_EMAIL ?? "admin@jobpilot.local",
      name: "JobPilot User",
      passwordHash,
    },
  });

  console.log(`✅ User: ${user.email}`);

  // ── Preferences ──
  await prisma.userPreference.upsert({
    where: { userId: user.id },
    update: {},
    create: {
      userId: user.id,
      targetRoles: [
        "Software Engineer",
        "Full Stack Developer",
        "Frontend Developer",
        "Backend Developer",
        "Associate Software Engineer",
        "Graduate Software Engineer",
        "SDE 1",
        "GTM Engineer",
      ],
      skills: [
        "React", "Next.js", "JavaScript", "TypeScript", "Node.js", "Express.js",
        "MongoDB", "PostgreSQL", "REST APIs", "Git", "Tailwind CSS",
      ],
      locations: ["Remote Worldwide", "India", "Bengaluru"],
    },
  });

  console.log("✅ User preferences set");

  // ── Sample companies ──
  const companies = await Promise.all([
    prisma.company.upsert({ where: { name: "Acme Corp" }, update: {}, create: { name: "Acme Corp", size: "51-200", remotePolicy: "REMOTE" } }),
    prisma.company.upsert({ where: { name: "TechStartup Ltd" }, update: {}, create: { name: "TechStartup Ltd", size: "11-50", remotePolicy: "REMOTE", fundingStage: "Seed" } }),
    prisma.company.upsert({ where: { name: "Global Systems Inc" }, update: {}, create: { name: "Global Systems Inc", size: "501-1000", remotePolicy: "HYBRID" } }),
  ]);

  // ── Sample jobs (for dev without internet) ──
  const sampleJobs = [
    {
      externalId: "seed-001",
      source: "REMOTEOK" as const,
      title: "Full Stack Engineer (React + Node.js)",
      companyNameRaw: "Acme Corp",
      companyId: companies[0].id,
      location: "Remote",
      remotePolicy: "REMOTE" as const,
      description: `We are looking for a Full Stack Engineer to join our team. You will work with React, Next.js, Node.js, TypeScript, PostgreSQL, and REST APIs to build features for our SaaS platform. Requirements: 1-3 years experience, strong TypeScript skills, experience with PostgreSQL and MongoDB, familiarity with Docker and CI/CD. We offer competitive salary, remote-first culture, and equity.`,
      skillsExtracted: ["React", "Next.js", "Node.js", "TypeScript", "PostgreSQL", "REST APIs", "Docker"],
      applyUrl: "https://example.com/jobs/1",
      postedAt: new Date(),
    },
    {
      externalId: "seed-002",
      source: "WEWORKREMOTELY" as const,
      title: "Frontend Developer - React & TypeScript",
      companyNameRaw: "TechStartup Ltd",
      companyId: companies[1].id,
      location: "Remote Worldwide",
      remotePolicy: "REMOTE" as const,
      description: `Join our seed-stage startup as a Frontend Developer. Stack: React, TypeScript, Tailwind CSS, Next.js. You'll own the entire frontend, work directly with the founders, and ship features fast. Requirements: strong React + TypeScript, experience with Tailwind CSS, REST API integration. Salary: $60k-$90k USD. Equity: 0.1-0.5%.`,
      skillsExtracted: ["React", "TypeScript", "Tailwind CSS", "Next.js"],
      applyUrl: "https://example.com/jobs/2",
      salaryMin: 60000,
      salaryMax: 90000,
      salaryCurrency: "USD",
      postedAt: new Date(),
    },
    {
      externalId: "seed-003",
      source: "GREENHOUSE" as const,
      title: "Associate Software Engineer",
      companyNameRaw: "Global Systems Inc",
      companyId: companies[2].id,
      location: "Bengaluru, India",
      remotePolicy: "HYBRID" as const,
      description: `Great opportunity for a recent graduate or early-career engineer. You'll work on our backend services in Node.js and Express.js, contribute to PostgreSQL database design, and learn from senior engineers. Requirements: CS degree or equivalent, Node.js + Express, SQL basics, Git. We provide mentorship, structured growth plans, and a learning budget.`,
      skillsExtracted: ["Node.js", "Express.js", "PostgreSQL", "Git"],
      applyUrl: "https://example.com/jobs/3",
      salaryMin: 800000,
      salaryMax: 1200000,
      salaryCurrency: "INR",
      postedAt: new Date(),
    },
  ];

  for (const job of sampleJobs) {
    await prisma.job.upsert({
      where: { source_externalId: { source: job.source, externalId: job.externalId } },
      update: {},
      create: job,
    });
  }

  console.log(`✅ ${sampleJobs.length} sample jobs seeded`);
  console.log("\n🎉 Seed complete!");
  console.log(`\n   Login: ${user.email}`);
  console.log(`   Password: ${process.env.SEED_PASSWORD ?? "jobpilot123"}`);
}

main()
  .catch((e) => { console.error(e); process.exit(1); })
  .finally(() => prisma.$disconnect());
