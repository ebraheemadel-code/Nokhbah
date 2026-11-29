import { useState } from "react";
import {
  ChevronDown,
  Plus,
  RotateCcw,
  Save,
  ShieldAlert,
  ShieldCheck,
  Sparkles,
  X,
} from "lucide-react";
import { toast } from "sonner";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Collapsible, CollapsibleContent, CollapsibleTrigger } from "@/components/ui/collapsible";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import {
  DEFAULT_HIRING_POLICY,
  HIRING_POLICY_PRESETS,
  countActivePolicyRules,
  isCustomHiringPolicyActive,
  resetHiringPolicy,
  saveHiringPolicy,
  type HiringPolicy,
  type HiringPolicyPreset,
} from "@/lib/hiring-policy";

type HiringPolicyPanelProps = {
  policy: HiringPolicy;
  onChange: (next: HiringPolicy) => void;
};

const EXPERIENCE_CHOICES = [
  { value: 0, label: "بدون حد أدنى" },
  { value: 1, label: "1 سنة" },
  { value: 2, label: "2 سنوات" },
  { value: 3, label: "3 سنوات" },
  { value: 5, label: "5+ سنوات" },
] as const;

const SUGGESTED_LANGUAGES = [
  "العربية بطلاقة",
  "الإنجليزية بمستوى جيد جداً",
  "الإنجليزية بمستوى متقدم",
] as const;

