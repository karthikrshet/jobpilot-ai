"use client";
import { useQuery } from "@tanstack/react-query";
import { BarChart, Bar, XAxis, YAxis, Tooltip, ResponsiveContainer, LineChart, Line } from "recharts";
import { Briefcase, FileText, ClipboardList, TrendingUp, RefreshCw, Zap } from "lucide-react";
import Link from "next/link";
import { relativeTime, scoreColor } from "@/lib/utils";

async function fetchAnalytics() {
  const res = await fetch("/api/analytics");
  if (!res.ok) throw new Error("Failed to load analytics");
  return res.json();
}

async function triggerIngest() {
  const res = await fetch("/api/jobs/ingest", { method: "POST" });
  return res.json();
}

export default function DashboardPage() {
  const { data, isLoading, refetch } = useQuery({ queryKey: ["analytics"], queryFn: fetchAnalytics });

  const stats = [
    { label: "Jobs Found", value: data?.overview?.totalJobs ?? 0, icon: Briefcase, color: "text-blue-500" },
    { label: "High Priority", value: data?.overview?.highPriorityCount ?? 0, icon: Zap, color: "text-orange-500" },
    { label: "Applications", value: data?.overview?.totalApplications ?? 0, icon: ClipboardList, color: "text-green-500" },
    { label: "Scored Jobs", value: data?.overview?.totalScored ?? 0, icon: TrendingUp, color: "text-purple-500" },
  ];

  const funnelData = data?.funnel
    ? [
        { stage: "Saved", count: data.funnel.saved },
        { stage: "Applied", count: data.funnel.applied },
        { stage: "OA", count: data.funnel.oa },
        { stage: "Interview", count: data.funnel.interview },
        { stage: "Offer", count: data.funnel.offer },
      ]
    : [];

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-semibold">Dashboard</h1>
          <p className="text-sm text-muted-foreground mt-0.5">Your job search at a glance</p>
        </div>
        <button
          onClick={async () => { await triggerIngest(); refetch(); }}
          className="inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-primary text-primary-foreground text-sm font-medium hover:bg-primary/90 transition"
        >
          <RefreshCw className="w-4 h-4" />
          Refresh Jobs
        </button>
      </div>

      {/* Stat cards */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        {stats.map((s) => (
          <div key={s.label} className="rounded-xl border border-border bg-card p-4">
            <div className="flex items-center justify-between mb-2">
              <span className="text-sm text-muted-foreground">{s.label}</span>
              <s.icon className={`w-4 h-4 ${s.color}`} />
            </div>
            {isLoading ? (
              <div className="h-8 w-20 bg-muted rounded animate-pulse" />
            ) : (
              <p className="text-3xl font-bold">{s.value.toLocaleString()}</p>
            )}
          </div>
        ))}
      </div>

      {/* Charts row */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        {/* Application funnel */}
        <div className="rounded-xl border border-border bg-card p-4">
          <h2 className="text-sm font-medium mb-4">Application Funnel</h2>
          {isLoading ? (
            <div className="h-40 bg-muted rounded animate-pulse" />
          ) : (
            <ResponsiveContainer width="100%" height={160}>
              <BarChart data={funnelData} margin={{ left: -20 }}>
                <XAxis dataKey="stage" tick={{ fontSize: 11 }} />
                <YAxis tick={{ fontSize: 11 }} />
                <Tooltip contentStyle={{ fontSize: 12 }} />
                <Bar dataKey="count" fill="hsl(var(--primary))" radius={[4,4,0,0]} />
              </BarChart>
            </ResponsiveContainer>
          )}
        </div>

        {/* 30-day trend */}
        <div className="rounded-xl border border-border bg-card p-4">
          <h2 className="text-sm font-medium mb-4">Applications (30 days)</h2>
          {isLoading ? (
            <div className="h-40 bg-muted rounded animate-pulse" />
          ) : (
            <ResponsiveContainer width="100%" height={160}>
              <LineChart data={data?.weeklyTrend ?? []} margin={{ left: -20 }}>
                <XAxis dataKey="date" tick={{ fontSize: 10 }} tickFormatter={(v) => v.slice(5)} />
                <YAxis tick={{ fontSize: 11 }} allowDecimals={false} />
                <Tooltip contentStyle={{ fontSize: 12 }} labelFormatter={(v) => v} />
                <Line type="monotone" dataKey="count" stroke="hsl(var(--primary))" strokeWidth={2} dot={false} />
              </LineChart>
            </ResponsiveContainer>
          )}
        </div>
      </div>

      {/* Rates + recent activity */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
        {/* Conversion rates */}
        <div className="rounded-xl border border-border bg-card p-4">
          <h2 className="text-sm font-medium mb-4">Conversion Rates</h2>
          <div className="space-y-3">
            {[
              { label: "Apply Rate", value: data?.rates?.applyRate ?? 0 },
              { label: "OA Rate", value: data?.rates?.oaRate ?? 0 },
              { label: "Interview Rate", value: data?.rates?.interviewRate ?? 0 },
              { label: "Offer Rate", value: data?.rates?.offerRate ?? 0 },
            ].map((r) => (
              <div key={r.label}>
                <div className="flex justify-between text-xs mb-1">
                  <span className="text-muted-foreground">{r.label}</span>
                  <span className={`font-medium ${scoreColor(r.value)}`}>{r.value}%</span>
                </div>
                <div className="h-1.5 bg-muted rounded-full">
                  <div
                    className="h-1.5 bg-primary rounded-full transition-all"
                    style={{ width: `${Math.min(100, r.value)}%` }}
                  />
                </div>
              </div>
            ))}
          </div>
        </div>

        {/* Source breakdown */}
        <div className="rounded-xl border border-border bg-card p-4">
          <h2 className="text-sm font-medium mb-4">Job Sources</h2>
          <div className="space-y-2">
            {(data?.sourceBreakdown ?? []).slice(0, 6).map((s: any) => (
              <div key={s.source} className="flex items-center justify-between text-sm">
                <span className="text-muted-foreground capitalize">{s.source.toLowerCase()}</span>
                <span className="font-medium">{s.count}</span>
              </div>
            ))}
            {(!data?.sourceBreakdown?.length) && (
              <p className="text-sm text-muted-foreground">No jobs yet — click Refresh Jobs</p>
            )}
          </div>
        </div>

        {/* Recent activity */}
        <div className="rounded-xl border border-border bg-card p-4">
          <h2 className="text-sm font-medium mb-4">Recent Activity</h2>
          <div className="space-y-2">
            {(data?.recentActivity ?? []).slice(0, 7).map((a: any, i: number) => (
              <div key={i} className="flex items-start justify-between gap-2 text-xs">
                <span className="text-muted-foreground truncate">
                  {a.action.replace(/_/g, " ").toLowerCase()}
                </span>
                <span className="text-muted-foreground whitespace-nowrap">{relativeTime(a.createdAt)}</span>
              </div>
            ))}
            {(!data?.recentActivity?.length) && (
              <p className="text-sm text-muted-foreground">No activity yet</p>
            )}
          </div>
        </div>
      </div>

      {/* Quick links */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
        {[
          { href: "/jobs?priority=critical", label: "🔴 Critical Priority Jobs", desc: "Apply today" },
          { href: "/resumes", label: "📄 Upload Resume", desc: "Parse & score your resume" },
          { href: "/applications", label: "📋 Track Applications", desc: "Kanban + list view" },
        ].map((q) => (
          <Link
            key={q.href}
            href={q.href}
            className="rounded-xl border border-border bg-card p-4 hover:border-primary/50 hover:bg-accent transition group"
          >
            <p className="text-sm font-medium group-hover:text-primary transition">{q.label}</p>
            <p className="text-xs text-muted-foreground mt-1">{q.desc}</p>
          </Link>
        ))}
      </div>
    </div>
  );
}
