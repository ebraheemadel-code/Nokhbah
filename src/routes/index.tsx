import { createFileRoute, Link } from "@tanstack/react-router";
import { useServerFn } from "@tanstack/react-start";
import { Component, useEffect, useState, type ChangeEvent, type ReactNode } from "react";
import { nanoid } from "nanoid";
import {
  analyzeCvBatch,
  type AnalysisResult,
  type BatchCandidateResult,
  type PolicyComplianceItem,
} from "@/lib/analyze.functions";
import { extractCvText } from "@/lib/cv-file.functions";
import {
  CV_FILE_ACCEPT,
  getCvFileExtension,
  MAX_CV_FILE_BYTES,
  MAX_CV_TEXT_LENGTH,
  normalizeCvText,
  readFileAsBase64,
} from "@/lib/cv-file";
import {
  buildRecommendationSummary,
  copyTextSafely,
  formatCandidateReport,
  getAutoDecision,
  getHrDecisionLabel,
  HR_DECISION_OPTIONS,
  MIN_CV_LENGTH,
  MIN_REQUIREMENTS_LENGTH,
  validateScreeningInputs,
  type HrDecisionStatus,
  type ScreeningValidationResult,
} from "@/lib/cv-decision";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Label } from "@/components/ui/label";
import { Badge } from "@/components/ui/badge";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { OnboardingAssistant } from "@/components/onboarding-assistant";
import { JobTemplatesAdmin } from "@/components/job-templates-admin";
import { HiringPolicyPanel } from "@/components/hiring-policy-panel";
import { CandidateAnswerSimulator } from "@/components/candidate-answer-simulator";
import { PdfExportDialog } from "@/components/pdf-export-dialog";
import {
  DEFAULT_COMPANY_PROFILE,
  loadCompanyProfile,
  type CompanyProfile,
} from "@/lib/company-profile";
import {
  DEFAULT_HIRING_POLICY,
  isCustomHiringPolicyActive,
  loadHiringPolicy,
  type HiringPolicy,
} from "@/lib/hiring-policy";
import {
  DEFAULT_JOB_TEMPLATES,
  deleteJobTemplate,
  loadJobTemplates,
  resetJobTemplates,
  upsertJobTemplate,
  type JobTemplate,
  type JobTemplateInput,
} from "@/lib/job-templates";
import {
  AlertTriangle,
  BriefcaseBusiness,
  CheckCircle2,
  CircleAlert,
  Copy,
  FileDown,
  FileSearch,
  Loader2,
  Plus,
  RotateCcw,
  Save,
  ShieldCheck,
  Trash2,
  UserCheck,
  UserPlus,
  UserRoundCheck,
  XCircle,
} from "lucide-react";
import { toast } from "sonner";
import { saveCandidateAnalysis } from "@/lib/records.functions";
import { AccountControls } from "@/components/account-controls";

