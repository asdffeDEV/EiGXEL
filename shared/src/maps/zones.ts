import { FIELD } from "./field.ts";
import { TOWN } from "./town.ts";
import type { GameMap, ZoneId } from "./types.ts";

export const ZONES: Record<ZoneId, GameMap> = { town: TOWN, field: FIELD };

export const isZoneId = (value: unknown): value is ZoneId => typeof value === "string" && Object.hasOwn(ZONES, value);
