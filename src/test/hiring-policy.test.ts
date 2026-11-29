import { beforeEach, describe, expect, it } from "vitest";
import {
  DEFAULT_HIRING_POLICY,
  HIRING_POLICY_PRESETS,
  HIRING_POLICY_STORAGE_KEY,
  countActivePolicyRules,
  formatHiringPolicyForPrompt,
  isCustomHiringPolicyActive,
  loadHiringPolicy,
  resetHiringPolicy,
  saveHiringPolicy,
} from "@/lib/hiring-policy";

describe("hiring policy module", () => {
  beforeEach(() => {
    window.localStorage.clear();
  });

  it("defaults to inactive policy when storage is empty", () => {
    const policy = loadHiringPolicy();
    expect(policy).toEqual(DEFAULT_HIRING_POLICY);
    expect(isCustomHiringPolicyActive(policy)).toBe(false);
    expect(countActivePolicyRules(policy)).toBe(0);
  });

  it("saves, loads, formats, and resets custom hiring policy", () => {
    const preset = HIRING_POLICY_PRESETS[0]!;
    const saved = saveHiringPolicy({
      ...preset.policy,
      activePresetId: preset.id,
    });

    expect(isCustomHiringPolicyActive(saved)).toBe(true);
    expect(countActivePolicyRules(saved)).toBeGreaterThan(2);
    expect(window.localStorage.getItem(HIRING_POLICY_STORAGE_KEY)).not.toBeNull();
    expect(loadHiringPolicy()).toEqual(saved);

    const promptText = formatHiringPolicyForPrompt(saved);
    expect(promptText).toContain(preset.policy.education);
    expect(promptText).toContain("شروط إلزامية");

    const afterReset = resetHiringPolicy();
    expect(afterReset).toEqual(DEFAULT_HIRING_POLICY);
    expect(loadHiringPolicy()).toEqual(DEFAULT_HIRING_POLICY);
  });
});