export const Route = createFileRoute("/")({
  head: () => ({
    meta: [
      { title: "نخبة — فرز السير الذاتية وتهيئة الموظفين" },
      {
        name: "description",
        content:
          "حلّل السير الذاتية وفق سياسة التوظيف للشركة واحفظ نتائج المرشحين، واسأل مساعد نخبة عن سياسات الشركة وخطوات تهيئة الموظفين الجدد.",
      },
      { property: "og:title", content: "نخبة — فرز السير وتهيئة الموظفين" },
      {
        property: "og:description",
        content: "تحليل السير وفق سياسة الشركة وحفظ النتائج ومساعد ذكي لتهيئة الموظفين.",
      },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: IndexWithBoundary,
});

type QueuedCandidate = {
  id: string;
  candidateName: string;
  cv: string;
};

type AcceptedCandidate = {
  candidateName: string;
  jobTitle: string;
  matchScore: number;
  onboarding: AnalysisResult["onboarding"];
};

class ScreeningErrorBoundary extends Component<
  { children: ReactNode },
  { hasError: boolean; errorMessage: string }
> {
  constructor(props: { children: ReactNode }) {
    super(props);
    this.state = { hasError: false, errorMessage: "" };
  }

  static getDerivedStateFromError(error: unknown) {
    return {
      hasError: true,
      errorMessage:
        error instanceof Error && error.message
          ? error.message
          : "حدث عطل غير متوقع أثناء عرض الواجهة.",
    };
  }

  override componentDidCatch(error: unknown) {
    console.error("ScreeningErrorBoundary caught error", error);
  }

  override render() {
    if (this.state.hasError) {
      return (
        <main className="min-h-screen bg-background px-5 py-16">
          <div className="mx-auto max-w-xl rounded-2xl border bg-card p-6 shadow-soft text-center space-y-4">
            <AlertTriangle className="mx-auto size-10 text-destructive" />
            <h1 className="font-display text-2xl text-foreground">تعذّر عرض جزء من الصفحة</h1>
            <p className="text-sm text-muted-foreground">{this.state.errorMessage}</p>
            <Button
              type="button"
              onClick={() => this.setState({ hasError: false, errorMessage: "" })}
            >
              <RotateCcw className="size-4" /> إعادة المحاولة
            </Button>
          </div>
        </main>
      );
    }
    return this.props.children;
  }
}

function IndexWithBoundary() {
  return (
    <ScreeningErrorBoundary>
      <Index />
    </ScreeningErrorBoundary>
  );
}

const SAMPLE = {
  candidateName: "عمر حسن",
  title: "محاسب مالي أول",
  requirements: `- بكالوريوس محاسبة أو مالية\n- خبرة لا تقل عن 5 سنوات في المحاسبة العامة والإقفال الشهري\n- إتقان برنامج SAP أو Oracle وExcel المتقدم\n- معرفة بمعايير IFRS وضريبة القيمة المضافة\n- شهادة SOCPA أو CMA ميزة إضافية\n- مهارات تواصل وإعداد تقارير للإدارة`,
  cv: `عمر حسن\nمحاسب | الرياض\n\nالخبرات:\n- محاسب عام، شركة الأفق التجارية (2019 - الآن): إعداد القيود اليومية، الإقفال الشهري، تسويات البنوك، إعداد إقرارات ضريبة القيمة المضافة.\n- محاسب مبتدئ، مكتب الدقة للمراجعة (2017 - 2019): المساعدة في أعمال المراجعة الخارجية للعملاء.\n\nالتعليم:\n- بكالوريوس محاسبة، جامعة الملك سعود، 2017\n\nالمهارات:\n- Oracle Financials، Excel متقدم (Pivot, Power Query)\n- معرفة جيدة بمعايير IFRS\n- اللغة الإنجليزية: جيد جداً`,
  handbook: `أسبوع التهيئة للموظفين الجدد:\n- اليوم الأول: استلام البطاقة والجهاز من الموارد البشرية، جلسة تعريفية بقيم الشركة، لقاء المدير المباشر.\n- اليوم الثاني: تفعيل حسابات الأنظمة (Oracle، البريد، بوابة الموظف)، قراءة سياسة الصلاحيات المالية.\n- اليوم الثالث والرابع: مرافقة زميل في دورة الإقفال الشهري، التعرف على دليل الحسابات.\n- اليوم الخامس: اجتماع مراجعة مع المدير لتحديد أهداف أول 90 يوماً.\n- يُمنع اعتماد أي قيد مالي قبل إكمال تدريب الصلاحيات.`,
};

const SAMPLE_BATCH_CANDIDATES: QueuedCandidate[] = [
  {
    id: "sample-1",
    candidateName: "عمر حسن",
    cv: SAMPLE.cv,
  },
  {
    id: "sample-2",
    candidateName: "سارة المنصور",
    cv: `سارة المنصور\nأخصائية محاسبة | جدة\n\nالخبرات:\n- محاسبة مالية، مؤسسة النماء للتجارة (2022 - الآن): إدخال الفواتير، متابعة الموردين، إعداد تقارير المصروفات.\n\nالتعليم:\n- بكالوريوس إدارة أعمال، 2021\n\nالمهارات:\n- Excel، برامج محاسبية محلية\n- اللغة العربية: اللغة الأم\n- اللغة الإنجليزية: مبتدئ`,
  },
  {
    id: "sample-3",
    candidateName: "خالد العتيبي",
    cv: `خالد العتيبي\nمحاسب إداري | الدمام\n\nالخبرات:\n- محاسب تكاليف، شركة المدار الصناعية (2020 - الآن): إعداد قيود الإقفال الشهري، مطابقة الحسابات البنكية، تقارير ضريبة القيمة المضافة.\n\nالتعليم:\n- بكالوريوس مالية، 2019\n- شهادة CMA (الجزء الأول)\n\nالمهارات:\n- SAP، Excel المتقدم، معايير IFRS\n- اللغة الإنجليزية: جيد`,
  },
];

function inferCandidateName(cvText: string, fallbackIndex: number): string {
  const firstLine = cvText
    .split(/\r?\n/)
    .map((line) => line.trim())
    .find((line) => line.length >= 2 && line.length <= 60);
  return firstLine || `مرشح ${fallbackIndex}`;
}

function Index() {
  const [activeModule, setActiveModule] = useState<"cv" | "onboarding" | "jobs">("cv");
  const analyzeBatch = useServerFn(analyzeCvBatch);
  const extractText = useServerFn(extractCvText);
  const saveAnalysis = useServerFn(saveCandidateAnalysis);

  const [templates, setTemplates] = useState<JobTemplate[]>(DEFAULT_JOB_TEMPLATES);
  const [selectedTemplateId, setSelectedTemplateId] = useState<string | null>(
    DEFAULT_JOB_TEMPLATES[0]?.id ?? null,
  );
  const [hiringPolicy, setHiringPolicy] = useState<HiringPolicy>(DEFAULT_HIRING_POLICY);

  const [f, setF] = useState(() => {
    const initial = DEFAULT_JOB_TEMPLATES[0];
    return {
      candidateName: "",
      title: initial?.title ?? "محاسب مالي أول",
      requirements: initial?.requirements ?? "",
      cv: "",
      handbook: initial?.handbook ?? "",
    };
  });

  const [candidateQueue, setCandidateQueue] = useState<QueuedCandidate[]>([]);
  const [validationError, setValidationError] = useState<Extract<
    ScreeningValidationResult,
    { ok: false }
  > | null>(null);
  const [loading, setLoading] = useState(false);
  const [extracting, setExtracting] = useState(false);
  const [fileError, setFileError] = useState<string | null>(null);
  const [fileNotice, setFileNotice] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [results, setResults] = useState<BatchCandidateResult[]>([]);
  const [hrDecisions, setHrDecisions] = useState<Record<string, HrDecisionStatus>>({});
  const [hrNotes, setHrNotes] = useState<Record<string, string>>({});
  const [hrFilter, setHrFilter] = useState<"all" | HrDecisionStatus>("all");
  const [companyProfile, setCompanyProfile] = useState<CompanyProfile>(DEFAULT_COMPANY_PROFILE);
  const [pdfDialogOpen, setPdfDialogOpen] = useState(false);
  const [pdfTargetCandidateId, setPdfTargetCandidateId] = useState<string | null>(null);
  const [savingMap, setSavingMap] = useState<Record<string, boolean>>({});
  const [savedMap, setSavedMap] = useState<Record<string, string>>({});
  const [saveErrorMap, setSaveErrorMap] = useState<Record<string, string>>({});
  const [acceptedCandidate, setAcceptedCandidate] = useState<AcceptedCandidate | null>(null);

  useEffect(() => {
    try {
      const storedTemplates = loadJobTemplates();
      setTemplates(storedTemplates);
      if (storedTemplates.length > 0 && storedTemplates[0]) {
        setSelectedTemplateId(storedTemplates[0].id);
        setF((prev) =>
          prev.requirements.trim()
            ? prev
            : {
                ...prev,
                title: storedTemplates[0]!.title,
                requirements: storedTemplates[0]!.requirements,
                handbook: storedTemplates[0]!.handbook,
              },
        );
      }
      setHiringPolicy(loadHiringPolicy());
      setCompanyProfile(loadCompanyProfile());
    } catch {
      // Safe fallback to defaults if browser storage is restricted
    }
  }, []);

  const applyTemplate = (template: JobTemplate) => {
    setSelectedTemplateId(template.id);
    setF((prev) => ({
      ...prev,
      title: template.title,
      requirements: template.requirements,
      handbook: template.handbook || prev.handbook,
    }));
    setValidationError(null);
  };

  const handleTemplateSelect = (value: string) => {
    if (value === "__custom__") {
      setSelectedTemplateId(null);
      return;
    }
    const found = templates.find((item) => item.id === value);
    if (found) {
      applyTemplate(found);
    }
  };

  const handleSaveTemplate = (input: JobTemplateInput, editingId?: string): JobTemplate => {
    const { templates: next, saved } = upsertJobTemplate(templates, input, editingId);
    setTemplates(next);
    if (selectedTemplateId === saved.id) {
      setF((prev) => ({
        ...prev,
        title: saved.title,
        requirements: saved.requirements,
        handbook: saved.handbook || prev.handbook,
      }));
    }
    return saved;
  };

  const handleDeleteTemplate = (id: string) => {
    const next = deleteJobTemplate(templates, id);
    setTemplates(next);
    if (selectedTemplateId === id) {
      setSelectedTemplateId(null);
    }
  };

  const handleResetTemplates = () => {
    const next = resetJobTemplates();
    setTemplates(next);
    if (next[0]) {
      applyTemplate(next[0]);
    }
  };

  const set = (k: keyof typeof f) => (e: ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) => {
    if (k === "title" || k === "requirements") {
      setSelectedTemplateId(null);
    }
    setF({ ...f, [k]: e.target.value });
    if (validationError) setValidationError(null);
  };

  const addCurrentCandidateToQueue = () => {
    const cvText = f.cv.trim();
    if (!cvText) {
      setFileError("أدخل نص السيرة الذاتية أو ارفع ملفاً قبل الإضافة للقائمة.");
      return;
    }
    if (cvText.length < MIN_CV_LENGTH) {
      setFileError(
        `نص السيرة الذاتية قصير جداً (${cvText.length.toLocaleString("ar")} حرف)؛ الحد الأدنى ${MIN_CV_LENGTH.toLocaleString("ar")} حرفاً قبل الإضافة لقائمة الفرز.`,
      );
      return;
    }
    const name = f.candidateName.trim() || inferCandidateName(cvText, candidateQueue.length + 1);
    setCandidateQueue((prev) => [...prev, { id: nanoid(8), candidateName: name, cv: cvText }]);
    setF((prev) => ({ ...prev, candidateName: "", cv: "" }));
    setFileError(null);
    setValidationError(null);
    setFileNotice(`تمت إضافة «${name}» إلى قائمة الفرز.`);
  };

  const removeQueuedCandidate = (id: string) => {
    setCandidateQueue((prev) => prev.filter((item) => item.id !== id));
  };

  const onFile = async (e: ChangeEvent<HTMLInputElement>) => {
    const input = e.currentTarget;
    const files = Array.from(input.files ?? []);
    input.value = "";
    if (files.length === 0) return;

    setFileError(null);
    setFileNotice(null);
    setExtracting(true);

    try {
      const extractedItems: QueuedCandidate[] = [];

      for (const file of files) {
        const extension = getCvFileExtension(file.name);
        if (!extension) {
          setFileError("صيغة غير مدعومة. اختر ملف PDF أو Word بصيغة DOCX أو ملفاً نصياً.");
          return;
        }
        if (file.size === 0) {
          setFileError(`الملف «${file.name}» فارغ.`);
          return;
        }
        if (file.size > MAX_CV_FILE_BYTES) {
          setFileError(`حجم الملف «${file.name}» يتجاوز 8 ميجابايت.`);
          return;
        }

        let text = "";
        if (extension === "txt" || extension === "md") {
          text = normalizeCvText(await file.text());
        } else if (extension === "docx") {
          const { extractDocxText } = await import("@/lib/docx-text");
          text = await extractDocxText(file);
        } else {
          const base64 = await readFileAsBase64(file);
          const response = await extractText({ data: { fileName: file.name, base64 } });
          if (!response.ok) {
            setFileError(response.error);
            return;
          }
          text = response.text;
        }

        if (!text) {
          setFileError(`لم نعثر على نص داخل «${file.name}». الصق نص السيرة في الحقل بدلاً منه.`);
          return;
        }
        if (text.length < MIN_CV_LENGTH) {
          setFileError(
            `النص المستخرج من «${file.name}» قصير جداً (${text.length.toLocaleString("ar")} حرف)؛ الحد الأدنى ${MIN_CV_LENGTH.toLocaleString("ar")} حرفاً.`,
          );
          return;
        }
        if (text.length > MAX_CV_TEXT_LENGTH) {
          setFileError(`نص «${file.name}» أطول من 20,000 حرف. اختصره ثم أعد المحاولة.`);
          return;
        }

        const baseName = file.name.replace(/\.[^.]+$/, "").trim();
        extractedItems.push({
          id: nanoid(8),
          candidateName: baseName || inferCandidateName(text, candidateQueue.length + 1),
          cv: text,
        });
      }

      if (files.length === 1 && candidateQueue.length === 0 && extractedItems[0]) {
        const single = extractedItems[0];
        setF((previous) => ({
          ...previous,
          cv: single.cv,
          candidateName: previous.candidateName.trim() || single.candidateName,
        }));
        setValidationError(null);
        setFileNotice(
          `تم استخراج النص من «${files[0]!.name}». يمكنك مراجعته أو بدء التحليل مباشرة.`,
        );
      } else {
        setCandidateQueue((prev) => [...prev, ...extractedItems]);
        setValidationError(null);
        setFileNotice(
          `تمت إضافة ${extractedItems.length.toLocaleString("ar")} سيرة ذاتية إلى قائمة الفرز.`,
        );
      }
    } catch {
      setFileError("تعذّرت قراءة الملف. تأكد أنه صالح ثم أعد المحاولة.");
    } finally {
      setExtracting(false);
    }
  };

  const run = async () => {
    if (extracting || loading) return;

    const candidatesToEvaluate: QueuedCandidate[] = [...candidateQueue];
    if (f.cv.trim()) {
      candidatesToEvaluate.push({
        id: "active-cv",
        candidateName:
          f.candidateName.trim() || inferCandidateName(f.cv, candidatesToEvaluate.length + 1),
        cv: f.cv.trim(),
      });
    }

    const validation = validateScreeningInputs({
      title: f.title,
      requirements: f.requirements,
      candidates: candidatesToEvaluate,
      activeCvDraft: f.cv,
    });

    if (!validation.ok) {
      setValidationError(validation);
      setError(null);
      return;
    }

    setValidationError(null);
    setError(null);
    setLoading(true);
    setResults([]);
    setHrDecisions({});
    setHrNotes({});
    setHrFilter("all");
    setSavedMap({});
    setSaveErrorMap({});

    try {
      const response = await analyzeBatch({
        data: {
          title: f.title.trim(),
          requirements: f.requirements.trim(),
          handbook: f.handbook.trim(),
          hiringPolicy,
          candidates: candidatesToEvaluate,
        },
      });
      if (response && response.ok) {
        setResults(response.results);
      } else {
        setError(response?.error ?? "تعذّر إكمال التحليل حالياً. يمكنك إعادة المحاولة.");
      }
    } catch {
      setError("تعذّر الاتصال بخدمة التحليل أو حدث خطأ غير متوقع. يرجى إعادة المحاولة.");
    } finally {
      setLoading(false);
    }
  };

  const openPdfExport = (candidateId: string | null = null) => {
    setPdfTargetCandidateId(candidateId);
    setPdfDialogOpen(true);
  };

  const screenAnotherCandidate = () => {
    setF((prev) => ({
      ...prev,
      candidateName: "",
      cv: "",
    }));
    setCandidateQueue([]);
    setResults([]);
    setHrDecisions({});
    setHrNotes({});
    setHrFilter("all");
    setSavedMap({});
    setSaveErrorMap({});
    setError(null);
    setFileError(null);
    setFileNotice(null);
    setValidationError(null);
    toast.success("تم تفريغ السيرة الذاتية والنتائج مع الإبقاء على الوظيفة والدليل");
  };

  const fillSingleSample = () => {
    setF({ ...SAMPLE });
    setCandidateQueue([]);
    setSelectedTemplateId(null);
    setValidationError(null);
    setError(null);
    setFileError(null);
    setFileNotice("تمت تعبئة بيانات تجريبية كاملة وجاهزة للتحليل مباشرة.");
  };

  const fillBatchSample = () => {
    setF({ ...SAMPLE, candidateName: "", cv: "" });
    setCandidateQueue(SAMPLE_BATCH_CANDIDATES);
    setSelectedTemplateId(null);
    setValidationError(null);
    setError(null);
    setFileError(null);
    setFileNotice("تمت تعبئة الوظيفة و3 سير ذاتية تجريبية جاهزة للفرز والترتيب.");
  };

  const handleCopyReport = async (item: BatchCandidateResult) => {
    try {
      const report = formatCandidateReport({
        candidateName: item.candidateName,
        jobTitle: f.title.trim() || "الوظيفة المحددة",
        result: item.result,
        ...(hrDecisions[item.id] ? { hrDecision: hrDecisions[item.id]! } : {}),
      });
      const copied = await copyTextSafely(report);
      if (copied) {
        toast.success("تم نسخ التقرير");
      } else {
        toast.error("تعذّر النسخ التلقائي إلى الحافظة. جرّب تحديد النص ونسخه يدوياً.");
      }
    } catch {
      toast.error("حدث خطأ أثناء تحضير التقرير للنسخ.");
    }
  };

  const handleSetHrDecision = (
    candidateId: string,
    candidateName: string,
    status: HrDecisionStatus,
  ) => {
    setHrDecisions((prev) => ({
      ...prev,
      [candidateId]: status,
    }));
    toast.success(`تم تسجيل قرار «${getHrDecisionLabel(status)}» للمرشح ${candidateName}`);
  };

  const saveRecord = async (item: BatchCandidateResult) => {
    const candidateName = item.candidateName.trim();
    if (!candidateName) {
      setSaveErrorMap((prev) => ({
        ...prev,
        [item.id]: "أدخل اسم المرشح في بيانات التحليل قبل الحفظ.",
      }));
      return;
    }
    setSavingMap((prev) => ({ ...prev, [item.id]: true }));
    setSaveErrorMap((prev) => {
      const next = { ...prev };
      delete next[item.id];
      return next;
    });
    try {
      const saved = await saveAnalysis({
        data: {
          candidateName,
          title: f.title,
          requirements: f.requirements,
          cv: item.cv,
          handbook: f.handbook,
          result: item.result,
        },
      });
      setSavedMap((prev) => ({ ...prev, [item.id]: saved.candidateId }));
      toast.success(`تم حفظ سجل «${candidateName}» وخطة تهيئته`);
    } catch {
      setSaveErrorMap((prev) => ({
        ...prev,
        [item.id]:
          "تعذّر الحفظ في الحساب. سجّل الدخول أولاً، أو استخدم زر نسخ التقرير دون تسجيل دخول.",
      }));
    } finally {
      setSavingMap((prev) => ({ ...prev, [item.id]: false }));
    }
  };

  const acceptCandidateForOnboarding = (item: BatchCandidateResult) => {
    setAcceptedCandidate({
      candidateName: item.candidateName,
      jobTitle: f.title,
      matchScore: item.result.match_score,
      onboarding: item.result.onboarding,
    });
    setActiveModule("onboarding");
    toast.success(`تم قبول «${item.candidateName}» والانتقال إلى خطة التهيئة`);
  };

  const policyActive = isCustomHiringPolicyActive(hiringPolicy);
  const totalCandidatesToAnalyze = candidateQueue.length + (f.cv.trim() ? 1 : 0);
  const filteredResults =
    hrFilter === "all" ? results : results.filter((item) => hrDecisions[item.id] === hrFilter);

  const primaryCandidateName = results[0]?.candidateName || f.candidateName;

  return (
    <main className="min-h-screen pb-16">
      <header className="bg-hero text-primary-foreground">
        <div className="mx-auto max-w-5xl px-5 py-10">
          <div className="flex flex-wrap items-start justify-between gap-4">
            <div>
              <h1 className="font-display text-4xl font-bold">نخبة</h1>
              <p className="mt-2 opacity-90">
                فرز السير الذاتية وتأهيل الموظفين الجدد بالذكاء الاصطناعي
              </p>
            </div>
            <AccountControls />
          </div>
          <nav className="mt-7 flex flex-wrap gap-2" aria-label="أقسام نخبة">
            <Button
              type="button"
              variant="ghost"
              className={
                activeModule === "cv"
                  ? "bg-background text-foreground shadow-soft hover:bg-background"
                  : "text-primary-foreground/85 hover:bg-primary-foreground/10 hover:text-primary-foreground"
              }
              aria-pressed={activeModule === "cv"}
              onClick={() => setActiveModule("cv")}
            >
              <FileSearch /> فرز السير الذاتية
            </Button>
            <Button
              type="button"
              variant="ghost"
              className={
                activeModule === "onboarding"
                  ? "bg-background text-foreground shadow-soft hover:bg-background"
                  : "text-primary-foreground/85 hover:bg-primary-foreground/10 hover:text-primary-foreground"
              }
              aria-pressed={activeModule === "onboarding"}
              onClick={() => setActiveModule("onboarding")}
            >
              <UserRoundCheck /> تهيئة الموظفين الجدد
            </Button>
            <Button
              type="button"
              variant="ghost"
              className={
                activeModule === "jobs"
                  ? "bg-background text-foreground shadow-soft hover:bg-background"
                  : "text-primary-foreground/85 hover:bg-primary-foreground/10 hover:text-primary-foreground"
              }
              aria-pressed={activeModule === "jobs"}
              onClick={() => setActiveModule("jobs")}
            >
              <BriefcaseBusiness /> إدارة الوظائف
            </Button>
          </nav>
        </div>
      </header>

      <div className="mx-auto max-w-5xl space-y-8 px-5 -mt-6" hidden={activeModule !== "cv"}>
        <section className="rounded-2xl border bg-card p-6 shadow-soft space-y-5">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <h2 className="font-display text-xl">بيانات التحليل</h2>
            <div className="flex flex-wrap items-center gap-2">
              <Button
                type="button"
                variant="ghost"
                size="sm"
                onClick={() => setActiveModule("jobs")}
              >
                <BriefcaseBusiness /> إدارة الوظائف
              </Button>
              {(f.cv.trim() || candidateQueue.length > 0 || results.length > 0) && (
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  onClick={screenAnotherCandidate}
                  disabled={loading}
                >
                  <UserPlus className="size-3.5" /> فحص مرشح آخر لنفس الوظيفة
                </Button>
              )}
              <Button type="button" variant="outline" size="sm" onClick={fillSingleSample}>
                تعبئة بيانات تجريبية
              </Button>
              <Button type="button" variant="secondary" size="sm" onClick={fillBatchSample}>
                تعبئة 3 مرشحين للمقارنة
              </Button>
            </div>
          </div>

          <div className="rounded-xl bg-muted/60 p-4 space-y-2.5">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <Label htmlFor="predefined-job-select" className="text-sm font-medium">
                اختيار مسمى وظيفي معرّف مسبقاً
              </Label>
              <button
                type="button"
                onClick={() => setActiveModule("jobs")}
                className="text-xs font-medium text-primary hover:underline"
              >
                + تعريف أو تعديل الوظائف
              </button>
            </div>
            <Select value={selectedTemplateId ?? "__custom__"} onValueChange={handleTemplateSelect}>
              <SelectTrigger id="predefined-job-select" className="bg-background">
                <SelectValue placeholder="اختر وظيفة جاهزة لتعبئة المسمى والمتطلبات تلقائياً" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="__custom__">إدخال يدوي مخصص</SelectItem>
                {templates.map((template) => (
                  <SelectItem key={template.id} value={template.id}>
                    {template.department
                      ? `${template.title} — ${template.department}`
                      : template.title}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
            {selectedTemplateId && (
              <p className="text-xs text-muted-foreground">
                تمت تعبئة المسمى الوظيفي والمتطلبات تلقائياً من الوظيفة المعرّفة؛ ارفع السيرة الذاتية
                وابدأ التحليل مباشرة دون إدخال يدوي.
              </p>
            )}
          </div>

          <HiringPolicyPanel policy={hiringPolicy} onChange={setHiringPolicy} />

          <div className="grid gap-5 md:grid-cols-2">
            <div className="space-y-2">
              <Label htmlFor="t">المسمى الوظيفي</Label>
              <Input
                id="t"
                value={f.title}
                onChange={set("title")}
                placeholder="محاسب مالي أول"
                aria-invalid={Boolean(validationError?.fieldErrors.title)}
              />
              {validationError?.fieldErrors.title && (
                <p className="text-xs font-medium text-destructive">
                  {validationError.fieldErrors.title}
                </p>
              )}
            </div>
            <div className="space-y-2">
              <Label htmlFor="candidate-name">
                اسم المرشح <span className="text-xs text-muted-foreground">(مطلوب للحفظ)</span>
              </Label>
              <Input
                id="candidate-name"
                value={f.candidateName}
                onChange={set("candidateName")}
                placeholder="عمر حسن"
                maxLength={200}
              />
            </div>
          </div>
          <div className="grid gap-5 md:grid-cols-2">
            <div className="space-y-2">
              <Label htmlFor="r">متطلبات الوظيفة (الوصف الوظيفي)</Label>
              <Textarea
                id="r"
                rows={8}
                value={f.requirements}
                onChange={set("requirements")}
                aria-invalid={Boolean(validationError?.fieldErrors.requirements)}
                placeholder="اكتب متطلبات الوظيفة والمهام الأساسية بحد أدنى 30 حرفاً..."
              />
              <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-muted-foreground tabular-nums">
                <span>
                  {f.requirements.trim().length.toLocaleString("ar")} حرف (الحد الأدنى{" "}
                  {MIN_REQUIREMENTS_LENGTH.toLocaleString("ar")} حرفاً)
                </span>
                {f.requirements.trim().length > 0 &&
                  f.requirements.trim().length < MIN_REQUIREMENTS_LENGTH && (
                    <span className="text-destructive">النص أقل من 30 حرفاً</span>
                  )}
              </div>
              {validationError?.fieldErrors.requirements && (
                <p className="text-xs font-medium text-destructive">
                  {validationError.fieldErrors.requirements}
                </p>
              )}
            </div>
            <div className="space-y-2">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <Label htmlFor="c">السيرة الذاتية</Label>
                <div className="flex flex-wrap items-center gap-2">
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    onClick={addCurrentCandidateToQueue}
                    disabled={!f.cv.trim() || extracting}
                  >
                    <Plus className="size-3.5" /> إضافة لقائمة الفرز
                  </Button>
                  <label className="inline-flex min-h-8 cursor-pointer items-center justify-center rounded-md border border-input bg-background px-3 text-xs font-medium text-foreground shadow-xs transition-colors hover:bg-accent hover:text-accent-foreground">
                    {extracting ? "جارٍ استخراج النص..." : "رفع PDF أو Word"}
                    <input
                      type="file"
                      accept={CV_FILE_ACCEPT}
                      multiple
                      className="sr-only"
                      onChange={onFile}
                      disabled={extracting}
                      aria-label="رفع ملفات السير الذاتية PDF أو Word أو نصية"
                    />
                  </label>
                </div>
              </div>
              <Textarea
                id="c"
                rows={8}
                value={f.cv}
                onChange={set("cv")}
                placeholder="الصق نص السيرة هنا (30 حرفاً فأكثر) أو ارفع ملفاً واحداً أو عدة ملفات PDF / DOCX"
                aria-describedby="cv-file-help"
                aria-invalid={Boolean(validationError?.fieldErrors.cv)}
              />
              <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-muted-foreground tabular-nums">
                <span>
                  {f.cv.trim().length.toLocaleString("ar")} حرف (الحد الأدنى{" "}
                  {MIN_CV_LENGTH.toLocaleString("ar")} حرفاً)
                </span>
                {f.cv.trim().length > 0 && f.cv.trim().length < MIN_CV_LENGTH && (
                  <span className="text-destructive">النص أقل من 30 حرفاً</span>
                )}
              </div>
              {validationError?.fieldErrors.cv && (
                <p className="text-xs font-medium text-destructive">
                  {validationError.fieldErrors.cv}
                </p>
              )}
              <p id="cv-file-help" className="text-xs leading-5 text-muted-foreground">
                الصيغ المدعومة: PDF وWord (‎.docx‎) والنص (‎.txt‎ و‎.md‎)، بحد أقصى 8 ميجابايت
                للملف. يمكنك رفع عدة ملفات أو إضافتها للقائمة للمقارنة والترتيب.
              </p>
              {fileError && (
                <div
                  role="alert"
                  className="rounded-lg border border-destructive bg-destructive/10 p-3 text-sm font-medium text-destructive"
                >
                  {fileError}
                </div>
              )}
              {fileNotice && (
                <p
                  role="status"
                  className="rounded-lg bg-secondary p-3 text-sm text-secondary-foreground"
                >
                  {fileNotice}
                </p>
              )}
            </div>
          </div>

          {candidateQueue.length > 0 && (
            <div className="rounded-xl border bg-muted/35 p-4 space-y-2.5">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <h3 className="font-display text-sm font-semibold">
                  قائمة المرشحين الجاهزين للفرز ({candidateQueue.length.toLocaleString("ar")})
                </h3>
                <Button
                  type="button"
                  variant="ghost"
                  size="sm"
                  onClick={() => setCandidateQueue([])}
                  className="text-xs text-muted-foreground hover:text-destructive"
                >
                  تفريغ القائمة
                </Button>
              </div>
              <ul className="divide-y rounded-lg border bg-card">
                {candidateQueue.map((item, idx) => (
                  <li
                    key={item.id}
                    className="flex flex-wrap items-center justify-between gap-2 px-3 py-2 text-sm"
                  >
                    <div className="min-w-0 flex items-center gap-2">
                      <span className="text-xs font-bold text-muted-foreground tabular-nums">
                        {(idx + 1).toLocaleString("ar")}.
                      </span>
                      <span className="font-medium truncate">{item.candidateName}</span>
                      <span className="text-xs text-muted-foreground tabular-nums">
                        · {item.cv.length.toLocaleString("ar")} حرف
                      </span>
                    </div>
                    <Button
                      type="button"
                      variant="ghost"
                      size="icon"
                      onClick={() => removeQueuedCandidate(item.id)}
                      aria-label={`إزالة ${item.candidateName}`}
                      className="size-8 text-muted-foreground hover:text-destructive"
                    >
                      <Trash2 className="size-4" />
                    </Button>
                  </li>
                ))}
              </ul>
            </div>
          )}

          <div className="space-y-2">
            <Label htmlFor="h">مقتطف دليل العمل الداخلي</Label>
            <Textarea
              id="h"
              rows={4}
              value={f.handbook}
              onChange={set("handbook")}
              placeholder="ألصق بنود دليل العمل وسياسات التهيئة للأسبوع الأول؛ سيعتمد التحليل ومحاكي التدريب عليها حصرياً..."
            />
          </div>

          {validationError && (
            <div
              role="alert"
              className="flex items-start gap-2.5 rounded-lg border border-destructive bg-destructive/10 p-3.5 text-sm font-medium text-destructive"
            >
              <AlertTriangle className="mt-0.5 size-4 shrink-0" />
              <span>{validationError.message}</span>
            </div>
          )}

          {loading && (
            <div
              role="status"
              aria-live="polite"
              className="flex items-center gap-3 rounded-xl border bg-muted/50 p-4 text-sm font-medium text-foreground"
            >
              <Loader2 className="size-5 animate-spin text-primary shrink-0" />
              <span>
                جاري التحقق من المدخلات وتحليل التطابق وبناء خطة التهيئة وفق النصوص المرفقة...
              </span>
            </div>
          )}

          <Button size="lg" className="w-full" disabled={loading || extracting} onClick={run}>
            {extracting ? (
              <>
                <Loader2 className="size-4 animate-spin" /> جارٍ استخراج نص السيرة...
              </>
            ) : loading ? (
              <>
                <Loader2 className="size-4 animate-spin" /> جاري التحقق والتحليل وبناء خطة
                التهيئة...
              </>
            ) : totalCandidatesToAnalyze > 1 ? (
              `تحليل وترتيب ${totalCandidatesToAnalyze.toLocaleString("ar")} مرشحين${policyActive ? " وفق سياسة الشركة" : ""}`
            ) : (
              `تحليل السيرة وتوليد خطة التهيئة${policyActive ? " وفق سياسة الشركة" : ""}`
            )}
          </Button>
        </section>

        {error && (
          <div
            role="alert"
            className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-destructive bg-destructive/10 p-4 text-destructive"
          >
            <div className="flex items-center gap-2.5">
              <AlertTriangle className="size-5 shrink-0" />
              <span className="font-medium">{error}</span>
            </div>
            <Button variant="destructive" onClick={run} disabled={loading}>
              <RotateCcw className="size-4" /> إعادة المحاولة
            </Button>
          </div>
        )}

        {results.length > 0 && (
          <section className="space-y-6" aria-label="نتائج الفرز والترتيب">
            <div className="rounded-2xl border bg-card p-5 shadow-soft space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div>
                  <h2 className="font-display text-xl">جدول المقارنة والترتيب</h2>
                  <p className="mt-1 text-xs text-muted-foreground">
                    مرتب تلقائياً من أعلى نسبة تطابق إلى أدنى نسبة
                    {policyActive ? " مع إبراز مدى الالتزام بسياسة التوظيف الخاصة بالشركة" : ""}
                  </p>
                </div>
                <div className="flex flex-wrap items-center gap-2">
                  <Badge variant={policyActive ? "default" : "secondary"}>
                    {policyActive ? "تقييم مقيّد بسياسة الشركة" : "تقييم وفق الوصف الوظيفي"}
                  </Badge>
                  <Button type="button" size="sm" onClick={() => openPdfExport(null)}>
                    <FileDown className="size-3.5" /> تصدير التقرير النهائي PDF
                  </Button>
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    onClick={screenAnotherCandidate}
                  >
                    <UserPlus className="size-3.5" /> فحص مرشح آخر لنفس الوظيفة
                  </Button>
                </div>
              </div>

              {results.length > 1 && (
                <div
                  className="flex flex-wrap items-center gap-1.5 rounded-xl bg-muted/60 p-1.5"
                  role="group"
                  aria-label="تصفية المرشحين حسب قرار مسؤول التوظيف"
                >
                  <button
                    type="button"
                    onClick={() => setHrFilter("all")}
                    className={`rounded-lg px-3 py-1.5 text-xs font-medium transition-colors whitespace-nowrap ${
                      hrFilter === "all"
                        ? "bg-background text-foreground shadow-xs"
                        : "text-muted-foreground hover:text-foreground"
                    }`}
                  >
                    الكل ({results.length.toLocaleString("ar")})
                  </button>
                  {HR_DECISION_OPTIONS.map((opt) => {
                    const count = results.filter((r) => hrDecisions[r.id] === opt.value).length;
                    return (
                      <button
                        key={opt.value}
                        type="button"
                        onClick={() => setHrFilter(opt.value)}
                        className={`rounded-lg px-3 py-1.5 text-xs font-medium transition-colors whitespace-nowrap ${
                          hrFilter === opt.value
                            ? "bg-background text-foreground shadow-xs"
                            : "text-muted-foreground hover:text-foreground"
                        }`}
                      >
                        {opt.label} ({count.toLocaleString("ar")})
                      </button>
                    );
                  })}
                </div>
              )}

              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead className="text-start">الترتيب</TableHead>
                    <TableHead className="text-start">المرشح</TableHead>
                    <TableHead className="text-start">نسبة التطابق</TableHead>
                    <TableHead className="text-start">القرار السريع</TableHead>
                    <TableHead className="text-start">توافق سياسة الشركة</TableHead>
                    <TableHead className="text-end">الإجراء</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {results.map((item, idx) => {
                    const compliance = item.result.policy_compliance;
                    const missingMandatory = compliance.filter(
                      (c) => c.status === "missing" && c.rule.startsWith("شرط إلزامي:"),
                    );
                    const missingAny = compliance.filter((c) => c.status === "missing");
                    const metCount = compliance.filter((c) => c.status === "met").length;
                    const hasMissedRequirement =
                      missingMandatory.length > 0 || missingAny.length > 0;
                    const auto = getAutoDecision(item.result);
                    const recordedHr = hrDecisions[item.id];

                    return (
                      <TableRow
                        key={item.id}
                        className={
                          hasMissedRequirement ? "bg-destructive/5 hover:bg-destructive/10" : ""
                        }
                      >
                        <TableCell className="font-display font-bold tabular-nums">
                          #{(idx + 1).toLocaleString("ar")}
                        </TableCell>
                        <TableCell className="font-medium">
                          <div>{item.candidateName}</div>
                          {recordedHr && (
                            <span className="text-[11px] text-primary">
                              قرار HR: {getHrDecisionLabel(recordedHr)}
                            </span>
                          )}
                        </TableCell>
                        <TableCell className="font-display font-bold tabular-nums">
                          {item.result.match_score}%
                        </TableCell>
                        <TableCell>
                          <DecisionPill tier={auto.tier} label={auto.label} compact />
                        </TableCell>
                        <TableCell>
                          {compliance.length === 0 ? (
                            <span className="text-xs text-muted-foreground">الوضع الافتراضي</span>
                          ) : missingMandatory.length > 0 ? (
                            <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-destructive">
                              <AlertTriangle className="size-3.5 shrink-0" />
                              فشل شرطاً إلزامياً ({missingAny.length.toLocaleString("ar")} غير مستوفى)
                            </span>
                          ) : missingAny.length > 0 ? (
                            <span className="inline-flex items-center gap-1.5 text-xs font-medium text-destructive">
                              <XCircle className="size-3.5 shrink-0" />
                              لم يستوفِ {missingAny.length.toLocaleString("ar")} من معايير الشركة
                            </span>
                          ) : (
                            <span className="inline-flex items-center gap-1.5 text-xs font-medium text-success">
                              <ShieldCheck className="size-3.5 shrink-0" />
                              مستوفٍ ({metCount.toLocaleString("ar")}/
                              {compliance.length.toLocaleString("ar")})
                            </span>
                          )}
                        </TableCell>
                        <TableCell className="text-end">
                          <div className="flex flex-wrap items-center justify-end gap-2">
                            <Button
                              type="button"
                              size="sm"
                              variant="outline"
                              onClick={() => void handleCopyReport(item)}
                            >
                              <Copy className="size-3.5" /> نسخ التقرير
                            </Button>
                            {savedMap[item.id] ? (
                              <Button asChild size="sm" variant="outline">
                                <Link to="/records">
                                  <CheckCircle2 /> محفوظ
                                </Link>
                              </Button>
                            ) : (
                              <Button
                                type="button"
                                size="sm"
                                variant="outline"
                                onClick={() => void saveRecord(item)}
                                disabled={Boolean(savingMap[item.id])}
                              >
                                <Save /> حفظ
                              </Button>
                            )}
                            <Button
                              type="button"
                              size="sm"
                              onClick={() => acceptCandidateForOnboarding(item)}
                            >
                              <UserCheck /> قبول المرشح وبدء التهيئة
                            </Button>
                          </div>
                        </TableCell>
                      </TableRow>
                    );
                  })}
                </TableBody>
              </Table>
            </div>

            {filteredResults.length === 0 ? (
              <div className="rounded-2xl border bg-card p-6 text-center space-y-3">
                <p className="text-sm text-muted-foreground">
                  لا يوجد مرشحون مصنفون تحت هذا الفلتر حالياً.
                </p>
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  onClick={() => setHrFilter("all")}
                >
                  عرض جميع المرشحين
                </Button>
              </div>
            ) : (
              filteredResults.map((item) => {
                const rankIndex = results.findIndex((r) => r.id === item.id);
                const selectedHr = hrDecisions[item.id];
                const summary = buildRecommendationSummary(item.result, selectedHr);

                return (
                  <div key={item.id} className="space-y-4">
                    <section className="flex flex-wrap items-center justify-between gap-4 rounded-2xl border bg-card p-5 shadow-soft">
                      <div>
                        <div className="flex flex-wrap items-center gap-2">
                          <span className="font-display text-sm font-bold text-primary tabular-nums">
                            الترتيب #{((rankIndex >= 0 ? rankIndex : 0) + 1).toLocaleString("ar")}
                          </span>
                          <span aria-hidden="true" className="text-muted-foreground">
                            ·
                          </span>
                          <h3 className="font-display text-xl">{item.candidateName}</h3>
                        </div>
                        <p className="mt-1 text-sm text-muted-foreground">
                          احفظ النتيجة في سجلاتك أو انسخ التقرير كاملاً أو ابدأ التهيئة فوراً.
                        </p>
                      </div>
                      <div className="flex flex-wrap items-center gap-2">
                        <Button
                          type="button"
                          variant="outline"
                          onClick={() => openPdfExport(item.id)}
                        >
                          <FileDown className="size-4" /> تصدير PDF
                        </Button>
                        <Button
                          type="button"
                          variant="outline"
                          onClick={() => void handleCopyReport(item)}
                        >
                          <Copy className="size-4" /> نسخ التقرير كاملاً
                        </Button>
                        {savedMap[item.id] ? (
                          <Button asChild variant="outline">
                            <Link to="/records">
                              <CheckCircle2 /> عرض السجل المحفوظ
                            </Link>
                          </Button>
                        ) : (
                          <Button
                            type="button"
                            variant="outline"
                            onClick={() => void saveRecord(item)}
                            disabled={Boolean(savingMap[item.id])}
                          >
                            <Save /> {savingMap[item.id] ? "جارٍ الحفظ..." : "حفظ نتيجة المرشح"}
                          </Button>
                        )}
                        <Button type="button" onClick={() => acceptCandidateForOnboarding(item)}>
                          <UserCheck /> قبول المرشح وبدء التهيئة
                        </Button>
                      </div>
                      {saveErrorMap[item.id] && (
                        <div
                          role="alert"
                          className="w-full rounded-lg border border-destructive bg-destructive/10 p-3 text-sm text-destructive"
                        >
                          {saveErrorMap[item.id]}{" "}
                          <Link to="/auth" search={{ next: "/" }} className="font-bold underline">
                            تسجيل الدخول
                          </Link>
                        </div>
                      )}
                    </section>

                    <Results r={item.result} />

                    <section
                      className="rounded-2xl border bg-card p-6 space-y-4"
                      aria-label={`قرار التوظيف والتوصية للمرشح ${item.candidateName}`}
                    >
                      <div className="flex flex-wrap items-center justify-between gap-3 border-b pb-3">
                        <div>
                          <h4 className="font-display text-lg">قرار وتوصية مسؤول التوظيف</h4>
                          <p className="text-xs text-muted-foreground">
                            سجّل قرارك بضغطة واحدة مع ملخص مبرر مستند إلى نتائج الفرز.
                          </p>
                        </div>
                        <div className="flex flex-wrap items-center gap-2">
                          {HR_DECISION_OPTIONS.map((opt) => {
                            const active = selectedHr === opt.value;
                            return (
                              <Button
                                key={opt.value}
                                type="button"
                                size="sm"
                                variant={
                                  active
                                    ? opt.value === "rejected"
                                      ? "destructive"
                                      : "default"
                                    : "outline"
                                }
                                onClick={() =>
                                  handleSetHrDecision(item.id, item.candidateName, opt.value)
                                }
                                aria-pressed={active}
                              >
                                {opt.label}
                              </Button>
                            );
                          })}
                        </div>
                      </div>

                      <div className="grid gap-4 md:grid-cols-3 text-sm">
                        <div className="rounded-xl border bg-muted/35 p-4 space-y-1.5">
                          <p className="font-display text-xs font-semibold text-success">
                            نقاط القوة الأساسية
                          </p>
                          <p className="leading-6 text-foreground">{summary.primaryStrength}</p>
                        </div>
                        <div className="rounded-xl border bg-muted/35 p-4 space-y-1.5">
                          <p className="font-display text-xs font-semibold text-destructive">
                            أبرز فجوة مرصودة
                          </p>
                          <p className="leading-6 text-foreground">{summary.topGap}</p>
                        </div>
                        <div className="rounded-xl border bg-muted/35 p-4 space-y-1.5">
                          <p className="font-display text-xs font-semibold text-primary">
                            خطوة المتابعة المقترحة
                          </p>
                          <p className="leading-6 text-foreground">{summary.nextStep}</p>
                        </div>
                      </div>
                    </section>
                  </div>
                );
              })
            )}
          </section>
        )}

        <CandidateAnswerSimulator handbook={f.handbook} candidateName={primaryCandidateName} />

        <PdfExportDialog
          open={pdfDialogOpen}
          onOpenChange={setPdfDialogOpen}
          results={results}
          initialCandidateId={pdfTargetCandidateId}
          jobTitle={f.title}
          companyProfile={companyProfile}
          onCompanyProfileChange={setCompanyProfile}
          hiringPolicy={hiringPolicy}
          hrDecisions={hrDecisions}
          onHrDecisionChange={handleSetHrDecision}
          hrNotes={hrNotes}
          onHrNoteChange={(candidateId, note) =>
            setHrNotes((prev) => ({ ...prev, [candidateId]: note }))
          }
        />
      </div>

      <div
        className="mx-auto max-w-7xl space-y-6 px-5 -mt-6"
        hidden={activeModule !== "onboarding"}
      >
        {acceptedCandidate && (
          <section
            className="rounded-2xl border bg-card p-5 shadow-soft"
            aria-label="خطة تهيئة المرشح المقبول"
          >
            <div className="flex flex-wrap items-center justify-between gap-3 border-b pb-4">
              <div>
                <h2 className="font-display text-xl">
                  تهيئة المرشح المقبول: {acceptedCandidate.candidateName}
                </h2>
                <p className="mt-1 text-xs text-muted-foreground tabular-nums">
                  {acceptedCandidate.jobTitle} · نسبة التطابق {acceptedCandidate.matchScore}%
                </p>
              </div>
              <Button
                type="button"
                variant="ghost"
                size="sm"
                onClick={() => setAcceptedCandidate(null)}
              >
                إغلاق الملخص
              </Button>
            </div>
            <div className="mt-4 grid gap-4 md:grid-cols-2">
              <Phase title="اليوم 1-2" items={acceptedCandidate.onboarding.days_1_2} />
              <Phase title="اليوم 3-5" items={acceptedCandidate.onboarding.days_3_5} />
            </div>
          </section>
        )}
        <OnboardingAssistant />
      </div>

      <div className="mx-auto max-w-6xl px-5 -mt-6" hidden={activeModule !== "jobs"}>
        <JobTemplatesAdmin
          templates={templates}
          selectedTemplateId={selectedTemplateId}
          onSaveTemplate={handleSaveTemplate}
          onDeleteTemplate={handleDeleteTemplate}
          onResetTemplates={handleResetTemplates}
          onUseTemplate={(template) => {
            applyTemplate(template);
            setActiveModule("cv");
            toast.success(`تم تطبيق متطلبات «${template.title}» في نموذج التحليل`);
          }}
        />
      </div>
    </main>
  );
}

function DecisionPill({
  tier,
  label,
  compact = false,
}: {
  tier: "recommended" | "review" | "reject";
  label: string;
  compact?: boolean;
}) {
  const styles =
    tier === "recommended"
      ? "border-success/35 bg-success/12 text-success"
      : tier === "review"
        ? "border-accent/55 bg-accent/20 text-accent-foreground"
        : "border-destructive/35 bg-destructive/12 text-destructive";

  const Icon = tier === "recommended" ? CheckCircle2 : tier === "review" ? CircleAlert : XCircle;

  return (
    <span
      className={`inline-flex items-center gap-1.5 rounded-full border font-semibold whitespace-nowrap ${
        compact ? "px-2.5 py-0.5 text-xs" : "px-3.5 py-1 text-sm"
      } ${styles}`}
    >
      <Icon className={compact ? "size-3.5 shrink-0" : "size-4 shrink-0"} />
      <span>{label}</span>
    </span>
  );
}

function Results({ r }: { r: AnalysisResult }) {
  const autoDecision = getAutoDecision(r);
  const tone =
    autoDecision.tier === "recommended"
      ? "text-success"
      : autoDecision.tier === "review"
        ? "text-accent-foreground"
        : "text-destructive";

  return (
    <section className="space-y-5">
      <div className="flex flex-wrap items-center gap-6 rounded-2xl border bg-card p-6 shadow-soft">
        <div className={`font-display text-6xl font-bold tabular-nums ${tone}`}>
          {r.match_score}%
        </div>
        <div className="min-w-[220px] flex-1 space-y-2">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <p className="font-display text-lg">نسبة التطابق</p>
            <DecisionPill tier={autoDecision.tier} label={autoDecision.label} />
          </div>
          <div className="h-3 overflow-hidden rounded-full bg-muted">
            <div className="h-full bg-primary" style={{ width: `${r.match_score}%` }} />
          </div>
          <p className="text-xs text-muted-foreground">{autoDecision.reason}</p>
        </div>
      </div>

      {r.policy_compliance.length > 0 && <PolicyComplianceCard items={r.policy_compliance} />}

      <div className="grid gap-5 md:grid-cols-2">
        <Card title="نقاط القوة" items={r.strengths} marker="✓" />
        <Card title="نقاط النقص والفجوات" items={r.gaps} marker="!" />
      </div>
      <Card title="أسئلة المقابلة الأولية" items={r.interview_questions} numbered />
      <div className="rounded-2xl border bg-card p-6">
        <h3 className="font-display text-lg mb-4">خطة التهيئة للأسبوع الأول</h3>
        <div className="grid gap-5 md:grid-cols-2">
          <Phase title="اليوم 1-2" items={r.onboarding.days_1_2} />
          <Phase title="اليوم 3-5" items={r.onboarding.days_3_5} />
        </div>
      </div>
    </section>
  );
}

function PolicyComplianceCard({ items }: { items: PolicyComplianceItem[] }) {
  const metCount = items.filter((item) => item.status === "met").length;
  const missingCount = items.filter((item) => item.status === "missing").length;

  return (
    <div className="rounded-2xl border bg-card p-6 space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <ShieldCheck className="size-5 text-primary" />
          <h3 className="font-display text-lg">توافق مع سياسة الشركة</h3>
        </div>
        <p className="text-xs text-muted-foreground tabular-nums">
          مستوفى {metCount.toLocaleString("ar")} من {items.length.toLocaleString("ar")}
          {missingCount > 0 ? ` · ${missingCount.toLocaleString("ar")} غير مستوفى` : ""}
        </p>
      </div>

      <ul className="divide-y">
        {items.map((item, idx) => {
          const isMet = item.status === "met";
          const isPartial = item.status === "partial";

          return (
            <li
              key={idx}
              className="flex items-start justify-between gap-3 py-3 first:pt-1 last:pb-0"
            >
              <div className="flex items-start gap-2.5 min-w-0">
                {isMet ? (
                  <CheckCircle2 className="mt-0.5 size-4 shrink-0 text-success" />
                ) : isPartial ? (
                  <CircleAlert className="mt-0.5 size-4 shrink-0 text-accent-foreground" />
                ) : (
                  <XCircle className="mt-0.5 size-4 shrink-0 text-destructive" />
                )}
                <div className="min-w-0">
                  <p className="text-sm font-medium text-foreground">{item.rule}</p>
                  <p className="mt-0.5 text-xs leading-5 text-muted-foreground">{item.note}</p>
                </div>
              </div>
              <span
                className={`shrink-0 text-xs font-semibold ${
                  isMet ? "text-success" : isPartial ? "text-accent-foreground" : "text-destructive"
                }`}
              >
                {isMet ? "مستوفى" : isPartial ? "جزئي" : "غير مستوفى"}
              </span>
            </li>
          );
        })}
      </ul>
    </div>
  );
}

function Card({
  title,
  items,
  marker,
  numbered,
}: {
  title: string;
  items: string[];
  marker?: string;
  numbered?: boolean;
}) {
  return (
    <div className="rounded-2xl border bg-card p-6">
      <h3 className="font-display text-lg mb-3">{title}</h3>
      <ul className="space-y-2">
        {items.map((it, i) => (
          <li key={i} className="flex gap-3">
            <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-secondary text-sm font-bold text-secondary-foreground">
              {numbered ? i + 1 : marker}
            </span>
            <span>{it}</span>
          </li>
        ))}
      </ul>
    </div>
  );
}

function Phase({ title, items }: { title: string; items: string[] }) {
  return (
    <div className="rounded-xl bg-muted p-4">
      <p className="mb-2 inline-block rounded-full bg-accent px-3 py-0.5 text-sm font-bold text-accent-foreground">
        {title.split(" ")[0]} <bdi dir="ltr">{title.split(" ")[1]}</bdi>
      </p>
      <ul className="list-disc space-y-1 ps-5">
        {items.map((it, i) => (
          <li key={i}>{it}</li>
        ))}
      </ul>
    </div>
  );
}
