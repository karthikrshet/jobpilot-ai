"use client";
import { useState, useRef, useEffect } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { Send, Trash2, RefreshCw, Bot, User } from "lucide-react";
import { cn, relativeTime } from "@/lib/utils";

async function fetchHistory() {
  const res = await fetch("/api/copilot");
  return res.json();
}
async function sendMessage(message: string) {
  const res = await fetch("/api/copilot", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ message }),
  });
  return res.json();
}
async function clearHistory() {
  await fetch("/api/copilot", { method: "DELETE" });
}

const QUICK_PROMPTS = [
  "Review my resume and suggest improvements",
  "What salary should I target for a Full Stack Engineer in India?",
  "How do I negotiate a job offer?",
  "Help me write a follow-up email after an interview",
  "What are the most in-demand skills for 2025?",
  "How do I answer 'Why are you leaving your current job?'",
];

export default function CopilotPage() {
  const qc = useQueryClient();
  const [input, setInput] = useState("");
  const [sending, setSending] = useState(false);
  const [localMessages, setLocalMessages] = useState<{ role: string; content: string; id: string }[]>([]);
  const bottomRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLTextAreaElement>(null);

  const { data } = useQuery({ queryKey: ["copilot-history"], queryFn: fetchHistory });

  useEffect(() => {
    if (data?.messages) setLocalMessages(data.messages);
  }, [data?.messages]);

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [localMessages]);

  async function handleSend() {
    const msg = input.trim();
    if (!msg || sending) return;
    setInput("");
    setSending(true);

    const tempId = Date.now().toString();
    setLocalMessages((prev) => [...prev, { role: "user", content: msg, id: tempId }]);

    try {
      const res = await sendMessage(msg);
      setLocalMessages((prev) => [...prev, { role: "assistant", content: res.reply, id: `a-${tempId}` }]);
    } catch {
      setLocalMessages((prev) => [...prev, { role: "assistant", content: "Sorry, I encountered an error. Please try again.", id: `err-${tempId}` }]);
    } finally {
      setSending(false);
      setTimeout(() => inputRef.current?.focus(), 100);
    }
  }

  async function handleClear() {
    await clearHistory();
    setLocalMessages([]);
    qc.invalidateQueries({ queryKey: ["copilot-history"] });
  }

  function handleKeyDown(e: React.KeyboardEvent) {
    if (e.key === "Enter" && !e.shiftKey) {
      e.preventDefault();
      handleSend();
    }
  }

  return (
    <div className="flex flex-col h-[calc(100vh-7rem)]">
      {/* Header */}
      <div className="flex items-center justify-between mb-4 shrink-0">
        <div>
          <h1 className="text-2xl font-semibold">Career Copilot</h1>
          <p className="text-sm text-muted-foreground mt-0.5">AI advisor with full knowledge of your profile and applications</p>
        </div>
        {localMessages.length > 0 && (
          <button
            onClick={handleClear}
            className="inline-flex items-center gap-2 px-3 py-1.5 rounded-lg border border-border text-sm text-muted-foreground hover:text-destructive hover:border-destructive/50 transition"
          >
            <Trash2 className="w-3.5 h-3.5" /> Clear
          </button>
        )}
      </div>

      {/* Messages */}
      <div className="flex-1 overflow-y-auto space-y-4 pr-1">
        {localMessages.length === 0 ? (
          <div className="space-y-6">
            <div className="text-center pt-12">
              <div className="w-14 h-14 rounded-2xl bg-primary/10 flex items-center justify-center mx-auto mb-3">
                <Bot className="w-7 h-7 text-primary" />
              </div>
              <h2 className="font-medium">Your Career Copilot</h2>
              <p className="text-sm text-muted-foreground mt-1 max-w-sm mx-auto">
                Ask me anything about your job search, resume, salary negotiation, or career strategy.
              </p>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 max-w-2xl mx-auto">
              {QUICK_PROMPTS.map((p) => (
                <button
                  key={p}
                  onClick={() => { setInput(p); inputRef.current?.focus(); }}
                  className="text-left text-sm px-4 py-2.5 rounded-xl border border-border hover:border-primary/50 hover:bg-accent transition"
                >
                  {p}
                </button>
              ))}
            </div>
          </div>
        ) : (
          localMessages.map((msg) => (
            <div
              key={msg.id}
              className={cn("flex gap-3", msg.role === "user" ? "justify-end" : "justify-start")}
            >
              {msg.role === "assistant" && (
                <div className="w-7 h-7 rounded-full bg-primary/10 flex items-center justify-center shrink-0 mt-0.5">
                  <Bot className="w-3.5 h-3.5 text-primary" />
                </div>
              )}
              <div
                className={cn(
                  "max-w-[80%] rounded-2xl px-4 py-3 text-sm leading-relaxed",
                  msg.role === "user"
                    ? "bg-primary text-primary-foreground rounded-tr-sm"
                    : "bg-card border border-border rounded-tl-sm"
                )}
              >
                {msg.content.split("\n").map((line, i) => (
                  <span key={i}>{line}{i < msg.content.split("\n").length - 1 && <br />}</span>
                ))}
              </div>
              {msg.role === "user" && (
                <div className="w-7 h-7 rounded-full bg-muted flex items-center justify-center shrink-0 mt-0.5">
                  <User className="w-3.5 h-3.5 text-muted-foreground" />
                </div>
              )}
            </div>
          ))
        )}
        {sending && (
          <div className="flex gap-3">
            <div className="w-7 h-7 rounded-full bg-primary/10 flex items-center justify-center shrink-0">
              <Bot className="w-3.5 h-3.5 text-primary" />
            </div>
            <div className="bg-card border border-border rounded-2xl rounded-tl-sm px-4 py-3">
              <div className="flex gap-1.5 items-center">
                {[0, 150, 300].map((d) => (
                  <span key={d} className="w-2 h-2 rounded-full bg-muted-foreground/50 animate-bounce" style={{ animationDelay: `${d}ms` }} />
                ))}
              </div>
            </div>
          </div>
        )}
        <div ref={bottomRef} />
      </div>

      {/* Input */}
      <div className="shrink-0 pt-4 border-t border-border mt-4">
        <div className="flex gap-3 items-end">
          <textarea
            ref={inputRef}
            value={input}
            onChange={(e) => setInput(e.target.value)}
            onKeyDown={handleKeyDown}
            placeholder="Ask about resume, salary, interview prep, career strategy… (Enter to send)"
            rows={2}
            className="flex-1 resize-none rounded-xl border border-input bg-background px-4 py-3 text-sm focus:outline-none focus:ring-2 focus:ring-ring"
          />
          <button
            onClick={handleSend}
            disabled={!input.trim() || sending}
            className="p-3 rounded-xl bg-primary text-primary-foreground hover:bg-primary/90 disabled:opacity-50 transition shrink-0"
          >
            {sending ? <RefreshCw className="w-4 h-4 animate-spin" /> : <Send className="w-4 h-4" />}
          </button>
        </div>
      </div>
    </div>
  );
}
