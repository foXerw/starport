import type { App } from './catalog';

export function launchHref(app: App) {
  if (app.openMode === 'workspace') {
    return {
      href: '/workspace/?app=' + encodeURIComponent(app.id),
      title: '在工作空间打开 ' + app.name,
    };
  }
  return {
    href: app.url,
    target: '_blank',
    rel: 'noopener noreferrer',
    title: '在新标签页打开 ' + app.name,
  };
}

export function frameUrl(app: App) {
  if (!app.embedParams) return app.url;
  const url = new URL(app.url);
  const extra = new URLSearchParams(app.embedParams);
  for (const key of extra.keys()) url.searchParams.delete(key);
  for (const [key, value] of extra) url.searchParams.append(key, value);
  return url.href;
}

// Only published, explicitly embeddable catalog entries may create frames.
// Neither links nor browser storage provide a frame URL.
export interface Tabs {
  ids: string[];
  active: string | null;
}

export function restoreTabs(apps: App[], saved: unknown, requested: string | null): Tabs {
  const allowed = new Set(
    apps.filter((a) => a.published && a.openMode === 'workspace').map((a) => a.id),
  );
  const history =
    saved && typeof saved === 'object' && 'ids' in saved && Array.isArray(saved.ids) ? saved.ids : [];
  const ids = [...new Set<string>(history.filter((id) => allowed.has(id)))];
  const active = requested && allowed.has(requested) ? requested : null;
  if (active && !ids.includes(active)) ids.push(active);
  return { ids, active };
}

export function openTab(tabs: Tabs, id: string | null): Tabs {
  return { ids: id && !tabs.ids.includes(id) ? [...tabs.ids, id] : tabs.ids, active: id };
}

export function closeTab(tabs: Tabs, id: string): Tabs {
  const index = tabs.ids.indexOf(id);
  const ids = tabs.ids.filter((key) => key !== id);
  return { ids, active: tabs.active === id ? (ids[index] ?? ids[index - 1] ?? null) : tabs.active };
}
