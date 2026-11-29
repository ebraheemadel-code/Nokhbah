import { describe, expect, it } from "vitest";
import { getCvFileExtension, MAX_CV_FILE_BYTES, normalizeCvText } from "@/lib/cv-file";

describe("CV file handling", () => {
  it("accepts PDF, DOCX, TXT and Markdown files regardless of extension case", () => {
    expect(getCvFileExtension("resume.PDF")).toBe("pdf");
    expect(getCvFileExtension("resume.DOCX")).toBe("docx");
    expect(getCvFileExtension("resume.txt")).toBe("txt");
    expect(getCvFileExtension("resume.md")).toBe("md");
  });

  it("rejects legacy DOC and unrelated file types", () => {
    expect(getCvFileExtension("resume.doc")).toBeNull();
    expect(getCvFileExtension("resume.exe")).toBeNull();
    expect(getCvFileExtension("resume")).toBeNull();
  });

  it("sets the upload limit to 8 MiB", () => {
    expect(MAX_CV_FILE_BYTES).toBe(8 * 1024 * 1024);
  });

  it("normalizes extracted text without removing paragraph breaks", () => {
    expect(normalizeCvText("  عمر حسن  \r\n\r\n\r\nمحاسب\u0000  ")).toBe("عمر حسن\n\nمحاسب");
  });
});
