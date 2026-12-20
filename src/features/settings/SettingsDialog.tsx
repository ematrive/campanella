// Language, theme, who answers the AI requests (OpenRouter with a key, or an agent installed on
// the computer) and which solver the app uses.
import { openUrl } from "@tauri-apps/plugin-opener";
import { Loader2 } from "lucide-react";
import { useEffect, useState } from "react";
import { t, uiChoice, setUiLang, type UiLang } from "../../i18n";
import { aiEngine, aiModel, setAiEngine, setAiModel, type AiEngine } from "../../lib/aiModel";
import { api, type Agent, type Info } from "../../lib/api";
import { Modal } from "../../lib/Modal";
import { setTheme, useTheme, type Theme } from "../../lib/theme";
import { toast } from "../../lib/toast";
import { aiChanged, findAgents } from "../ai/common";

/** OpenRouter or one of the agents found on the computer, and «Prova». */
function AiEngineChoice() {
  const [engine, setEngine] = useState<AiEngine>(aiEngine());
  const [agents, setAgents] = useState<Agent[] | null>(null);
  const [testing, setTesting] = useState(false);
  useEffect(() => {
    findAgents(true).then(setAgents);
  }, []);
  const choose = (e: AiEngine) => {
    setEngine(e);
    setAiEngine(e);
    aiChanged();
  };
  const test = async () => {
    setTesting(true);
    try {
      const r = await api.aiTest(engine, aiModel());
      toast(t("{model} risponde.", { model: r.model }));
    } catch (e) {
      toast((e as Error).message, "error");
    } finally {
      setTesting(false);
    }
  };
  return (
    <fieldset className="mb-4" data-ai-engine={engine}>
      <legend className="label">{t("Chi risponde alle richieste all'AI")}</legend>
      <div className="space-y-1 text-sm">
        <label className="flex items-center gap-2">
          <input type="radio" name="ai-engine" checked={engine === "openrouter"} onChange={() => choose("openrouter")} />
          <span>{t("OpenRouter, con una chiave (a consumo)")}</span>
        </label>
        {agents === null ? (
          <p className="flex items-center gap-2 text-zinc-500">
            <Loader2 className="size-4 animate-spin" /> {t("Cerco gli agenti installati…")}
          </p>
        ) : (
          agents.map((a) => (
            <label key={a.kind} className={`flex items-center gap-2 ${a.path ? "" : "text-zinc-400"}`} data-agent={a.kind}>
              <input type="radio" name="ai-engine" disabled={!a.path} checked={engine === a.kind} onChange={() => choose(a.kind)} />
              <span>{a.name}</span>
              {a.path ? (
                <span className="text-xs text-zinc-500">{a.version ?? t("installato")}</span>
              ) : (
                <>
                  <span className="text-xs">{t("non installato")}</span>
                  <button type="button" className="text-xs text-sky-600 underline" onClick={() => openUrl(a.site)}>
                    {t("come installarlo")}
                  </button>
                </>
              )}
            </label>
          ))
        )}
      </div>
      {engine === "openrouter" ? (
        <div className="mt-3">
          <AiKey />
        </div>
      ) : (
        <p className="mt-2 text-xs text-zinc-500">{t("L'agente installato sul computer risponde con il tuo abbonamento o piano gratuito, con il suo modello predefinito; valgono i termini del suo servizio sui dati. Campanella lo avvia in una cartella temporanea vuota (Claude Code senza strumenti, Codex in sola lettura, Antigravity CLI nella sua sandbox); i nomi dei docenti partono come codici.")}</p>
      )}
      <button className="btn btn-sm mt-2" disabled={testing} onClick={test}>
        {testing && <Loader2 className="size-4 animate-spin" />} {t("Prova")}
      </button>
    </fieldset>
  );
}

