import { useEffect, useRef, useState } from 'react';
import type { App } from '../../lib/catalog';
import { incoming, type Packet } from '../../lib/bridge';
import { Modal } from './Panels';
import { AppIcon } from '../AppIcon';
type Transfer = Extract<Packet, { type: 'pick-image' | 'share' | 'suggest-theme' }>;
type Request = { from: App | null; packet: Transfer; source?: Window };
const channel = 'starport/v1';
function frame(app: App) {
  return document.querySelector<HTMLIFrameElement>('.pane[data-id="' + app.id + '"] iframe');
}
function post(app: App, packet: object) {
  if (app.bridge)
    frame(app)?.contentWindow?.postMessage({ ...packet, channel }, new URL(app.url).origin);
}
export function useBridge(
  apps: App[],
  accent: string,
  open: (id: string) => void,
  notify: (text: string) => void,
  search: () => void,
  theme: (accent: string) => void,
) {
  const [request, set] = useState<Request | null>(null);
  const ready = useRef(new Map<string, Window>());
  const throttle = useRef(new Map<string, number>());
  const allowed = apps.filter((a) => a.bridge && a.openMode === 'workspace');
  useEffect(() => {
    const onMessage = (event: MessageEvent) => {
      if (event.data?.channel !== channel || !event.source) return;
      const app = allowed.find(
        (a) => new URL(a.url).origin === event.origin && frame(a)?.contentWindow === event.source,
      );
      if (!app) return;
      const result = incoming.safeParse(event.data);
      if (!result.success) return;
      const packet = result.data;
      if (packet.type === 'ready') {
        ready.current.set(app.id, event.source as Window);
        post(app, { type: 'theme', accent });
        return;
      }
      if (frame(app)?.closest('[hidden]')) return;
      const now = Date.now();
      if (now - (throttle.current.get(app.id) ?? 0) < 500) return;
      throttle.current.set(app.id, now);
      if (packet.type === 'notify') notify(app.name + ' · ' + packet.text);
      else if (packet.type === 'palette') search();
      else if (!request) set({ from: app, packet, source: event.source as Window });
    };
    window.addEventListener('message', onMessage);
    return () => window.removeEventListener('message', onMessage);
  });
  useEffect(() => {
    for (const app of allowed) post(app, { type: 'theme', accent });
  }, [accent]);
  function hello(app: App) {
    ready.current.delete(app.id);
    post(app, { type: 'hello', accent });
  }
  function shareNote(text: string) {
    if (text.trim()) set({ from: null, packet: { type: 'share', payload: { kind: 'text', text } } });
  }
  if (!request) return { hello, shareNote, dialog: null };
  const { from, packet, source } = request;
  if (packet.type === 'suggest-theme') {
    const color = packet.accent;
    const dialog = (
      <Modal title="应用建议的主题色" close={() => set(null)}>
        <p>
          {from?.name} · {from && new URL(from.url).origin}
        </p>
        <div className="row">
          <span style={{ color }}>● {color}</span>
          <button
            className="solid"
            onClick={() => {
              theme(color);
              set(null);
            }}
          >
            应用到桌面
          </button>
        </div>
      </Modal>
    );
    return { hello, shareNote, dialog };
  }
  const picking = packet.type === 'pick-image';
  const targets = allowed.filter(
    (a) =>
      a.id !== from?.id &&
      (picking || (frame(a)?.contentWindow && ready.current.get(a.id) === frame(a)?.contentWindow)),
  );
  const data = packet.type === 'share' ? packet.payload : null;
  const description =
    data?.kind === 'text'
      ? data.text.slice(0, 160)
      : data?.kind === 'file'
        ? data.file.name
        : data?.kind === 'command'
          ? data.action
          : data?.url;
  function send(to: App) {
    set(null);
    if (
      from &&
      (!allowed.some((a) => a.id === from.id && a.url === from.url) ||
        source !== frame(from)?.contentWindow)
    )
      return;
    if (!picking) {
      if (ready.current.get(to.id) !== frame(to)?.contentWindow) return;
      post(to, { type: 'receive', from: from?.id ?? null, payload: data });
    }
    open(to.id);
  }
  const dialog = (
    <Modal title={picking ? '选择图床' : '发送到应用'} close={() => set(null)}>
      <p>{from ? from.name + ' · ' + new URL(from.url).origin : '桌面便签'}</p>
      {description && <p className="transfer-data">{description}</p>}
      <h3>{picking ? '打开图床后在图片详情选择「发送到浮星坞」' : '仅发送给你选择的应用'}</h3>
      <div className="palette-list">
        {targets.map((to) => (
          <button key={to.id} onClick={() => send(to)}>
            <AppIcon icon={to.icon} />
            {to.name}
            <small>{new URL(to.url).origin}</small>
          </button>
        ))}
      </div>
      {!targets.length && <p>没有可接收的应用。请先打开已接入通信协议的应用，并在后台启用通信。</p>}
    </Modal>
  );
  return { hello, shareNote, dialog };
}
