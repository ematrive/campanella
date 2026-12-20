// Shared spaces (gym, labs: one class at a time) and the minutes it takes to go from one
// plesso to another.
import { ask } from "@tauri-apps/plugin-dialog";
import { Plus, Trash2 } from "lucide-react";
import { useState } from "react";
import { t } from "../../i18n";
import type { Problem } from "../../lib/api";
import { Empty, newId, Section } from "./common";

export function SpacesEditor({ problem: p, save }: { problem: Problem; save: (p: Problem) => Promise<void> }) {
  const [name, setName] = useState("");
  const add = async () => {
    if (!name.trim()) return;
    await save({ ...p, resources: [...p.resources, { id: newId(name, p.resources.map((r) => r.id)), name: name.trim() }] });
    setName("");
  };
  const rename = async (id: string, value: string) => {
    if (!value.trim()) return;
    await save({ ...p, resources: p.resources.map((r) => (r.id === id ? { ...r, name: value.trim() } : r)) });
  };
  const remove = async (id: string) => {
    const r = p.resources.find((x) => x.id === id)!;
    const n = p.activities.filter((a) => a.resource === id).length;
    if (!(await ask(n ? t("Eliminare {name}? {n} materie non lo useranno più.", { name: r.name, n }) : t("Eliminare {name}?", { name: r.name }), { title: t("Elimina spazio"), kind: "warning", okLabel: t("Elimina"), cancelLabel: t("Annulla") }))) return;
    await save({ ...p, resources: p.resources.filter((x) => x.id !== id), activities: p.activities.map((a) => (a.resource === id ? { ...a, resource: null } : a)) });
  };
  const minutes = (a: string, b: string) => p.travel.find((x) => (x.from === a && x.to === b) || (x.from === b && x.to === a))?.minutes;
  const setMinutes = async (a: string, b: string, value: string) => {
    const rest = p.travel.filter((x) => !((x.from === a && x.to === b) || (x.from === b && x.to === a)));
    const n = Number(value);
    await save({ ...p, travel: value === "" || !Number.isFinite(n) ? rest : [...rest, { from: a, to: b, minutes: Math.max(0, Math.min(180, Math.round(n))) }] });
  };
  const pairs = p.sites.flatMap((a, i) => p.sites.slice(i + 1).map((b) => [a, b] as const));
  return (
    <div className="space-y-8">
      <Section title={t("Spazi condivisi")} help={t("Palestre e laboratori: una classe alla volta. Nella materia si indica lo spazio che usa.")}>
        {!p.resources.length && <Empty>{t("Nessuno spazio condiviso.")}</Empty>}
        <ul className="space-y-2" data-resources>
          {p.resources.map((r) => (
            <li key={r.id} className="flex items-center gap-2">
              <input aria-label={t("Nome dello spazio")} className="field max-w-sm" defaultValue={r.name} onBlur={(e) => e.target.value !== r.name && rename(r.id, e.target.value)} />
              <span className="text-sm text-zinc-500">{t("{n} materie", { n: p.activities.filter((a) => a.resource === r.id).length })}</span>
              <button className="btn btn-icon" title={t("Elimina spazio")} onClick={() => remove(r.id)}>
                <Trash2 className="size-4" />
              </button>
            </li>
          ))}
        </ul>
        <div className="flex max-w-md gap-2">
          <input aria-label={t("Nuovo spazio")} className="field" placeholder={t("Per esempio: Palestra")} value={name} onChange={(e) => setName(e.target.value)} onKeyDown={(e) => e.key === "Enter" && add()} />
          <button className="btn" disabled={!name.trim()} onClick={add}>
            <Plus className="size-4" /> {t("Aggiungi")}
          </button>
        </div>
      </Section>

      <Section title={t("Spostamenti tra plessi")} help={t("Minuti per andare da un plesso all'altro: un docente non ha lezione in due plessi se non c'è il tempo per spostarsi.")}>
        {pairs.length === 0 ? (
          <Empty>{t("Con un solo plesso non ci sono spostamenti.")}</Empty>
        ) : (
          <table className="dtable max-w-xl" data-travel>
            <tbody>
              {pairs.map(([a, b]) => (
                <tr key={`${a.id}-${b.id}`}>
                  <td>
                    {a.name} ↔ {b.name}
                  </td>
                  <td className="w-40">
                    <input
                      aria-label={t("Minuti da {a} a {b}", { a: a.name, b: b.name })}
                      className="field w-24"
                      type="number"
                      min={0}
                      max={180}
                      placeholder={String(p.default_travel_minutes)}
                      defaultValue={minutes(a.id, b.id) ?? ""}
                      onBlur={(e) => String(minutes(a.id, b.id) ?? "") !== e.target.value && setMinutes(a.id, b.id, e.target.value)}
                    />{" "}
                    {t("minuti")}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
        {pairs.length > 0 && (
          <p className="text-sm text-zinc-500">
            {t("Dove non è indicato valgono")}{" "}
            <input
              aria-label={t("Minuti se non indicato")}
              className="field inline-block w-20"
              type="number"
              min={0}
              max={180}
              defaultValue={p.default_travel_minutes}
              onBlur={(e) => Number(e.target.value) !== p.default_travel_minutes && save({ ...p, default_travel_minutes: Math.max(0, Math.min(180, Math.round(Number(e.target.value) || 0))) })}
            />{" "}
            {t("minuti")}
          </p>
        )}
      </Section>
    </div>
  );
}
