"use client";
import { useState } from "react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { LayoutGrid, List, ExternalLink, ChevronDown } from "lucide-react";
import { cn, formatSalary, relativeTime } from "@/lib/utils";

const STATUSES = [
  { key: "SAVED", label: "Saved", color: "border-l-gray-400" },
  { key: "READY_TO_APPLY", label: "Ready", color: "border-l-blue-400" },
  { key: "APPLIED", label: "Applied", color: "border-l-indigo-400" },
  { key: "OA_RECEIVED", label: "OA", color: "border-l-violet-400" },
  { key: "INTERVIEW", label: "Interview", color: "border-l-yellow-400" },
  { key: "OFFER", label: "Offer 🎉", color: "border-l-green-400" },
  { key: "REJECTED", label: "Rejected", color: "border-l-red-400" },
];

const ALL_STATUSES = STATUSES.map((s) => s.key);

async function fetchApplications() {
  const res = await fetch("/api/applications?limit=100");
  return res.json();
}

async function updateStatus(id: string, status: string) {
  const res = await fetch(`/api/applications/${id}`, {
    method: "PATCH",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ status }),
  });
  return res.json();
}

async function generateCoverLetter(jobId: string, applicationId: string) {
  const res = await fetch("/api/cover-letter", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ jobId, applicationId }),
  });
  return res.json();
}

async function generateOutreach(jobId: string, applicationId: string) {
  const res = await fetch("/api/outreach", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ jobId, applicationId }),
  });
  return res.json();
}

