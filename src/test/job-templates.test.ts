import { beforeEach, describe, expect, it } from "vitest";
import {
  DEFAULT_JOB_TEMPLATES,
  JOB_TEMPLATES_STORAGE_KEY,
  deleteJobTemplate,
  jobTemplateInputSchema,
  loadJobTemplates,
  resetJobTemplates,
  upsertJobTemplate,
} from "@/lib/job-templates";

describe("job templates store", () => {
  beforeEach(() => {
    window.localStorage.clear();
  });

  it("returns default job templates when storage is empty", () => {
    const templates = loadJobTemplates();
    expect(templates.length).toBe(DEFAULT_JOB_TEMPLATES.length);
    expect(templates[0]?.title).toBe("محاسب مالي أول");
  });

  it("creates, updates, deletes, and resets predefined job templates", () => {
    const initial = loadJobTemplates();

    const { templates: afterCreate, saved } = upsertJobTemplate(initial, {
      title: "مهندس بيانات",
      department: "البيانات والذكاء الاصطناعي",
      requirements: "- خبرة لا تقل عن 3 سنوات في SQL وPython\n- بناء خطوط البيانات",
      handbook: "اليوم الأول: استلام صلاحيات مستودع البيانات",
    });

    expect(afterCreate[0]?.id).toBe(saved.id);
    expect(loadJobTemplates()[0]?.title).toBe("مهندس بيانات");

    const { templates: afterUpdate } = upsertJobTemplate(
      afterCreate,
      {
        title: "مهندس بيانات أول",
        department: "البيانات",
        requirements: "- خبرة لا تقل عن 5 سنوات في SQL وPython",
        handbook: "",
      },
      saved.id,
    );

    expect(afterUpdate.find((t) => t.id === saved.id)?.title).toBe("مهندس بيانات أول");

    const afterDelete = deleteJobTemplate(afterUpdate, saved.id);
    expect(afterDelete.some((t) => t.id === saved.id)).toBe(false);

    const reset = resetJobTemplates();
    expect(reset).toEqual(DEFAULT_JOB_TEMPLATES);
    expect(window.localStorage.getItem(JOB_TEMPLATES_STORAGE_KEY)).not.toBeNull();
  });

  it("validates short titles and requirements", () => {
    const invalid = jobTemplateInputSchema.safeParse({
      title: "أ",
      department: "",
      requirements: "قصير",
      handbook: "",
    });
    expect(invalid.success).toBe(false);
  });
});
