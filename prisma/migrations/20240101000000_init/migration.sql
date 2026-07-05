-- CreateEnum
CREATE TYPE "ApplicationStatus" AS ENUM ('NEW', 'SAVED', 'READY_TO_APPLY', 'APPLIED', 'OA_RECEIVED', 'INTERVIEW', 'OFFER', 'REJECTED', 'ARCHIVED');
CREATE TYPE "JobSource" AS ENUM ('REMOTEOK', 'WEWORKREMOTELY', 'YCOMBINATOR', 'GREENHOUSE', 'LEVER', 'ASHBY', 'WELLFOUND', 'MANUAL');
CREATE TYPE "RemotePolicy" AS ENUM ('REMOTE', 'HYBRID', 'ONSITE', 'UNKNOWN');

-- User
CREATE TABLE "User" (
    "id" TEXT NOT NULL, "email" TEXT NOT NULL, "passwordHash" TEXT NOT NULL,
    "name" TEXT, "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,
    CONSTRAINT "User_pkey" PRIMARY KEY ("id")
);
CREATE UNIQUE INDEX "User_email_key" ON "User"("email");

-- UserPreference
CREATE TABLE "UserPreference" (
    "id" TEXT NOT NULL, "userId" TEXT NOT NULL, "targetRoles" TEXT[] DEFAULT ARRAY[]::TEXT[],
    "skills" TEXT[] DEFAULT ARRAY[]::TEXT[], "locations" TEXT[] DEFAULT ARRAY[]::TEXT[],
    "minSalary" INTEGER, "telegramChatId" TEXT, "gmailConnected" BOOLEAN NOT NULL DEFAULT false,
    "calendarConnected" BOOLEAN NOT NULL DEFAULT false, "updatedAt" TIMESTAMP(3) NOT NULL,
    CONSTRAINT "UserPreference_pkey" PRIMARY KEY ("id")
);
CREATE UNIQUE INDEX "UserPreference_userId_key" ON "UserPreference"("userId");

-- Resume
CREATE TABLE "Resume" (
    "id" TEXT NOT NULL, "userId" TEXT NOT NULL, "label" TEXT NOT NULL,
    "fileUrl" TEXT NOT NULL, "fileType" TEXT NOT NULL, "rawText" TEXT,
    "parsedSkills" TEXT[] DEFAULT ARRAY[]::TEXT[], "parsedExperienceYears" DOUBLE PRECISION,
    "parsedJson" JSONB, "atsScore" INTEGER, "isBase" BOOLEAN NOT NULL DEFAULT false,
    "version" INTEGER NOT NULL DEFAULT 1,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,
    CONSTRAINT "Resume_pkey" PRIMARY KEY ("id")
);
CREATE INDEX "Resume_userId_idx" ON "Resume"("userId");

-- TailoredResume
CREATE TABLE "TailoredResume" (
    "id" TEXT NOT NULL, "baseResumeId" TEXT NOT NULL, "applicationId" TEXT,
    "content" JSONB NOT NULL, "atsScore" INTEGER,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "TailoredResume_pkey" PRIMARY KEY ("id")
);
CREATE UNIQUE INDEX "TailoredResume_applicationId_key" ON "TailoredResume"("applicationId");

-- Company
CREATE TABLE "Company" (
    "id" TEXT NOT NULL, "name" TEXT NOT NULL, "domain" TEXT, "size" TEXT,
    "fundingStage" TEXT, "glassdoorRating" DOUBLE PRECISION,
    "remotePolicy" "RemotePolicy" NOT NULL DEFAULT 'UNKNOWN',
    "techStack" TEXT[] DEFAULT ARRAY[]::TEXT[], "notes" TEXT, "enrichedAt" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "Company_pkey" PRIMARY KEY ("id")
);
CREATE UNIQUE INDEX "Company_name_key" ON "Company"("name");

