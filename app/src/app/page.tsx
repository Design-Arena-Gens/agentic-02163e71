"use client";

import { useMemo, useState } from "react";
import {
  AgentSettings,
  Conversation,
  CustomerMessage,
  AgentSuggestion,
  generateAgentSuggestion,
  detectSentiment,
} from "@/lib/agent";
import { defaultAgentSettings, initialConversations } from "@/lib/sample-data";

type Tab = "assistant" | "settings";

const cn = (...classes: Array<string | boolean | undefined | null>) =>
  classes.filter(Boolean).join(" ");

const isoToTime = (value: string) =>
  new Date(value).toLocaleTimeString([], {
    hour: "2-digit",
    minute: "2-digit",
  });

const isoToDate = (value: string) =>
  new Date(value).toLocaleDateString([], {
    month: "short",
    day: "numeric",
  });

const createMessage = ({
  author,
  content,
}: {
  author: "customer" | "agent";
  content: string;
}): CustomerMessage => ({
  id: `msg-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`,
  author,
  content,
  createdAt: new Date().toISOString(),
});

export default function Home() {
  const [settings, setSettings] =
    useState<AgentSettings>(defaultAgentSettings);
  const [conversations, setConversations] = useState<Conversation[]>(
    initialConversations,
  );
  const [selectedConversationId, setSelectedConversationId] = useState(
    initialConversations[0]?.id ?? "",
  );
  const [draftMessage, setDraftMessage] = useState("");
  const [suggestion, setSuggestion] = useState<AgentSuggestion | null>(null);
  const [activeTab, setActiveTab] = useState<Tab>("assistant");
  const [isGenerating, setIsGenerating] = useState(false);

  const selectedConversation = useMemo(
    () => conversations.find((conv) => conv.id === selectedConversationId),
    [conversations, selectedConversationId],
  );

  const handleSelectConversation = (conversationId: string) => {
    setSelectedConversationId(conversationId);
    setSuggestion(null);
  };

  const updateConversation = (updated: Conversation) => {
    setConversations((prev) =>
      prev.map((conversation) =>
        conversation.id === updated.id ? updated : conversation,
      ),
    );
  };

  const handleAddCustomerMessage = async () => {
    if (!selectedConversation || draftMessage.trim().length === 0) {
      return;
    }

    const trimmed = draftMessage.trim();
    const newMessage = createMessage({
      author: "customer",
      content: trimmed,
    });

    const updatedConversation: Conversation = {
      ...selectedConversation,
      messages: [...selectedConversation.messages, newMessage],
      summary: trimmed.slice(0, 160),
      sentiment: detectSentiment(trimmed),
      status: "open",
    };

    setDraftMessage("");
    updateConversation(updatedConversation);
    await generateSuggestion(updatedConversation);
  };

  const handleAdoptSuggestion = () => {
    if (!selectedConversation || !suggestion) return;

    const agentMessage = createMessage({
      author: "agent",
      content: suggestion.reply,
    });

    const updatedConversation: Conversation = {
      ...selectedConversation,
      messages: [...selectedConversation.messages, agentMessage],
      status: "pending",
      sentiment: suggestion.sentiment,
      summary: suggestion.reply.slice(0, 160),
    };

    updateConversation(updatedConversation);
    setSuggestion(null);
  };

  const handleMarkResolved = () => {
    if (!selectedConversation) return;

    const updatedConversation: Conversation = {
      ...selectedConversation,
      status: "resolved",
    };

    updateConversation(updatedConversation);
  };

  const generateSuggestion = async (conversationToAnalyze: Conversation) => {
    setIsGenerating(true);
    await new Promise((resolve) => setTimeout(resolve, 320));
    const nextSuggestion = generateAgentSuggestion({
      conversation: conversationToAnalyze,
      settings,
    });
    setSuggestion(nextSuggestion);
    setIsGenerating(false);
  };

  const handleRegenerate = async () => {
    if (!selectedConversation) return;
    await generateSuggestion(selectedConversation);
  };

  const handleUpdateKnowledgeBase = (value: string) => {
    const entries = value
      .split("\n")
      .map((entry) => entry.trim())
      .filter(Boolean);

    setSettings((prev) => ({
      ...prev,
      knowledgeBase: entries,
    }));
  };

  const knowledgeBaseString = settings.knowledgeBase.join("\n");

  return (
    <div className="flex min-h-screen flex-col bg-slate-950 text-slate-100">
      <header className="border-b border-white/10 bg-slate-950/70 backdrop-blur">
        <div className="mx-auto flex w-full max-w-6xl items-center justify-between px-6 py-4">
          <div>
            <p className="text-sm font-semibold uppercase tracking-[0.3em] text-amber-400">
              {settings.companyName}
            </p>
            <h1 className="mt-1 text-2xl font-semibold text-white">
              Customer Reply Copilot
            </h1>
            <p className="mt-1 text-sm text-slate-300">
              Intelligent drafting assistant to respond faster while staying on brand.
            </p>
          </div>
          <div className="flex items-center gap-3">
            <button
              className={cn(
                "rounded-full border border-white/15 px-4 py-2 text-sm transition-colors",
                activeTab === "assistant"
                  ? "bg-amber-400 text-slate-950"
                  : "bg-transparent text-white hover:border-white/40",
              )}
              onClick={() => setActiveTab("assistant")}
            >
              Assistant
            </button>
            <button
              className={cn(
                "rounded-full border border-white/15 px-4 py-2 text-sm transition-colors",
                activeTab === "settings"
                  ? "bg-amber-400 text-slate-950"
                  : "bg-transparent text-white hover:border-white/40",
              )}
              onClick={() => setActiveTab("settings")}
            >
              Settings
            </button>
          </div>
        </div>
      </header>

      <main className="mx-auto flex w-full flex-1 flex-col gap-6 px-6 py-6 lg:max-w-6xl">
        {activeTab === "assistant" ? (
          <section className="grid flex-1 grid-cols-1 gap-6 lg:grid-cols-[minmax(0,280px)_minmax(0,1fr)_minmax(0,340px)]">
            <ConversationList
              conversations={conversations}
              selectedConversationId={selectedConversationId}
              onSelect={handleSelectConversation}
            />

            <ConversationDetail
              conversation={selectedConversation}
              draftMessage={draftMessage}
              onDraftChange={setDraftMessage}
              onSubmit={handleAddCustomerMessage}
              onMarkResolved={handleMarkResolved}
            />

            <SuggestionPanel
              settings={settings}
              conversation={selectedConversation}
              suggestion={suggestion}
              isGenerating={isGenerating}
              onGenerate={handleRegenerate}
              onAdopt={handleAdoptSuggestion}
            />
          </section>
        ) : (
          <SettingsPanel
            settings={settings}
            onSettingsChange={setSettings}
            onKnowledgeBaseChange={handleUpdateKnowledgeBase}
            knowledgeBaseString={knowledgeBaseString}
          />
        )}
      </main>

      <footer className="border-t border-white/10 bg-slate-950/70">
        <div className="mx-auto flex w-full max-w-6xl items-center justify-between px-6 py-4 text-sm text-slate-400">
          <span>Voice preset: {settings.brandVoice}</span>
          <span>Escalation rule: {settings.escalationPolicy}</span>
        </div>
      </footer>
    </div>
  );
}

