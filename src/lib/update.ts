// At startup: if GitHub has a newer release, offer to install it (signed with the project's
// updater key, see docs/rilascio.md). Silent when offline or in development.
import { ask } from "@tauri-apps/plugin-dialog";
import { relaunch } from "@tauri-apps/plugin-process";
import { check } from "@tauri-apps/plugin-updater";
import { t, uiLang } from "../i18n";
import { toast } from "./toast";

export async function checkForUpdate() {
  if (import.meta.env.DEV) return;
  try {
    const u = await check();
    if (!u) return;
    const ok = await ask(
      t("È disponibile Campanella {version} (hai la {current}).", { version: u.version, current: u.currentVersion }) +
        (notes(u.body) ? `\n\n${notes(u.body)}` : "") +
        `\n\n${t("Aggiornare ora? L'app si riavvierà.")}`,
      {
        title: t("Aggiornamento disponibile"),
        okLabel: t("Aggiorna"),
        cancelLabel: t("Più tardi"),
      },
    );
    if (!ok) return;
    toast(t("Download dell'aggiornamento…"));
    await u.downloadAndInstall();
    await relaunch();
  } catch (e) {
    console.warn("aggiornamenti:", e);
  }
}

/** The release notes in the language of the interface: the release body has the Italian and the
 *  English notes after the markers <!-- it --> and <!-- en --> (scripts/release-notes.mjs). */
export function notes(body: string | undefined): string {
  if (!body) return "";
  const part = body.split(/<!-- (it|en) -->/);
  const i = part.indexOf(uiLang());
  const text = (i >= 0 ? part[i + 1] : body).split("<!-- end -->")[0].trim();
  return text.length > 700 ? `${text.slice(0, 700)}…` : text;
}
