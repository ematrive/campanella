// Shared by the features that use the AI (OpenRouter): whether the key is there, and what was sent.
import { useEffect, useState } from "react";
import { t } from "../../i18n";
import { api } from "../../lib/api";

/** null while asking the backend. */
export function useAiConfigured(): boolean | null {
  const [configured, setConfigured] = useState<boolean | null>(null);
  useEffect(() => {
    api.aiStatus().then((s) => setConfigured(s.configured), () => setConfigured(false));
  }, []);
  return configured;
}

export function AiMissing({ configured }: { configured: boolean | null }) {
  if (configured !== false) return null;
  return <p className="mb-3 rounded-md bg-amber-50 p-2 text-sm text-amber-800 dark:bg-amber-950 dark:text-amber-300">{t("Per usare l'AI serve una chiave di OpenRouter: inseriscila nelle Impostazioni (la rotella in alto).")}</p>;
}

/** Exactly what left the computer, folded. */
export function Sent({ sent, model }: { sent: string; model: string }) {
  return (
    <details className="text-xs text-zinc-500" data-sent>
      <summary className="cursor-pointer">{t("Inviato a {model}:", { model })}</summary>
      <pre className="mt-1 max-h-40 overflow-auto rounded bg-zinc-50 p-2 font-sans whitespace-pre-wrap dark:bg-zinc-800/50">{sent}</pre>
    </details>
  );
}