export default function ApplicationsPage() {
  const qc = useQueryClient();
  const [view, setView] = useState<"kanban" | "list">("kanban");
  const [generating, setGenerating] = useState<Record<string, boolean>>({});
  const [generated, setGenerated] = useState<Record<string, string>>({});
  const [expanded, setExpanded] = useState<string | null>(null);

  const { data, isLoading } = useQuery({ queryKey: ["applications"], queryFn: fetchApplications });
  const apps: any[] = data?.applications ?? [];

  const updateMut = useMutation({
    mutationFn: ({ id, status }: { id: string; status: string }) => updateStatus(id, status),
    onSuccess: () => qc.invalidateQueries({ queryKey: ["applications"] }),
  });

  async function handleGenerate(type: "cover" | "outreach", jobId: string, appId: string) {
    const key = `${type}-${appId}`;
    setGenerating((s) => ({ ...s, [key]: true }));
    try {
      const res = type === "cover"
        ? await generateCoverLetter(jobId, appId)
        : await generateOutreach(jobId, appId);
      const text = res.coverLetter ?? res.outreachMessage ?? "";
      setGenerated((s) => ({ ...s, [key]: text }));
      qc.invalidateQueries({ queryKey: ["applications"] });
    } finally {
      setGenerating((s) => ({ ...s, [key]: false }));
    }
  }

  const byStatus = Object.fromEntries(
    STATUSES.map((s) => [s.key, apps.filter((a) => a.status === s.key)])
  );

  return (
    <div className="space-y-4">
      {/* Header */}
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-semibold">Applications</h1>
          <p className="text-sm text-muted-foreground mt-0.5">{apps.length} total applications</p>
        </div>
        <div className="flex items-center gap-2">
          <button
            onClick={() => setView("kanban")}
            className={cn("p-2 rounded-md border transition", view === "kanban" ? "bg-primary text-primary-foreground border-primary" : "border-border hover:bg-accent")}
          >
            <LayoutGrid className="w-4 h-4" />
          </button>
          <button
            onClick={() => setView("list")}
            className={cn("p-2 rounded-md border transition", view === "list" ? "bg-primary text-primary-foreground border-primary" : "border-border hover:bg-accent")}
          >
            <List className="w-4 h-4" />
          </button>
        </div>
      </div>

      {isLoading ? (
        <div className="h-64 border bg-card rounded-xl border-border animate-pulse" />
      ) : apps.length === 0 ? (
        <div className="py-16 text-center text-muted-foreground">
          <p className="text-lg font-medium">No applications yet</p>
          <p className="mt-1 text-sm">Save a job from the Jobs page to start tracking</p>
        </div>
      ) : view === "kanban" ? (
        /* ── Kanban view ── */
        <div className="flex gap-3 pb-4 overflow-x-auto">
          {STATUSES.map(({ key, label, color }) => (
            <div key={key} className="flex-shrink-0 w-64">
              <div className="flex items-center justify-between px-1 mb-2">
                <span className="text-xs font-medium tracking-wider uppercase text-muted-foreground">{label}</span>
                <span className="text-xs bg-muted text-muted-foreground rounded-full px-2 py-0.5">{byStatus[key]?.length ?? 0}</span>
              </div>
              <div className="space-y-2">
                {(byStatus[key] ?? []).map((app: any) => (
                  <KanbanCard
                    key={app.id}
                    app={app}
                    color={color}
                    onStatusChange={(status: string) =>
  updateMut.mutate({ id: app.id, status })
}
                    onGenerate={handleGenerate}
                    generating={generating}
                    generated={generated}
                  />
                ))}
              </div>
            </div>
          ))}
        </div>
      ) : (
        /* ── List view ── */
        <div className="overflow-hidden border rounded-xl border-border bg-card">
          <table className="w-full text-sm">
            <thead>
              <tr className="border-b border-border bg-muted/30">
                {["Job", "Company", "Status", "Applied", "Salary", "Actions"].map((h) => (
                  <th key={h} className="text-left px-4 py-2.5 text-xs font-medium text-muted-foreground">{h}</th>
                ))}
              </tr>
            </thead>
            <tbody className="divide-y divide-border">
              {apps.map((app) => (
                <tr key={app.id} className="transition hover:bg-muted/20">
                  <td className="max-w-xs px-4 py-3 font-medium truncate">{app.job.title}</td>
                  <td className="px-4 py-3 text-muted-foreground">{app.job.companyNameRaw}</td>
                  <td className="px-4 py-3">
                    <select
                      value={app.status}
                      onChange={(e) => updateMut.mutate({ id: app.id, status: e.target.value })}
                      className="px-2 py-1 text-xs border rounded border-input bg-background"
                    >
                      {ALL_STATUSES.map((s) => <option key={s} value={s}>{s.replace(/_/g, " ")}</option>)}
                    </select>
                  </td>
                  <td className="px-4 py-3 text-muted-foreground">{relativeTime(app.appliedAt)}</td>
                  <td className="px-4 py-3 text-muted-foreground">{formatSalary(app.job.salaryMin, app.job.salaryMax)}</td>
                  <td className="px-4 py-3">
                    <a href={app.job.applyUrl} target="_blank" rel="noopener noreferrer"
                      className="inline-flex items-center gap-1 text-xs text-primary hover:underline">
                      <ExternalLink className="w-3 h-3" /> Open
                    </a>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}

function KanbanCard({ app, color, onStatusChange, onGenerate, generating, generated }: any) {
  const [open, setOpen] = useState(false);
  const coverKey = `cover-${app.id}`;
  const outreachKey = `outreach-${app.id}`;

  return (
    <div className={cn("rounded-lg border border-border bg-card p-3 border-l-4 hover:shadow-sm transition", color)}>
      <h4 className="font-medium text-xs leading-snug mb-0.5 line-clamp-2">{app.job.title}</h4>
      <p className="mb-2 text-xs text-muted-foreground">{app.job.companyNameRaw}</p>

      <div className="flex items-center justify-between">
        <select
          value={app.status}
          onChange={(e) => onStatusChange(e.target.value)}
          className="text-xs rounded border border-input bg-background px-1.5 py-0.5 max-w-[120px]"
        >
          {STATUSES.map((s) => <option key={s.key} value={s.key}>{s.label}</option>)}
        </select>
        <button onClick={() => setOpen(!open)} className="text-muted-foreground hover:text-foreground">
          <ChevronDown className={cn("w-3.5 h-3.5 transition-transform", open && "rotate-180")} />
        </button>
      </div>

      {open && (
        <div className="pt-2 mt-3 space-y-2 border-t border-border">
          <a href={app.job.applyUrl} target="_blank" rel="noopener noreferrer"
            className="flex items-center gap-1 text-xs text-primary hover:underline">
            <ExternalLink className="w-3 h-3" /> Apply link
          </a>
          <button
            onClick={() => onGenerate("cover", app.job.id, app.id)}
            disabled={generating[coverKey]}
            className="text-xs transition text-muted-foreground hover:text-primary"
          >
            {generating[coverKey] ? "Generating…" : "✨ Cover letter"}
          </button>
          {generated[coverKey] && (
            <textarea
              className="w-full h-24 p-2 text-xs border rounded resize-none border-border bg-background"
              readOnly value={generated[coverKey]}
            />
          )}
          <button
            onClick={() => onGenerate("outreach", app.job.id, app.id)}
            disabled={generating[outreachKey]}
            className="text-xs transition text-muted-foreground hover:text-primary"
          >
            {generating[outreachKey] ? "Generating…" : "✉️ Recruiter message"}
          </button>
          {generated[outreachKey] && (
            <textarea
              className="w-full h-20 p-2 text-xs border rounded resize-none border-border bg-background"
              readOnly value={generated[outreachKey]}
            />
          )}
        </div>
      )}
    </div>
  );
}
