import { useEffect, useRef, useState } from "react";
import type { ChatStatus } from "ai";
import { nanoid } from "nanoid";
import { BookOpenCheck, BookOpen, Building2, RefreshCw, Trash2 } from "lucide-react";
import { toast } from "sonner";

import assistantMark from "@/assets/nukhba-assistant.svg";
import {
  Conversation,
  ConversationContent,
  ConversationScrollButton,
} from "@/components/ai-elements/conversation";
import { Message, MessageContent, MessageResponse } from "@/components/ai-elements/message";
import {
  PromptInput,
  PromptInputFooter,
  PromptInputSubmit,
  PromptInputTextarea,
} from "@/components/ai-elements/prompt-input";
import { Shimmer } from "@/components/ai-elements/shimmer";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { DEFAULT_COMPANY_GUIDE, QUICK_QUESTIONS, WELCOME_MESSAGE } from "@/lib/onboarding";

type ChatMessage = {
  id: string;
  role: "user" | "assistant";
  parts: [{ type: "text"; text: string }];
};

const welcomeMessage = (): ChatMessage => ({
  id: "welcome",
  role: "assistant",
  parts: [{ type: "text", text: WELCOME_MESSAGE }],
});

export function OnboardingAssistant() {
  const [draftGuide, setDraftGuide] = useState(DEFAULT_COMPANY_GUIDE);
  const [activeGuide, setActiveGuide] = useState(DEFAULT_COMPANY_GUIDE);
  const [messages, setMessages] = useState<ChatMessage[]>(() => [welcomeMessage()]);
  const [input, setInput] = useState("");
  const [status, setStatus] = useState<ChatStatus>("ready");
  const [error, setError] = useState<string | null>(null);
  const [activeAssistantId, setActiveAssistantId] = useState<string | null>(null);
  const abortRef = useRef<AbortController | null>(null);
  const textareaRef = useRef<HTMLTextAreaElement>(null);
  const isGenerating = status === "submitted" || status === "streaming";

  useEffect(() => () => abortRef.current?.abort(), []);

  const focusComposer = () => {
    requestAnimationFrame(() => textareaRef.current?.focus());
  };

  const updateGuide = () => {
    const guide = draftGuide.trim();
    if (!guide) {
      toast.error("لا يمكن تحديث الدليل وهو فارغ.");
      return;
    }
    setActiveGuide(guide);
    toast.success("تم تحديث الدليل", {
      description: "سيستخدم المساعد هذه النسخة في الإجابات القادمة.",
    });
  };

  const clearChat = () => {
    abortRef.current?.abort();
    abortRef.current = null;
    setMessages([welcomeMessage()]);
    setInput("");
    setError(null);
    setStatus("ready");
    setActiveAssistantId(null);
    focusComposer();
  };

  const send = async (rawQuestion: string) => {
    const question = rawQuestion.trim();
    if (!question || isGenerating) return;
    if (!activeGuide.trim()) {
      setError("حدّث دليل الشركة أولاً حتى يتمكن المساعد من الإجابة.");
      return;
    }

    const history = messages
      .filter((message) => message.id !== "welcome" && message.parts[0].text.trim())
      .slice(-10)
      .map((message) => ({ role: message.role, text: message.parts[0].text }));
    const assistantId = nanoid();
    const userMessage: ChatMessage = {
      id: nanoid(),
      role: "user",
      parts: [{ type: "text", text: question }],
    };
    const assistantMessage: ChatMessage = {
      id: assistantId,
      role: "assistant",
      parts: [{ type: "text", text: "" }],
    };

    setMessages((previous) => [...previous, userMessage, assistantMessage]);
    setInput("");
    setError(null);
    setStatus("submitted");
    setActiveAssistantId(assistantId);
    focusComposer();

    const controller = new AbortController();
    abortRef.current = controller;

    try {
      const response = await fetch("/api/onboarding-chat", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ guide: activeGuide, question, history }),
        signal: controller.signal,
      });
      if (!response.ok || !response.body) {
        const payload = (await response.json().catch(() => null)) as { error?: string } | null;
        throw new Error(payload?.error ?? "تعذّر الاتصال بالمساعد الذكي.");
      }

      setStatus("streaming");
      const reader = response.body.getReader();
      const decoder = new TextDecoder();
      let answer = "";

      while (true) {
        const { done, value } = await reader.read();
        if (done) break;
        answer += decoder.decode(value, { stream: true });
        const partial = answer;
        setMessages((previous) =>
          previous.map((message) =>
            message.id === assistantId
              ? { ...message, parts: [{ type: "text", text: partial }] }
              : message,
          ),
        );
      }
      answer += decoder.decode();
      if (!answer.trim()) throw new Error("لم يصل نص للإجابة. أعد المحاولة.");
      setStatus("ready");
    } catch (caught) {
      if (caught instanceof DOMException && caught.name === "AbortError") {
        setMessages((previous) =>
          previous.filter(
            (message) => message.id !== assistantId || message.parts[0].text.trim().length > 0,
          ),
        );
        setStatus("ready");
      } else {
        setError(caught instanceof Error ? caught.message : "تعذّر توليد الإجابة حالياً.");
        setStatus("ready");
      }
    } finally {
      if (abortRef.current === controller) abortRef.current = null;
      setActiveAssistantId(null);
      focusComposer();
    }
  };

  return (
    <div className="grid items-start gap-6 lg:grid-cols-[minmax(0,0.9fr)_minmax(0,1.1fr)]">
      <section
        className="rounded-2xl border bg-card p-5 shadow-soft sm:p-6"
        aria-labelledby="guide-title"
      >
        <div className="mb-5 flex flex-wrap items-start justify-between gap-3">
          <div className="flex items-center gap-3">
            <span className="flex size-11 items-center justify-center rounded-xl bg-secondary text-secondary-foreground">
              <BookOpenCheck className="size-5" />
            </span>
            <div>
              <h2 id="guide-title" className="font-display text-xl">
                دليل الشركة وسياسات العمل
              </h2>
              <p className="mt-1 text-sm text-muted-foreground">المصدر الوحيد لإجابات المساعد</p>
            </div>
          </div>
          <Badge variant="secondary" className="gap-1.5">
            <Building2 className="size-3.5" /> دليل قابل للتعديل
          </Badge>
        </div>

        <div className="space-y-2">
          <Label htmlFor="company-guide">عدّل السياسات أو الصق دليل شركتك</Label>
          <Textarea
            id="company-guide"
            value={draftGuide}
            onChange={(event) => setDraftGuide(event.target.value)}
            className="min-h-[510px] resize-y leading-7"
            maxLength={20000}
            spellCheck={false}
          />
          <div className="flex items-center justify-between gap-3 text-xs text-muted-foreground">
            <span>{draftGuide.length.toLocaleString("ar")} / 20,000 حرف</span>
            {draftGuide.trim() !== activeGuide && (
              <span className="text-accent-foreground">تعديلات لم تُحدّث بعد</span>
            )}
          </div>
        </div>
        <Button className="mt-4 w-full" onClick={updateGuide} disabled={!draftGuide.trim()}>
          <RefreshCw /> تحديث الدليل
        </Button>
      </section>

      <section
        className="flex h-[680px] min-w-0 flex-col overflow-hidden rounded-2xl border bg-card shadow-soft lg:h-[720px]"
        aria-labelledby="assistant-title"
      >
        <header className="flex items-center justify-between gap-3 border-b px-4 py-4 sm:px-5">
          <div className="flex min-w-0 items-center gap-3">
            <img src={assistantMark} alt="" className="size-10 shrink-0 rounded-xl" />
            <div className="min-w-0">
              <h2 id="assistant-title" className="truncate font-display text-lg">
                مساعد نخبة الذكي
              </h2>
              <p className="truncate text-xs text-muted-foreground">إجابات فورية من دليل شركتك</p>
            </div>
          </div>
          <Button
            variant="ghost"
            size="sm"
            onClick={clearChat}
            disabled={messages.length === 1 && !isGenerating}
          >
            <Trash2 /> مسح المحادثة
          </Button>
        </header>

        <Conversation className="min-h-0 flex-1" aria-live="polite">
          <ConversationContent className="gap-6 p-4 sm:p-5">
            {messages.map((message) => {
              const text = message.parts[0].text;
              const isWaiting = message.id === activeAssistantId && !text;
              return message.role === "user" ? (
                <Message key={message.id} from="user" className="max-w-[88%]">
                  <MessageContent className="group-[.is-user]:bg-primary group-[.is-user]:leading-7 group-[.is-user]:text-primary-foreground">
                    {message.parts.map((part, index) => (
                      <MessageResponse key={index}>{part.text}</MessageResponse>
                    ))}
                  </MessageContent>
                </Message>
              ) : (
                <div key={message.id} className="flex items-start gap-2.5">
                  <img
                    src={assistantMark}
                    alt="مساعد نخبة"
                    className="mt-1 size-8 shrink-0 rounded-lg"
                  />
                  <Message from="assistant" className="min-w-0 max-w-full flex-1">
                    <MessageContent className="w-full leading-7">
                      {isWaiting ? (
                        <Shimmer className="py-2">أراجع دليل الشركة وأكتب الإجابة...</Shimmer>
                      ) : (
                        message.parts.map((part, index) => (
                          <MessageResponse
                            key={index}
                            isAnimating={message.id === activeAssistantId && status === "streaming"}
                          >
                            {part.text}
                          </MessageResponse>
                        ))
                      )}
                      {text && (
                        <div className="mt-3 inline-flex w-fit items-center gap-1.5 rounded-full bg-muted px-2.5 py-1 text-[11px] text-muted-foreground">
                          <BookOpen className="size-3" /> المصدر: دليل سياسات الشركة
                        </div>
                      )}
                    </MessageContent>
                  </Message>
                </div>
              );
            })}
          </ConversationContent>
          <ConversationScrollButton aria-label="الانتقال إلى أحدث رسالة" />
        </Conversation>

        <div className="border-t bg-background/60 p-3 sm:p-4">
          <div className="mb-3 flex flex-wrap gap-2" aria-label="أسئلة مقترحة سريعة">
            {QUICK_QUESTIONS.map((question) => (
              <button
                key={question}
                type="button"
                className="rounded-full border bg-background px-3 py-1.5 text-right text-xs leading-5 text-foreground transition-colors hover:bg-secondary disabled:cursor-not-allowed disabled:opacity-50"
                onClick={() => {
                  setInput(question);
                  void send(question);
                }}
                disabled={isGenerating}
              >
                {question}
              </button>
            ))}
          </div>

          {error && (
            <div
              role="alert"
              className="mb-3 rounded-lg border border-destructive bg-destructive/10 px-3 py-2 text-sm text-destructive"
            >
              {error}
            </div>
          )}

          <PromptInput
            className="rounded-xl bg-card"
            onSubmit={(message) => {
              void send(message.text);
            }}
          >
            <Label htmlFor="onboarding-question" className="sr-only">
              اسأل عن سياسات الشركة
            </Label>
            <PromptInputTextarea
              id="onboarding-question"
              ref={textareaRef}
              value={input}
              onChange={(event) => setInput(event.target.value)}
              placeholder="اكتب سؤالك عن العمل في الشركة..."
              rows={2}
              maxLength={1000}
              autoFocus
              className="min-h-14"
            />
            <PromptInputFooter className="justify-end">
              <PromptInputSubmit
                status={status}
                disabled={!isGenerating && !input.trim()}
                onStop={() => abortRef.current?.abort()}
                aria-label={isGenerating ? "إيقاف الإجابة" : "إرسال السؤال"}
              />
            </PromptInputFooter>
          </PromptInput>
          <p className="mt-2 text-center text-[11px] text-muted-foreground">
            يجيب المساعد من الدليل فقط، ويقترح التواصل مع الموارد البشرية عند غياب المعلومة.
          </p>
        </div>
      </section>
    </div>
  );
}
