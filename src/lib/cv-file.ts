export const MAX_CV_FILE_BYTES = 8 * 1024 * 1024;
export const MAX_CV_TEXT_LENGTH = 20000;
export const CV_FILE_ACCEPT =
  ".pdf,.docx,.txt,.md,application/pdf,application/vnd.openxmlformats-officedocument.wordprocessingml.document,text/plain,text/markdown";

export type CvFileExtension = "pdf" | "docx" | "txt" | "md";

export function getCvFileExtension(fileName: string): CvFileExtension | null {
  const extension = fileName.toLowerCase().match(/\.([a-z0-9]+)$/)?.[1];
  return extension === "pdf" || extension === "docx" || extension === "txt" || extension === "md"
    ? extension
    : null;
}

export function normalizeCvText(text: string): string {
  return text
    .replaceAll("\0", "")
    .replace(/\r\n?/g, "\n")
    .replace(/[ \t]+\n/g, "\n")
    .replace(/\n{3,}/g, "\n\n")
    .trim();
}

export function readFileAsBase64(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => {
      const result = reader.result;
      if (typeof result !== "string" || !result.includes(",")) {
        reject(new Error("تعذّرت قراءة الملف."));
        return;
      }
      resolve(result.slice(result.indexOf(",") + 1));
    };
    reader.onerror = () => reject(new Error("تعذّرت قراءة الملف."));
    reader.readAsDataURL(file);
  });
}
