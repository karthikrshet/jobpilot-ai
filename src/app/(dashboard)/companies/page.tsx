"use client";
import { useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { Search, Sparkles, RefreshCw, Building2, Star } from "lucide-react";
import { cn } from "@/lib/utils";

async function fetchCompanies(search: string, page: number) {
  const qs = new URLSearchParams({ page: String(page), limit: "20", ...(search ? { q: search } : {}) });
  const res = await fetch(`/api/companies?${qs}`);
  return res.json();
}
async function enrichCompany(id: string) {
  const res = await fetch(`/api/companies/${id}/enrich`, { method: "POST" });
  return res.json();
}

export default function CompaniesPage() {
  const qc = useQueryClient();
  const [search, setSearch] = useState("");
  const [page, setPage] = useState(1);
  const [enrichingId, setEnrichingId] = useState<string | null>(null);

  const { data, isLoading } = useQuery({
    queryKey: ["companies", search, page],
    queryFn: () => fetchCompanies(search, page),
  });

  const companies: any[] = data?.companies ?? [];
  const pagination = data?.pagination;

  async function handleEnrich(id: string) {
    setEnrichingId(id);
    try {
      await enrichCompany(id);
      qc.invalidateQueries({ queryKey: ["companies"] });
    } finally {
      setEnrichingId(null);
    }
  }

  function scoreFromNotes(notes: string | null): number | null {
    if (!notes) return null;
    const m = notes.match(/Score:\s*(\d+)/);
    return m ? parseInt(m[1]) : null;
  }

  function riskColor(notes: string | null): string {
    if (!notes) return "";
    const m = notes.match(/Risk:\s*(low|medium|high)/i);
    const r = m?.[1]?.toLowerCase();
    if (r === "low") return "bg-green-100 text-green-800 dark:bg-green-900/30 dark:text-green-400";
    if (r === "medium") return "bg-yellow-100 text-yellow-800 dark:bg-yellow-900/30 dark:text-yellow-400";
    if (r === "high") return "bg-red-100 text-red-800 dark:bg-red-900/30 dark:text-red-400";
    return "";
  }

  function riskLabel(notes: string | null): string | null {
    if (!notes) return null;
    const m = notes.match(/Risk:\s*(low|medium|high|unknown)/i);
    return m ? `${m[1]} risk` : null;
  }

  return (
    <div className="space-y-5">
      <div>
        <h1 className="text-2xl font-semibold">Company Intelligence</h1>
        <p className="text-sm text-muted-foreground mt-0.5">
          AI-enriched company profiles — funding, remote policy, risk level, hiring trends
        </p>
      </div>

      <div className="relative max-w-md">
        <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" />
        <input
          value={search}
          onChange={(e) => { setSearch(e.target.value); setPage(1); }}
          placeholder="Search companies…"
          className="w-full pl-9 pr-4 py-2.5 rounded-lg border border-input bg-background text-sm focus:outline-none focus:ring-2 focus:ring-ring"
        />
      </div>

      {isLoading ? (
        <div className="space-y-3">
          {Array.from({ length: 6 }).map((_, i) => (
            <div key={i} className="h-24 rounded-xl border border-border bg-card animate-pulse" />
          ))}
        </div>
      ) : companies.length === 0 ? (
        <div className="text-center py-16 text-muted-foreground">
          <Building2 className="w-10 h-10 mx-auto mb-3 opacity-30" />
          <p>No companies yet — ingest some jobs first</p>
        </div>
      ) : (
        <div className="space-y-3">
          {companies.map((c: any) => {
            const score = scoreFromNotes(c.notes);
            const isEnriching = enrichingId === c.id;
            const enriched = !!c.enrichedAt;
            const risk = riskLabel(c.notes);
            const riskCls = riskColor(c.notes);

            return (
              <div key={c.id} className="rounded-xl border border-border bg-card p-4 hover:border-primary/20 transition">
                <div className="flex items-start justify-between gap-3">
                  <div className="flex-1 min-w-0">
                    <div className="flex items-center gap-2 flex-wrap mb-1">
                      <h3 className="font-medium text-sm">{c.name}</h3>
                      {c.remotePolicy !== "UNKNOWN" && (
                        <span className="text-xs px-1.5 py-0.5 rounded bg-blue-100 text-blue-800 dark:bg-blue-900/30 dark:text-blue-400 font-medium">
                          {c.remotePolicy.toLowerCase()}
                        </span>
                      )}
                      {risk && riskCls && (
                        <span className={cn("text-xs px-1.5 py-0.5 rounded font-medium", riskCls)}>{risk}</span>
                      )}
                      {c.fundingStage && (
                        <span className="text-xs px-1.5 py-0.5 rounded bg-purple-100 text-purple-800 dark:bg-purple-900/30 dark:text-purple-400 font-medium">
                          {c.fundingStage}
                        </span>
                      )}
                    </div>

                    <div className="flex items-center gap-3 text-xs text-muted-foreground flex-wrap mb-2">
                      {c.size && <span><Building2 className="w-3 h-3 inline mr-1" />{c.size}</span>}
                      {c.glassdoorRating && (
                        <span><Star className="w-3 h-3 inline mr-1 text-yellow-500" />{c.glassdoorRating}/5</span>
                      )}
                      <span>{c._count?.jobs ?? 0} jobs</span>
                      {c.domain && (
                        <a href={`https://${c.domain}`} target="_blank" rel="noopener noreferrer"
                          className="text-primary hover:underline">{c.domain}</a>
                      )}
                    </div>

                    {c.techStack?.length > 0 && (
                      <div className="flex flex-wrap gap-1 mb-2">
                        {c.techStack.slice(0, 8).map((t: string) => (
                          <span key={t} className="text-xs bg-muted text-muted-foreground px-1.5 py-0.5 rounded">{t}</span>
                        ))}
                      </div>
                    )}

                    {c.notes && (
                      <p className="text-xs text-muted-foreground line-clamp-2">{c.notes}</p>
                    )}
                  </div>

                  <div className="flex flex-col items-end gap-2 shrink-0">
                    {score !== null && (
                      <div className="text-right">
                        <p className={cn(
                          "text-2xl font-bold",
                          score >= 80 ? "text-green-600 dark:text-green-400"
                            : score >= 60 ? "text-yellow-600 dark:text-yellow-400"
                            : "text-red-500 dark:text-red-400"
                        )}>{score}</p>
                        <p className="text-xs text-muted-foreground">co. score</p>
                      </div>
                    )}
                    <button
                      onClick={() => handleEnrich(c.id)}
                      disabled={isEnriching}
                      className="inline-flex items-center gap-1.5 text-xs px-3 py-1.5 rounded-md border border-border hover:border-primary/50 hover:text-primary transition disabled:opacity-50"
                    >
                      {isEnriching
                        ? <><RefreshCw className="w-3 h-3 animate-spin" /> Enriching…</>
                        : enriched
                          ? <><RefreshCw className="w-3 h-3" /> Re-enrich</>
                          : <><Sparkles className="w-3 h-3" /> Enrich</>}
                    </button>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {pagination && pagination.totalPages > 1 && (
        <div className="flex items-center justify-center gap-3 pt-2">
          <button onClick={() => setPage((p) => Math.max(1, p - 1))} disabled={page === 1}
            className="px-4 py-2 rounded-lg border border-border text-sm disabled:opacity-40 hover:bg-accent transition">
            Previous
          </button>
          <span className="text-sm text-muted-foreground">{page} / {pagination.totalPages}</span>
          <button onClick={() => setPage((p) => Math.min(pagination.totalPages, p + 1))} disabled={page === pagination.totalPages}
            className="px-4 py-2 rounded-lg border border-border text-sm disabled:opacity-40 hover:bg-accent transition">
            Next
          </button>
        </div>
      )}
    </div>
  );
}