function AiKey() {
  const [configured, setConfigured] = useState<boolean | null>(null);
  const [key, setKey] = useState("");
  const [models, setModels] = useState<{ id: string; name: string }[]>([]);
  useEffect(() => {
    api.aiStatus().then(
      (s) => {
        setConfigured(s.configured);
        setModels(s.models);
      },
      () => setConfigured(false),
    );
  }, []);
  const store = async (k: string | null) => {
    try {
      await api.aiKeySet(k);
      setConfigured(!!k);
      setKey("");
      aiChanged();
      toast(k ? t("Chiave salvata nel portachiavi del sistema.") : t("Chiave tolta."));
    } catch (e) {
      toast((e as Error).message, "error");
    }
  };
  return (
    <div data-ai-key={configured ? "yes" : "no"}>
      <label className="label" htmlFor="set-ai-key">
        {t("Chiave di OpenRouter (regole scritte a parole)")}
      </label>
      {configured ? (
        <div className="flex items-center gap-2 text-sm">
          <span className="flex-1 text-green-700 dark:text-green-400">{t("Chiave inserita.")}</span>
          <button className="btn btn-sm" onClick={() => store(null)}>
            {t("Togli la chiave")}
          </button>
        </div>
      ) : (
        <div className="flex gap-2">
          <input id="set-ai-key" className="field font-mono" type="password" placeholder="sk-or-…" value={key} onChange={(e) => setKey(e.target.value)} onKeyDown={(e) => e.key === "Enter" && key.trim() && store(key.trim())} />
          <button className="btn" disabled={!key.trim()} onClick={() => store(key.trim())}>
            {t("Salva")}
          </button>
        </div>
      )}
      <p className="mt-1 text-xs text-zinc-500">{t("Facoltativa: serve solo per trasformare in regole le richieste scritte a parole. Resta nel portachiavi del computer; all'AI non arrivano i nomi dei docenti.")}</p>
      {models.length > 0 && <AiModel models={models} />}
    </div>
  );
}

/** The model: one of the list, or any OpenRouter id written by hand ("Altro modello"). */
function AiModel({ models }: { models: { id: string; name: string }[] }) {
  const [model, setModel] = useState(aiModel() || models[0].id);
  const [other, setOther] = useState(!models.some((m) => m.id === model));
  const choose = (id: string) => {
    setModel(id);
    setAiModel(id === models[0].id ? "" : id);
  };
  return (
    <div className="mt-3">
      <label className="label" htmlFor="set-ai-model">
        {t("Modello dell'AI")}
      </label>
      <select
        id="set-ai-model"
        className="field"
        value={other ? "" : model}
        onChange={(e) => {
          const v = e.target.value;
          setOther(!v);
          if (v) choose(v);
        }}
      >
        {models.map((m, i) => (
          <option key={m.id} value={m.id}>
            {i === 0 ? t("{name} (consigliato)", { name: m.name }) : m.name}
          </option>
        ))}
        <option value="">{t("Altro modello di OpenRouter…")}</option>
      </select>
      {other && <input aria-label={t("Nome del modello su OpenRouter")} className="field mt-2 font-mono" placeholder="vendor/model" value={model} onChange={(e) => setModel(e.target.value)} onBlur={() => choose(model)} />}
      <p className="mt-1 text-xs text-zinc-500">{t("Il consigliato è veloce ed economico (pochi centesimi ogni cento richieste). Se il modello scelto non risponde, OpenRouter prova con un altro.")}</p>
    </div>
  );
}

export function SettingsDialog({ info, onClose, onNews }: { info: Info | null; onClose: () => void; onNews: () => void }) {
  const { theme } = useTheme();
  return (
    <Modal
      title={t("Impostazioni")}
      onClose={onClose}
      footer={
        <button className="btn btn-primary" onClick={onClose}>
          {t("Chiudi")}
        </button>
      }
    >
      <label className="label" htmlFor="set-lang">
        {t("Lingua")}
      </label>
      <select id="set-lang" className="field mb-4" value={uiChoice()} onChange={(e) => setUiLang(e.target.value as UiLang)}>
        <option value="system">{t("Come il sistema")}</option>
        <option value="it">Italiano</option>
        <option value="en">English</option>
      </select>
      <label className="label" htmlFor="set-theme">
        {t("Aspetto")}
      </label>
      <select id="set-theme" className="field mb-4" value={theme} onChange={(e) => setTheme(e.target.value as Theme)}>
        <option value="system">{t("Come il sistema")}</option>
        <option value="light">{t("Chiaro")}</option>
        <option value="dark">{t("Scuro")}</option>
      </select>
      <AiEngineChoice />
      {info && (
        <div className="space-y-1 text-sm text-zinc-500" data-engine={info.engine}>
          <div>{info.engine === "cp-sat" ? t("Motore: CP-SAT (OR-Tools), {n} processori.", { n: info.workers }) : t("Motore: Pumpkin (di riserva: CP-SAT non trovato).")}</div>
          <div className="flex items-center gap-2">
            <span>Campanella {info.version}</span>
            <button className="btn btn-sm" onClick={onNews}>
              {t("Novità")}
            </button>
          </div>
        </div>
      )}
    </Modal>
  );
}
