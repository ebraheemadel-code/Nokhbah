import { createFileRoute } from "@tanstack/react-router";
import type { ResponsesInputItem } from "@lovable.dev/ai-gateway";
import { ONBOARDING_SYSTEM_PROMPT, onboardingChatInputSchema } from "@/lib/onboarding";

function normalizeArabicTokens(text: string): string[] {
  const stopWords = new Set([
    "ما",
    "هي",
    "هو",
    "هل",
    "متى",
    "كيف",
    "في",
    "من",
    "إلى",
    "عن",
    "على",
    "و",
    "أو",
    "التي",
    "الذي",
    "نظام",
    "خلال",
    "يوجد",
    "المتاحة",
    "المطلوبة",
    "الرسمية",
  ]);
  return text
    .toLowerCase()
    .replace(/[؟?!.,،:()"]/g, " ")
    .split(/\s+/)
    .map((word) => word.replace(/^ال/, ""))
    .filter((word) => word.length >= 2 && !stopWords.has(word));
}

function answerFromGuide(guide: string, question: string): string {
  const tokens = normalizeArabicTokens(question);
  const sections = guide
    .split(/\r?\n\s*\r?\n/)
    .map((s) => s.trim())
    .filter(Boolean);

  const scored = sections
    .map((section) => {
      const normalizedSection = section.toLowerCase();
      let score = 0;
      for (const token of tokens) {
        if (normalizedSection.includes(token)) score += 1;
      }
      return { section, score };
    })
    .filter((entry) => entry.score > 0)
    .sort((a, b) => b.score - a.score);

  if (scored.length === 0) {
    return "عذراً، هذه المعلومة غير مدرجة حالياً في دليل الشركة المعتمد. يُرجى التواصل مع قسم الموارد البشرية عبر **hr@company.com** للحصول على الإجابة الدقيقة.";
  }

  const lines = scored
    .slice(0, 2)
    .flatMap((entry) => entry.section.split(/\r?\n/))
    .map((line) => line.replace(/^[\s\-•*]+/, "").trim())
    .filter((line) => line && !line.endsWith(":"));

  if (lines.length === 0) {
    return scored[0]!.section;
  }

  return `بناءً على دليل الشركة المعتمد:\n\n${lines.map((line) => `- ${line}`).join("\n")}`;
}

export const Route = createFileRoute("/api/onboarding-chat")({
  server: {
    handlers: {
      POST: async ({ request }) => {
        let body: unknown;
        try {
          body = await request.json();
        } catch {
          return Response.json({ error: "تعذّرت قراءة الطلب." }, { status: 400 });
        }

        const parsed = onboardingChatInputSchema.safeParse(body);
        if (!parsed.success) {
          return Response.json(
            { error: "أدخل سؤالاً واضحاً وتأكد من أن دليل الشركة غير فارغ." },
            { status: 400 },
          );
        }

        if (!process.env["LOVABLE_API_KEY"]?.trim()) {
          const reply = answerFromGuide(parsed.data.guide, parsed.data.question);
          const encoder = new TextEncoder();
          const output = new ReadableStream<Uint8Array>({
            start(controller) {
              controller.enqueue(encoder.encode(reply));
              controller.close();
            },
          });
          return new Response(output, {
            headers: {
              "Content-Type": "text/plain; charset=utf-8",
              "Cache-Control": "no-store",
              "X-Content-Type-Options": "nosniff",
            },
          });
        }

        try {
          const { streamResponse } = await import("@lovable.dev/ai-gateway");
          const history: ResponsesInputItem[] = parsed.data.history.map((message) =>
            message.role === "assistant"
              ? {
                  role: "assistant",
                  content: [{ type: "output_text", text: message.text }],
                }
              : { role: "user", content: message.text },
          );

          const stream = await streamResponse(
            {
              model: "openai/gpt-6-astra",
              instructions: `${ONBOARDING_SYSTEM_PROMPT}\n\nدليل الشركة المعتمد:\n${parsed.data.guide}`,
              input: [...history, { role: "user", content: parsed.data.question }],
            },
            { signal: request.signal },
          );

          const encoder = new TextEncoder();
          const output = new ReadableStream<Uint8Array>({
            async start(controller) {
              try {
                for await (const event of stream) {
                  if (event.type === "response.output_text.delta") {
                    controller.enqueue(encoder.encode(event.delta));
                  } else if (event.type === "response.refusal.delta") {
                    controller.enqueue(encoder.encode(event.delta));
                  }
                }
                controller.close();
              } catch (error) {
                console.error("Onboarding chat stream failed", error);
                controller.error(error);
              }
            },
          });

          return new Response(output, {
            headers: {
              "Content-Type": "text/plain; charset=utf-8",
              "Cache-Control": "no-store",
              "X-Content-Type-Options": "nosniff",
            },
          });
        } catch (error) {
          console.error("Onboarding chat failed", error);
          return Response.json(
            { error: "تعذّر توليد الإجابة حالياً. أعد المحاولة بعد قليل." },
            { status: 500 },
          );
        }
      },
    },
  },
});
