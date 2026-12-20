// User guide inside the app: the chapters of docs/manuale (Italian) and docs/manual (English,
// same file names), bundled at build time with their screenshots, so the guide and the manual on
// GitHub are the same text. The interface language picks the folder.
import { openUrl } from "@tauri-apps/plugin-opener";
import { BookOpen, Loader2, Sparkles, X } from "lucide-react";
import { useEffect, useMemo, useRef, useState } from "react";
import { t, uiLang } from "../../i18n";
import { aiModel } from "../../lib/aiModel";
import { api } from "../../lib/api";
import { Markdown } from "../../lib/Markdown";
import { toast } from "../../lib/toast";
import { AiMissing, useAiConfigured } from "../ai/common";

const pages = import.meta.glob(["../../../docs/manuale/*.md", "../../../docs/manual/*.md"], { query: "?raw", import: "default", eager: true }) as Record<string, string>;
const images = import.meta.glob(["../../../docs/manuale/img/*.png", "../../../docs/manual/img/*.png"], { query: "?url", import: "default", eager: true }) as Record<string, string>;

export interface Chapter {
  file: string;
  title: string;
  text: string;
}

const folder = () => (uiLang() === "en" ? "manual" : "manuale");

/** The chapters in the interface language (read again when the app mounts with a new one). */
export function chapters(): Chapter[] {
  const dir = `../../../docs/${folder()}/`;
  return Object.entries(pages)
    .filter(([path]) => path.startsWith(dir))
    .map(([path, text]) => ({ file: path.split("/").pop()!, title: text.match(/^#\s+(.+)$/m)?.[1] ?? path, text }))
    .sort((a, b) => a.file.localeCompare(b.file));
}

/** An English screenshot missing falls back to the Italian one. */
const imageUrl = (src: string) => {
  const f = src.replace(/^\.\//, "");
  return images[`../../../docs/${folder()}/${f}`] ?? images[`../../../docs/manuale/${f}`];
};

const LAST = "campanella:guide";

/** `onAssistant`: with an institute open, «Chiedi alla guida» opens the «Assistente» column. */
export function Guide({ onClose, onAssistant }: { onClose: () => void; onAssistant?: () => void }) {
  const CHAPTERS = useMemo(chapters, []);
  const [file, setFile] = useState(() => {
    try {
      return localStorage.getItem(LAST) ?? CHAPTERS[0]?.file;
    } catch {
      return CHAPTERS[0]?.file;
    }
  });
  const [q, setQ] = useState("");
  // "Ask the guide": the question, the answer (Markdown), whether it is on screen.
  const [asking, setAsking] = useState(false);
  const [question, setQuestion] = useState("");
  const [answer, setAnswer] = useState<{ answer: string; model: string } | null>(null);
  const [busy, setBusy] = useState(false);
  const configured = useAiConfigured();
  const body = useRef<HTMLDivElement>(null);
  const chapter = CHAPTERS.find((c) => c.file === file) ?? CHAPTERS[0];

  useEffect(() => {
    try {
      if (file) localStorage.setItem(LAST, file);
    } catch {
      /* not persisted */
    }
    body.current?.scrollTo({ top: 0 });
  }, [file]);
  useEffect(() => {
    const k = (e: KeyboardEvent) => e.key === "Escape" && onClose();
    window.addEventListener("keydown", k);
    return () => window.removeEventListener("keydown", k);
  }, [onClose]);

  const found = useMemo(() => {
    const t = q.trim().toLowerCase();
    return t.length < 2 ? null : CHAPTERS.filter((c) => c.text.toLowerCase().includes(t));
  }, [q]);

  if (!chapter) return null;
  const idx = CHAPTERS.indexOf(chapter);
  const go = (href: string) => {
    const f = href.split("#")[0].replace(/^\.\//, "");
    if (CHAPTERS.some((c) => c.file === f)) {
      setFile(f);
      setAsking(false);
    }
  };
  const ask = async () => {
    setBusy(true);
    setAnswer(null);
    try {
      setAnswer(await api.aiHelp(question.trim(), CHAPTERS.map((c) => ({ file: c.file, text: c.text })), uiLang(), aiModel()));
    } catch (e) {
      toast((e as Error).message, "error");
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="anim-fade fixed inset-0 z-40 flex bg-black/30 p-6" onMouseDown={(e) => e.target === e.currentTarget && onClose()}>
      <div className="anim-pop mx-auto flex h-full w-full max-w-6xl overflow-hidden rounded-xl bg-white shadow-2xl dark:bg-zinc-950">
        <nav className="relative flex shrink-0 flex-col border-r border-zinc-200 bg-zinc-50 dark:border-zinc-800 dark:bg-zinc-900" style={{ width: 250 }}>
          <div className="flex items-center gap-2 px-4 pt-4 pb-2 font-semibold">
            <BookOpen className="size-5 text-sky-600" /> {t("Guida")}
          </div>
          <div className="space-y-2 px-3 pb-2">
            <input className="field" placeholder={t("Cerca nella guida")} value={q} onChange={(e) => setQ(e.target.value)} />
            <button className={`btn w-full ${asking ? "btn-primary" : ""}`} onClick={() => (onAssistant ? onAssistant() : setAsking(true))}>
              <Sparkles className="size-4" /> {t("Chiedi alla guida")}
            </button>
          </div>
          <ul className="min-h-0 flex-1 overflow-auto px-2 pb-3">
            {(found ?? CHAPTERS).map((c) => (
              <li key={c.file}>
                <button className={`w-full rounded-md px-3 py-1.5 text-left ${c.file === chapter.file && !asking ? "bg-sky-600 text-white" : "hover:bg-zinc-200 dark:hover:bg-zinc-800"}`} onClick={() => (setFile(c.file), setAsking(false))}>
                  {c.title}
                </button>
              </li>
            ))}
            {found?.length === 0 && <li className="px-3 py-2 text-sm text-zinc-500">{t("Niente trovato.")}</li>}
          </ul>
          <div className="border-t border-zinc-200 px-4 py-2 text-xs text-zinc-500 dark:border-zinc-800">Campanella {__APP_VERSION__}</div>
        </nav>
        <div className="flex min-w-0 flex-1 flex-col">
          <div className="flex justify-end px-3 pt-3">
            <button className="rounded p-1.5 text-zinc-500 hover:bg-zinc-100 dark:hover:bg-zinc-800" title={t("Chiudi (Esc)")} onClick={onClose}>
              <X className="size-5" />
            </button>
          </div>
          <div ref={body} className="min-h-0 flex-1 overflow-auto px-10 pb-10">
            {asking ? (
              <div className="mx-auto max-w-3xl" data-ask>
                <h1 className="mb-2 text-2xl font-semibold">{t("Chiedi alla guida")}</h1>
                <p className="mb-3 text-sm text-zinc-500">{t("Scrivi una domanda su come usare Campanella: l'AI risponde con il manuale e indica i capitoli da leggere. Parte solo la domanda, con il manuale: niente dati della scuola (non scrivere nomi di docenti).")}</p>
                <AiMissing configured={configured} />
                <textarea aria-label={t("La tua domanda")} className="field" rows={3} value={question} onChange={(e) => setQuestion(e.target.value)} placeholder={t("Per esempio: come faccio a dare il sabato libero a un docente?")} onKeyDown={(e) => e.key === "Enter" && (e.metaKey || e.ctrlKey) && question.trim() && configured && ask()} />
                <button className="btn btn-primary mt-2" disabled={!configured || !question.trim() || busy} onClick={ask}>
                  {busy ? <Loader2 className="size-4 animate-spin" /> : <Sparkles className="size-4" />} {t("Chiedi")}
                </button>
                {answer && (
                  <div className="mt-4 rounded-md bg-zinc-50 p-3 dark:bg-zinc-900" data-answer>
                    <Markdown text={answer.answer} imgSrc={() => undefined} onLink={(href) => (/^https?:/.test(href) ? openUrl(href) : go(href))} />
                    <p className="mt-2 text-xs text-zinc-500">{t("Risposta di {model}: controlla sul capitolo indicato.", { model: answer.model })}</p>
                  </div>
                )}
              </div>
            ) : (
            <div className="mx-auto max-w-3xl">
              <Markdown text={chapter.text} imgSrc={imageUrl} onLink={(href) => (/^https?:/.test(href) ? openUrl(href) : go(href))} />
              <div className="mt-10 flex justify-between border-t border-zinc-200 pt-4 dark:border-zinc-800">
                {idx > 0 ? (
                  <button className="btn" onClick={() => setFile(CHAPTERS[idx - 1].file)}>
                    ← {CHAPTERS[idx - 1].title}
                  </button>
                ) : (
                  <span />
                )}
                {idx < CHAPTERS.length - 1 && (
                  <button className="btn btn-primary" onClick={() => setFile(CHAPTERS[idx + 1].file)}>
                    {CHAPTERS[idx + 1].title} →
                  </button>
                )}
              </div>
            </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
