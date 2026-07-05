"use client";
import { useState, useRef } from "react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { Upload, FileText, RefreshCw, Star, BarChart2 } from "lucide-react";
import { cn, scoreColor } from "@/lib/utils";

async function fetchResumes() {
  const res = await fetch("/api/resumes");
  return res.json();
}

export default function ResumesPage() {
  const qc = useQueryClient();
  const fileRef = useRef<HTMLInputElement>(null);
  const [label, setLabel] = useState("");
  const [isBase, setIsBase] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [uploadError, setUploadError] = useState<string | null>(null);
  const [actionState, setActionState] = useState<Record<string, string>>({});

  const { data, isLoading } = useQuery({ queryKey: ["resumes"], queryFn: fetchResumes });

  const resumes: any[] = data?.resumes ?? [];

  async function handleUpload(e: React.FormEvent) {
    e.preventDefault();
    const file = fileRef.current?.files?.[0];
    if (!file) return;
    setUploading(true);
    setUploadError(null);
    const fd = new FormData();
    fd.append("file", file);
    fd.append("label", label || file.name);
    fd.append("isBase", String(isBase));

    try {
      const res = await fetch("/api/resumes", { method: "POST", body: fd });
      const json = await res.json();
      if (!res.ok) throw new Error(json.error ?? "Upload failed");
      qc.invalidateQueries({ queryKey: ["resumes"] });
      setLabel("");
      setIsBase(false);
      if (fileRef.current) fileRef.current.value = "";
    } catch (err: any) {
      setUploadError(err.message);
    } finally {
      setUploading(false);
    }
  }

  async function parseResume(id: string) {
    setActionState((s) => ({ ...s, [id]: "parsing" }));
    try {
      await fetch(`/api/resumes/${id}/parse`, { method: "POST" });
      qc.invalidateQueries({ queryKey: ["resumes"] });
    } finally {
      setActionState((s) => ({ ...s, [id]: "" }));
    }
  }

  async function scoreResume(id: string) {
    setActionState((s) => ({ ...s, [`score-${id}`]: "scoring" }));
    try {
      await fetch(`/api/resumes/${id}/ats-score`, { method: "POST" });
      qc.invalidateQueries({ queryKey: ["resumes"] });
    } finally {
      setActionState((s) => ({ ...s, [`score-${id}`]: "" }));
    }
  }

  return (
    <div className="space-y-6 max-w-3xl">
      <div>
        <h1 className="text-2xl font-semibold">Resumes</h1>
        <p className="text-sm text-muted-foreground mt-0.5">Upload, parse, and score your resumes</p>
      </div>

      {/* Upload form */}
      <div className="rounded-xl border border-border bg-card p-6">
        <h2 className="text-sm font-medium mb-4 flex items-center gap-2">
          <Upload className="w-4 h-4" /> Upload New Resume
        </h2>
        <form onSubmit={handleUpload} className="space-y-4">
          <div
            className="border-2 border-dashed border-border rounded-lg p-8 text-center cursor-pointer hover:border-primary/50 transition"
            onClick={() => fileRef.current?.click()}
          >
            <FileText className="w-8 h-8 text-muted-foreground mx-auto mb-2" />
            <p className="text-sm font-medium">Click to select PDF or DOCX</p>
            <p className="text-xs text-muted-foreground mt-1">Max 10MB</p>
            <input ref={fileRef} type="file" accept=".pdf,.docx" className="hidden" />
          </div>

          <div className="flex gap-3">
            <div className="flex-1">
              <label className="block text-xs text-muted-foreground mb-1">Label</label>
              <input
                value={label}
                onChange={(e) => setLabel(e.target.value)}
                placeholder="e.g. Base Resume v2"
                className="w-full rounded-lg border border-input bg-background px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-ring"
              />
            </div>
            <label className="flex items-center gap-2 self-end mb-2 cursor-pointer">
              <input type="checkbox" checked={isBase} onChange={(e) => setIsBase(e.target.checked)} className="w-4 h-4 rounded" />
              <span className="text-sm">Set as base</span>
            </label>
          </div>

          {uploadError && (
            <p className="text-sm text-destructive bg-destructive/10 rounded-lg px-3 py-2">{uploadError}</p>
          )}

          <button
            type="submit"
            disabled={uploading}
            className="inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-primary text-primary-foreground text-sm font-medium hover:bg-primary/90 disabled:opacity-50 transition"
          >
            {uploading ? <><RefreshCw className="w-4 h-4 animate-spin" /> Uploading…</> : "Upload Resume"}
          </button>
        </form>
      </div>

      {/* Resume list */}
      {isLoading ? (
        <div className="space-y-3">
          {[1, 2].map((i) => <div key={i} className="h-24 rounded-xl border border-border bg-card animate-pulse" />)}
        </div>
      ) : resumes.length === 0 ? (
        <p className="text-sm text-muted-foreground text-center py-8">No resumes yet — upload your first one above</p>
      ) : (
        <div className="space-y-3">
          {resumes.map((r) => (
            <div key={r.id} className="rounded-xl border border-border bg-card p-4">
              <div className="flex items-start justify-between gap-3">
                <div>
                  <div className="flex items-center gap-2 mb-1">
                    <h3 className="font-medium text-sm">{r.label}</h3>
                    {r.isBase && (
                      <span className="inline-flex items-center gap-1 text-xs px-1.5 py-0.5 rounded bg-primary/10 text-primary font-medium">
                        <Star className="w-2.5 h-2.5" /> Base
                      </span>
                    )}
                    <span className="text-xs text-muted-foreground uppercase">{r.fileType}</span>
                  </div>
                  {r.parsedSkills?.length > 0 && (
                    <p className="text-xs text-muted-foreground mb-2">
                      {r.parsedSkills.slice(0, 8).join(" · ")}
                      {r.parsedSkills.length > 8 && ` +${r.parsedSkills.length - 8} more`}
                    </p>
                  )}
                  <div className="flex items-center gap-3 text-xs text-muted-foreground">
                    <span>Uploaded {new Date(r.createdAt).toLocaleDateString()}</span>
                  </div>
                </div>

                {/* ATS score */}
                {r.atsScore !== null && r.atsScore !== undefined ? (
                  <div className="text-right">
                    <p className={cn("text-2xl font-bold", scoreColor(r.atsScore))}>{r.atsScore}</p>
                    <p className="text-xs text-muted-foreground">ATS score</p>
                  </div>
                ) : null}
              </div>

              {/* Actions */}
              <div className="flex gap-2 mt-3 flex-wrap">
                {!r.parsedSkills?.length && (
                  <button
                    onClick={() => parseResume(r.id)}
                    disabled={actionState[r.id] === "parsing"}
                    className="inline-flex items-center gap-1.5 text-xs px-3 py-1.5 rounded-md border border-border hover:border-primary/50 hover:text-primary transition"
                  >
                    {actionState[r.id] === "parsing" ? <><RefreshCw className="w-3 h-3 animate-spin" /> Parsing…</> : "Parse Resume"}
                  </button>
                )}
                {r.parsedSkills?.length > 0 && (
                  <button
                    onClick={() => scoreResume(r.id)}
                    disabled={actionState[`score-${r.id}`] === "scoring"}
                    className="inline-flex items-center gap-1.5 text-xs px-3 py-1.5 rounded-md border border-border hover:border-primary/50 hover:text-primary transition"
                  >
                    <BarChart2 className="w-3 h-3" />
                    {actionState[`score-${r.id}`] === "scoring" ? "Scoring…" : "ATS Score"}
                  </button>
                )}
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
