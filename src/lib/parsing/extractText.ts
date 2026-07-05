import pdfParse from "pdf-parse";
import mammoth from "mammoth";

export async function extractTextFromBuffer(buffer: Buffer, fileType: string): Promise<string> {
  if (fileType === "pdf") {
    const data = await pdfParse(buffer);
    return data.text;
  }
  if (fileType === "docx") {
    const result = await mammoth.extractRawText({ buffer });
    return result.value;
  }
  throw new Error(`Unsupported file type: ${fileType}`);
}
