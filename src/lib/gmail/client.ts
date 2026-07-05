import axios from "axios";
import { prisma } from "@/lib/db";
import { generateJSON } from "@/lib/ai/gemini";

const GOOGLE_CLIENT_ID = process.env.GOOGLE_CLIENT_ID ?? "";
const GOOGLE_CLIENT_SECRET = process.env.GOOGLE_CLIENT_SECRET ?? "";
const REDIRECT_URI = `${process.env.NEXTAUTH_URL}/api/gmail/callback`;

export function getGmailAuthUrl(userId: string): string {
  const params = new URLSearchParams({
    client_id: GOOGLE_CLIENT_ID,
    redirect_uri: REDIRECT_URI,
    response_type: "code",
    scope: [
      "https://www.googleapis.com/auth/gmail.readonly",
    ].join(" "),
    access_type: "offline",
    prompt: "consent",
    state: userId,
  });
  return `https://accounts.google.com/o/oauth2/v2/auth?${params}`;
}

export async function exchangeGmailCode(code: string, userId: string): Promise<void> {
  const { data } = await axios.post("https://oauth2.googleapis.com/token", {
    code,
    client_id: GOOGLE_CLIENT_ID,
    client_secret: GOOGLE_CLIENT_SECRET,
    redirect_uri: REDIRECT_URI,
    grant_type: "authorization_code",
  });

  const expiresAt = new Date(Date.now() + data.expires_in * 1000);

  await prisma.gmailToken.upsert({
    where: { userId },
    update: {
      accessToken: data.access_token,
      refreshToken: data.refresh_token ?? "",
      expiresAt,
    },
    create: {
      userId,
      accessToken: data.access_token,
      refreshToken: data.refresh_token ?? "",
      expiresAt,
    },
  });

  await prisma.userPreference.updateMany({
    where: { userId },
    data: { gmailConnected: true },
  });
}

async function getValidAccessToken(userId: string): Promise<string | null> {
  const token = await prisma.gmailToken.findUnique({ where: { userId } });
  if (!token) return null;

  if (token.expiresAt > new Date(Date.now() + 60000)) return token.accessToken;

  // Refresh
  try {
    const { data } = await axios.post("https://oauth2.googleapis.com/token", {
      client_id: GOOGLE_CLIENT_ID,
      client_secret: GOOGLE_CLIENT_SECRET,
      refresh_token: token.refreshToken,
      grant_type: "refresh_token",
    });
    const expiresAt = new Date(Date.now() + data.expires_in * 1000);
    await prisma.gmailToken.update({
      where: { userId },
      data: { accessToken: data.access_token, expiresAt },
    });
    return data.access_token;
  } catch {
    return null;
  }
}

export interface GmailMessage {
  id: string;
  subject: string;
  from: string;
  snippet: string;
  date: string;
  label: string | null;
}

const EMAIL_LABEL_SYSTEM = `Classify this email in the context of a job search. Return ONLY valid JSON:
{
  "label": "interview_invite"|"oa_invite"|"offer"|"rejection"|"follow_up_needed"|"recruiter_contact"|"unrelated"|null,
  "confidence": "high"|"medium"|"low"
}`;

async function classifyEmail(subject: string, snippet: string): Promise<string | null> {
  try {
    const result = await generateJSON<{ label: string | null; confidence: string }>(
      `Subject: ${subject}\nSnippet: ${snippet}`,
      EMAIL_LABEL_SYSTEM
    );
    if (result.confidence === "low") return null;
    return result.label ?? null;
  } catch {
    return null;
  }
}

export async function fetchAndProcessEmails(userId: string): Promise<GmailMessage[]> {
  const accessToken = await getValidAccessToken(userId);
  if (!accessToken) throw new Error("Gmail not connected or token expired");

  // Fetch recent emails with job-search related keywords
  const query = "subject:(interview OR offer OR application OR assessment OR rejected OR opportunity OR position OR role)";
  const listRes = await axios.get("https://gmail.googleapis.com/gmail/v1/users/me/messages", {
    headers: { Authorization: `Bearer ${accessToken}` },
    params: { q: query, maxResults: 20 },
  });

  const messageIds: string[] = (listRes.data.messages ?? []).map((m: any) => m.id);
  const results: GmailMessage[] = [];

  for (const msgId of messageIds) {
    try {
      // Skip already processed
      const existing = await prisma.trackedEmail.findUnique({ where: { gmailId: msgId } });
      if (existing?.processed) {
        results.push({
          id: msgId,
          subject: existing.subject ?? "",
          from: `${existing.fromName ?? ""} <${existing.fromEmail ?? ""}>`,
          snippet: existing.snippet ?? "",
          date: existing.receivedAt?.toISOString() ?? "",
          label: existing.labelDetected,
        });
        continue;
      }

      const msgRes = await axios.get(
        `https://gmail.googleapis.com/gmail/v1/users/me/messages/${msgId}`,
        {
          headers: { Authorization: `Bearer ${accessToken}` },
          params: { format: "metadata", metadataHeaders: ["Subject", "From", "Date"] },
        }
      );

      const headers = msgRes.data.payload?.headers ?? [];
      const get = (name: string) => headers.find((h: any) => h.name === name)?.value ?? "";

      const subject = get("Subject");
      const from = get("From");
      const date = get("Date");
      const snippet = msgRes.data.snippet ?? "";

      // Parse from field
      const fromMatch = from.match(/^(.+?)\s*<(.+?)>$/) ?? ["", from, from];
      const fromName = fromMatch[1]?.trim();
      const fromEmail = fromMatch[2]?.trim();

      const label = await classifyEmail(subject, snippet);

      await prisma.trackedEmail.upsert({
        where: { gmailId: msgId },
        update: { labelDetected: label, processed: true },
        create: {
          userId,
          gmailId: msgId,
          subject,
          fromEmail,
          fromName,
          snippet,
          receivedAt: date ? new Date(date) : null,
          labelDetected: label,
          processed: true,
        },
      });

      results.push({ id: msgId, subject, from, snippet, date, label });
    } catch (err) {
      console.error(`[gmail] Failed to process message ${msgId}:`, err);
    }
  }

  return results;
}
