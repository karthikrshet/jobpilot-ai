import axios from "axios";

const BOT_TOKEN = process.env.TELEGRAM_BOT_TOKEN;
const DEFAULT_CHAT_ID = process.env.TELEGRAM_CHAT_ID;

export async function sendTelegram(message: string, chatId?: string): Promise<boolean> {
  const target = chatId ?? DEFAULT_CHAT_ID;
  if (!BOT_TOKEN || !target) {
    console.warn("[telegram] BOT_TOKEN or CHAT_ID not configured — skipping notification.");
    return false;
  }
  try {
    await axios.post(`https://api.telegram.org/bot${BOT_TOKEN}/sendMessage`, {
      chat_id: target,
      text: message,
      parse_mode: "HTML",
      disable_web_page_preview: true,
    });
    return true;
  } catch (err: any) {
    console.error("[telegram] send failed:", err?.response?.data ?? err.message);
    return false;
  }
}

export function formatJobAlert(job: {
  title: string;
  companyNameRaw: string;
  location: string | null;
  applyUrl: string;
  overallScore: number;
  priority: string;
  missingSkills: string[];
}): string {
  const emoji = job.priority === "critical" ? "🔴" : job.priority === "high" ? "🟠" : "🟡";
  return [
    `${emoji} <b>${job.priority.toUpperCase()} MATCH — ${job.overallScore}/100</b>`,
    ``,
    `<b>${job.title}</b>`,
    `🏢 ${job.companyNameRaw}`,
    `📍 ${job.location ?? "Remote"}`,
    job.missingSkills.length > 0 ? `⚠️ Missing: ${job.missingSkills.slice(0, 3).join(", ")}` : `✅ Strong skill match`,
    ``,
    `<a href="${job.applyUrl}">Apply Now →</a>`,
  ].join("\n");
}

export function formatStatusUpdate(job: { title: string; companyNameRaw: string }, status: string): string {
  const emoji: Record<string, string> = {
    OA_RECEIVED: "📝",
    INTERVIEW: "🎯",
    OFFER: "🎉",
    REJECTED: "❌",
  };
  return [
    `${emoji[status] ?? "📌"} <b>Application Update</b>`,
    ``,
    `${job.title} at ${job.companyNameRaw}`,
    `Status → <b>${status.replace(/_/g, " ")}</b>`,
  ].join("\n");
}
