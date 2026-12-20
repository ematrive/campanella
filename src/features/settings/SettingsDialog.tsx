// Language, theme, the OpenRouter key (rules written in plain words) and which solver the app
// uses.
import { useEffect, useState } from "react";
import { t, uiChoice, setUiLang, type UiLang } from "../../i18n";
import { aiModel, setAiModel } from "../../lib/aiModel";
import { api, type Info } from "../../lib/api";
import { Modal } from "../../lib/Modal";
import { setTheme, useTheme, type Theme } from "../../lib/theme";
import { toast } from "../../lib/toast";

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
      toast(k ? t("Chiave salvata nel portachiavi del sistema.") : t("Chiave tolta."));
    } catch (e) {
      toast((e as Error).message, "error");
    }
  };
  return (
    <div className="mb-4" data-ai-key={configured ? "yes" : "no"}>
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
      <AiKey />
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