-- Job
CREATE TABLE "Job" (
    "id" TEXT NOT NULL, "externalId" TEXT NOT NULL, "source" "JobSource" NOT NULL,
    "title" TEXT NOT NULL, "companyId" TEXT, "companyNameRaw" TEXT NOT NULL,
    "location" TEXT, "remotePolicy" "RemotePolicy" NOT NULL DEFAULT 'UNKNOWN',
    "description" TEXT NOT NULL, "salaryMin" INTEGER, "salaryMax" INTEGER, "salaryCurrency" TEXT,
    "applyUrl" TEXT NOT NULL, "postedAt" TIMESTAMP(3), "fetchedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "skillsExtracted" TEXT[] DEFAULT ARRAY[]::TEXT[], "isDuplicate" BOOLEAN NOT NULL DEFAULT false,
    "duplicateOfId" TEXT, "isActive" BOOLEAN NOT NULL DEFAULT true, "rawJson" JSONB,
    CONSTRAINT "Job_pkey" PRIMARY KEY ("id")
);
CREATE UNIQUE INDEX "Job_source_externalId_key" ON "Job"("source", "externalId");
CREATE INDEX "Job_title_idx" ON "Job"("title");
CREATE INDEX "Job_postedAt_idx" ON "Job"("postedAt");
CREATE INDEX "Job_isActive_idx" ON "Job"("isActive");

-- MatchScore
CREATE TABLE "MatchScore" (
    "id" TEXT NOT NULL, "jobId" TEXT NOT NULL, "userId" TEXT NOT NULL,
    "overallScore" INTEGER NOT NULL, "skillMatch" INTEGER NOT NULL,
    "atsCompatibility" INTEGER NOT NULL, "hiringProbability" INTEGER NOT NULL,
    "missingSkills" TEXT[] DEFAULT ARRAY[]::TEXT[], "matchedSkills" TEXT[] DEFAULT ARRAY[]::TEXT[],
    "priority" TEXT NOT NULL, "reasoning" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "MatchScore_pkey" PRIMARY KEY ("id")
);
CREATE UNIQUE INDEX "MatchScore_jobId_userId_key" ON "MatchScore"("jobId", "userId");
CREATE INDEX "MatchScore_userId_overallScore_idx" ON "MatchScore"("userId", "overallScore");

-- Application
CREATE TABLE "Application" (
    "id" TEXT NOT NULL, "userId" TEXT NOT NULL, "jobId" TEXT NOT NULL, "resumeId" TEXT,
    "status" "ApplicationStatus" NOT NULL DEFAULT 'NEW', "coverLetter" TEXT, "outreachMessage" TEXT,
    "recruiterName" TEXT, "recruiterEmail" TEXT, "notes" TEXT, "appliedAt" TIMESTAMP(3),
    "oaReceivedAt" TIMESTAMP(3), "interviewAt" TIMESTAMP(3), "offerAt" TIMESTAMP(3),
    "rejectedAt" TIMESTAMP(3), "salaryOffered" INTEGER, "followUpDate" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,
    CONSTRAINT "Application_pkey" PRIMARY KEY ("id")
);
CREATE UNIQUE INDEX "Application_userId_jobId_key" ON "Application"("userId", "jobId");
CREATE INDEX "Application_userId_status_idx" ON "Application"("userId", "status");

-- ActivityLog
CREATE TABLE "ActivityLog" (
    "id" TEXT NOT NULL, "userId" TEXT NOT NULL, "action" TEXT NOT NULL,
    "metadata" JSONB, "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "ActivityLog_pkey" PRIMARY KEY ("id")
);
CREATE INDEX "ActivityLog_userId_createdAt_idx" ON "ActivityLog"("userId", "createdAt");

-- Phase 2 tables
CREATE TABLE "InterviewPrep" (
    "id" TEXT NOT NULL, "userId" TEXT NOT NULL, "jobId" TEXT NOT NULL,
    "companyResearch" TEXT, "technicalQs" JSONB, "hrQs" JSONB,
    "behavioralQs" JSONB, "starAnswers" JSONB, "mockFeedback" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,
    CONSTRAINT "InterviewPrep_pkey" PRIMARY KEY ("id")
);
CREATE UNIQUE INDEX "InterviewPrep_userId_jobId_key" ON "InterviewPrep"("userId", "jobId");
CREATE INDEX "InterviewPrep_userId_idx" ON "InterviewPrep"("userId");

CREATE TABLE "SkillGapReport" (
    "id" TEXT NOT NULL, "userId" TEXT NOT NULL, "resumeId" TEXT NOT NULL,
    "targetRoles" TEXT[] DEFAULT ARRAY[]::TEXT[], "userSkills" TEXT[] DEFAULT ARRAY[]::TEXT[],
    "demandedSkills" JSONB NOT NULL, "missingSkills" JSONB NOT NULL,
    "recommendations" TEXT[] DEFAULT ARRAY[]::TEXT[],
    "generatedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "SkillGapReport_pkey" PRIMARY KEY ("id")
);
CREATE INDEX "SkillGapReport_userId_idx" ON "SkillGapReport"("userId");