type ConversationListProps = {
  conversations: Conversation[];
  selectedConversationId: string;
  onSelect: (id: string) => void;
};

const statusBadgeStyles: Record<Conversation["status"], string> = {
  open: "bg-amber-400/20 text-amber-200 border border-amber-400/40",
  pending: "bg-blue-400/20 text-blue-200 border border-blue-400/40",
  resolved: "bg-emerald-400/20 text-emerald-200 border border-emerald-400/30",
};

const sentimentDotStyles: Record<
  Conversation["sentiment"],
  string
> = {
  positive: "bg-emerald-400",
  neutral: "bg-slate-300",
  negative: "bg-rose-400",
};

function ConversationList({
  conversations,
  selectedConversationId,
  onSelect,
}: ConversationListProps) {
  return (
    <aside className="flex h-full flex-col rounded-3xl border border-white/10 bg-slate-900/60 p-4 shadow-[0_10px_45px_-25px_rgba(0,0,0,0.6)]">
      <h2 className="text-sm font-semibold uppercase tracking-[0.2em] text-slate-400">
        Inbox
      </h2>
      <div className="mt-3 flex items-center gap-2 text-xs text-slate-400">
        <span className="flex items-center gap-1">
          <span className="h-2 w-2 rounded-full bg-rose-400" />
          High urgency
        </span>
        <span className="flex items-center gap-1">
          <span className="h-2 w-2 rounded-full bg-amber-300" />
          Awaiting reply
        </span>
      </div>
      <div className="mt-4 flex-1 space-y-3 overflow-y-auto pr-1">
        {conversations.map((conversation) => (
          <button
            key={conversation.id}
            onClick={() => onSelect(conversation.id)}
            className={cn(
              "w-full rounded-2xl border border-transparent bg-slate-900/70 p-4 text-left transition hover:border-amber-400/40 hover:bg-slate-800/70",
              selectedConversationId === conversation.id &&
                "border-amber-400/40 bg-slate-800/80 shadow-inner",
            )}
          >
            <div className="flex items-center justify-between">
              <div>
                <p className="text-sm font-semibold text-white">
                  {conversation.customerName}
                </p>
                <p className="text-xs text-slate-400">
                  {isoToDate(conversation.createdAt)} ·{" "}
                  {isoToTime(conversation.createdAt)}
                </p>
              </div>
              <span
                className={cn(
                  "inline-flex items-center gap-2 rounded-full px-3 py-1 text-xs font-medium",
                  statusBadgeStyles[conversation.status],
                )}
              >
                <span
                  className={cn(
                    "h-2 w-2 rounded-full",
                    sentimentDotStyles[conversation.sentiment],
                  )}
                />
                {conversation.status}
              </span>
            </div>
            <p className="mt-3 max-h-14 overflow-hidden text-sm leading-relaxed text-slate-300">
              {conversation.summary}
            </p>
            <div className="mt-3 flex flex-wrap gap-2">
              {conversation.tags.map((tag) => (
                <span
                  key={tag}
                  className="rounded-full border border-white/10 bg-white/5 px-2 py-1 text-[11px] uppercase tracking-[0.2em] text-slate-300"
                >
                  {tag}
                </span>
              ))}
            </div>
          </button>
        ))}
      </div>
    </aside>
  );
}

