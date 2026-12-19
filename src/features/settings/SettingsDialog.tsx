// Language, theme, and which solver the app uses.
import { t, uiChoice, setUiLang, type UiLang } from "../../i18n";
import type { Info } from "../../lib/api";
import { Modal } from "../../lib/Modal";
import { setTheme, useTheme, type Theme } from "../../lib/theme";

export function SettingsDialog({ info, onClose }: { info: Info | null; onClose: () => void }) {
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
      {info && (
        <div className="space-y-1 text-sm text-zinc-500" data-engine={info.engine}>
          <div>{info.engine === "cp-sat" ? t("Motore: CP-SAT (OR-Tools), {n} processori.", { n: info.workers }) : t("Motore: Pumpkin (di riserva: CP-SAT non trovato).")}</div>
          <div>Campanella {info.version}</div>
        </div>
      )}
    </Modal>
  );
}
