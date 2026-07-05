"use client";
import { useState } from "react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { Search, ExternalLink, BookmarkPlus, Zap, Filter } from "lucide-react";
import { cn, formatSalary, priorityColor, relativeTime, scoreColor } from "@/lib/utils";

const PRIORITIES = ["critical", "high", "medium", "low"];
const SOURCES = ["REMOTEOK", "WEWORKREMOTELY", "YCOMBINATOR", "GREENHOUSE", "LEVER", "ASHBY"];

async function fetchJobs(params: Record<string, string>) {
  const qs = new URLSearchParams(params).toString();
  const res = await fetch(`/api/jobs?${qs}`);
  return res.json();
}

async function saveJob(jobId: string) {
  const res = await fetch("/api/applications", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ jobId, status: "SAVED" }),
  });
  return res.json();
}

async function scoreJob(jobId: string) {
  const res = await fetch(`/api/jobs/${jobId}`, { method: "POST" });
  return res.json();
}

export default function JobsPage() {
  const qc = useQueryClient();
  const [search, setSearch] = useState("");
  const [priority, setPriority] = useState("");
  const [source, setSource] = useState("");
  const [remote, setRemote] = useState("");
  const [page, setPage] = useState(1);
  const [showFilters, setShowFilters] = useState(false);

  const params: Record<string, string> = { page: String(page), limit: "25" };
  if (search) params.q = search;
  if (priority) params.priority = priority;
  if (source) params.source = source;
  if (remote) params.remote = remote;

  const { data, isLoading } = useQuery({
    queryKey: ["jobs", params],
    queryFn: () => fetchJobs(params),
  });

  const saveMut = useMutation({ mutationFn: saveJob, onSuccess: () => qc.invalidateQueries({ queryKey: ["jobs"] }) });
  const scoreMut = useMutation({ mutationFn: scoreJob, onSuccess: () => qc.invalidateQueries({ queryKey: ["jobs"] }) });

  const jobs: any[] = data?.jobs ?? [];
  const pagination = data?.pagination;

  return (
    <div className="space-y-4">
      {/* Header */}
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-semibold">Jobs</h1>
          <p className="text-sm text-muted-foreground mt-0.5">
            {pagination?.total ?? 0} jobs found
          </p>
        </div>
        <button
          onClick={() => setShowFilters(!showFilters)}
          className="inline-flex items-center gap-2 px-3 py-2 rounded-lg border border-border text-sm hover:bg-accent transition"
        >
          <Filter className="w-4 h-4" />
          Filters
        </button>
      </div>

      {/* Search */}
      <div className="relative">
        <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" />
        <input
          value={search}
          onChange={(e) => { setSearch(e.target.value); setPage(1); }}
          placeholder="Search jobs, companies, skills…"
          className="w-full pl-9 pr-4 py-2.5 rounded-lg border border-input bg-background text-sm focus:outline-none focus:ring-2 focus:ring-ring"
        />
      </div>

      {/* Filters */}
      {showFilters && (
        <div className="flex flex-wrap gap-3 p-4 rounded-xl border border-border bg-card">
          <div>
            <label className="text-xs text-muted-foreground block mb-1">Priority</label>
            <select
              value={priority}
              onChange={(e) => { setPriority(e.target.value); setPage(1); }}
              className="text-sm rounded-md border border-input bg-background px-2 py-1.5"
            >
              <option value="">All</option>
              {PRIORITIES.map((p) => <option key={p} value={p}>{p}</option>)}
            </select>
          </div>
          <div>
            <label className="text-xs text-muted-foreground block mb-1">Source</label>
            <select
              value={source}
              onChange={(e) => { setSource(e.target.value); setPage(1); }}
              className="text-sm rounded-md border border-input bg-background px-2 py-1.5"
            >
              <option value="">All</option>
              {SOURCES.map((s) => <option key={s} value={s}>{s.toLowerCase()}</option>)}
            </select>
          </div>
          <div>
            <label className="text-xs text-muted-foreground block mb-1">Remote</label>
            <select
              value={remote}
              onChange={(e) => { setRemote(e.target.value); setPage(1); }}
              className="text-sm rounded-md border border-input bg-background px-2 py-1.5"
            >
              <option value="">All</option>
              <option value="true">Remote only</option>
            </select>
          </div>
        </div>
      )}

      {/* Priority tabs */}
      <div className="flex gap-2 flex-wrap">
        {["", ...PRIORITIES].map((p) => (
          <button
            key={p}
            onClick={() => { setPriority(p); setPage(1); }}
            className={cn(
              "px-3 py-1 rounded-full text-xs font-medium border transition",
              priority === p
                ? "bg-primary text-primary-foreground border-primary"
                : "border-border text-muted-foreground hover:border-primary/50"
            )}
          >
            {p === "" ? "All" : p.charAt(0).toUpperCase() + p.slice(1)}
          </button>
        ))}
      </div>

      {/* Job list */}
      {isLoading ? (
        <div className="space-y-3">
          {Array.from({ length: 5 }).map((_, i) => (
            <div key={i} className="h-28 rounded-xl border border-border bg-card animate-pulse" />
          ))}
        </div>
      ) : jobs.length === 0 ? (
        <div className="text-center py-16 text-muted-foreground">
          <p className="text-lg font-medium">No jobs found</p>
          <p className="text-sm mt-1">Try refreshing jobs from the dashboard or adjusting filters</p>
        </div>
      ) : (
        <div className="space-y-3">
          {jobs.map((job) => {
            const match = job.matchScores?.[0];
            const app = job.applications?.[0];
            return (
              <div key={job.id} className="rounded-xl border border-border bg-card p-4 hover:border-primary/30 transition group">
                <div className="flex items-start justify-between gap-3">
                  <div className="flex-1 min-w-0">
                    <div className="flex items-center gap-2 flex-wrap mb-1">
                      <h3 className="font-medium text-sm truncate">{job.title}</h3>
                      {match?.priority && (
                        <span className={cn("text-xs px-1.5 py-0.5 rounded font-medium", priorityColor(match.priority))}>
                          {match.priority}
                        </span>
                      )}
                      {app && (
                        <span className="text-xs px-1.5 py-0.5 rounded bg-green-100 text-green-800 dark:bg-green-900/30 dark:text-green-400 font-medium">
                          {app.status.replace(/_/g, " ")}
                        </span>
                      )}
                    </div>
                    <p className="text-sm text-muted-foreground">{job.companyNameRaw}</p>
                    <div className="flex items-center gap-3 mt-1 text-xs text-muted-foreground flex-wrap">
                      <span>{job.location ?? "Location unknown"}</span>
                      <span>{job.remotePolicy}</span>
                      <span>{formatSalary(job.salaryMin, job.salaryMax, job.salaryCurrency)}</span>
                      <span>{relativeTime(job.postedAt)}</span>
                      <span className="uppercase">{job.source}</span>
                    </div>
                  </div>

                  {/* Score widget */}
                  <div className="flex flex-col items-end gap-2 shrink-0">
                    {match ? (
                      <div className="text-right">
                        <p className={cn("text-2xl font-bold", scoreColor(match.overallScore))}>
                          {match.overallScore}
                        </p>
                        <p className="text-xs text-muted-foreground">match</p>
                      </div>
                    ) : (
                      <button
                        onClick={() => scoreMut.mutate(job.id)}
                        disabled={scoreMut.isPending}
                        className="text-xs px-2 py-1 rounded border border-border hover:border-primary/50 text-muted-foreground hover:text-primary transition"
                      >
                        Score
                      </button>
                    )}
                  </div>
                </div>

                {/* Match details */}
                {match?.reasoning && (
                  <p className="mt-2 text-xs text-muted-foreground border-t border-border pt-2 line-clamp-2">
                    {match.reasoning}
                  </p>
                )}

                {/* Actions */}
                <div className="flex items-center gap-2 mt-3">
                  <a
                    href={job.applyUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-1.5 text-xs px-3 py-1.5 rounded-md bg-primary text-primary-foreground hover:bg-primary/90 transition font-medium"
                  >
                    <ExternalLink className="w-3 h-3" />
                    Apply
                  </a>
                  {!app && (
                    <button
                      onClick={() => saveMut.mutate(job.id)}
                      disabled={saveMut.isPending}
                      className="inline-flex items-center gap-1.5 text-xs px-3 py-1.5 rounded-md border border-border hover:border-primary/50 hover:text-primary transition"
                    >
                      <BookmarkPlus className="w-3 h-3" />
                      Save
                    </button>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* Pagination */}
      {pagination && pagination.totalPages > 1 && (
        <div className="flex items-center justify-center gap-3 pt-4">
          <button
            onClick={() => setPage((p) => Math.max(1, p - 1))}
            disabled={page === 1}
            className="px-4 py-2 rounded-lg border border-border text-sm disabled:opacity-40 hover:bg-accent transition"
          >
            Previous
          </button>
          <span className="text-sm text-muted-foreground">
            Page {page} of {pagination.totalPages}
          </span>
          <button
            onClick={() => setPage((p) => Math.min(pagination.totalPages, p + 1))}
            disabled={page === pagination.totalPages}
            className="px-4 py-2 rounded-lg border border-border text-sm disabled:opacity-40 hover:bg-accent transition"
          >
            Next
          </button>
        </div>
      )}
    </div>
  );
}
