import { useEffect, useRef, useState, type MouseEvent } from 'react';
import {
  ArrowUpRight,
  House,
  LayoutGrid,
  Maximize,
  Minimize,
  Plus,
  RotateCw,
  Settings2,
  X,
} from 'lucide-react';
import type { App, Catalog } from '../../lib/catalog';
import { closeTab, launchHref, openTab, restoreTabs, type Tabs } from '../../lib/workspace';
import { AppIcon } from '../AppIcon';
import AppFrame from './AppFrame';
import Launcher from './Launcher';
import '../../styles/workspace.css';

const storageKey = 'starport:workspace:v1';

export default function Workspace({ initial }: { initial: Catalog }) {
  const [catalog, setCatalog] = useState(initial);
  const [tabs, setTabs] = useState<Tabs>({ ids: [], active: null });
  const [ready, setReady] = useState(false);
  const [fullscreen, setFullscreen] = useState(false);
  const [reload, setReload] = useState<Record<string, number>>({});
  const [notice, setNotice] = useState('');
  const strip = useRef<HTMLDivElement>(null);
  const input = useRef<HTMLInputElement>(null);
  const byId = new Map(catalog.apps.map((app) => [app.id, app]));
  const opened = tabs.ids.map((id) => byId.get(id)).filter((app): app is App => !!app);
  const active = opened.find((a) => a.id === tabs.active);
  const pinned = catalog.apps.filter((a) => a.pinned !== false);

  useEffect(() => {
    let saved: unknown;
    try {
      saved = JSON.parse(localStorage.getItem(storageKey) || 'null');
    } catch {}
    const requested = new URLSearchParams(location.search).get('app');
    const restored = restoreTabs(initial.apps, saved, requested);
    setTabs(restored);
    if (requested && !restored.active) setNotice('这个应用已下架或改为在新标签页打开。');
    setReady(true);
  }, [initial]);

  useEffect(() => {
    if (!ready) return;
    try {
      localStorage.setItem(storageKey, JSON.stringify({ ids: tabs.ids }));
    } catch {}
    const url = new URL(location.href);
    if (tabs.active) url.searchParams.set('app', tabs.active);
    else url.searchParams.delete('app');
    history.replaceState(history.state, '', url);
    document.title = (active ? active.name + ' · ' : '') + '工作空间 · 浮星坞';
    strip.current
      ?.querySelector('[aria-current="page"]')
      ?.scrollIntoView({ inline: 'nearest', block: 'nearest' });
  }, [ready, tabs, active?.name]);

  useEffect(() => {
    // Sync directory changes in place so editing metadata keeps the live documents.
    let pending: AbortController | undefined;
    async function sync() {
      pending?.abort();
      const controller = new AbortController();
      pending = controller;
      try {
        const response = await fetch('/api/apps', { signal: controller.signal });
        if (!response.ok) throw new Error();
        const next: Catalog = await response.json();
        if (controller.signal.aborted || next.revision === catalog.revision) return;
        setCatalog(next);
        setTabs((previous) => restoreTabs(next.apps, previous, previous.active));
        setNotice('');
      } catch {
        if (!controller.signal.aborted) setNotice('应用目录更新失败，稍后返回此页面时将重试。');
      }
    }
    const updated = (event: StorageEvent) => {
      if (event.key === 'starport:updated') void sync();
    };
    const visible = () => {
      if (document.visibilityState === 'visible') void sync();
    };
    window.addEventListener('storage', updated);
    document.addEventListener('visibilitychange', visible);
    return () => {
      pending?.abort();
      window.removeEventListener('storage', updated);
      document.removeEventListener('visibilitychange', visible);
    };
  }, [catalog.revision]);

  function select(id: string | null) {
    setNotice('');
    setTabs((previous) => openTab(previous, id));
  }
  function launch(e: MouseEvent<HTMLAnchorElement>, app: App) {
    if (app.openMode !== 'workspace' || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
    e.preventDefault();
    select(app.id);
  }
  function findApp() {
    select(null);
    requestAnimationFrame(() => {
      input.current?.focus();
      input.current?.select();
    });
  }
  useEffect(() => {
    const resize = () => setFullscreen(!!document.fullscreenElement);
    const key = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && !document.fullscreenElement) setFullscreen(false);
      if (
        e.key === '/' &&
        !e.ctrlKey &&
        !e.altKey &&
        !e.metaKey &&
        document.activeElement !== input.current
      ) {
        e.preventDefault();
        findApp();
      }
    };
    document.addEventListener('fullscreenchange', resize);
    document.addEventListener('keydown', key);
    return () => {
      document.removeEventListener('fullscreenchange', resize);
      document.removeEventListener('keydown', key);
    };
  }, []);
  async function toggleFullscreen() {
    if (document.fullscreenElement) return document.exitFullscreen();
    if (fullscreen) return setFullscreen(false);
    try {
      await document.documentElement.requestFullscreen();
    } catch {
      // Keep a compact view on devices without the Fullscreen API.
      setFullscreen(true);
    }
  }
  const fullTitle = fullscreen ? '退出全屏' : '全屏';
  return (
    <div className={'desk' + (fullscreen ? ' immersive' : '')}>
      <header className="desk-bar">
        <a href="/" aria-label="浮星坞首页" className="wordmark">
          <img src="/favicon.svg" width="33" alt="" />
          <span>Starport</span>
        </a>
        <button
          className="desk-launch"
          title="启动台"
          aria-label="启动台"
          aria-pressed={!active}
          onClick={() => select(null)}
        >
          <LayoutGrid size={17} />
          <span>启动台</span>
        </button>
        <div className="desk-tabs" ref={strip} role="group" aria-label="打开的应用">
          {opened.map((app) => (
            <div
              className="desk-tab"
              key={app.id}
              aria-current={active?.id === app.id ? 'page' : undefined}
            >
              <button
                title={app.name}
                aria-label={app.name}
                onClick={() => select(app.id)}
                aria-pressed={active?.id === app.id}
              >
                <AppIcon icon={app.icon} />
                <span>{app.name}</span>
              </button>
              <button
                className="tab-close"
                aria-label={'关闭' + app.name}
                title={'关闭' + app.name}
                onClick={() => setTabs((old) => closeTab(old, app.id))}
              >
                <X size={14} />
              </button>
            </div>
          ))}
        </div>
        <button
          className="tool new-tab"
          onClick={findApp}
          title="查找并打开应用 (/)"
          aria-label="打开应用"
        >
          <Plus size={19} />
        </button>
        <div className="desk-controls">
          {active && (
            <>
              <button
                className="tool"
                aria-label="刷新当前应用"
                title="刷新当前应用"
                onClick={() => setReload((old) => ({ ...old, [active.id]: (old[active.id] ?? 0) + 1 }))}
              >
                <RotateCw size={17} />
              </button>
              <a
                className="tool independent"
                href={active.url}
                target="_blank"
                rel="noopener noreferrer"
                aria-label="在新标签页打开"
                title="无法嵌入？在新标签页打开"
              >
                <ArrowUpRight size={18} />
                <span>独立打开</span>
              </a>
            </>
          )}
          <button className="tool" title={fullTitle} aria-label={fullTitle} onClick={toggleFullscreen}>
            {fullscreen ? <Minimize size={17} /> : <Maximize size={17} />}
          </button>
          <a className="tool return-home" href="/" title="返回首页" aria-label="返回首页">
            <House size={17} />
            <span>返回首页</span>
          </a>
        </div>
      </header>
      <aside className="desk-dock">
        <nav aria-label="固定应用">
          {pinned.map((app) => (
            <a
              {...launchHref(app)}
              key={app.id}
              onClick={(e) => launch(e, app)}
              aria-label={app.name}
              aria-current={active?.id === app.id ? 'page' : undefined}
              data-running={tabs.ids.includes(app.id)}
            >
              <AppIcon icon={app.icon} />
              {app.openMode !== 'workspace' && <ArrowUpRight className="launch-badge" size={12} />}
            </a>
          ))}
        </nav>
        <a
          href="/admin/"
          className="tool"
          target="_blank"
          rel="noopener noreferrer"
          title="管理应用"
          aria-label="管理应用"
        >
          <Settings2 size={20} />
        </a>
      </aside>
      <div className="desk-stage">
        <Launcher catalog={catalog} hidden={!!active} launch={launch} input={input} />
        {opened.map((app) => (
          <AppFrame key={app.id} app={app} active={active?.id === app.id} reload={reload[app.id] ?? 0} />
        ))}
        {notice && (
          <div className="desk-notice" role="status">
            {notice}
            <button aria-label="知道了" onClick={() => setNotice('')}>
              <X size={15} />
            </button>
          </div>
        )}
      </div>
    </div>
  );
}
