import { useEffect, useMemo, useState } from "react";
import { useServerFn } from "@tanstack/react-start";
import {
  AlertTriangle,
  BookOpenCheck,
  CheckCircle2,
  CircleAlert,
  Loader2,
  RefreshCw,
  Send,
  XCircle,
} from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { evaluateCandidateAnswer } from "@/lib/analyze.functions";
import { extractHandbookScenarios, type AnswerEvaluationResult } from "@/lib/answer-simulator";

type CandidateAnswerSimulatorProps = {
  handbook: string;
  candidateName?: string;
};

export function CandidateAnswerSimulator({
  handbook,
  candidateName,
}: CandidateAnswerSimulatorProps) {
  const runEvaluation = useServerFn(evaluateCandidateAnswer);

  const extraction = useMemo(() => extractHandbookScenarios(handbook), [handbook]);
  const scenarios = extraction.ok ? extraction.scenarios : [];

  const [selectedIndex, setSelectedIndex] = useState(0);
  const [answer, setAnswer] = useState("");
  const [loading, setLoading] = useState(false);
  const [validationError, setValidationError] = useState<string | null>(null);
  const [evalError, setEvalError] = useState<string | null>(null);
  const [evaluation, setEvaluation] = useState<AnswerEvaluationResult | null>(null);

  useEffect(() => {
    setSelectedIndex(0);
    setEvaluation(null);
    setEvalError(null);
    setValidationError(null);
  }, [handbook]);

  const activeScenario = scenarios[selectedIndex] ?? scenarios[0];

  const handleSelectScenario = (index: number) => {
    setSelectedIndex(index);
    setEvaluation(null);
    setEvalError(null);
    setValidationError(null);
  };

  const handleEvaluate = async () => {
    if (loading) return;
    if (!extraction.ok || !activeScenario) {
      setValidationError(
        extraction.ok ? "لا يوجد موقف تطبيقي مستخرج من دليل العمل." : extraction.reason,
      );
      return;
    }

    const trimmedAnswer = answer.trim();
    if (!trimmedAnswer) {
      setValidationError("يرجى كتابة إجابة المرشح أو الموظف الجديد قبل التقييم.");
      return;
    }

    setValidationError(null);
    setEvalError(null);
    setLoading(true);

    try {
      const response = await runEvaluation({
        data: {
          handbook,
          scenarioQuestion: activeScenario.question,
          sourceExcerpt: activeScenario.sourceExcerpt,
          candidateAnswer: trimmedAnswer,
        },
      });
      if (response.ok) {
        setEvaluation(response.evaluation);
      } else {
        setEvalError(response.error);
      }
    } catch {
      setEvalError("تعذّر الاتصال بخدمة التقييم. يرجى إعادة المحاولة.");
    } finally {
      setLoading(false);
    }
  };

  return (
    <section
      className="rounded-2xl border bg-card p-6 shadow-soft space-y-5"
      aria-labelledby="simulator-heading"
    >
      <div className="flex flex-wrap items-start justify-between gap-3 border-b pb-4">
        <div className="flex items-start gap-3">
          <span className="flex size-10 shrink-0 items-center justify-center rounded-xl bg-secondary text-secondary-foreground">
            <BookOpenCheck className="size-5 text-primary" />
          </span>
          <div>
            <h2 id="simulator-heading" className="font-display text-xl text-foreground">
              تقييم إجابة المرشح / محاكي تأهيل الموظف الجديد
            </h2>
            <p className="mt-1 text-xs text-muted-foreground">
              موقف تدريبي مستخرج حصرياً من «مقتطف دليل العمل الداخلي» لقياس التزام
              {candidateName?.trim()
                ? ` «${candidateName.trim()}»`
                : " المرشح أو الموظف الجديد"}{" "}
              بسياسات الشركة الفعلية.
            </p>
          </div>
        </div>
        <Badge variant="secondary">وضع الموظف الجديد / التدريب</Badge>
      </div>

      {!extraction.ok ? (
        <div
          role="alert"
          className="flex items-start gap-3 rounded-xl border border-accent bg-accent/15 p-4 text-sm text-accent-foreground"
        >
          <AlertTriangle className="mt-0.5 size-5 shrink-0" />
          <div className="space-y-1">
            <p className="font-semibold">مقتطف دليل العمل غير كافٍ لتوليد موقف تطبيقي</p>
            <p className="text-xs leading-5">{extraction.reason}</p>
          </div>
        </div>
      ) : (
        <div className="space-y-4">
          {scenarios.length > 1 && (
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div
                className="flex flex-wrap items-center gap-1.5"
                role="tablist"
                aria-label="المواقف المستخرجة من الدليل"
              >
                {scenarios.map((sc, index) => (
                  <Button
                    key={sc.id}
                    type="button"
                    size="sm"
                    variant={selectedIndex === index ? "default" : "outline"}
                    onClick={() => handleSelectScenario(index)}
                    className="text-xs whitespace-nowrap"
                  >
                    موقف {(index + 1).toLocaleString("ar")}
                  </Button>
                ))}
              </div>
              <Button
                type="button"
                variant="ghost"
                size="sm"
                onClick={() => handleSelectScenario((selectedIndex + 1) % scenarios.length)}
                className="text-xs"
              >
                <RefreshCw className="size-3.5" /> موقف آخر من الدليل
              </Button>
            </div>
          )}

          {activeScenario && (
            <div className="rounded-xl border bg-muted/40 p-4 space-y-2.5">
              <p className="text-xs font-semibold text-primary">{activeScenario.title}</p>
              <p className="text-sm font-medium leading-6 text-foreground">
                {activeScenario.question}
              </p>
              <div className="rounded-lg border bg-background px-3 py-2 text-xs text-muted-foreground">
                <span className="font-semibold text-foreground">النص المرجعي في الدليل: </span>
                {activeScenario.sourceExcerpt}
              </div>
            </div>
          )}

          <div className="space-y-2">
            <Label htmlFor="candidate-simulator-answer">إجابة المرشح أو الموظف الجديد</Label>
            <Textarea
              id="candidate-simulator-answer"
              rows={4}
              value={answer}
              onChange={(e) => {
                setAnswer(e.target.value);
                if (validationError) setValidationError(null);
              }}
              placeholder="اكتب إجابة المرشح حول كيفية التصرف أو تطبيق الإجراء المذكور في الدليل..."
              maxLength={4000}
              disabled={loading}
            />
          </div>

          {validationError && (
            <div
              role="alert"
              className="rounded-lg border border-destructive bg-destructive/10 p-3 text-sm font-medium text-destructive"
            >
              {validationError}
            </div>
          )}

          {loading && (
            <div
              role="status"
              aria-live="polite"
              className="flex items-center gap-2.5 rounded-xl border bg-muted/50 p-3 text-sm text-foreground"
            >
              <Loader2 className="size-4 animate-spin text-primary shrink-0" />
              <span>جاري مطابقة إجابة المرشح مع مقتطف دليل العمل الداخلي...</span>
            </div>
          )}

          {evalError && (
            <div
              role="alert"
              className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-destructive bg-destructive/10 p-3.5 text-sm text-destructive"
            >
              <span className="font-medium">{evalError}</span>
              <Button
                type="button"
                variant="destructive"
                size="sm"
                onClick={() => void handleEvaluate()}
                disabled={loading}
              >
                إعادة المحاولة
              </Button>
            </div>
          )}

          <div className="flex flex-wrap items-center justify-between gap-2">
            <p className="text-xs text-muted-foreground">
              يتم التقييم استناداً إلى نص الدليل المرفق فقط دون افتراض أي سياسات إضافية.
            </p>
            <Button
              type="button"
              onClick={() => void handleEvaluate()}
              disabled={loading}
              className="whitespace-nowrap"
            >
              {loading ? (
                <>
                  <Loader2 className="size-4 animate-spin" /> جاري التقييم...
                </>
              ) : (
                <>
                  <Send className="size-4" /> تقييم الإجابة
                </>
              )}
            </Button>
          </div>

          {evaluation && (
            <div
              className="rounded-xl border bg-background p-5 space-y-4"
              aria-live="polite"
              aria-label="نتيجة تقييم الإجابة"
            >
              <div className="flex flex-wrap items-center justify-between gap-3 border-b pb-3">
                <div className="flex items-center gap-2.5">
                  {evaluation.status === "مطابق للدليل" ? (
                    <CheckCircle2 className="size-5 text-success shrink-0" />
                  ) : evaluation.status === "مطابق جزئياً" ? (
                    <CircleAlert className="size-5 text-accent-foreground shrink-0" />
                  ) : (
                    <XCircle className="size-5 text-destructive shrink-0" />
                  )}
                  <span
                    className={`font-display text-base font-bold ${
                      evaluation.status === "مطابق للدليل"
                        ? "text-success"
                        : evaluation.status === "مطابق جزئياً"
                          ? "text-accent-foreground"
                          : "text-destructive"
                    }`}
                  >
                    {evaluation.status}
                  </span>
                </div>
                <span className="font-display text-xl font-bold tabular-nums text-foreground">
                  التطابق مع الدليل: {evaluation.score}%
                </span>
              </div>

              <div className="grid gap-4 md:grid-cols-2">
                <div className="rounded-xl border bg-card p-4 space-y-2">
                  <h3 className="font-display text-sm font-semibold text-success">
                    ما الذي أصاب فيه المرشح
                  </h3>
                  <ul className="space-y-1.5 text-sm leading-6">
                    {evaluation.correct_points.map((point, idx) => (
                      <li key={idx} className="flex items-start gap-2">
                        <CheckCircle2 className="mt-1 size-3.5 shrink-0 text-success" />
                        <span>{point}</span>
                      </li>
                    ))}
                  </ul>
                </div>

                <div className="rounded-xl border bg-card p-4 space-y-2">
                  <h3 className="font-display text-sm font-semibold text-destructive">
                    ما الذي ينقصه أو يخالف الدليل
                  </h3>
                  <ul className="space-y-1.5 text-sm leading-6">
                    {evaluation.missing_or_conflicting.map((point, idx) => (
                      <li key={idx} className="flex items-start gap-2">
                        <CircleAlert className="mt-1 size-3.5 shrink-0 text-destructive" />
                        <span>{point}</span>
                      </li>
                    ))}
                  </ul>
                </div>
              </div>

              <div className="rounded-xl border bg-muted/40 p-4 space-y-1">
                <h3 className="font-display text-sm font-semibold text-foreground">
                  توجيه تصحيحي مختصر
                </h3>
                <p className="text-sm leading-6 text-muted-foreground">
                  {evaluation.corrective_guidance}
                </p>
              </div>
            </div>
          )}
        </div>
      )}
    </section>
  );
}