CREATE TABLE "CopilotMessage" (
    "id" TEXT NOT NULL, "userId" TEXT NOT NULL, "role" TEXT NOT NULL,
    "content" TEXT NOT NULL, "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "CopilotMessage_pkey" PRIMARY KEY ("id")
);
CREATE INDEX "CopilotMessage_userId_createdAt_idx" ON "CopilotMessage"("userId", "createdAt");

CREATE TABLE "NotificationLog" (
    "id" TEXT NOT NULL, "userId" TEXT NOT NULL, "channel" TEXT NOT NULL,
    "type" TEXT NOT NULL, "payload" JSONB NOT NULL, "sentAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "success" BOOLEAN NOT NULL, "error" TEXT,
    CONSTRAINT "NotificationLog_pkey" PRIMARY KEY ("id")
);
CREATE INDEX "NotificationLog_userId_sentAt_idx" ON "NotificationLog"("userId", "sentAt");

CREATE TABLE "GmailToken" (
    "id" TEXT NOT NULL, "userId" TEXT NOT NULL, "accessToken" TEXT NOT NULL,
    "refreshToken" TEXT NOT NULL, "expiresAt" TIMESTAMP(3) NOT NULL, "email" TEXT,
    "updatedAt" TIMESTAMP(3) NOT NULL,
    CONSTRAINT "GmailToken_pkey" PRIMARY KEY ("id")
);
CREATE UNIQUE INDEX "GmailToken_userId_key" ON "GmailToken"("userId");

CREATE TABLE "CalendarToken" (
    "id" TEXT NOT NULL, "userId" TEXT NOT NULL, "accessToken" TEXT NOT NULL,
    "refreshToken" TEXT NOT NULL, "expiresAt" TIMESTAMP(3) NOT NULL, "updatedAt" TIMESTAMP(3) NOT NULL,
    CONSTRAINT "CalendarToken_pkey" PRIMARY KEY ("id")
);
CREATE UNIQUE INDEX "CalendarToken_userId_key" ON "CalendarToken"("userId");

CREATE TABLE "TrackedEmail" (
    "id" TEXT NOT NULL, "userId" TEXT NOT NULL, "gmailId" TEXT NOT NULL,
    "subject" TEXT, "fromEmail" TEXT, "fromName" TEXT, "snippet" TEXT,
    "receivedAt" TIMESTAMP(3), "applicationId" TEXT, "labelDetected" TEXT,
    "processed" BOOLEAN NOT NULL DEFAULT false,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "TrackedEmail_pkey" PRIMARY KEY ("id")
);
CREATE UNIQUE INDEX "TrackedEmail_gmailId_key" ON "TrackedEmail"("gmailId");
CREATE INDEX "TrackedEmail_userId_idx" ON "TrackedEmail"("userId");

-- Foreign keys
ALTER TABLE "UserPreference" ADD CONSTRAINT "UserPreference_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "Resume" ADD CONSTRAINT "Resume_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "TailoredResume" ADD CONSTRAINT "TailoredResume_baseResumeId_fkey" FOREIGN KEY ("baseResumeId") REFERENCES "Resume"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "TailoredResume" ADD CONSTRAINT "TailoredResume_applicationId_fkey" FOREIGN KEY ("applicationId") REFERENCES "Application"("id") ON DELETE SET NULL ON UPDATE CASCADE;
ALTER TABLE "Job" ADD CONSTRAINT "Job_companyId_fkey" FOREIGN KEY ("companyId") REFERENCES "Company"("id") ON DELETE SET NULL ON UPDATE CASCADE;
ALTER TABLE "MatchScore" ADD CONSTRAINT "MatchScore_jobId_fkey" FOREIGN KEY ("jobId") REFERENCES "Job"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "Application" ADD CONSTRAINT "Application_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "Application" ADD CONSTRAINT "Application_jobId_fkey" FOREIGN KEY ("jobId") REFERENCES "Job"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "Application" ADD CONSTRAINT "Application_resumeId_fkey" FOREIGN KEY ("resumeId") REFERENCES "Resume"("id") ON DELETE SET NULL ON UPDATE CASCADE;
ALTER TABLE "ActivityLog" ADD CONSTRAINT "ActivityLog_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;
