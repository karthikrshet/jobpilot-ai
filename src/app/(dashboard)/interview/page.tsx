"use client";
import { useState } from "react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { Brain, BookOpen, Code2, Users, Star, ChevronDown, ChevronUp, Send, RefreshCw } from "lucide-react";
import { cn } from "@/lib/utils";

async function fetchJobs() {
  const res = await fetch("/api/jobs?limit=50&sort=score");
  return res.json();
}
async function fetchPreps() {
  const res = await fetch("/api/interview");
  return res.json();
}
async function generatePrep(jobId: string) {
  const res = await fetch("/api/interview", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ jobId }),
  });
  return res.json();
}
async function getMockFeedback(data: { question: string; answer: string; questionType: string; jobTitle: string }) {
  const res = await fetch("/api/interview/feedback", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(data),
  });
  return res.json();
}

type Tab = "technical" | "hr" | "behavioral" | "star" | "research" | "mock";

export default function InterviewPage() {
  const qc = useQueryClient();
  const [selectedJobId, setSelectedJobId] = useState("");
  const [activePrep, setActivePrep] = useState<any>(null);
  const [tab, setTab] = useState<Tab>("technical");
  const [expandedQ, setExpandedQ] = useState<string | null>(null);
  const [mockQ, setMockQ] = useState("");
  const [mockAnswer, setMockAnswer] = useState("");
  const [mockType, setMockType] = useState<"technical" | "behavioral" | "hr">("technical");
  const [mockFeedback, setMockFeedback] = useState<any>(null);
  const [mockLoading, setMockLoading] = useState(false);
  const [generating, setGenerating] = useState(false);

  const { data: jobData } = useQuery({ queryKey: ["jobs-brief"], queryFn: fetchJobs });
  const { data: prepData } = useQuery({ queryKey: ["interview-preps"], queryFn: fetchPreps });

  const jobs: any[] = jobData?.jobs ?? [];
  const preps: any[] = prepData?.preps ?? [];

  async function handleGenerate() {
    if (!selectedJobId) return;
    setGenerating(true);
    try {
      const res = await generatePrep(selectedJobId);
      setActivePrep(res.prep);
      qc.invalidateQueries({ queryKey: ["interview-preps"] });
    } finally {
      setGenerating(false);
    }
  }

  async function handleMockFeedback() {
    if (!mockQ || !mockAnswer) return;
    setMockLoading(true);
    setMockFeedback(null);
    try {
      const res = await getMockFeedback({
        question: mockQ,
        answer: mockAnswer,
        questionType: mockType,
        jobTitle: activePrep?.jobId ?? "Software Engineer",
      });
      setMockFeedback(res.feedback);
    } finally {
      setMockLoading(false);
    }
  }

  const TABS: { key: Tab; label: string; icon: any }[] = [
    { key: "technical", label: "Technical", icon: Code2 },
    { key: "hr", label: "HR", icon: Users },
    { key: "behavioral", label: "Behavioral", icon: Brain },
    { key: "star", label: "STAR Answers", icon: Star },
    { key: "research", label: "Company", icon: BookOpen },
    { key: "mock", label: "Mock Interview", icon: Send },
  ];

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-semibold">Interview Hub</h1>
        <p className="text-sm text-muted-foreground mt-0.5">AI-powered interview preparation for any job</p>
      </div>

      {/* Job selector + generate */}
      <div className="rounded-xl border border-border bg-card p-5">
        <h2 className="text-sm font-medium mb-3">Generate Interview Prep</h2>
        <div className="flex gap-3 flex-wrap">
          <select
            value={selectedJobId}
            onChange={(e) => setSelectedJobId(e.target.value)}
            className="flex-1 min-w-[200px] rounded-lg border border-input bg-background px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-ring"
          >
            <option value="">Select a job…</option>
            {jobs.map((j) => (
              <option key={j.id} value={j.id}>
                {j.title} @ {j.companyNameRaw}
              </option>
            ))}
          </select>
          <button
            onClick={handleGenerate}
            disabled={!selectedJobId || generating}
            className="inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-primary text-primary-foreground text-sm font-medium hover:bg-primary/90 disabled:opacity-50 transition"
          >
            {generating ? <><RefreshCw className="w-4 h-4 animate-spin" /> Generating…</> : "Generate Prep"}
          </button>
        </div>

        {/* Previous preps */}
        {preps.length > 0 && (
          <div className="mt-4 pt-4 border-t border-border">
            <p className="text-xs text-muted-foreground mb-2">Previous prep sessions</p>
            <div className="flex flex-wrap gap-2">
              {preps.map((p) => (
                <button
                  key={p.id}
                  onClick={() => setActivePrep(p)}
                  className={cn(
                    "text-xs px-3 py-1.5 rounded-full border transition",
                    activePrep?.id === p.id
                      ? "bg-primary text-primary-foreground border-primary"
                      : "border-border hover:border-primary/50"
                  )}
                >
                  {p.job?.title ?? p.jobId} @ {p.job?.companyNameRaw ?? ""}
                </button>
              ))}
            </div>
          </div>
        )}
      </div>

      {/* Prep content */}
      {activePrep && (
        <div className="rounded-xl border border-border bg-card overflow-hidden">
          {/* Tabs */}
          <div className="flex border-b border-border overflow-x-auto">
            {TABS.map(({ key, label, icon: Icon }) => (
              <button
                key={key}
                onClick={() => setTab(key)}
                className={cn(
                  "flex items-center gap-1.5 px-4 py-3 text-sm font-medium whitespace-nowrap border-b-2 transition",
                  tab === key
                    ? "border-primary text-primary"
                    : "border-transparent text-muted-foreground hover:text-foreground"
                )}
              >
                <Icon className="w-3.5 h-3.5" />
                {label}
              </button>
            ))}
          </div>

          <div className="p-5">
            {/* Technical Qs */}
            {tab === "technical" && (
              <QuestionList
                questions={activePrep.technicalQs ?? []}
                expandedQ={expandedQ}
                setExpandedQ={setExpandedQ}
                onPractice={(q: string) => { setMockQ(q); setMockType("technical"); setTab("mock"); }}
                hintKey="hint"
                emptyMsg="No technical questions — generate prep first"
              />
            )}

            {/* HR Qs */}
            {tab === "hr" && (
              <QuestionList
                questions={activePrep.hrQs ?? []}
                expandedQ={expandedQ}
                setExpandedQ={setExpandedQ}
                onPractice={(q: string) => { setMockQ(q); setMockType("hr"); setTab("mock"); }}
                hintKey="guidance"
                emptyMsg="No HR questions — generate prep first"
              />
            )}

            {/* Behavioral Qs */}
            {tab === "behavioral" && (
              <QuestionList
                questions={activePrep.behavioralQs ?? []}
                expandedQ={expandedQ}
                setExpandedQ={setExpandedQ}
                onPractice={(q: string) => { setMockQ(q); setMockType("behavioral"); setTab("mock"); }}
                hintKey="starFramework"
                emptyMsg="No behavioral questions — generate prep first"
              />
            )}

            {/* STAR Answers */}
            {tab === "star" && (
              <div className="space-y-4">
                {(activePrep.starAnswers ?? []).length === 0 && (
                  <p className="text-sm text-muted-foreground">No STAR answers — generate prep first</p>
                )}
                {(activePrep.starAnswers ?? []).map((sa: any, i: number) => (
                  <div key={i} className="border border-border rounded-lg overflow-hidden">
                    <div className="bg-muted/30 px-4 py-2.5">
                      <p className="text-sm font-medium">{sa.question}</p>
                    </div>
                    <div className="p-4 space-y-3">
                      {[
                        { label: "🔵 Situation", key: "situation" },
                        { label: "🎯 Task", key: "task" },
                        { label: "⚡ Action", key: "action" },
                        { label: "✅ Result", key: "result" },
                      ].map(({ label, key }) => (
                        <div key={key}>
                          <p className="text-xs font-medium text-muted-foreground mb-1">{label}</p>
                          <p className="text-sm">{sa[key]}</p>
                        </div>
                      ))}
                    </div>
                  </div>
                ))}
              </div>
            )}

            {/* Company Research */}
            {tab === "research" && (
              <div className="prose prose-sm max-w-none dark:prose-invert">
                {activePrep.companyResearch ? (
                  <div className="space-y-3">
                    {activePrep.companyResearch.split("\n\n").map((para: string, i: number) => (
                      <p key={i} className="text-sm leading-relaxed">{para}</p>
                    ))}
                  </div>
                ) : (
                  <p className="text-sm text-muted-foreground">No company research — generate prep first</p>
                )}
              </div>
            )}

            {/* Mock Interview */}
            {tab === "mock" && (
              <div className="space-y-4 max-w-2xl">
                <div>
                  <label className="block text-xs text-muted-foreground mb-1">Question type</label>
                  <div className="flex gap-2">
                    {(["technical", "hr", "behavioral"] as const).map((t) => (
                      <button
                        key={t}
                        onClick={() => setMockType(t)}
                        className={cn(
                          "px-3 py-1 rounded-full text-xs border transition",
                          mockType === t ? "bg-primary text-primary-foreground border-primary" : "border-border"
                        )}
                      >
                        {t}
                      </button>
                    ))}
                  </div>
                </div>
                <div>
                  <label className="block text-xs text-muted-foreground mb-1">Question</label>
                  <input
                    value={mockQ}
                    onChange={(e) => setMockQ(e.target.value)}
                    placeholder="Paste or type the interview question…"
                    className="w-full rounded-lg border border-input bg-background px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-ring"
                  />
                </div>
                <div>
                  <label className="block text-xs text-muted-foreground mb-1">Your answer</label>
                  <textarea
                    value={mockAnswer}
                    onChange={(e) => setMockAnswer(e.target.value)}
                    placeholder="Type your answer as you would say it in the interview…"
                    rows={6}
                    className="w-full rounded-lg border border-input bg-background px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-ring resize-none"
                  />
                </div>
                <button
                  onClick={handleMockFeedback}
                  disabled={!mockQ || !mockAnswer || mockLoading}
                  className="inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-primary text-primary-foreground text-sm font-medium hover:bg-primary/90 disabled:opacity-50 transition"
                >
                  {mockLoading ? <><RefreshCw className="w-4 h-4 animate-spin" /> Evaluating…</> : "Get Feedback"}
                </button>

                {/* Feedback */}
                {mockFeedback && (
                  <div className="rounded-xl border border-border bg-muted/20 p-5 space-y-4">
                    <div className="flex items-center gap-3">
                      <div className={cn(
                        "text-3xl font-bold",
                        mockFeedback.score >= 8 ? "text-green-600" : mockFeedback.score >= 6 ? "text-yellow-600" : "text-red-500"
                      )}>
                        {mockFeedback.score}/10
                      </div>
                      <span className={cn(
                        "text-sm px-2 py-0.5 rounded font-medium",
                        mockFeedback.verdict === "strong" ? "bg-green-100 text-green-800 dark:bg-green-900/30 dark:text-green-400" :
                        mockFeedback.verdict === "good" ? "bg-blue-100 text-blue-800 dark:bg-blue-900/30 dark:text-blue-400" :
                        mockFeedback.verdict === "needs_work" ? "bg-yellow-100 text-yellow-800 dark:bg-yellow-900/30 dark:text-yellow-400" :
                        "bg-red-100 text-red-800 dark:bg-red-900/30 dark:text-red-400"
                      )}>
                        {mockFeedback.verdict?.replace("_", " ")}
                      </span>
                    </div>
                    <div className="grid sm:grid-cols-2 gap-4">
                      <div>
                        <p className="text-xs font-medium text-green-600 dark:text-green-400 mb-1">Strengths</p>
                        <ul className="space-y-1">
                          {(mockFeedback.strengths ?? []).map((s: string, i: number) => (
                            <li key={i} className="text-xs text-muted-foreground">• {s}</li>
                          ))}
                        </ul>
                      </div>
                      <div>
                        <p className="text-xs font-medium text-orange-600 dark:text-orange-400 mb-1">Improve</p>
                        <ul className="space-y-1">
                          {(mockFeedback.improvements ?? []).map((s: string, i: number) => (
                            <li key={i} className="text-xs text-muted-foreground">• {s}</li>
                          ))}
                        </ul>
                      </div>
                    </div>
                    <div>
                      <p className="text-xs font-medium text-muted-foreground mb-1">Improved Answer</p>
                      <p className="text-sm bg-background border border-border rounded-lg p-3">{mockFeedback.improvedAnswer}</p>
                    </div>
                  </div>
                )}
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
}

function QuestionList({ questions, expandedQ, setExpandedQ, onPractice, hintKey, emptyMsg }: any) {
  if (!questions?.length) return <p className="text-sm text-muted-foreground">{emptyMsg}</p>;
  return (
    <div className="space-y-2">
      {questions.map((q: any, i: number) => {
        const key = `${i}-${q.question?.slice(0, 20)}`;
        const isOpen = expandedQ === key;
        return (
          <div key={key} className="border border-border rounded-lg overflow-hidden">
            <button
              onClick={() => setExpandedQ(isOpen ? null : key)}
              className="w-full flex items-center justify-between px-4 py-3 text-left hover:bg-muted/30 transition"
            >
              <span className="text-sm font-medium">{i + 1}. {q.question}</span>
              {isOpen ? <ChevronUp className="w-4 h-4 text-muted-foreground shrink-0" /> : <ChevronDown className="w-4 h-4 text-muted-foreground shrink-0" />}
            </button>
            {isOpen && (
              <div className="px-4 pb-4 space-y-2 border-t border-border">
                <p className="text-xs text-muted-foreground mt-2">{q[hintKey]}</p>
                <button
                  onClick={() => onPractice(q.question)}
                  className="text-xs text-primary hover:underline"
                >
                  Practice in Mock Interview →
                </button>
              </div>
            )}
          </div>
        );
      })}
    </div>
  );
}
