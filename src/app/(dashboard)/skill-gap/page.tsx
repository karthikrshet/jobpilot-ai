"use client";
import { useQuery } from "@tanstack/react-query";
import { RefreshCw, TrendingUp, AlertTriangle, CheckCircle, BookOpen } from "lucide-react";
import { cn } from "@/lib/utils";

async function fetchSkillGap() {
  const res = await fetch("/api/skill-gap");
  return res.json();
}

export default function SkillGapPage() {
  const { data, isLoading, refetch, isFetching } = useQuery({
    queryKey: ["skill-gap"],
    queryFn: fetchSkillGap,
    staleTime: 24 * 60 * 60 * 1000,
  });

  const report = data?.report;
  const missingSkills: any[] = report?.missingSkills ?? [];
  const demandedSkills: any[] = report?.demandedSkills ?? [];
  const userSkills: string[] = report?.userSkills ?? [];

  return (
    <div className="space-y-6 max-w-4xl">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-semibold">Skill Gap Analyzer</h1>
          <p className="text-sm text-muted-foreground mt-0.5">
            Compare your skills against what jobs in your pipeline are demanding
          </p>
        </div>
        <button
          onClick={() => refetch()}
          disabled={isFetching}
          className="inline-flex items-center gap-2 px-4 py-2 rounded-lg border border-border text-sm hover:border-primary/50 transition disabled:opacity-50"
        >
          <RefreshCw className={cn("w-4 h-4", isFetching && "animate-spin")} />
          Refresh Analysis
        </button>
      </div>

      {isLoading ? (
        <div className="space-y-4">
          {[1, 2, 3].map((i) => <div key={i} className="h-32 rounded-xl border border-border bg-card animate-pulse" />)}
        </div>
      ) : !report ? (
        <div className="text-center py-16 text-muted-foreground">
          <p>No skill gap report yet — click Refresh Analysis</p>
        </div>
      ) : (
        <>
          {/* Coverage score */}
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <div className="rounded-xl border border-border bg-card p-5 text-center">
              <p className={cn(
                "text-4xl font-bold mb-1",
                (report.coveragePercent ?? 0) >= 70 ? "text-green-600 dark:text-green-400" :
                (report.coveragePercent ?? 0) >= 50 ? "text-yellow-600 dark:text-yellow-400" :
                "text-red-500 dark:text-red-400"
              )}>
                {report.coveragePercent ?? 0}%
              </p>
              <p className="text-sm text-muted-foreground">Skill Coverage</p>
            </div>
            <div className="rounded-xl border border-border bg-card p-5 text-center">
              <p className="text-4xl font-bold mb-1 text-primary">{userSkills.length}</p>
              <p className="text-sm text-muted-foreground">Your Skills</p>
            </div>
            <div className="rounded-xl border border-border bg-card p-5 text-center">
              <p className="text-4xl font-bold mb-1 text-orange-500">{missingSkills.length}</p>
              <p className="text-sm text-muted-foreground">Skills to Learn</p>
            </div>
          </div>

          {/* AI Recommendations */}
          {report.recommendations?.length > 0 && (
            <div className="rounded-xl border border-border bg-card p-5">
              <h2 className="text-sm font-semibold mb-3 flex items-center gap-2">
                <TrendingUp className="w-4 h-4 text-primary" /> AI Recommendations
              </h2>
              <ul className="space-y-2">
                {report.recommendations.map((r: string, i: number) => (
                  <li key={i} className="flex items-start gap-2 text-sm">
                    <span className="text-primary mt-0.5">→</span>
                    <span>{r}</span>
                  </li>
                ))}
              </ul>
            </div>
          )}

          {/* Missing skills with learning resources */}
          {missingSkills.length > 0 && (
            <div className="rounded-xl border border-border bg-card p-5">
              <h2 className="text-sm font-semibold mb-4 flex items-center gap-2">
                <AlertTriangle className="w-4 h-4 text-orange-500" /> Skills to Learn
              </h2>
              <div className="space-y-3">
                {missingSkills.map((ms: any, i: number) => (
                  <div key={i} className="rounded-lg border border-border p-4">
                    <div className="flex items-start justify-between gap-3 mb-2">
                      <div className="flex items-center gap-2">
                        <span className="font-medium text-sm">{ms.skill}</span>
                        <span className={cn(
                          "text-xs px-1.5 py-0.5 rounded font-medium",
                          ms.priority === "critical" ? "bg-red-100 text-red-800 dark:bg-red-900/30 dark:text-red-400" :
                          ms.priority === "high" ? "bg-orange-100 text-orange-800 dark:bg-orange-900/30 dark:text-orange-400" :
                          "bg-yellow-100 text-yellow-800 dark:bg-yellow-900/30 dark:text-yellow-400"
                        )}>
                          {ms.priority}
                        </span>
                      </div>
                      <div className="text-right shrink-0">
                        <p className="text-xs font-medium text-muted-foreground">{ms.demandPercent}% of jobs</p>
                        <p className="text-xs text-muted-foreground">~{ms.estimatedLearningWeeks}w to learn</p>
                      </div>
                    </div>
                    {ms.learningResources?.length > 0 && (
                      <div className="flex items-center gap-1.5 flex-wrap">
                        <BookOpen className="w-3 h-3 text-muted-foreground" />
                        {ms.learningResources.map((r: string, j: number) => (
                          <span key={j} className="text-xs bg-muted text-muted-foreground px-2 py-0.5 rounded">{r}</span>
                        ))}
                      </div>
                    )}
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* Your skills + market demand */}
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
            <div className="rounded-xl border border-border bg-card p-5">
              <h2 className="text-sm font-semibold mb-3 flex items-center gap-2">
                <CheckCircle className="w-4 h-4 text-green-500" /> Your Skills
              </h2>
              <div className="flex flex-wrap gap-1.5">
                {userSkills.map((s) => (
                  <span key={s} className="text-xs bg-green-100 text-green-800 dark:bg-green-900/30 dark:text-green-400 px-2 py-0.5 rounded font-medium">
                    {s}
                  </span>
                ))}
              </div>
            </div>
            <div className="rounded-xl border border-border bg-card p-5">
              <h2 className="text-sm font-semibold mb-3">Top Demanded Skills</h2>
              <div className="space-y-2">
                {demandedSkills.slice(0, 12).map((d: any) => {
                  const owned = userSkills.map((s) => s.toLowerCase()).includes(d.skill.toLowerCase());
                  return (
                    <div key={d.skill} className="flex items-center gap-2">
                      <span className={cn("text-xs w-28 truncate", owned ? "text-green-600 dark:text-green-400 font-medium" : "text-muted-foreground")}>
                        {d.skill}
                      </span>
                      <div className="flex-1 h-1.5 bg-muted rounded-full">
                        <div
                          className={cn("h-1.5 rounded-full", owned ? "bg-green-500" : "bg-orange-400")}
                          style={{ width: `${Math.min(100, d.percentOfJobs)}%` }}
                        />
                      </div>
                      <span className="text-xs text-muted-foreground w-8 text-right">{d.percentOfJobs}%</span>
                    </div>
                  );
                })}
              </div>
            </div>
          </div>

          {data?.cached && (
            <p className="text-xs text-muted-foreground text-center">
              Showing cached analysis — click Refresh Analysis to regenerate
            </p>
          )}
        </>
      )}
    </div>
  );
}
