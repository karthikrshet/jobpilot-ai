"use client";
import { useState, useEffect } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { Save, TestTube, RefreshCw, Check, ExternalLink, Mail } from "lucide-react";
import { cn } from "@/lib/utils";

async function fetchSettings() {
  const res = await fetch("/api/settings");
  return res.json();
}
async function saveSettings(data: any) {
  const res = await fetch("/api/settings", {
    method: "PATCH",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(data),
  });
  return res.json();
}
async function testTelegram() {
  const res = await fetch("/api/notifications", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({}),
  });
  return res.json();
}
async function getGmailUrl() {
  const res = await fetch("/api/gmail/auth-url");
  return res.json();
}

const DEFAULT_TARGET_ROLES = [
  "Software Engineer", "Full Stack Developer", "Frontend Developer",
  "Backend Developer", "Associate Software Engineer", "Graduate Software Engineer",
  "SDE 1", "GTM Engineer",
];

const DEFAULT_SKILLS = [
  "React", "Next.js", "JavaScript", "TypeScript", "Node.js",
  "Express.js", "MongoDB", "PostgreSQL", "REST APIs", "Git", "Tailwind CSS",
];

type Section = "profile" | "targets" | "notifications" | "integrations" | "boards" | "security";

export default function SettingsPage() {
  const qc = useQueryClient();
  const [section, setSection] = useState<Section>("profile");
  const [saving, setSaving] = useState(false);
  const [saved, setSaved] = useState(false);
  const [testingTelegram, setTestingTelegram] = useState(false);
  const [telegramResult, setTelegramResult] = useState<string | null>(null);

  // Form state
  const [name, setName] = useState("");
  const [telegramChatId, setTelegramChatId] = useState("");
  const [targetRoles, setTargetRoles] = useState<string[]>(DEFAULT_TARGET_ROLES);
  const [skills, setSkills] = useState<string[]>(DEFAULT_SKILLS);
  const [locations, setLocations] = useState<string[]>(["Remote Worldwide", "India", "Bengaluru"]);
  const [greenhouses, setGreenhouses] = useState("");
  const [levers, setLevers] = useState("");
  const [ashbys, setAshbys] = useState("");
  const [currentPassword, setCurrentPassword] = useState("");
  const [newPassword, setNewPassword] = useState("");

  const { data } = useQuery({ queryKey: ["settings"], queryFn: fetchSettings });

  useEffect(() => {
    if (!data) return;
    if (data.user?.name) setName(data.user.name);
    if (data.prefs?.telegramChatId) setTelegramChatId(data.prefs.telegramChatId);
    if (data.prefs?.targetRoles?.length) setTargetRoles(data.prefs.targetRoles);
    if (data.prefs?.skills?.length) setSkills(data.prefs.skills);
    if (data.prefs?.locations?.length) setLocations(data.prefs.locations);
  }, [data]);

  async function handleSave() {
    setSaving(true);
    try {
      await saveSettings({
        name,
        telegramChatId: telegramChatId || undefined,
        targetRoles,
        skills,
        locations,
        ...(newPassword ? { currentPassword, newPassword } : {}),
      });
      setSaved(true);
      setTimeout(() => setSaved(false), 2500);
      qc.invalidateQueries({ queryKey: ["settings"] });
    } finally {
      setSaving(false);
    }
  }

  async function handleTestTelegram() {
    setTestingTelegram(true);
    setTelegramResult(null);
    try {
      const res = await testTelegram();
      setTelegramResult(res.success ? "✅ Message sent! Check your Telegram." : `❌ Failed: ${res.error ?? "unknown error"}`);
    } finally {
      setTestingTelegram(false);
    }
  }

  const SECTIONS: { key: Section; label: string }[] = [
    { key: "profile", label: "Profile" },
    { key: "targets", label: "Target Roles & Skills" },
    { key: "notifications", label: "Notifications" },
    { key: "integrations", label: "Integrations" },
    { key: "boards", label: "Job Boards" },
    { key: "security", label: "Security" },
  ];

  return (
    <div className="max-w-3xl space-y-6">
      <div>
        <h1 className="text-2xl font-semibold">Settings</h1>
        <p className="text-sm text-muted-foreground mt-0.5">Configure your JobPilot AI profile and preferences</p>
      </div>

      <div className="flex gap-6">
        {/* Section nav */}
        <nav className="w-44 shrink-0 space-y-0.5">
          {SECTIONS.map((s) => (
            <button
              key={s.key}
              onClick={() => setSection(s.key)}
              className={cn(
                "w-full text-left px-3 py-2 rounded-lg text-sm font-medium transition",
                section === s.key ? "bg-primary/10 text-primary" : "text-muted-foreground hover:text-foreground hover:bg-accent"
              )}
            >
              {s.label}
            </button>
          ))}
        </nav>

        {/* Content */}
        <div className="flex-1 rounded-xl border border-border bg-card p-6 space-y-5">
          {section === "profile" && (
            <>
              <h2 className="text-sm font-semibold">Profile</h2>
              <Field label="Display Name">
                <input value={name} onChange={(e) => setName(e.target.value)} placeholder="Your name"
                  className="input-base" />
              </Field>
              <Field label="Email" description="Cannot be changed (single-user app)">
                <input value={data?.user?.email ?? ""} disabled
                  className="input-base opacity-50 cursor-not-allowed" />
              </Field>
            </>
          )}

          {section === "targets" && (
            <>
              <h2 className="text-sm font-semibold">Target Roles & Skills</h2>
              <Field label="Target Roles" description="One per line — used for job matching and scoring">
                <textarea
                  value={targetRoles.join("\n")}
                  onChange={(e) => setTargetRoles(e.target.value.split("\n").map((s) => s.trim()).filter(Boolean))}
                  rows={8} className="input-base resize-none font-mono text-xs"
                />
              </Field>
              <Field label="Your Skills" description="Comma-separated — used for ATS scoring and match analysis">
                <textarea
                  value={skills.join(", ")}
                  onChange={(e) => setSkills(e.target.value.split(",").map((s) => s.trim()).filter(Boolean))}
                  rows={4} className="input-base resize-none"
                />
              </Field>
              <Field label="Preferred Locations" description="One per line">
                <textarea
                  value={locations.join("\n")}
                  onChange={(e) => setLocations(e.target.value.split("\n").map((s) => s.trim()).filter(Boolean))}
                  rows={4} className="input-base resize-none"
                />
              </Field>
            </>
          )}

          {section === "notifications" && (
            <>
              <h2 className="text-sm font-semibold">Telegram Notifications</h2>
              <div className="rounded-lg bg-muted/30 border border-border p-4 text-sm space-y-2">
                <p className="font-medium">Setup in 3 steps:</p>
                <ol className="list-decimal list-inside space-y-1 text-muted-foreground">
                  <li>Open Telegram → search <code className="bg-muted px-1 rounded">@userinfobot</code> → start it → copy your Chat ID</li>
                  <li>Search <code className="bg-muted px-1 rounded">@BotFather</code> → create a bot → copy the token → set <code className="bg-muted px-1 rounded">TELEGRAM_BOT_TOKEN</code> in your .env</li>
                  <li>Paste your Chat ID below and save</li>
                </ol>
              </div>
              <Field label="Telegram Chat ID">
                <input value={telegramChatId} onChange={(e) => setTelegramChatId(e.target.value)}
                  placeholder="e.g. 123456789" className="input-base" />
              </Field>
              <div className="flex gap-3 items-center">
                <button
                  onClick={handleTestTelegram}
                  disabled={testingTelegram || !telegramChatId}
                  className="inline-flex items-center gap-2 px-4 py-2 rounded-lg border border-border text-sm hover:border-primary/50 transition disabled:opacity-50"
                >
                  {testingTelegram ? <><RefreshCw className="w-4 h-4 animate-spin" /> Sending…</> : <><TestTube className="w-4 h-4" /> Test Notification</>}
                </button>
                {telegramResult && <span className="text-sm">{telegramResult}</span>}
              </div>
            </>
          )}

          {section === "integrations" && (
            <>
              <h2 className="text-sm font-semibold">Integrations</h2>

              {/* Gmail */}
              <div className="rounded-lg border border-border p-4 space-y-3">
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-2">
                    <Mail className="w-4 h-4 text-red-500" />
                    <span className="font-medium text-sm">Gmail</span>
                    {data?.gmailConnected && (
                      <span className="text-xs bg-green-100 text-green-800 dark:bg-green-900/30 dark:text-green-400 px-2 py-0.5 rounded-full font-medium">
                        Connected — {data.gmailEmail}
                      </span>
                    )}
                  </div>
                  <a
                    href="/api/gmail/auth-url"
                    className="inline-flex items-center gap-1.5 text-xs px-3 py-1.5 rounded-md border border-border hover:border-primary/50 hover:text-primary transition"
                  >
                    <ExternalLink className="w-3 h-3" />
                    {data?.gmailConnected ? "Reconnect" : "Connect Gmail"}
                  </a>
                </div>
                <p className="text-xs text-muted-foreground">
                  Reads job-related emails (interview invites, rejections, OA invites) and auto-labels them. Read-only access.
                </p>
                {data?.gmailConnected && (
                  <a
                    href="/api/gmail/emails"
                    target="_blank"
                    className="text-xs text-primary hover:underline"
                  >
                    View recent emails →
                  </a>
                )}
              </div>

              {/* Google Cloud setup instructions */}
              <div className="rounded-lg bg-muted/30 border border-border p-4 text-sm space-y-2">
                <p className="font-medium">Gmail OAuth setup</p>
                <ol className="list-decimal list-inside space-y-1 text-muted-foreground text-xs">
                  <li>Go to <a className="text-primary underline" href="https://console.cloud.google.com" target="_blank" rel="noopener noreferrer">Google Cloud Console</a></li>
                  <li>Create a project → Enable Gmail API</li>
                  <li>OAuth consent screen → External → add your email as test user</li>
                  <li>Credentials → Create OAuth client → Web app</li>
                  <li>Add authorized redirect: <code className="bg-muted px-1 rounded">{typeof window !== "undefined" ? window.location.origin : "http://localhost:3000"}/api/gmail/callback</code></li>
                  <li>Set <code className="bg-muted px-1 rounded">GOOGLE_CLIENT_ID</code> and <code className="bg-muted px-1 rounded">GOOGLE_CLIENT_SECRET</code> in .env</li>
                </ol>
              </div>
            </>
          )}

          {section === "boards" && (
            <>
              <h2 className="text-sm font-semibold">Job Board Tokens</h2>
              <p className="text-xs text-muted-foreground">
                Add company board tokens to discover more jobs. Changes take effect on the next ingestion run.
                Update your .env file and restart the worker container.
              </p>
              <Field label="Greenhouse Boards" description="Company board tokens, comma-separated (e.g. stripe,vercel,notion)">
                <input value={greenhouses} onChange={(e) => setGreenhouses(e.target.value)}
                  placeholder="stripe,vercel,shopify" className="input-base font-mono text-sm" />
              </Field>
              <Field label="Lever Sites" description="Company site tokens (e.g. netflix,coinbase)">
                <input value={levers} onChange={(e) => setLevers(e.target.value)}
                  placeholder="netflix,coinbase" className="input-base font-mono text-sm" />
              </Field>
              <Field label="Ashby Boards" description="Company board names (e.g. linear,retool)">
                <input value={ashbys} onChange={(e) => setAshbys(e.target.value)}
                  placeholder="linear,retool,loom" className="input-base font-mono text-sm" />
              </Field>
              <div className="rounded-lg bg-muted/30 border border-border p-3 text-xs text-muted-foreground">
                <strong>How to find tokens:</strong> Greenhouse → <code>boards.greenhouse.io/TOKEN</code> | Lever → <code>jobs.lever.co/TOKEN</code> | Ashby → <code>jobs.ashbyhq.com/TOKEN</code>
              </div>
            </>
          )}

          {section === "security" && (
            <>
              <h2 className="text-sm font-semibold">Change Password</h2>
              <Field label="Current Password">
                <input type="password" value={currentPassword} onChange={(e) => setCurrentPassword(e.target.value)}
                  placeholder="••••••••" className="input-base" />
              </Field>
              <Field label="New Password" description="Minimum 8 characters">
                <input type="password" value={newPassword} onChange={(e) => setNewPassword(e.target.value)}
                  placeholder="••••••••" className="input-base" />
              </Field>
            </>
          )}

          {/* Save button */}
          <div className="pt-2 border-t border-border">
            <button
              onClick={handleSave}
              disabled={saving}
              className={cn(
                "inline-flex items-center gap-2 px-4 py-2 rounded-lg text-sm font-medium transition",
                saved
                  ? "bg-green-600 text-white"
                  : "bg-primary text-primary-foreground hover:bg-primary/90 disabled:opacity-50"
              )}
            >
              {saving ? <><RefreshCw className="w-4 h-4 animate-spin" /> Saving…</> :
               saved ? <><Check className="w-4 h-4" /> Saved!</> :
               <><Save className="w-4 h-4" /> Save Changes</>}
            </button>
          </div>
        </div>
      </div>

      <style jsx global>{`
        .input-base {
          width: 100%;
          border-radius: 0.5rem;
          border: 1px solid hsl(var(--input));
          background: hsl(var(--background));
          padding: 0.5rem 0.75rem;
          font-size: 0.875rem;
          line-height: 1.5;
          outline: none;
          transition: box-shadow 0.15s;
        }
        .input-base:focus {
          box-shadow: 0 0 0 2px hsl(var(--ring));
        }
      `}</style>
    </div>
  );
}

function Field({ label, description, children }: { label: string; description?: string; children: React.ReactNode }) {
  return (
    <div>
      <label className="block text-sm font-medium mb-1">{label}</label>
      {description && <p className="text-xs text-muted-foreground mb-1.5">{description}</p>}
      {children}
    </div>
  );
}
