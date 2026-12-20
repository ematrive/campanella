// Shared by the features that use the AI: whether the chosen engine can answer (the OpenRouter
// key, or the agent installed on the computer), and what was sent.
import { useEffect, useState } from "react";
import { t } from "../../i18n";
import { aiEngine } from "../../lib/aiModel";
import { api, type Agent } from "../../lib/api";

// The agents are looked for once (it runs them with --version); Settings looks again.
let agents: Promise<Agent[]> | null = null;
export function findAgents(again = false): Promise<Agent[]> {
  if (!agents || again) agents = api.aiAgents().catch(() => []);
  return agents;
}

const CHANGED = "campanella:ai-changed";
/** Settings changed the engine or the key: open windows look again. */
export const aiChanged = () => window.dispatchEvent(new CustomEvent(CHANGED));

/** null while asking the backend. */
export function useAiConfigured(): boolean | null {
  const [configured, setConfigured] = useState<boolean | null>(null);
  useEffect(() => {
    let live = true;
    const check = () => {
      const engine = aiEngine();
      const set = (v: boolean) => live && setConfigured(v);
      if (engine === "openrouter") api.aiStatus().then((s) => set(s.configured), () => set(false));
      else findAgents().then((list) => set(!!list.find((a) => a.kind === engine)?.path));
    };
    check();
    window.addEventListener(CHANGED, check);
    return () => {
      live = false;
      window.removeEventListener(CHANGED, check);
    };
  }, []);
  return configured;
}

export function AiMissing({ configured }: { configured: boolean | null }) {
  if (configured !== false) return null;
  const engine = aiEngine();
  const names: Record<string, string> = { claude: "Claude Code", codex: "Codex", agy: "Antigravity CLI" };
  return (
    <p className="mb-3 rounded-md bg-amber-50 p-2 text-sm text-amber-800 dark:bg-amber-950 dark:text-amber-300">
      {engine === "openrouter" ? t("Per usare l'AI serve una chiave di OpenRouter: inseriscila nelle Impostazioni (la rotella in alto).") : t("{name} non è installato su questo computer: scegli un altro motore dell'AI nelle Impostazioni.", { name: names[engine] })}
    </p>
  );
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
