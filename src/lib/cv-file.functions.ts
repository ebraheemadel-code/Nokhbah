import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import {
  getCvFileExtension,
  MAX_CV_FILE_BYTES,
  MAX_CV_TEXT_LENGTH,
  normalizeCvText,
} from "@/lib/cv-file";

const inputSchema = z.object({
  fileName: z.string().trim().min(1).max(255),
  base64: z.string().min(1).max(12_000_000),
});

type ExtractionResult = { ok: true; text: string } | { ok: false; error: string };

export const extractCvText = createServerFn({ method: "POST" })
  .inputValidator((data: unknown) => inputSchema.parse(data))
  .handler(async ({ data }): Promise<ExtractionResult> => {
    try {
      const extension = getCvFileExtension(data.fileName);
      if (extension !== "pdf") {
        return { ok: false, error: "صيغة الملف غير مدعومة. اختر ملف PDF صالحاً." };
      }

      const binary = atob(data.base64);
      const bytes = Uint8Array.from(binary, (character) => character.charCodeAt(0));
      if (bytes.byteLength > MAX_CV_FILE_BYTES) {
        return { ok: false, error: "حجم الملف يتجاوز 8 ميجابايت." };
      }
      if (!hasExpectedSignature(bytes, extension)) {
        return { ok: false, error: "محتوى الملف لا يطابق صيغته. اختر ملف PDF أو DOCX صالحاً." };
      }

      const { extractText, getDocumentProxy } = await import("unpdf");
      const pdf = await getDocumentProxy(bytes);
      const text = (await extractText(pdf, { mergePages: true })).text;

      const normalized = normalizeCvText(text);
      if (!normalized) {
        return {
          ok: false,
          error:
            "لم نعثر على نص قابل للاستخراج. إذا كان الملف صوراً ممسوحة ضوئياً، انسخ نص السيرة والصقه في الحقل.",
        };
      }
      if (normalized.length > MAX_CV_TEXT_LENGTH) {
        return {
          ok: false,
          error: "النص المستخرج أطول من 20,000 حرف. اختصر السيرة ثم أعد المحاولة.",
        };
      }

      return { ok: true, text: normalized };
    } catch (error) {
      console.error("extractCvText failed", error);
      return {
        ok: false,
        error: "تعذّر استخراج النص من الملف. تأكد أنه غير تالف أو محمي بكلمة مرور.",
      };
    }
  });

function hasExpectedSignature(bytes: Uint8Array, extension: "pdf"): boolean {
  return (
    extension === "pdf" &&
    bytes.length >= 5 &&
    String.fromCharCode(...bytes.slice(0, 5)) === "%PDF-"
  );
}
