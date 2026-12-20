// The «Assistente» column: a chat about using Campanella, on any page. The question goes with
// the manual and the page in view (teachers as codes); the answer may carry actions (open a
// chapter, go to a page, add rules, open «Risolvi gli avvisi» or the comparison), done only when
// the user clicks. The conversation stays in memory until the app closes.
import { BookOpen, Check, Loader2, Send, Sparkles, Trash2, X } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { t, tn, uiLang } from "../../i18n";
import { aiModel } from "../../lib/aiModel";
import { api, tx, type Constraint, type RuleProposal, type Year } from "../../lib/api";
import { Markdown } from "../../lib/Markdown";
import { page, requestOpen } from "../../lib/pageContext";
import { toast } from "../../lib/toast";
import { AiMissing, Sent, useAiConfigured } from "../ai/common";
import { newId } from "../data/common";
import { chapters } from "../help/Guide";

type Tab = "data" | "drafts" | "final";
type Action =
  | { type: "open_chapter"; file: string; title: string }
  | { type: "go"; tab: Tab }
  | { type: "add_rules"; teacher: string; name: string; rules: RuleProposal[] }
  | { type: "open_remedies" }
  | { type: "open_compare" };
interface Message {
  role: "user" | "assistant";
  text: string;
  actions?: Action[];
  dropped?: string[];
  sent?: string;
  model?: string;
}

// Kept while the app is open, also with the column closed; another institute or year starts a
// new one (its proposals belong to the year they were made for).
let kept: { scope: string; messages: Message[] } = { scope: "", messages: [] };

function AddRules({ action, year, onSaved }: { action: Extract<Action, { type: "add_rules" }>; year: Year; onSaved: () => Promise<void> }) {
  const [on, setOn] = useState(action.rules.map(() => true));
  const [done, setDone] = useState(false);
  const chosen = on.filter(Boolean).length;
  const add = async () => {
    const p = year.problem;
    const taken = p.constraints.map((c) => c.id);
    const list: Constraint[] = action.rules
      .filter((_, i) => on[i])
      .map((r) => {
        const id = newId("regola", taken);
        taken.push(id);
        return { id, weight: r.weight, rule: r.rule, note: "" };
      });
    try {
      await api.yearSave(year.id, { ...p, constraints: [...p.constraints, ...list] });
      await onSaved();
      setDone(true);
      toast(t("Regole aggiunte: {n}.", { n: list.length }));
    } catch (e) {
      toast((e as Error).message, "error");
    }
  };
  return (
    <div className="rounded-md border border-zinc-200 p-2 dark:border-zinc-700" data-action="add_rules">
      <ul className="space-y-1">
        {action.rules.map((r, i) => (
          <li key={i}>
            <label className="flex items-start gap-2">
              <input type="checkbox" className="mt-1" disabled={done} checked={on[i]} onChange={(e) => setOn(on.map((x, j) => (j === i ? e.target.checked : x)))} />
              <span>{tx(r.text)}</span>
            </label>
          </li>
        ))}
      </ul>
      {done ? (
        <p className="mt-1 flex items-center gap-1 text-green-700 dark:text-green-400">
          <Check className="size-4" /> {t("Aggiunte.")}
        </p>
      ) : (
        <button className="btn btn-sm btn-primary mt-2" disabled={!chosen} onClick={add}>
          {tn(chosen, "Aggiungi 1 regola", "Aggiungi {n} regole")}
        </button>
      )}
    </div>
  );
}

