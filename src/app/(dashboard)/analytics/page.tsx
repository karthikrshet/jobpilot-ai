"use client";
import { useQuery } from "@tanstack/react-query";
import { BarChart, Bar, LineChart, Line, PieChart, Pie, Cell, XAxis, YAxis, Tooltip, ResponsiveContainer, Legend } from "recharts";
import { cn, scoreColor } from "@/lib/utils";

const COLORS = ["#6366f1", "#8b5cf6", "#ec4899", "#f59e0b", "#10b981", "#3b82f6"];

async function fetchAnalytics() {
  const res = await fetch("/api/analytics");
  return res.json();
}

export default function AnalyticsPage() {
  const { data, isLoading } = useQuery({ queryKey: ["analytics"], queryFn: fetchAnalytics });

  const funnelData = data?.funnel
    ? [
        { stage: "Saved", count: data.funnel.saved },
        { stage: "Applied", count: data.funnel.applied },
        { stage: "OA", count: data.funnel.oa },
        { stage: "Interview", count: data.funnel.interview },
        { stage: "Offer", count: data.funnel.offer },
      ]
    : [];

  const sourceData = (data?.sourceBreakdown ?? []).map((s: any) => ({
    name: s.source.charAt(0) + s.source.slice(1).toLowerCase().replace(/_/g, " "),
    value: s.count,
  }));

  const conversionMetrics = [
    { label: "Apply Rate", value: data?.rates?.applyRate ?? 0, desc: "Saved → Applied" },
    { label: "OA Rate", value: data?.rates?.oaRate ?? 0, desc: "Applied → OA" },
    { label: "Interview Rate", value: data?.rates?.interviewRate ?? 0, desc: "OA → Interview" },
    { label: "Offer Rate", value: data?.rates?.offerRate ?? 0, desc: "Interview → Offer" },
  ];

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-semibold">Analytics</h1>
        <p className="text-sm text-muted-foreground mt-0.5">Track your job search performance</p>
      </div>

      {/* Conversion rate cards */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        {conversionMetrics.map((m) => (
          <div key={m.label} className="rounded-xl border border-border bg-card p-4">
            <p className="text-xs text-muted-foreground mb-1">{m.label}</p>
            {isLoading ? (
              <div className="h-9 bg-muted rounded animate-pulse" />
            ) : (
              <>
                <p className={cn("text-3xl font-bold", scoreColor(m.value))}>{m.value}%</p>
                <p className="text-xs text-muted-foreground mt-1">{m.desc}</p>
              </>
            )}
          </div>
        ))}
      </div>

      {/* Charts */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        {/* 30-day trend */}
        <div className="rounded-xl border border-border bg-card p-4">
          <h2 className="text-sm font-medium mb-4">Application Activity (30 days)</h2>
          {isLoading ? (
            <div className="h-48 bg-muted rounded animate-pulse" />
          ) : (
            <ResponsiveContainer width="100%" height={200}>
              <LineChart data={data?.weeklyTrend ?? []} margin={{ left: -20, right: 10 }}>
                <XAxis dataKey="date" tick={{ fontSize: 10 }} tickFormatter={(v) => v.slice(5)} />
                <YAxis tick={{ fontSize: 11 }} allowDecimals={false} />
                <Tooltip contentStyle={{ fontSize: 12 }} />
                <Line type="monotone" dataKey="count" stroke="#6366f1" strokeWidth={2} dot={false} name="Applications" />
              </LineChart>
            </ResponsiveContainer>
          )}
        </div>

        {/* Funnel */}
        <div className="rounded-xl border border-border bg-card p-4">
          <h2 className="text-sm font-medium mb-4">Application Funnel</h2>
          {isLoading ? (
            <div className="h-48 bg-muted rounded animate-pulse" />
          ) : (
            <ResponsiveContainer width="100%" height={200}>
              <BarChart data={funnelData} margin={{ left: -20 }}>
                <XAxis dataKey="stage" tick={{ fontSize: 11 }} />
                <YAxis tick={{ fontSize: 11 }} />
                <Tooltip contentStyle={{ fontSize: 12 }} />
                <Bar dataKey="count" fill="#6366f1" radius={[4, 4, 0, 0]} name="Count" />
              </BarChart>
            </ResponsiveContainer>
          )}
        </div>

        {/* Source breakdown pie */}
        <div className="rounded-xl border border-border bg-card p-4">
          <h2 className="text-sm font-medium mb-4">Jobs by Source</h2>
          {isLoading ? (
            <div className="h-48 bg-muted rounded animate-pulse" />
          ) : sourceData.length === 0 ? (
            <p className="text-sm text-muted-foreground py-8 text-center">No data yet</p>
          ) : (
            <ResponsiveContainer width="100%" height={200}>
              <PieChart>
                <Pie data={sourceData} cx="50%" cy="50%" outerRadius={70} dataKey="value" nameKey="name" label={({ name, percent }) => `${name} ${Math.round((percent ?? 0) * 100)}%`} labelLine={false} fontSize={10}>
                  {sourceData.map((_: any, index: number) => (
                    <Cell key={index} fill={COLORS[index % COLORS.length]} />
                  ))}
                </Pie>
                <Tooltip contentStyle={{ fontSize: 12 }} />
              </PieChart>
            </ResponsiveContainer>
          )}
        </div>

        {/* Status breakdown */}
        <div className="rounded-xl border border-border bg-card p-4">
          <h2 className="text-sm font-medium mb-4">Application Status Breakdown</h2>
          <div className="space-y-3">
            {Object.entries(data?.statusBreakdown ?? {}).map(([status, count]: [string, any]) => (
              <div key={status}>
                <div className="flex justify-between text-xs mb-1">
                  <span className="text-muted-foreground">{status.replace(/_/g, " ")}</span>
                  <span className="font-medium">{count}</span>
                </div>
                <div className="h-1.5 bg-muted rounded-full">
                  <div
                    className="h-1.5 bg-primary rounded-full"
                    style={{ width: `${Math.min(100, (count / (data?.overview?.totalApplications || 1)) * 100)}%` }}
                  />
                </div>
              </div>
            ))}
            {!Object.keys(data?.statusBreakdown ?? {}).length && (
              <p className="text-sm text-muted-foreground">No applications tracked yet</p>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
