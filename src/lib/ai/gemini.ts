import { GoogleGenerativeAI } from "@google/generative-ai";

const apiKey = process.env.GEMINI_API_KEY;
if (!apiKey && process.env.NODE_ENV !== "test") {
  // eslint-disable-next-line no-console
  console.warn("[ai] GEMINI_API_KEY is not set. AI features will fail until configured.");
}

const genAI = new GoogleGenerativeAI(apiKey ?? "");

const MODEL_NAME = process.env.GEMINI_MODEL ?? "gemini-1.5-flash";

export async function generateJSON<T = any>(prompt: string, systemInstruction?: string): Promise<T> {
  const model = genAI.getGenerativeModel({
    model: MODEL_NAME,
    systemInstruction,
    generationConfig: { responseMimeType: "application/json" },
  });
  const result = await model.generateContent(prompt);
  const text = result.response.text();
  try {
    return JSON.parse(text) as T;
  } catch (e) {
    throw new Error(`AI returned invalid JSON: ${text.slice(0, 500)}`);
  }
}

export async function generateText(prompt: string, systemInstruction?: string): Promise<string> {
  const model = genAI.getGenerativeModel({ model: MODEL_NAME, systemInstruction });
  const result = await model.generateContent(prompt);
  return result.response.text();
}
