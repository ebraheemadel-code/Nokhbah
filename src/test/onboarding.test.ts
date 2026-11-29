import { describe, expect, it } from "vitest";
import {
  DEFAULT_COMPANY_GUIDE,
  ONBOARDING_SYSTEM_PROMPT,
  onboardingChatInputSchema,
} from "@/lib/onboarding";

describe("onboarding knowledge base", () => {
  it("includes the required company policies", () => {
    expect(DEFAULT_COMPANY_GUIDE).toContain("من الأحد إلى الخميس");
    expect(DEFAULT_COMPANY_GUIDE).toContain("8:30 صباحاً حتى 4:30 مساءً");
    expect(DEFAULT_COMPANY_GUIDE).toContain("21 يوماً");
    expect(DEFAULT_COMPANY_GUIDE).toContain("يوم 28");
    expect(DEFAULT_COMPANY_GUIDE).toContain("500 دولار");
    expect(DEFAULT_COMPANY_GUIDE).toContain("Google Workspace");
  });

  it("requires a polite HR fallback instead of invented answers", () => {
    expect(ONBOARDING_SYSTEM_PROMPT).toContain("اعتمد حصرياً");
    expect(ONBOARDING_SYSTEM_PROMPT).toContain("لا تخترع إجابة");
    expect(ONBOARDING_SYSTEM_PROMPT).toContain("hr@company.com");
  });

  it("rejects an empty company guide", () => {
    const result = onboardingChatInputSchema.safeParse({
      guide: " ",
      question: "ما ساعات العمل؟",
      history: [],
    });
    expect(result.success).toBe(false);
  });
});