type ConversationDetailProps = {
  conversation?: Conversation;
  draftMessage: string;
  onDraftChange: (value: string) => void;
  onSubmit: () => void;
  onMarkResolved: () => void;
};

function ConversationDetail({
  conversation,
  draftMessage,
  onDraftChange,
  onSubmit,
  onMarkResolved,
}: ConversationDetailProps) {
  if (!conversation) {
    return (
      <div className="flex h-full flex-col items-center justify-center rounded-3xl border border-white/10 bg-slate-900/60 p-8 text-center">
        <h3 className="text-lg font-semibold text-white">
          Select a conversation
        </h3>
        <p className="mt-2 max-w-sm text-sm text-slate-400">
          Choose a customer thread to review the context and craft a response
          with the agentic assistant.
        </p>
      </div>
    );
  }

  return (
    <section className="flex h-full flex-col rounded-3xl border border-white/10 bg-slate-900/60 shadow-[0_10px_45px_-25px_rgba(0,0,0,0.6)]">
      <div className="flex items-center justify-between border-b border-white/5 px-6 py-5">
        <div>
          <h2 className="text-lg font-semibold text-white">
            {conversation.customerName}
          </h2>
          <p className="text-sm text-slate-400">{conversation.customerEmail}</p>
        </div>
        <div className="flex gap-2">
          <button
            className="rounded-full border border-emerald-400/30 bg-emerald-400/10 px-4 py-2 text-xs font-semibold uppercase tracking-[0.25em] text-emerald-200 transition hover:border-emerald-400/60 hover:bg-emerald-400/20"
            onClick={onMarkResolved}
          >
            Resolve
          </button>
        </div>
      </div>

      <div className="flex-1 space-y-6 overflow-y-auto px-6 py-6">
        {conversation.messages.map((message) => (
          <article
            key={message.id}
            className={cn(
              "flex flex-col gap-2 rounded-2xl border border-white/10 px-5 py-4",
              message.author === "agent"
                ? "bg-emerald-400/10 border-emerald-400/20 text-emerald-100"
                : "bg-slate-900/80 text-slate-200",
            )}
          >
            <div className="flex items-center justify-between text-xs uppercase tracking-[0.35em]">
              <span>
                {message.author === "agent" ? "Agent" : "Customer"} ·{" "}
                {isoToTime(message.createdAt)}
              </span>
              {message.autoGenerated && (
                <span className="rounded-full bg-white/10 px-3 py-1 text-[10px] uppercase tracking-[0.35em] text-white">
                  Auto
                </span>
              )}
            </div>
            <p className="text-sm leading-relaxed">{message.content}</p>
          </article>
        ))}
      </div>

      <div className="border-t border-white/10 px-6 py-5">
        <label className="flex items-center justify-between text-xs uppercase tracking-[0.35em] text-slate-300">
          Add customer note
          <span className="text-[10px] lowercase text-slate-400">
            The assistant drafts a reply after you submit.
          </span>
        </label>
        <textarea
          value={draftMessage}
          onChange={(event) => onDraftChange(event.target.value)}
          rows={4}
          placeholder="Type the customer's latest message…"
          className="mt-3 w-full rounded-2xl border border-white/10 bg-slate-950/60 px-4 py-3 text-sm text-slate-100 outline-none transition focus:border-amber-400 focus:ring-2 focus:ring-amber-400/40"
        />
        <div className="mt-3 flex justify-end">
          <button
            onClick={onSubmit}
            className="inline-flex items-center gap-2 rounded-full bg-amber-400 px-5 py-2 text-sm font-semibold text-slate-950 transition hover:bg-amber-300"
          >
            Log message &amp; draft reply
          </button>
        </div>
      </div>
    </section>
  );
}

