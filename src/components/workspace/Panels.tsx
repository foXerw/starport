import { useEffect, useState, useRef, type ReactNode } from 'react';
import {
  ArrowUpRight,
  LayoutPanelLeft,
  Columns2,
  PanelsTopLeft,
  X,
  Search,
  Check,
  Trash2,
  Plus,
  CloudUpload,
  CloudDownload,
  Download,
  Bell,
  ChevronRight,
  Settings2,
  Copy,
} from 'lucide-react';
import type { App } from '../../lib/catalog';
import type { Board, Mode, Prefs, Snapshot, Viewer } from '../../lib/desktop';
import { AppIcon } from '../AppIcon';
import type { Patch } from './Widgets';
export type Panel = 'search' | 'settings' | 'layouts' | 'inbox' | null;
export function Modal({
  title,
  close,
  children,
}: {
  title: string;
  close: () => void;
  children: ReactNode;
}) {
  const ref = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    const d = ref.current!;
    d.showModal();
    d.querySelector<HTMLInputElement>('input[type=search]')?.focus();
    return () => d.close();
  }, []);
  return (
    <dialog
      className="desk-modal"
      ref={ref}
      onCancel={(e) => {
        e.preventDefault();
        close();
      }}
      onClick={(e) => {
        if (e.target === ref.current) close();
      }}
      aria-label={title}
    >
      <div>
        <header>
          <h2>{title}</h2>
          <button aria-label="关闭面板" onClick={close}>
            <X size={18} />
          </button>
        </header>
        {children}
      </div>
    </dialog>
  );
}
export function Palette({
  apps,
  board,
  prefs,
  choose,
  panel,
}: {
  apps: App[];
  board: Board;
  prefs: Prefs;
  choose: (a: App) => void;
  panel: (p: Panel) => void;
}) {
  const [q, search] = useState('');
  const [index, select] = useState(0);
  const usage = (a: App) => prefs.counts.find((c) => c.id === a.id)?.n ?? 0;
  const list = apps
    .filter((a) =>
      [a.name, a.description, new URL(a.url).hostname].some((s) =>
        s.toLowerCase().includes(q.trim().toLowerCase()),
      ),
    )
    .sort((a, b) => usage(b) - usage(a));
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    ref.current?.querySelector('.chosen')?.scrollIntoView({ block: 'nearest' });
  }, [index]);
  return (
    <>
      <div className="palette-search">
        <Search size={18} />
        <input
          type="search"
          value={q}
          placeholder="输入应用名称、域名或描述"
          aria-label="查找应用"
          onChange={(e) => {
            search(e.target.value);
            select(0);
          }}
          onKeyDown={(e) => {
            if (!list.length || e.nativeEvent.isComposing) return;
            if (e.key === 'Enter') choose(list[index] ?? list[0]);
            if (['ArrowDown', 'ArrowUp'].includes(e.key)) {
              e.preventDefault();
              select((index + (e.key === 'ArrowDown' ? 1 : -1) + list.length) % list.length);
            }
          }}
        />
        <kbd>↵</kbd>
      </div>
      <div className="palette-list" ref={ref}>
        {list.map((a, i) => (
          <button className={index === i ? 'chosen' : ''} key={a.id} onClick={() => choose(a)}>
            <AppIcon icon={a.icon} />
            <strong>{a.name}</strong>
            <small>
              {board.ids.includes(a.id)
                ? '已打开'
                : a.openMode === 'workspace'
                  ? new URL(a.url).hostname
                  : '新标签页'}
            </small>
            {a.openMode !== 'workspace' && <ArrowUpRight size={14} />}
          </button>
        ))}
        {!list.length && <p>未找到应用</p>}
      </div>
      <footer>
        <button onClick={() => panel('layouts')}>
          <Columns2 size={15} />
          布局
        </button>
        <button onClick={() => panel('inbox')}>
          <Bell size={15} />
          通知
        </button>
        <button onClick={() => panel('settings')}>
          <Settings2 size={15} />
          设置
        </button>
      </footer>
    </>
  );
}
export function Layouts({
  apps,
  b,
  prefs,
  patch,
  mode,
  split,
  restore,
  vertical,
}: {
  apps: App[];
  b: Board;
  prefs: Prefs;
  patch: Patch;
  mode: (m: Mode) => void;
  split: (id: string) => void;
  restore: (s: Snapshot) => void;
  vertical: boolean;
}) {
  const [name, edit] = useState('');
  const [pick, choose] = useState(false);
  const layouts = [
    ['tabs', '单窗口', LayoutPanelLeft],
    ['split', '分屏', Columns2],
    ['windows', '自由窗口', PanelsTopLeft],
  ] as const;
  const others = apps.filter((a) => a.openMode === 'workspace' && a.id !== b.active);
  return (
    <>
      <div className="choices">
        {layouts.map(([value, label, Icon]) => (
          <button
            key={value}
            aria-pressed={b.mode === value}
            disabled={value === 'windows' && vertical}
            onClick={() => (value === 'split' && b.active ? choose(!pick) : mode(value))}
          >
            <Icon size={22} />
            {label}
          </button>
        ))}
      </div>
      {pick ? (
        <>
          <h3>选择与 {apps.find((a) => a.id === b.active)?.name} 分屏的应用</h3>
          <div className="palette-list">
            {others.map((a) => (
              <button key={a.id} onClick={() => split(a.id)}>
                <AppIcon icon={a.icon} />
                {a.name}
              </button>
            ))}
            {!others.length && <p>请先在后台再启用一个可嵌入的应用。</p>}
          </div>
        </>
      ) : (
        <p>
          {vertical
            ? '小屏幕支持上下分屏，自由窗口暂以单窗口显示。'
            : '分屏可拖动中线。自由窗口可拖动标题栏，靠左右边缘吸附，靠顶部最大化。'}
        </p>
      )}
      <h3>布局快照</h3>
      {b.active && (
        <form
          onSubmit={(e) => {
            e.preventDefault();
            if (
              !name.trim() ||
              prefs.snapshots.length >= 20 ||
              prefs.snapshots.some((s) => s.name === name.trim())
            )
              return;
            const ids = b.ids.filter((id) => !b.minimized.includes(id));
            const board = {
              ...b,
              ids,
              order: b.order.filter((id) => ids.includes(id)),
              boxes: b.boxes.filter((x) => ids.includes(x.id)),
              minimized: [],
            };
            patch({ snapshots: [...prefs.snapshots, { name: name.trim(), board }] });
            edit('');
          }}
        >
          <input
            placeholder="给当前布局起个名字"
            aria-label="快照名称"
            maxLength={28}
            value={name}
            onChange={(e) => edit(e.target.value)}
          />
          <button
            className="solid"
            disabled={
              !name.trim() ||
              prefs.snapshots.length >= 20 ||
              prefs.snapshots.some((s) => s.name === name.trim())
            }
          >
            <Plus size={15} />
            保存快照
          </button>
        </form>
      )}
      {prefs.snapshots.some((s) => s.name === name.trim()) && <p>这个名称已使用，请换一个。</p>}
      {prefs.snapshots.length >= 20 && <p>最多保存 20 个快照。</p>}
      {!prefs.snapshots.length && (
        <p>打开应用后可保存布局。快照记录窗口位置和比例，不包含应用内的草稿。</p>
      )}
      {prefs.snapshots.map((s) => (
        <div className="saved" key={s.name}>
          <button onClick={() => restore(s)}>
            <Copy size={15} />
            {s.name}
            <small>{s.board.ids.length} 个应用</small>
          </button>
          <button
            aria-label={'删除快照' + s.name}
            onClick={() => patch({ snapshots: prefs.snapshots.filter((a) => a !== s) })}
          >
            <Trash2 size={15} />
          </button>
        </div>
      ))}
    </>
  );
}
async function imageData(file: File) {
  if (!/^image\/(png|jpeg|webp)$/.test(file.type) || file.size > 8 * 1024 * 1024) throw Error();
  const bitmap = await createImageBitmap(file);
  const canvas = document.createElement('canvas');
  const scale = Math.min(1, 1800 / bitmap.width, 1200 / bitmap.height);
  canvas.width = bitmap.width * scale;
  canvas.height = bitmap.height * scale;
  canvas.getContext('2d')!.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
  bitmap.close();
  const result = canvas.toDataURL('image/webp', 0.78);
  if (!result.startsWith('data:image/webp;') || result.length > 780000) throw Error();
  return result;
}
export function Settings({
  prefs: p,
  patch,
  viewer,
  sync,
  status,
  install,
  alerts,
  enable,
}: {
  prefs: Prefs;
  patch: Patch;
  viewer: Viewer | null;
  sync: (write: boolean) => void;
  status: string;
  install: (() => void) | null;
  alerts: boolean;
  enable: () => void;
}) {
  const [error, set] = useState('');
  return (
    <>
      <h3>桌面壁纸</h3>
      <div className="wallpapers">
        {(
          [
            ['harbor', '星港'],
            ['aurora', '极光'],
            ['dusk', '暮色'],
          ] as const
        ).map(([id, name]) => (
          <button
            key={id}
            data-bg={id}
            aria-pressed={p.background === id}
            onClick={() => patch({ background: id })}
          >
            {name}
          </button>
        ))}
        <label>
          上传壁纸
          <input
            type="file"
            accept="image/jpeg,image/png,image/webp"
            onChange={async (e) => {
              const file = e.target.files?.[0];
              if (!file) return;
              try {
                patch({ wallpaper: await imageData(file), background: 'custom' });
                set('');
              } catch {
                set('请使用 8 MB 以内的 JPG、PNG 或 WebP，压缩后需小于 570 KB。');
              }
            }}
          />
        </label>
      </div>
      {error && <p role="alert">{error}</p>}
      {p.wallpaper && (
        <div className="row">
          <button onClick={() => patch({ background: 'custom' })}>使用上传的壁纸</button>
          <button onClick={() => patch({ background: 'harbor', wallpaper: '' })}>移除壁纸</button>
        </div>
      )}
      <h3>主题色</h3>
      <div className="swatches">
        {['#ffda97', '#8ce0cc', '#88bdff', '#bbabff', '#ffacbc'].map((color) => (
          <button
            key={color}
            aria-label={color}
            style={{ background: color }}
            onClick={() => patch({ accent: color })}
          >
            {color === p.accent && <Check size={16} />}
          </button>
        ))}
        <input
          type="color"
          value={p.accent}
          aria-label="自定义主题色"
          onChange={(e) => patch({ accent: e.target.value })}
        />
      </div>
      <h3>应用栏位置</h3>
      <div className="choices">
        {(
          [
            ['left', '左侧'],
            ['bottom', '底部'],
            ['right', '右侧'],
          ] as const
        ).map(([id, name]) => (
          <button aria-pressed={p.dock === id} key={id} onClick={() => patch({ dock: id })}>
            {name}
          </button>
        ))}
      </div>
      <label>
        <input
          type="checkbox"
          checked={p.widgets}
          onChange={(e) => patch({ widgets: e.target.checked })}
        />
        显示桌面小组件
      </label>
      <form
        onSubmit={(e) => {
          e.preventDefault();
          patch({ city: String(new FormData(e.currentTarget).get('city')).trim() });
        }}
      >
        <input
          name="city"
          aria-label="天气城市"
          maxLength={48}
          defaultValue={p.city}
          placeholder="天气城市，留空关闭"
        />
        <button>保存城市</button>
      </form>
      <p>启用天气后，浏览器将向 Open-Meteo 查询所填城市的天气。</p>
      <h3>{viewer ? viewer.name : '访客'} · 个人空间</h3>
      {viewer ? (
        <>
          <div className="row">
            <button onClick={() => sync(true)}>
              <CloudUpload size={16} />
              上传设置
            </button>
            <button onClick={() => sync(false)}>
              <CloudDownload size={16} />
              拉取设置
            </button>
          </div>
          <p>同步布局、快照、便签、待办、使用记录和外观。拉取会替换本机设置，应用内容不会上传。</p>
          <p role="status">{status}</p>
        </>
      ) : (
        <p>
          当前设置仅保存在此设备。通过 Cloudflare Access
          登录或登录管理后台后，重新打开工作空间即可跨设备同步。
        </p>
      )}
      <div className="row">
        <button onClick={() => patch({ recent: [], counts: [] })}>清空使用记录</button>
        <a href="/admin/" target="_blank" rel="noopener">
          管理后台
          <ChevronRight size={14} />
        </a>
      </div>
      <h3>设备</h3>
      <div className="row">
        <button onClick={enable}>
          <Bell size={16} />
          {alerts ? '关闭系统通知' : '开启系统通知'}
        </button>
        {install && (
          <button onClick={install}>
            <Download size={16} />
            安装浮星坞
          </button>
        )}
      </div>
      <p>
        {install
          ? '安装后可从电脑或手机桌面启动。'
          : '可从支持安装的浏览器菜单选择「安装应用」或「添加到主屏幕」。'}
      </p>
    </>
  );
}