export function HiringPolicyPanel({ policy, onChange }: HiringPolicyPanelProps) {
  const [open, setOpen] = useState(false);
  const [languageInput, setLanguageInput] = useState("");
  const [ruleInput, setRuleInput] = useState("");

  const isActive = isCustomHiringPolicyActive(policy);
  const activeCount = countActivePolicyRules(policy);

  const updatePolicy = (patch: Partial<HiringPolicy>) => {
    onChange({
      ...policy,
      ...patch,
      activePresetId: patch.activePresetId !== undefined ? patch.activePresetId : null,
    });
  };

  const applyPreset = (preset: HiringPolicyPreset) => {
    const next: HiringPolicy = {
      ...preset.policy,
      activePresetId: preset.id,
    };
    const saved = saveHiringPolicy(next);
    onChange(saved);
    toast.success(`تم تفعيل قالب «${preset.label}»`);
  };

  const handleSave = () => {
    const saved = saveHiringPolicy(policy);
    onChange(saved);
    toast.success("تم حفظ سياسة التوظيف الخاصة بالشركة");
  };

  const handleReset = () => {
    const reset = resetHiringPolicy();
    onChange(reset);
    setLanguageInput("");
    setRuleInput("");
    toast.success("تمت إعادة ضبط سياسة التوظيف إلى الوضع الافتراضي");
  };

  const addLanguage = (raw: string) => {
    const clean = raw.trim();
    if (!clean) return;
    if (policy.languages.includes(clean)) {
      setLanguageInput("");
      return;
    }
    updatePolicy({ languages: [...policy.languages, clean] });
    setLanguageInput("");
  };

  const removeLanguage = (lang: string) => {
    updatePolicy({ languages: policy.languages.filter((item) => item !== lang) });
  };

  const addMandatoryRule = (raw: string) => {
    const clean = raw.trim();
    if (!clean) return;
    if (policy.mandatoryRules.includes(clean)) {
      setRuleInput("");
      return;
    }
    updatePolicy({ mandatoryRules: [...policy.mandatoryRules, clean] });
    setRuleInput("");
  };

  const removeMandatoryRule = (rule: string) => {
    updatePolicy({ mandatoryRules: policy.mandatoryRules.filter((item) => item !== rule) });
  };

  return (
    <Collapsible
      open={open}
      onOpenChange={setOpen}
      className="rounded-xl border bg-muted/35 transition-colors"
    >
      <div className="flex flex-wrap items-center justify-between gap-3 p-4">
        <div className="flex min-w-0 items-center gap-3">
          <span className="flex size-10 shrink-0 items-center justify-center rounded-xl bg-secondary text-secondary-foreground">
            {isActive ? (
              <ShieldCheck className="size-5 text-primary" />
            ) : (
              <ShieldAlert className="size-5 text-muted-foreground" />
            )}
          </span>
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-2">
              <h3 className="font-display text-lg text-foreground">سياسة التوظيف الخاصة بالشركة</h3>
              <Badge variant={isActive ? "default" : "secondary"}>
                {isActive ? "سياسة مخصصة مفعّلة" : "الوضع الافتراضي"}
              </Badge>
            </div>
            <p className="mt-0.5 text-xs text-muted-foreground tabular-nums">
              {isActive
                ? `${activeCount.toLocaleString("ar")} معايير نشطة تُؤخذ في الحسبان بوزن عالٍ عند تقييم وترتيب السير الذاتية`
                : "أضف شروط شركتك (المؤهل، الخبرة، اللغات، الخطوط الحمراء) أو اختر قالباً جاهزاً"}
            </p>
          </div>
        </div>

        <CollapsibleTrigger asChild>
          <Button type="button" variant="outline" size="sm" className="whitespace-nowrap">
            {open ? "إخفاء الإعدادات" : "تخصيص السياسة"}
            <ChevronDown className={`size-4 transition-transform ${open ? "rotate-180" : ""}`} />
          </Button>
        </CollapsibleTrigger>
      </div>

      <CollapsibleContent className="border-t px-4 pb-5 pt-4 space-y-5">
        <div className="space-y-2.5">
          <div className="flex items-center gap-1.5 text-xs font-medium text-muted-foreground">
            <Sparkles className="size-3.5 text-primary" />
            <span>قوالب جاهزة للتجربة السريعة</span>
          </div>
          <div className="grid gap-2.5 md:grid-cols-3">
            {HIRING_POLICY_PRESETS.map((preset) => {
              const selected = policy.activePresetId === preset.id;
              return (
                <button
                  key={preset.id}
                  type="button"
                  onClick={() => applyPreset(preset)}
                  className={`rounded-xl border p-3 text-right transition-colors ${
                    selected
                      ? "border-primary bg-primary/5 ring-1 ring-primary"
                      : "bg-card hover:bg-muted/60"
                  }`}
                >
                  <div className="font-display text-sm font-semibold text-foreground">
                    {preset.label}
                  </div>
                  <p className="mt-1 text-xs leading-5 text-muted-foreground">
                    {preset.description}
                  </p>
                </button>
              );
            })}
          </div>
        </div>

        <div className="grid gap-4 md:grid-cols-2">
          <div className="space-y-2">
            <Label htmlFor="policy-education">المؤهل العلمي / الشهادات المطلوبة</Label>
            <Input
              id="policy-education"
              value={policy.education}
              onChange={(e) => updatePolicy({ education: e.target.value })}
              placeholder="مثال: بكالوريوس محاسبة أو إدارة أعمال، وشهادة CPA أو PMP"
              maxLength={500}
              className="bg-background"
            />
          </div>

          <div className="space-y-2">
            <Label htmlFor="policy-exp-field">نوع الخبرة المطلوبة</Label>
            <Input
              id="policy-exp-field"
              value={policy.experienceField}
              onChange={(e) => updatePolicy({ experienceField: e.target.value })}
              placeholder="مثال: المحاسبة العامة والإقفال الشهري أو تطوير الويب"
              maxLength={300}
              className="bg-background"
            />
          </div>
        </div>

        <div className="space-y-2">
          <Label htmlFor="policy-min-years">الحد الأدنى لسنوات الخبرة</Label>
          <div className="flex flex-wrap items-center gap-2">
            {EXPERIENCE_CHOICES.map((choice) => {
              const active =
                choice.value === 5
                  ? policy.minYearsExperience >= 5
                  : policy.minYearsExperience === choice.value;
              return (
                <Button
                  key={choice.value}
                  type="button"
                  size="sm"
                  variant={active ? "default" : "outline"}
                  onClick={() => updatePolicy({ minYearsExperience: choice.value })}
                  className="tabular-nums"
                >
                  {choice.label}
                </Button>
              );
            })}
            <div className="flex items-center gap-2">
              <Input
                id="policy-min-years"
                type="number"
                min={0}
                max={40}
                value={policy.minYearsExperience}
                onChange={(e) =>
                  updatePolicy({
                    minYearsExperience: Math.max(0, Math.min(40, Number(e.target.value) || 0)),
                  })
                }
                className="w-24 bg-background text-center tabular-nums"
                aria-label="عدد سنوات الخبرة المخصص"
              />
              <span className="text-xs text-muted-foreground">سنة</span>
            </div>
          </div>
        </div>

        <div className="space-y-2.5">
          <Label htmlFor="policy-language-input">اللغات المطلوبة ومستواها</Label>
          <div className="flex flex-wrap gap-2">
            <Input
              id="policy-language-input"
              value={languageInput}
              onChange={(e) => setLanguageInput(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === "Enter") {
                  e.preventDefault();
                  addLanguage(languageInput);
                }
              }}
              placeholder="مثال: الإنجليزية بمستوى جيد جداً"
              className="flex-1 min-w-[220px] bg-background"
              maxLength={100}
            />
            <Button
              type="button"
              variant="secondary"
              onClick={() => addLanguage(languageInput)}
              disabled={!languageInput.trim()}
            >
              <Plus /> إضافة لغة
            </Button>
          </div>
          <div className="flex flex-wrap items-center gap-1.5 text-xs">
            <span className="text-muted-foreground">اقتراحات:</span>
            {SUGGESTED_LANGUAGES.map((lang) => (
              <button
                key={lang}
                type="button"
                onClick={() => addLanguage(lang)}
                className="rounded-md border bg-background px-2 py-1 text-xs text-foreground hover:bg-secondary"
              >
                + {lang}
              </button>
            ))}
          </div>
          {policy.languages.length > 0 && (
            <ul className="flex flex-wrap gap-2 pt-1">
              {policy.languages.map((lang) => (
                <li
                  key={lang}
                  className="inline-flex items-center gap-1.5 rounded-lg border bg-background px-2.5 py-1 text-xs font-medium"
                >
                  <span>{lang}</span>
                  <button
                    type="button"
                    onClick={() => removeLanguage(lang)}
                    className="text-muted-foreground hover:text-destructive"
                    aria-label={`حذف ${lang}`}
                  >
                    <X className="size-3.5" />
                  </button>
                </li>
              ))}
            </ul>
          )}
        </div>

        <div className="space-y-2.5">
          <Label htmlFor="policy-rule-input">شروط إلزامية / خطوط حمراء</Label>
          <div className="flex flex-wrap gap-2">
            <Input
              id="policy-rule-input"
              value={ruleInput}
              onChange={(e) => setRuleInput(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === "Enter") {
                  e.preventDefault();
                  addMandatoryRule(ruleInput);
                }
              }}
              placeholder="مثال: استبعاد أو خفض التقييم بشدة إذا لم تتوفر اللغة الإنجليزية"
              className="flex-1 min-w-[240px] bg-background"
              maxLength={300}
            />
            <Button
              type="button"
              variant="secondary"
              onClick={() => addMandatoryRule(ruleInput)}
              disabled={!ruleInput.trim()}
            >
              <Plus /> إضافة شرط
            </Button>
          </div>
          {policy.mandatoryRules.length > 0 && (
            <ul className="space-y-1.5 pt-1">
              {policy.mandatoryRules.map((rule) => (
                <li
                  key={rule}
                  className="flex items-center justify-between gap-2 rounded-lg border bg-background px-3 py-2 text-xs"
                >
                  <span>{rule}</span>
                  <button
                    type="button"
                    onClick={() => removeMandatoryRule(rule)}
                    className="shrink-0 text-muted-foreground hover:text-destructive"
                    aria-label={`حذف الشرط ${rule}`}
                  >
                    <X className="size-3.5" />
                  </button>
                </li>
              ))}
            </ul>
          )}
        </div>

        <div className="space-y-2">
          <Label htmlFor="policy-custom-notes">ملاحظات إضافية لسياسة الشركة</Label>
          <Textarea
            id="policy-custom-notes"
            rows={3}
            value={policy.customNotes}
            onChange={(e) => updatePolicy({ customNotes: e.target.value })}
            placeholder="اكتب أو الصق أي قواعد أو تفضيلات إضافية تعتمدها الشركة في فرز المرشحين..."
            maxLength={3000}
            className="bg-background"
          />
        </div>

        <div className="flex flex-wrap items-center justify-between gap-3 border-t pt-4">
          <Button
            type="button"
            variant="ghost"
            size="sm"
            onClick={handleReset}
            disabled={!isActive && JSON.stringify(policy) === JSON.stringify(DEFAULT_HIRING_POLICY)}
          >
            <RotateCcw /> إعادة ضبط
          </Button>
          <Button type="button" onClick={handleSave}>
            <Save /> حفظ السياسة
          </Button>
        </div>
      </CollapsibleContent>
    </Collapsible>
  );
}
