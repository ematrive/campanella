// Institutes opened recently (this computer only).
const KEY = "campanella:recent";

export interface Recent {
  path: string;
  name: string;
}

export function readRecent(): Recent[] {
  try {
    const v = JSON.parse(localStorage.getItem(KEY) ?? "[]");
    return Array.isArray(v) ? v.filter((r) => typeof r?.path === "string") : [];
  } catch {
    return [];
  }
}

function write(list: Recent[]) {
  try {
    localStorage.setItem(KEY, JSON.stringify(list.slice(0, 8)));
  } catch {
    /* not persisted */
  }
}

export function rememberRecent(r: Recent) {
  write([r, ...readRecent().filter((x) => x.path !== r.path)]);
}

export function forgetRecent(path: string): Recent[] {
  const list = readRecent().filter((x) => x.path !== path);
  write(list);
  return list;
}
