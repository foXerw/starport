import { z } from 'zod';
import type { App } from './catalog';
import { closeTab, openTab, restoreTabs } from './workspace';

const id = z.string().regex(/^[a-zA-Z0-9_-]{1,64}$/);
const unit = z.number().finite().min(0).max(1);
export const rect = z.object({ x: unit, y: unit, w: unit, h: unit });
export type Rect = z.infer<typeof rect>;
const ids = z.array(id).max(300);
const layout = z.object({
  ids,
  active: id.nullable(),
  mode: z.enum(['tabs', 'split', 'windows']),
  pair: ids.max(2),
  order: ids,
  minimized: ids,
  max: id.nullable(),
  ratio: unit,
  boxes: z.array(z.object({ id, rect })).max(300),
});
export type Board = z.infer<typeof layout>;
export type Mode = Board['mode'];
const snapshot = z.object({ name: z.string().trim().min(1).max(28), board: layout });
export type Snapshot = z.infer<typeof snapshot>;
export const preferences = z.object({
  accent: z
    .string()
    .regex(/^#[0-9a-fA-F]{6}$/)
    .default('#ffda97'),
  dock: z.enum(['left', 'right', 'bottom']).default('left'),
  background: z.enum(['harbor', 'aurora', 'dusk', 'custom']).default('harbor'),
  wallpaper: z
    .string()
    .max(780000)
    .regex(/^(?:data:image\/webp;base64,UklGR[A-Za-z0-9+/]+=*)?$/)
    .default(''),
  recent: ids.max(12).default([]),
  counts: z
    .array(z.object({ id, n: z.number().int().min(1).max(1e9) }))
    .max(300)
    .default([]),
  snapshots: z.array(snapshot).max(20).default([]),
  todos: z
    .array(z.object({ text: z.string().max(120), done: z.boolean() }))
    .max(60)
    .default([]),
  note: z.string().max(4096).default(''),
  city: z.string().max(48).default(''),
  widgets: z.boolean().default(true),
});
export type Prefs = z.infer<typeof preferences>;
export const profileSchema = z.object({
  revision: z.number().int().nonnegative(),
  prefs: preferences,
  board: layout,
});
export type Profile = z.infer<typeof profileSchema>;
export const blank = (): Board => ({
  ids: [],
  active: null,
  mode: 'tabs',
  pair: [],
  order: [],
  minimized: [],
  max: null,
  ratio: 0.5,
  boxes: [],
});
export function clamp(n: number, min: number, max: number) {
  return Math.min(max, Math.max(min, n));
}
export function bounds(r: Rect, minW = 0.2, minH = 0.2): Rect {
  const w = clamp(r.w, Math.min(minW, 1), 1),
    h = clamp(r.h, Math.min(minH, 1), 1);
  return { x: clamp(r.x, 0, 1 - w), y: clamp(r.y, 0, 1 - h), w, h };
}
export function boxOf(b: Board, id: string): Rect {
  const offset = (b.ids.indexOf(id) % 5) * 0.054;
  return (
    b.boxes.find((x) => x.id === id)?.rect ?? { x: 0.046 + offset, y: 0.042 + offset, w: 0.7, h: 0.72 }
  );
}
export function place(b: Board, id: string, rect: Rect): Board {
  return { ...b, boxes: [...b.boxes.filter((x) => x.id !== id), { id, rect: bounds(rect) }], max: null };
}
function front(list: string[], id: string) {
  return [...list.filter((key) => key !== id), id];
}
export function activate(b: Board, id: string | null): Board {
  if (!id) return { ...b, active: null };
  const order = front(b.order, id),
    minimized = b.minimized.filter((key) => key !== id);
  let pair = b.pair.filter((key) => !minimized.includes(key));
  if (b.mode === 'split' && !pair.includes(id)) {
    if (pair.length === 2) pair[pair.indexOf(b.active ?? '') === 0 ? 0 : 1] = id;
    else pair = [...pair, id];
  }
  return { ...b, ...openTab(b, id), order, minimized, pair, max: b.max === id ? id : null };
}
export function setMode(b: Board, mode: Mode): Board {
  const active = b.active ?? b.order.at(-1) ?? null;
  const second = b.order
    .slice()
    .reverse()
    .find((id) => id !== active && !b.minimized.includes(id));
  const next = activate({ ...b, mode, pair: [], max: null }, active);
  return mode === 'split' && second ? { ...next, pair: [active!, second] } : next;
}
export function splitWith(b: Board, left: string, right: string): Board {
  const next = activate(activate({ ...b, mode: 'split', max: null }, left), right);
  return { ...next, pair: [left, right], ratio: 0.5 };
}
export function dismiss(b: Board, id: string, minimize = false): Board {
  const tabs = minimize ? b : closeTab(b, id);
  const order = b.order.filter((k) => k !== id);
  const minimized = minimize ? front(b.minimized, id) : b.minimized.filter((k) => k !== id);
  const pair = b.pair.filter((k) => k !== id);
  const next: Board = {
    ...b,
    ids: tabs.ids,
    order: minimize ? [id, ...order] : order,
    minimized,
    pair,
    boxes: minimize ? b.boxes : b.boxes.filter((x) => x.id !== id),
    max: b.max === id ? null : b.max,
  };
  if (b.active !== id) return next;
  const rest = order.filter((k) => !minimized.includes(k));
  const target =
    b.mode === 'tabs' && !minimize && tabs.active && !minimized.includes(tabs.active)
      ? tabs.active
      : (pair[0] ?? rest.at(-1) ?? null);
  return activate(next, target);
}
export function restoreBoard(apps: App[], saved: unknown, requested?: string | null): Board {
  const result = layout.safeParse(saved);
  const b = result.success ? result.data : blank();
  const tabs = restoreTabs(apps, saved, requested === undefined ? b.active : requested);
  const allowed = (list: string[]) => [...new Set(list.filter((id) => tabs.ids.includes(id)))];
  const minimized = allowed(b.minimized);
  const pair = allowed(b.pair).filter((id) => !minimized.includes(id));
  const boxes = b.boxes
    .filter((x) => tabs.ids.includes(x.id))
    .map((x) => ({ ...x, rect: bounds(x.rect) }));
  return activate(
    {
      ...b,
      ...tabs,
      order: allowed([...b.order, ...tabs.ids]),
      pair,
      boxes,
      minimized,
      ratio: clamp(b.ratio, 0.25, 0.75),
    },
    tabs.active,
  );
}
export function applyLayout(apps: App[], b: Board, saved: Board): Board {
  const next = restoreBoard(apps, saved);
  if (!next.ids.length) return b;
  // Keep other documents mounted and out of the way, never discard a working draft on layout switch.
  const other = b.ids.filter((id) => !next.ids.includes(id));
  return {
    ...next,
    ids: [...new Set([...b.ids, ...next.ids])],
    order: [...other, ...next.order],
    minimized: [...next.minimized, ...other],
    boxes: [...next.boxes, ...b.boxes.filter((x) => other.includes(x.id))],
  };
}
export function remember(p: Prefs, id: string): Prefs {
  const n = p.counts.find((c) => c.id === id)?.n ?? 0;
  return {
    ...p,
    recent: [id, ...p.recent.filter((k) => k !== id)].slice(0, 12),
    counts: [{ id, n: Math.min(1e9, n + 1) }, ...p.counts.filter((c) => c.id !== id)].slice(0, 300),
  };
}
export type Viewer = { key: string; name: string; admin: boolean };
