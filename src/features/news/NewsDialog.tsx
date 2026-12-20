// What's new: the releases after `since` (after an update), or all of them (from Settings).
import { openUrl } from "@tauri-apps/plugin-opener";
import { t, useUiLang } from "../../i18n";
import { newer, releases } from "../../lib/changelog";
import { Markdown } from "../../lib/Markdown";
import { Modal } from "../../lib/Modal";

export function NewsDialog({ since, onClose }: { since?: string; onClose: () => void }) {
  const lang = useUiLang();
  const list = releases(lang).filter((r) => !since || newer(r.version, since));
  return (
    <Modal
      wide
      title={since ? t("Novità di questo aggiornamento") : t("Novità")}
      onClose={onClose}
      footer={
        <button className="btn btn-primary" onClick={onClose}>
          {t("Chiudi")}
        </button>
      }
    >
      <div data-news>
        {list.length === 0 && <p className="text-sm text-zinc-500">{t("Nessuna versione rilasciata per ora.")}</p>}
        {list.map((r) => (
          <section key={r.version} data-release={r.version} className="mb-6 last:mb-0">
            <h3 className="text-base font-semibold">{t("Versione {title}", { title: r.title })}</h3>
            <Markdown text={r.text} imgSrc={() => undefined} onLink={(href) => /^https?:/.test(href) && openUrl(href)} />
          </section>
        ))}
      </div>
    </Modal>
  );
}