export function Assistant({ scope, year, onClose, onGo, onChapter, onSaved }: { scope: string; year: Year | null; onClose: () => void; onGo: (tab: Tab) => void; onChapter: (file: string) => void; onSaved: () => Promise<void> }) {
  const [messages, setMessages] = useState<Message[]>(kept.scope === scope ? kept.messages : []);
  const [text, setText] = useState("");
  const [busy, setBusy] = useState(false);
  const configured = useAiConfigured();
  const end = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (kept.scope !== scope) setMessages([]);
  }, [scope]);
  useEffect(() => {
    kept = { scope, messages };
    end.current?.scrollIntoView({ block: "end" });
  }, [messages, scope]);

  const ask = async () => {
    const q = text.trim();
    if (!q || busy) return;
    const next: Message[] = [...messages, { role: "user", text: q }];
    setMessages(next);
    setText("");
    setBusy(true);
    try {
      const ctx = page();
      const r = await api.aiChat(
        next.map((m) => ({ role: m.role, text: m.text })),
        { view: ctx.view, year: year?.id ?? null, draft: ctx.draft, teacher: ctx.teacher },
        chapters().map((c) => ({ file: c.file, text: c.text })),
        uiLang(),
        aiModel(),
      );
      setMessages([...next, { role: "assistant", text: r.answer, actions: r.actions as Action[], dropped: r.dropped, sent: r.sent, model: r.model }]);
    } catch (e) {
      toast((e as Error).message, "error");
      setMessages(messages);
      setText(q);
    } finally {
      setBusy(false);
    }
  };

  const act = (a: Action) => {
    if (a.type === "open_chapter") onChapter(a.file);
    else if (a.type === "go") onGo(a.tab);
    else if (a.type === "open_remedies") {
      if (page().view === "data") onGo("final");
      requestOpen("remedies");
    } else if (a.type === "open_compare") {
      onGo("drafts");
      requestOpen("compare");
    }
  };
  const label = (a: Action) => {
    switch (a.type) {
      case "open_chapter":
        return t("Leggi «{title}»", { title: a.title });
      case "go":
        return { data: t("Vai ai dati"), drafts: t("Vai alle bozze"), final: t("Vai all'orario definitivo") }[a.tab];
      case "open_remedies":
        return t("Risolvi gli avvisi");
      case "open_compare":
        return t("Confronta due bozze");
      default:
        return "";
    }
  };

  return (
    <aside className="flex min-h-0 w-[380px] shrink-0 flex-col border-l border-zinc-200 bg-zinc-50 dark:border-zinc-800 dark:bg-zinc-900" aria-label={t("Assistente")} data-assistant>
      <div className="flex items-center gap-2 border-b border-zinc-200 px-3 py-2 dark:border-zinc-800">
        <Sparkles className="size-4 text-sky-600" />
        <span className="flex-1 font-semibold">{t("Assistente")}</span>
        {messages.length > 0 && (
          <button className="btn btn-sm btn-icon" title={t("Nuova conversazione")} onClick={() => setMessages([])}>
            <Trash2 className="size-4" />
          </button>
        )}
        <button className="btn btn-sm btn-icon" title={t("Chiudi l'assistente")} onClick={onClose}>
          <X className="size-4" />
        </button>
      </div>
      <div className="min-h-0 flex-1 space-y-3 overflow-auto p-3 text-sm">
        <AiMissing configured={configured} />
        {messages.length === 0 && <p className="text-zinc-500">{t("Chiedimi come fare una cosa in Campanella: vedo la pagina in cui sei e posso proporti azioni, che fai tu con un clic. I nomi dei docenti partono come codici.")}</p>}
        {messages.map((m, i) =>
          m.role === "user" ? (
            <div key={i} className="ml-8 rounded-lg bg-sky-600 px-3 py-2 whitespace-pre-wrap text-white" data-message="user">
              {m.text}
            </div>
          ) : (
            <div key={i} className="space-y-2 rounded-lg bg-white p-3 shadow-sm dark:bg-zinc-800" data-message="assistant">
              <Markdown text={m.text} imgSrc={() => undefined} onLink={(href) => onChapter(href.split("#")[0].replace(/^\.\//, ""))} />
              {m.actions?.map((a, j) =>
                a.type === "add_rules" ? (
                  year && <AddRules key={j} action={a} year={year} onSaved={onSaved} />
                ) : (
                  <button key={j} className="btn btn-sm mr-2" data-action={a.type} onClick={() => act(a)}>
                    {a.type === "open_chapter" && <BookOpen className="size-4" />} {label(a)}
                  </button>
                ),
              )}
              {!!m.dropped?.length && <p className="text-xs text-zinc-500">{t("Proposte scartate: {list}.", { list: m.dropped.join("; ") })}</p>}
              {m.sent && <Sent sent={m.sent} model={m.model ?? ""} />}
            </div>
          ),
        )}
        {busy && (
          <p className="flex items-center gap-2 text-zinc-500">
            <Loader2 className="size-4 animate-spin" /> {t("Sto pensando…")}
          </p>
        )}
        <div ref={end} />
      </div>
      <div className="border-t border-zinc-200 p-3 dark:border-zinc-800">
        <div className="flex gap-2">
          <textarea
            aria-label={t("Scrivi all'assistente")}
            className="field min-h-0 flex-1 resize-none"
            rows={2}
            value={text}
            placeholder={t("Per esempio: come do il venerdì libero a un docente?")}
            onChange={(e) => setText(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === "Enter" && !e.shiftKey) {
                e.preventDefault();
                if (configured) ask();
              }
            }}
          />
          <button className="btn btn-primary btn-icon self-end" title={t("Invia")} disabled={!configured || !text.trim() || busy} onClick={ask}>
            <Send className="size-4" />
          </button>
        </div>
      </div>
    </aside>
  );
}