type SuggestionPanelProps = {
  settings: AgentSettings;
  conversation?: Conversation;
  suggestion: AgentSuggestion | null;
  isGenerating: boolean;
  onGenerate: () => void;
  onAdopt: () => void;
};

function SuggestionPanel({
  settings,
  conversation,
  suggestion,
  isGenerating,
  onGenerate,
  onAdopt,
}: SuggestionPanelProps) {
  return (
    <aside className="flex h-full flex-col rounded-3xl border border-amber-400/25 bg-gradient-to-b from-slate-900/70 via-slate-900/50 to-slate-950/60 p-5 shadow-[0_15px_50px_-40px_rgba(255,196,0,0.9)]">
      <div className="flex items-center justify-between">
        <div>
          <h2 className="text-sm font-semibold uppercase tracking-[0.3em] text-amber-300">
            Draft assistant
          </h2>
          <p className="mt-1 text-xs text-slate-300">
            {suggestion
              ? "Suggested reply ready to send."
              : "Generate a brand-safe response anytime."}
          </p>
        </div>
        <button
          onClick={onGenerate}
          className={cn(
            "rounded-full border border-amber-300/40 px-4 py-2 text-xs font-semibold uppercase tracking-[0.3em] text-amber-200 transition",
            isGenerating
              ? "bg-amber-300/10 text-amber-100"
              : "hover:border-amber-300/70 hover:bg-amber-300/10",
          )}
          disabled={!conversation || isGenerating}
        >
          {isGenerating ? "Synthesizing…" : "Regenerate"}
        </button>
      </div>

      <div className="mt-5 flex-1 space-y-5 overflow-y-auto pr-1">
        {suggestion ? (
          <>
            <section className="rounded-2xl border border-amber-400/30 bg-slate-950/40 p-4">
              <header className="flex items-center justify-between text-xs uppercase tracking-[0.3em] text-amber-200">
                <span>{suggestion.topic}</span>
                <span>{suggestion.confidence * 100}% confidence</span>
              </header>
              <p className="mt-3 whitespace-pre-line text-sm leading-relaxed text-slate-100">
                {suggestion.reply}
              </p>
            </section>

            <section className="rounded-2xl border border-white/10 bg-slate-950/30 p-4">
              <h3 className="text-xs uppercase tracking-[0.3em] text-slate-300">
                Talking Points
              </h3>
              <ul className="mt-3 space-y-2 text-sm text-slate-200">
                {suggestion.talkingPoints.map((point, index) => (
                  <li key={index} className="flex items-start gap-2">
                    <span className="mt-1 h-1.5 w-1.5 rounded-full bg-amber-300" />
                    <span>{point}</span>
                  </li>
                ))}
              </ul>
            </section>

            <section className="rounded-2xl border border-white/10 bg-slate-950/30 p-4">
              <h3 className="text-xs uppercase tracking-[0.3em] text-slate-300">
                Operational Next Steps
              </h3>
              <ul className="mt-3 space-y-2 text-sm text-slate-200">
                {suggestion.nextSteps.map((step, index) => (
                  <li key={index} className="flex items-start gap-2">
                    <span className="mt-1 h-1.5 w-1.5 rounded-full bg-emerald-300" />
                    <span>{step}</span>
                  </li>
                ))}
              </ul>
            </section>

            <section className="rounded-2xl border border-white/10 bg-slate-950/30 p-4">
              <h3 className="text-xs uppercase tracking-[0.3em] text-slate-300">
                Knowledge References
              </h3>
              <ul className="mt-3 space-y-2 text-sm text-slate-200">
                {suggestion.knowledgeReferences.map((reference, index) => (
                  <li key={index} className="flex items-start gap-2">
                    <span className="mt-1 h-1.5 w-1.5 rounded-full bg-sky-300" />
                    <span>{reference}</span>
                  </li>
                ))}
                {suggestion.knowledgeReferences.length === 0 && (
                  <li className="text-xs text-slate-400">
                    No internal references used for this draft.
                  </li>
                )}
              </ul>
            </section>
          </>
        ) : (
          <div className="flex h-full flex-col items-center justify-center rounded-2xl border border-dashed border-amber-300/30 bg-amber-200/5 p-6 text-center text-sm text-amber-100">
            <p>
              No draft yet. Add the customer&apos;s latest message or regenerate
              to produce a tailored response.
            </p>
          </div>
        )}
      </div>

      <div className="mt-4 flex gap-2">
        <button
          onClick={onAdopt}
          disabled={!suggestion}
          className={cn(
            "flex-1 rounded-full bg-amber-400 px-4 py-3 text-sm font-semibold text-slate-950 transition",
            suggestion ? "hover:bg-amber-300" : "cursor-not-allowed opacity-40",
          )}
        >
          Insert reply into thread
        </button>
      </div>
      <p className="mt-3 text-center text-[11px] text-slate-400">
        Drafted in the tone of {settings.agentName}. Sentiment:{" "}
        {suggestion?.sentiment ?? "—"} · Urgency:{" "}
        {suggestion?.urgency ?? "—"}
      </p>
    </aside>
  );
}

