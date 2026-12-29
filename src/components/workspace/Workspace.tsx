import { useEffect, useRef, useState, type MouseEvent, type CSSProperties } from 'react';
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
  Bell,
  PanelsTopLeft,
  Columns2,
  Search,
  History,
  LayoutDashboard,
  SlidersHorizontal,
} from 'lucide-react';
import type { App, Catalog } from '../../lib/catalog';
import { launchHref } from '../../lib/workspace';
import {
  activate,
  applyLayout,
  blank,
  dismiss,
  preferences,
  profileSchema,
  remember,
  restoreBoard,
  setMode,
  splitWith,
  type Board,
  type Mode,
  type Prefs,
  type Snapshot,
  type Viewer,
} from '../../lib/desktop';
import { AppIcon } from '../AppIcon';
import Launcher from './Launcher';
import { Divider, WindowPane } from './Windows';
import { Modal, Layouts, Palette, Settings, type Panel } from './Panels';
import { Widgets } from './Widgets';
import { useBridge } from './useBridge';
import { useDevice } from './useDevice';
import '../../styles/workspace.css';
import '../../styles/desktop.css';

export default function Workspace({ initial, viewer }: { initial: Catalog; viewer: Viewer | null }) {
  const [catalog, setCatalog] = useState(initial);
  const [b, set] = useState<Board>(blank);
  const [prefs, edit] = useState<Prefs>(() => preferences.parse({}));
  const [panel, show] = useState<Panel>(null);
  const [vertical, resize] = useState(false);
  const [ready, start] = useState(false);
  const [fullscreen, setFullscreen] = useState(false);
  const [notice, tell] = useState('');
  const [status, report] = useState('');
  const [revision, version] = useState(0);
  const [reload, setReload] = useState<Record<string, number>>({});
  const strip = useRef<HTMLDivElement>(null);
  const input = useRef<HTMLInputElement>(null);
  const store = 'starport:desktop:v2:' + (viewer?.key ?? 'guest');
  const apps = catalog.apps;
  const byId = new Map(apps.map((a) => [a.id, a]));
  const opened = b.ids.map((id) => byId.get(id)).filter((a): a is App => !!a);
  const active = byId.get(b.active ?? '');
  const device = useDevice(!!viewer?.admin, tell);
  const bridge = useBridge(
    apps,
    prefs.accent,
    select,
    device.notify,
    () => show('search'),
    (accent) => edit((old) => ({ ...old, accent })),
  );
  const patch = (changes: Partial<Prefs>) => edit((old) => ({ ...old, ...changes }));
  const [recent, showRecent] = useState(false);
  useEffect(() => {
    let saved: unknown;
    try {
      const data = JSON.parse(localStorage.getItem(store) || 'null');
      if (data) {
        edit(preferences.parse(data.prefs));
        version(Number(data.revision) || 0);
        saved = data.board;
      } else if (!viewer) saved = JSON.parse(localStorage.getItem('starport:workspace:v1') || 'null');
    } catch {}
    const requested = new URLSearchParams(location.search).get('app');
    const restored = restoreBoard(initial.apps, saved, requested);
    set(restored);
    if (requested && !restored.active) tell('这个应用已下架或改为在新标签页打开。');
    if (restored.active) edit((old) => remember(old, restored.active!));
    const mq = matchMedia('(max-width:760px)');
    const update = () => resize(mq.matches);
    update();
    mq.addEventListener('change', update);
    start(true);
    return () => mq.removeEventListener('change', update);
  }, []);
  useEffect(() => {
    if (!ready) return;
    const save = () => {
      try {
        localStorage.setItem(store, JSON.stringify({ prefs, board: b, revision }));
      } catch {
        tell('本机存储空间不足，布局可能无法保存。');
      }
    };
    // Debounce continuous resize gestures and flush immediately before leaving the page.
    const timer = setTimeout(save, 100);
    window.addEventListener('pagehide', save);
    return () => {
      clearTimeout(timer);
      window.removeEventListener('pagehide', save);
    };
  }, [ready, b, prefs, revision]);
  useEffect(() => {
    if (!ready) return;
    try {
      localStorage.setItem(
        'starport:offline',
        JSON.stringify(apps.filter((a) => !a.private).map(({ name, url }) => ({ name, url }))),
      );
    } catch {}
  }, [ready, apps]);
  useEffect(() => {
    if (!ready) return;
    const url = new URL(location.href);
    if (active) url.searchParams.set('app', active.id);
    else url.searchParams.delete('app');
    history.replaceState(history.state, '', url);
    document.title = (active ? active.name + ' · ' : '') + '工作空间 · 浮星坞';
    strip.current
      ?.querySelector('[aria-current="page"]')
      ?.scrollIntoView({ inline: 'nearest', block: 'nearest' });
  }, [ready, active?.id, active?.name, b.ids.length, vertical]);
  useEffect(() => {
    let pending: AbortController | undefined;
    async function sync() {
      pending?.abort();
      const controller = new AbortController();
      pending = controller;
      try {
        const res = await fetch('/api/apps', { signal: controller.signal });
        if (!res.ok) throw Error();
        const next: Catalog & { viewer: string | null; admin: boolean } = await res.json();
        if (controller.signal.aborted) return;
        if (next.viewer !== (viewer?.key ?? null) || next.admin !== !!viewer?.admin) {
          if (viewer || !document.querySelector('.desk-tab')) return location.reload();
          tell('身份已更新，请先保存草稿，再刷新工作空间以同步设置。');
          return;
        }
        if (next.revision === catalog.revision) return;
        setCatalog(next);
        set((old) => restoreBoard(next.apps, old));
        tell('');
      } catch {
        if (!controller.signal.aborted) tell('应用目录更新失败，稍后返回此页面时将重试。');
      }
    }
    const updated = (e: StorageEvent) => {
      if (['starport:updated', 'starport:identity'].includes(e.key ?? '')) void sync();
    };
    const visible = () => {
      if (document.visibilityState === 'visible') void sync();
    };
    const timer = viewer ? setInterval(visible, 60000) : undefined;
    window.addEventListener('storage', updated);
    document.addEventListener('visibilitychange', visible);
    return () => {
      pending?.abort();
      clearInterval(timer);
      window.removeEventListener('storage', updated);
      document.removeEventListener('visibilitychange', visible);
    };
  }, [catalog.revision]);
  async function syncProfile(write: boolean) {
    report('同步中…');
    try {
      const res = await fetch('/api/profile', {
        method: write ? 'PUT' : 'GET',
        headers: {
          'X-Starport': '1',
          'X-Starport-Profile': viewer!.key,
          'Content-Type': 'application/json',
        },
        body: write ? JSON.stringify({ prefs, board: b, revision }) : undefined,
      });
      const data = await res.json();
      if (!res.ok) return report(data.error || '同步失败');
      if (!data) return report('云端尚无设置，请先从另一台设备上传。');
      if (!write) {
        const profile = profileSchema.parse(data);
        edit(profile.prefs);
        set((old) => applyLayout(apps, old, profile.board));
      }
      version(data.revision);
      report((write ? '已上传' : '已拉取') + ' · 版本 ' + data.revision);
    } catch {
      report('同步失败，请检查网络和登录状态');
    }
  }
  function select(id: string | null) {
    tell('');
    show(null);
    set((old) => activate(old, id));
    if (id) edit((old) => remember(old, id));
  }
  function close(id: string, minimize = false) {
    set((old) => dismiss(old, id, minimize));
  }
  function launch(e: MouseEvent<HTMLAnchorElement>, app: App) {
    if (app.openMode !== 'workspace') {
      edit((old) => remember(old, app.id));
      return;
    }
    if (e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
    e.preventDefault();
    select(app.id);
  }
  function choose(app: App) {
    if (app.openMode === 'workspace') select(app.id);
    else {
      window.open(app.url, '_blank', 'noopener,noreferrer');
      edit((old) => remember(old, app.id));
      show(null);
    }
  }
  function split(left: string, right: string) {
    set((old) => splitWith(old, left, right));
    edit((old) => remember(remember(old, left), right));
    show(null);
  }
  function mode(m: Mode) {
    set((old) => setMode(old, m));
    show(null);
    if (!b.active && !b.ids.length)
      tell(m === 'split' ? '依次打开两个应用即可分屏。' : '选择应用即可开始。');
  }
  function restore(s: Snapshot) {
    show(null);
    const saved = restoreBoard(apps, s.board);
    if (!saved.ids.length) return tell('此布局中的应用均已下架或无法嵌入。');
    set((old) => applyLayout(apps, old, activate(saved, saved.active ?? saved.ids[0])));
  }
  function find() {
    select(null);
    requestAnimationFrame(() => {
      input.current?.focus();
      input.current?.select();
    });
  }
  useEffect(() => {
    const full = () => setFullscreen(!!document.fullscreenElement);
    const key = (e: KeyboardEvent) => {
      if (e.isComposing || document.querySelector('dialog[open]')) return;
      if (e.key === 'Escape' && !document.fullscreenElement) setFullscreen(false);
      if (e.key.toLowerCase() === 'k' && (e.ctrlKey || e.metaKey)) {
        e.preventDefault();
        show('search');
      }
      if (
        e.key === '/' &&
        !e.ctrlKey &&
        !e.altKey &&
        !e.metaKey &&
        !(e.target as Element)?.closest?.('input,textarea,select,[contenteditable]')
      ) {
        e.preventDefault();
        find();
      }
    };
    const focus = () =>
      setTimeout(() => {
        const id = document.activeElement?.closest<HTMLElement>('.pane:not([hidden])')?.dataset.id;
        if (id) set((old) => (old.active === id || !old.ids.includes(id) ? old : activate(old, id)));
      }, 0);
    document.addEventListener('fullscreenchange', full);
    document.addEventListener('keydown', key);
    window.addEventListener('blur', focus);
    return () => {
      document.removeEventListener('fullscreenchange', full);
      document.removeEventListener('keydown', key);
      window.removeEventListener('blur', focus);
    };
  }, []);
  async function toggleFullscreen() {
    if (document.fullscreenElement) return document.exitFullscreen();
    if (fullscreen) return setFullscreen(false);
    try {
      await document.documentElement.requestFullscreen();
    } catch {
      setFullscreen(true);
    }
  }
  const fullTitle = fullscreen ? '退出全屏' : '全屏';
  const writing = ['onepost', 'picmoor'].every((id) => byId.get(id)?.openMode === 'workspace');
  const favorites = [...prefs.counts].sort((a, b) => b.n - a.n).map((x) => x.id);
  const quick = (recent ? favorites : prefs.recent)
    .map((id) => byId.get(id))
    .filter((a): a is App => !!a)
    .slice(0, 4);
  const extras = (
    <div className="desk-quick">
      {writing && (
        <button className="writing" onClick={() => split('onepost', 'picmoor')}>
          <Columns2 size={16} />
          写作模式
        </button>
      )}
      {prefs.snapshots.map((s) => (
        <button key={s.name} onClick={() => restore(s)}>
          <LayoutDashboard size={15} />
          {s.name}
        </button>
      ))}
      {!!quick.length && (
        <>
          <button className="quick-switch" onClick={() => showRecent(!recent)}>
            <History size={14} />
            {recent ? '常用' : '最近'}
          </button>
          {quick.map((a) => (
            <a key={a.id} {...launchHref(a)} onClick={(e) => launch(e, a)}>
              <AppIcon icon={a.icon} />
              {a.name}
            </a>
          ))}
        </>
      )}
    </div>
  );
  return (
    <div
      className={'desk' + (fullscreen ? ' immersive' : '')}
      data-dock={prefs.dock}
      data-bg={prefs.background}
      style={
        {
          '--accent': prefs.accent,
          '--custom': prefs.wallpaper ? 'url("' + prefs.wallpaper + '")' : 'none',
        } as CSSProperties
      }
    >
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
              data-mini={b.minimized.includes(app.id)}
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
                onClick={() => close(app.id)}
              >
                <X size={14} />
              </button>
            </div>
          ))}
        </div>
        <button className="tool new-tab" onClick={find} title="查找并打开应用 (/)" aria-label="打开应用">
          <Plus size={19} />
        </button>
        <div className="desk-controls">
          {active && (
            <>
              <button
                className="tool refresh"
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
          <button
            className="tool command"
            aria-label="快捷搜索"
            title="快捷搜索 (Ctrl / ⌘ + K)"
            onClick={() => show('search')}
          >
            <Search size={16} />
            {!active && <span>Ctrl K</span>}
          </button>
          <button
            className="tool arrange"
            title="窗口布局与快照"
            aria-label="窗口布局"
            onClick={() => show('layouts')}
          >
            <PanelsTopLeft size={17} />
            <span>布局</span>
          </button>
          <button
            className="tool bell"
            title="通知中心"
            aria-label="通知中心"
            onClick={() => show('inbox')}
          >
            <Bell size={17} />
            {!!device.messages.length && <i />}
          </button>
          <button
            className="tool personalize"
            title="个性化与同步"
            aria-label="个性化与同步"
            onClick={() => show('settings')}
          >
            <SlidersHorizontal size={17} />
          </button>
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
          {apps
            .filter((a) => a.pinned !== false)
            .map((app) => (
              <a
                {...launchHref(app)}
                key={app.id}
                onClick={(e) => launch(e, app)}
                aria-label={app.name}
                aria-current={active?.id === app.id ? 'page' : undefined}
                data-running={b.ids.includes(app.id)}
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
      <div className="desk-stage" data-mode={vertical && b.mode === 'windows' ? 'tabs' : b.mode}>
        <Launcher
          catalog={catalog}
          hidden={!!active}
          launch={launch}
          input={input}
          extras={extras}
          widgets={
            prefs.widgets && (
              <Widgets
                share={bridge.shareNote}
                prefs={prefs}
                patch={patch}
                report={device.report}
                settings={() => show('settings')}
              />
            )
          }
        />
        {opened.map((app) => (
          <WindowPane
            key={app.id}
            app={app}
            b={b}
            set={set}
            vertical={vertical}
            select={select}
            close={close}
            reload={reload[app.id] ?? 0}
            hello={bridge.hello}
          />
        ))}
        {active && b.mode === 'split' && b.pair.length === 2 && (
          <Divider b={b} set={set} vertical={vertical} />
        )}
        {notice && (
          <div className="desk-notice" role="status">
            {notice}
            <button aria-label="知道了" onClick={() => tell('')}>
              <X size={15} />
            </button>
          </div>
        )}
      </div>
      {panel && (
        <Modal
          key={panel}
          title={
            { layouts: '窗口布局', search: '快捷搜索', settings: '个性化与同步', inbox: '通知中心' }[
              panel
            ]
          }
          close={() => show(null)}
        >
          {panel === 'search' && (
            <Palette apps={apps} board={b} prefs={prefs} choose={choose} panel={show} />
          )}
          {panel === 'layouts' && (
            <Layouts
              apps={apps}
              b={b}
              prefs={prefs}
              patch={patch}
              mode={mode}
              split={(id) => active && split(active.id, id)}
              restore={restore}
              vertical={vertical}
            />
          )}
          {panel === 'settings' && (
            <Settings
              prefs={prefs}
              patch={patch}
              viewer={viewer}
              sync={syncProfile}
              status={status}
              install={device.install}
              alerts={device.alerts}
              enable={() => {
                show(null);
                void device.enable();
              }}
            />
          )}
          {panel === 'inbox' && (
            <>
              {device.messages.length ? (
                <>
                  {device.messages.map((m, i) => (
                    <p key={i}>{m}</p>
                  ))}
                  <button onClick={device.clear}>清空通知</button>
                </>
              ) : (
                <p>暂无新通知。应用消息和服务状态变化会出现在这里。</p>
              )}
              <footer>
                <button onClick={() => show('settings')}>通知设置</button>
              </footer>
            </>
          )}
        </Modal>
      )}
      {bridge.dialog}
    </div>
  );
}
