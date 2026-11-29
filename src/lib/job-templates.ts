import { nanoid } from "nanoid";
import { z } from "zod";

export const JOB_TEMPLATES_STORAGE_KEY = "nukhba_job_templates_v1";

export const jobTemplateInputSchema = z.object({
  title: z
    .string()
    .trim()
    .min(2, "أدخل مسمى وظيفياً واضحاً (حرفين على الأقل).")
    .max(200, "المسمى الوظيفي طويل جداً."),
  department: z.string().trim().max(120, "اسم القسم طويل جداً.").default(""),
  requirements: z
    .string()
    .trim()
    .min(10, "أدخل متطلبات الوظيفة (10 أحرف على الأقل).")
    .max(8000, "متطلبات الوظيفة تتجاوز الحد المسموح."),
  handbook: z.string().trim().max(12000, "مقتطف الدليل يتجاوز الحد المسموح.").default(""),
});

export type JobTemplateInput = z.infer<typeof jobTemplateInputSchema>;

export type JobTemplate = {
  id: string;
  title: string;
  department: string;
  requirements: string;
  handbook: string;
  updatedAt: string;
};

const storedTemplatesSchema = z.array(
  z.object({
    id: z.string().min(1),
    title: z.string().min(1),
    department: z.string().default(""),
    requirements: z.string().min(1),
    handbook: z.string().default(""),
    updatedAt: z.string().min(1),
  }),
);

export const DEFAULT_JOB_TEMPLATES: JobTemplate[] = [
  {
    id: "tpl-senior-accountant",
    title: "محاسب مالي أول",
    department: "المالية والمحاسبة",
    requirements: `- بكالوريوس محاسبة أو مالية
- خبرة لا تقل عن 5 سنوات في المحاسبة العامة والإقفال الشهري
- إتقان برنامج SAP أو Oracle وExcel المتقدم
- معرفة بمعايير IFRS وضريبة القيمة المضافة
- شهادة SOCPA أو CMA ميزة إضافية
- مهارات تواصل وإعداد تقارير للإدارة`,
    handbook: `أسبوع التهيئة للموظفين الجدد:
- اليوم الأول: استلام البطاقة والجهاز من الموارد البشرية، جلسة تعريفية بقيم الشركة، لقاء المدير المباشر.
- اليوم الثاني: تفعيل حسابات الأنظمة (Oracle، البريد، بوابة الموظف)، قراءة سياسة الصلاحيات المالية.
- اليوم الثالث والرابع: مرافقة زميل في دورة الإقفال الشهري، التعرف على دليل الحسابات.
- اليوم الخامس: اجتماع مراجعة مع المدير لتحديد أهداف أول 90 يوماً.`,
    updatedAt: "2026-11-01T09:00:00.000Z",
  },
  {
    id: "tpl-frontend-engineer",
    title: "مطور واجهات أمامية أول",
    department: "الهندسة والتقنية",
    requirements: `- بكالوريوس علوم حاسب أو خبرة عملية مكافئة
- خبرة لا تقل عن 4 سنوات في تطوير تطبيقات React وTypeScript
- إتقان Tailwind CSS وبناء واجهات متجاوبة تدعم RTL وإتاحة الوصول
- خبرة في إدارة الحالة وتكامل واجهات APIs والاختبارات الآلية
- مهارات مراجعة الشيفرة والعمل ضمن فرق متعددة التخصصات`,
    handbook: `أسبوع التهيئة لفريق التقنية:
- اليوم الأول: استلام بيئة التطوير، الانضمام إلى مستودعات GitHub وقنوات Slack الهندسية.
- اليوم الثاني: مراجعة دليل معمارية الواجهات ومعايير الجودة والاختبار.
- اليوم الثالث والرابع: تنفيذ مهمة برمجية أولى بمرافقة زميل من الفريق.
- اليوم الخامس: استعراض المنجزات وتحديد خطة السبرنت الأول.`,
    updatedAt: "2026-11-01T09:00:00.000Z",
  },
  {
    id: "tpl-hr-specialist",
    title: "أخصائي موارد بشرية وتوظيف",
    department: "الموارد البشرية",
    requirements: `- بكالوريوس موارد بشرية أو إدارة أعمال
- خبرة من 3 إلى 5 سنوات في الاستقطاب وإجراء المقابلات الأولية
- إلمام بأنظمة العمل المحلية وإعداد عقود التوظيف وبرامج التهيئة
- إتقان إدارة ملفات المرشحين والتنسيق مع مديري الإدارات
- مهارات تواصل عالية باللغتين العربية والإنجليزية`,
    handbook: `أسبوع التهيئة لقسم الموارد البشرية:
- اليوم الأول: التعرف على هيكل الإدارات واستلام صلاحيات بوابة التوظيف.
- اليوم الثاني: الاطلاع على سياسات الاستقطاب ونماذج تقييم المقابلات.
- اليوم الثالث والرابع: حضور جلسات فرز ومقابلات فعلية مع الفريق.
- اليوم الخامس: مراجعة خطة التوظيف الربع سنوية مع مدير الموارد البشرية.`,
    updatedAt: "2026-11-01T09:00:00.000Z",
  },
];

export function loadJobTemplates(): JobTemplate[] {
  if (typeof window === "undefined") {
    return DEFAULT_JOB_TEMPLATES;
  }
  try {
    const raw = window.localStorage.getItem(JOB_TEMPLATES_STORAGE_KEY);
    if (raw === null) {
      return DEFAULT_JOB_TEMPLATES;
    }
    const parsed = storedTemplatesSchema.safeParse(JSON.parse(raw));
    if (!parsed.success) {
      return DEFAULT_JOB_TEMPLATES;
    }
    return parsed.data;
  } catch {
    return DEFAULT_JOB_TEMPLATES;
  }
}

export function saveJobTemplates(templates: JobTemplate[]): void {
  if (typeof window === "undefined") return;
  try {
    window.localStorage.setItem(JOB_TEMPLATES_STORAGE_KEY, JSON.stringify(templates));
  } catch {
    // Ignore storage quota errors
  }
}

export function upsertJobTemplate(
  templates: JobTemplate[],
  input: JobTemplateInput,
  editingId?: string,
): { templates: JobTemplate[]; saved: JobTemplate } {
  const valid = jobTemplateInputSchema.parse(input);
  const now = new Date().toISOString();

  if (editingId) {
    const existing = templates.find((item) => item.id === editingId);
    if (existing) {
      const updated: JobTemplate = {
        ...existing,
        title: valid.title,
        department: valid.department,
        requirements: valid.requirements,
        handbook: valid.handbook,
        updatedAt: now,
      };
      const next = templates.map((item) => (item.id === editingId ? updated : item));
      saveJobTemplates(next);
      return { templates: next, saved: updated };
    }
  }

  const created: JobTemplate = {
    id: `tpl-${nanoid(8)}`,
    title: valid.title,
    department: valid.department,
    requirements: valid.requirements,
    handbook: valid.handbook,
    updatedAt: now,
  };
  const next = [created, ...templates];
  saveJobTemplates(next);
  return { templates: next, saved: created };
}

export function deleteJobTemplate(templates: JobTemplate[], id: string): JobTemplate[] {
  const next = templates.filter((item) => item.id !== id);
  saveJobTemplates(next);
  return next;
}

export function resetJobTemplates(): JobTemplate[] {
  saveJobTemplates(DEFAULT_JOB_TEMPLATES);
  return DEFAULT_JOB_TEMPLATES;
}