type SettingsPanelProps = {
  settings: AgentSettings;
  onSettingsChange: (value: AgentSettings) => void;
  onKnowledgeBaseChange: (value: string) => void;
  knowledgeBaseString: string;
};

function SettingsPanel({
  settings,
  onSettingsChange,
  onKnowledgeBaseChange,
  knowledgeBaseString,
}: SettingsPanelProps) {
  const updateField = <Key extends keyof AgentSettings>(
    field: Key,
    value: AgentSettings[Key],
  ) => {
    onSettingsChange({
      ...settings,
      [field]: value,
    });
  };

  return (
    <div className="grid flex-1 grid-cols-1 gap-6 lg:grid-cols-[minmax(0,1fr)_minmax(0,1fr)]">
      <section className="rounded-3xl border border-white/10 bg-slate-900/60 p-6 shadow-[0_10px_45px_-25px_rgba(0,0,0,0.6)]">
        <h2 className="text-sm font-semibold uppercase tracking-[0.3em] text-amber-300">
          Brand profile
        </h2>
        <p className="mt-2 text-sm text-slate-300">
          Keep the assistant aligned with your company’s tone and policies.
        </p>
        <div className="mt-6 space-y-5">
          <Field
            label="Company name"
            value={settings.companyName}
            onChange={(value) => updateField("companyName", value)}
          />
          <Field
            label="Agent persona"
            value={settings.agentName}
            onChange={(value) => updateField("agentName", value)}
          />
          <Field
            label="Brand voice"
            value={settings.brandVoice}
            onChange={(value) => updateField("brandVoice", value)}
            multiline
          />
          <Field
            label="Escalation policy"
            value={settings.escalationPolicy}
            onChange={(value) => updateField("escalationPolicy", value)}
            multiline
          />
          <Field
            label="Auto sign-off"
            value={settings.autoSignoff}
            onChange={(value) => updateField("autoSignoff", value)}
          />
        </div>
      </section>

      <section className="rounded-3xl border border-white/10 bg-slate-900/60 p-6 shadow-[0_10px_45px_-25px_rgba(0,0,0,0.6)]">
        <h2 className="text-sm font-semibold uppercase tracking-[0.3em] text-amber-300">
          Live knowledge base
        </h2>
        <p className="mt-2 text-sm text-slate-300">
          Provide bullet points that the agent can cite in responses. One entry
          per line works best.
        </p>
        <textarea
          value={knowledgeBaseString}
          onChange={(event) => onKnowledgeBaseChange(event.target.value)}
          rows={14}
          className="mt-5 w-full resize-none rounded-2xl border border-white/10 bg-slate-950/60 px-4 py-4 text-sm text-slate-100 outline-none transition focus:border-amber-400 focus:ring-2 focus:ring-amber-400/40"
        />
        <p className="mt-3 text-xs text-slate-400">
          The drafting engine automatically references the most relevant facts
          from this list when generating replies.
        </p>
      </section>
    </div>
  );
}

type FieldProps = {
  label: string;
  value: string;
  onChange: (value: string) => void;
  multiline?: boolean;
};

function Field({ label, value, onChange, multiline }: FieldProps) {
  return (
    <label className="block text-sm">
      <span className="text-xs uppercase tracking-[0.3em] text-slate-400">
        {label}
      </span>
      {multiline ? (
        <textarea
          value={value}
          onChange={(event) => onChange(event.target.value)}
          rows={3}
          className="mt-2 w-full rounded-2xl border border-white/10 bg-slate-950/60 px-4 py-3 text-sm text-slate-100 outline-none transition focus:border-amber-400 focus:ring-2 focus:ring-amber-400/40"
        />
      ) : (
        <input
          value={value}
          onChange={(event) => onChange(event.target.value)}
          className="mt-2 w-full rounded-2xl border border-white/10 bg-slate-950/60 px-4 py-3 text-sm text-slate-100 outline-none transition focus:border-amber-400 focus:ring-2 focus:ring-amber-400/40"
        />
      )}
    </label>
  );
}
