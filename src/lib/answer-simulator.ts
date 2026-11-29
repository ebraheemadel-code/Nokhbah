import { z } from "zod";

export const MIN_HANDBOOK_SCENARIO_LENGTH = 40;

export type HandbookScenario = {
  id: string;
  title: string;
  question: string;
  sourceExcerpt: string;
  expectedPoints: string[];
};

export type HandbookScenarioExtractionResult =
  { ok: true; scenarios: HandbookScenario[] } | { ok: false; reason: string };

export const answerEvaluationSchema = z.object({
  score: z.number().min(0).max(100),
  status: z.enum(["مطابق للدليل", "مطابق جزئياً", "غير مطابق / مخالف للدليل"]),
  correct_points: z.array(z.string()),
  missing_or_conflicting: z.array(z.string()),
  corrective_guidance: z.string(),
});

export type AnswerEvaluationResult = z.infer<typeof answerEvaluationSchema>;

function splitHandbookClauses(handbook: string): string[] {
  return handbook
    .split(/\r?\n/)
    .map((line) => line.replace(/^[\s\-•*]+/, "").trim())
    .filter((line) => line.length >= 12 && !line.endsWith(":"));
}

function splitRulePoints(clause: string): string[] {
  const afterColon = clause.includes(":") ? clause.slice(clause.indexOf(":") + 1).trim() : clause;
  return afterColon
    .split(/[،,؛;]/)
    .map((part) => part.trim())
    .filter((part) => part.length >= 4);
}

export function extractHandbookScenarios(handbook: string): HandbookScenarioExtractionResult {
  const trimmed = handbook.trim();
  if (!trimmed) {
    return {
      ok: false,
      reason:
        "مقتطف دليل العمل الداخلي فارغ. أضف سياسات أو خطوات عمل واضحة في حقل دليل العمل لتوليد موقف تدريبي مستند إليه.",
    };
  }

  if (trimmed.length < MIN_HANDBOOK_SCENARIO_LENGTH) {
    return {
      ok: false,
      reason:
        "مقتطف دليل العمل الداخلي قصير جداً (أقل من 40 حرفاً) ولا يكفي لاستخراج موقف تطبيقي دقيق. أضف تفاصيل وإجراءات أوضح.",
    };
  }

  const clauses = splitHandbookClauses(trimmed);
  if (clauses.length === 0) {
    return {
      ok: false,
      reason:
        "لم يتم العثور على بنود أو إجراءات واضحة داخل مقتطف دليل العمل الداخلي لبناء موقف تطبيقي.",
    };
  }

  const scenarios: HandbookScenario[] = [];

  for (let i = 0; i < clauses.length && scenarios.length < 4; i++) {
    const clause = clauses[i]!;
    const points = splitRulePoints(clause);
    const hasProhibition = /يُمنع|يمنع|لا يجوز|محظور|قبل إكمال|يشترط|إلزامي/.test(clause);
    const dayMatch = clause.match(/^(اليوم\s+[^\s:]+(?:\s+و[^\s:]+)?)\s*:/);

    if (hasProhibition) {
      scenarios.push({
        id: `scenario-${i + 1}`,
        title: "موقف التزام بسياسة داخلية",
        question: `بناءً على مقتطف دليل العمل المرفق: واجهت أثناء العمل حالة تتعلق بالبند التالي («${clause}»). ما التصرف الصحيح الذي يلزمك به دليل العمل؟`,
        sourceExcerpt: clause,
        expectedPoints: points.length > 0 ? points : [clause],
      });
    } else if (dayMatch) {
      const dayLabel = dayMatch[1]!;
      scenarios.push({
        id: `scenario-${i + 1}`,
        title: `سؤال تطبيقي حول ${dayLabel}`,
        question: `استناداً حصرياً إلى دليل العمل الداخلي المرفق: ما المهام والإجراءات المطلوب تنفيذها خلال ${dayLabel}؟`,
        sourceExcerpt: clause,
        expectedPoints: points.length > 0 ? points : [clause],
      });
    } else if (points.length >= 2 || clause.length >= 25) {
      scenarios.push({
        id: `scenario-${i + 1}`,
        title: `تطبيق إجراء من دليل العمل (${scenarios.length + 1})`,
        question: `استناداً إلى دليل العمل الداخلي المرفق: كيف تشرح وتطبّق الإجراء التالي أثناء مباشرة عملك: «${clause}»؟`,
        sourceExcerpt: clause,
        expectedPoints: points.length > 0 ? points : [clause],
      });
    }
  }

  if (scenarios.length === 0) {
    const fallbackClause = clauses[0]!;
    scenarios.push({
      id: "scenario-1",
      title: "سؤال تطبيقي من دليل العمل",
      question: `بناءً على مقتطف دليل العمل المرفق، كيف تطبّق القاعدة التالية عملياً: «${fallbackClause}»؟`,
      sourceExcerpt: fallbackClause,
      expectedPoints: splitRulePoints(fallbackClause),
    });
  }

  return { ok: true, scenarios };
}
