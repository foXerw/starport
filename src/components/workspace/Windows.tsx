import {
  useState,
  type Dispatch,
  type SetStateAction,
  type PointerEvent,
  type CSSProperties,
} from 'react';
import { Minus, Square, X, Copy, Columns2 } from 'lucide-react';
import {
  activate,
  boxOf,
  place,
  bounds,
  clamp,
  setMode,
  type Board,
  type Rect,
} from '../../lib/desktop';
import type { App } from '../../lib/catalog';
import AppFrame from './AppFrame';
import { AppIcon } from '../AppIcon';
type Update = Dispatch<SetStateAction<Board>>;
const pct = (x: number) => x * 100 + '%';
const pos = (r: Rect): CSSProperties => ({
  left: pct(r.x),
  top: pct(r.y),
  width: pct(r.w),
  height: pct(r.h),
});
const snaps: Record<string, Rect> = {
  left: { x: 0, y: 0, w: 0.5, h: 1 },
  right: { x: 0.5, y: 0, w: 0.5, h: 1 },
  top: { x: 0, y: 0, w: 1, h: 1 },
};

// Capture the gesture above the child browsing contexts. A move never reorders iframe nodes.
function track(
  event: PointerEvent<HTMLElement>,
  move: (x: number, y: number) => void,
  end: (commit: boolean) => void,
) {
  if (event.button !== 0 || !event.isPrimary) return;
  const node = event.currentTarget;
  const controller = new AbortController();
  const opts = { capture: true, signal: controller.signal };
  const pointer = event.pointerId;
  const finish = (e: Event) => {
    if ('pointerId' in e && e.pointerId !== pointer) return;
    controller.abort();
    document.body.classList.remove('desk-moving');
    end(e.type === 'pointerup');
  };
  document.body.classList.add('desk-moving');
  window.addEventListener(
    'pointermove',
    (e) => {
      if (e.pointerId === pointer) move(e.clientX, e.clientY);
    },
    opts,
  );
  window.addEventListener('blur', finish, { signal: controller.signal });
  for (const type of ['pointerup', 'pointercancel']) window.addEventListener(type, finish, opts);
  node.addEventListener('lostpointercapture', finish, opts);
  node.setPointerCapture(pointer);
}
export function Divider({ b, set, vertical }: { b: Board; set: Update; vertical: boolean }) {
  const ratio = (r: number) => set((old) => ({ ...old, ratio: clamp(r, 0.25, 0.75) }));
  return (
    <div
      className="divider"
      role="separator"
      aria-label="调整分屏比例"
      tabIndex={0}
      aria-orientation={vertical ? 'horizontal' : 'vertical'}
      aria-valuenow={Math.round(b.ratio * 100)}
      aria-valuemin={25}
      aria-valuemax={75}
      style={vertical ? { top: pct(b.ratio) } : { left: pct(b.ratio) }}
      onKeyDown={(e) => {
        if (['ArrowLeft', 'ArrowRight', 'ArrowDown', 'ArrowUp'].includes(e.key)) {
          e.preventDefault();
          ratio(b.ratio + (['ArrowLeft', 'ArrowUp'].includes(e.key) ? -0.05 : 0.05));
        }
      }}
      onDoubleClick={() => ratio(0.5)}
      onPointerDown={(e) => {
        e.preventDefault();
        const stage = e.currentTarget.parentElement!.getBoundingClientRect();
        track(
          e,
          (x, y) => ratio(vertical ? (y - stage.top) / stage.height : (x - stage.left) / stage.width),
          () => {},
        );
      }}
    />
  );
}
export function WindowPane({
  app,
  b,
  set,
  reload,
  vertical,
  close,
  select,
  hello,
}: {
  app: App;
  hello: (app: App) => void;
  b: Board;
  set: Update;
  reload: number;
  vertical: boolean;
  close: (id: string, minimize?: boolean) => void;
  select: (id: string) => void;
}) {
  const { id } = app;
  const [preview, hint] = useState('');
  const mode = vertical && b.mode === 'windows' ? 'tabs' : b.mode;
  const current = b.active === id;
  const split = mode === 'split' && b.pair.length === 2;
  const multi = split || mode === 'windows';
  const visible =
    !!b.active &&
    !b.minimized.includes(id) &&
    (split ? b.pair.includes(id) : mode === 'windows' ? !b.max || b.max === id : current);
  const left = b.pair[0] === id;
  const max = b.max === id;
  const style: CSSProperties = split
    ? vertical
      ? left
        ? { bottom: pct(1 - b.ratio) }
        : { top: pct(b.ratio) }
      : left
        ? { right: pct(1 - b.ratio) }
        : { left: pct(b.ratio) }
    : mode === 'windows' && !max
      ? pos(boxOf(b, id))
      : {};
  const focus = () => {
    if (!current) select(id);
  };
  const maximize = () =>
    set((prev) =>
      split ? setMode(activate(prev, id), 'tabs') : { ...activate(prev, id), max: max ? null : id },
    );
  function start(e: PointerEvent<HTMLElement>, edge = '') {
    if (mode !== 'windows' || max || e.button !== 0 || (e.target as HTMLElement).closest('button'))
      return;
    e.preventDefault();
    focus();
    const stage = e.currentTarget.closest('.desk-stage')!.getBoundingClientRect();
    const origin = boxOf(b, id);
    const startX = e.clientX,
      startY = e.clientY;
    let snap = '';
    track(
      e,
      (x, y) => {
        const dx = (x - startX) / stage.width,
          dy = (y - startY) / stage.height;
        const minX = Math.min(0.9, 320 / stage.width),
          minY = Math.min(0.9, 190 / stage.height);
        let r = { ...origin };
        if (!edge) {
          r.x += dx;
          r.y += dy;
          snap =
            y - stage.top < 22
              ? 'top'
              : x - stage.left < 24
                ? 'left'
                : stage.right - x < 24
                  ? 'right'
                  : '';
          hint(snap);
        } else {
          if (edge.includes('e')) r.w = clamp(origin.w + dx, minX, 1 - origin.x);
          if (edge.includes('s')) r.h = clamp(origin.h + dy, minY, 1 - origin.y);
          if (edge.includes('w')) {
            r.x = clamp(origin.x + dx, 0, origin.x + origin.w - minX);
            r.w = origin.w + origin.x - r.x;
          }
          if (edge.includes('n')) {
            r.y = clamp(origin.y + dy, 0, origin.y + origin.h - minY);
            r.h = origin.h + origin.y - r.y;
          }
        }
        set((prev) => place(prev, id, bounds(r, minX, minY)));
      },
      (commit) => {
        hint('');
        if (commit && snap)
          set((prev) => (snap === 'top' ? { ...prev, max: id } : place(prev, id, snaps[snap])));
      },
    );
  }
  return (
    <>
      <div
        hidden={!visible}
        data-id={id}
        data-focused={current}
        className={
          'pane ' +
          (split ? 'tile ' + (left ? 'first' : 'second') : mode === 'windows' ? 'floating' : 'solo')
        }
        style={{ ...style, zIndex: b.order.indexOf(id) + 1 }}
        onPointerDownCapture={focus}
      >
        {multi && (
          <div
            className="pane-title"
            onPointerDown={(e) => start(e)}
            onDoubleClick={(e) => {
              if (!(e.target as HTMLElement).closest('button')) maximize();
            }}
          >
            <AppIcon icon={app.icon} />
            <strong>{app.name}</strong>
            {split && (
              <button
                title="交换位置"
                aria-label={'交换位置' + app.name}
                onClick={() => set((p) => ({ ...p, pair: [...p.pair].reverse() }))}
              >
                <Columns2 size={14} />
              </button>
            )}
            <button title="最小化" aria-label={'最小化' + app.name} onClick={() => close(id, true)}>
              <Minus size={15} />
            </button>
            <button
              title={max ? '还原' : '最大化'}
              aria-label={(max ? '还原' : '最大化') + app.name}
              onClick={maximize}
            >
              {max ? <Copy size={13} /> : <Square size={13} />}
            </button>
            <button title="关闭" aria-label={'关闭窗口' + app.name} onClick={() => close(id)}>
              <X size={15} />
            </button>
          </div>
        )}
        <AppFrame key="document" app={app} hello={hello} active={visible} reload={reload} />
        {mode === 'windows' &&
          !max &&
          ['n', 's', 'e', 'w', 'nw', 'ne', 'sw', 'se'].map((edge) => (
            <div key={edge} className={'handle ' + edge} onPointerDown={(e) => start(e, edge)} />
          ))}
      </div>
      {preview && <div className="snap-hint" style={pos(snaps[preview])} />}
    </>
  );
}
