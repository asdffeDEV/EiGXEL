import { MISTKEEP } from "./mistkeep.ts";
import type { Theme } from "./types.ts";

const THEMES = new Map<string, Theme>([MISTKEEP].map((theme) => [theme.id, theme]));

export function themeOf(id: string): Theme {
  const theme = THEMES.get(id);
  if (!theme) throw new Error(`ไม่รู้จักธีม ${id}`);
  return theme;
}
