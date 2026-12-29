import { useEffect, useState } from 'react';
import { ArrowUpRight, LoaderCircle } from 'lucide-react';
import { frameUrl } from '../../lib/workspace';
import type { App } from '../../lib/catalog';

export default function AppFrame({
  app,
  active,
  reload,
  hello,
}: {
  app: App;
  active: boolean;
  reload: number;
  hello: (app: App) => void;
}) {
  const [visited, visit] = useState(false);
  useEffect(() => {
    if (active) visit(true);
  }, [active]);
  // Restored tabs load on first activation. Stable keys keep inactive documents alive.
  if (!active && (!visited || app.keepAlive === false)) return null;
  const src = frameUrl(app);
  return (
    <section hidden={!active} className="frame-stage" aria-label={app.name}>
      <DocumentFrame
        key={JSON.stringify([src, app.allowClipboard === true, app.bridge === true, reload])}
        app={app}
        src={src}
        hello={hello}
      />
    </section>
  );
}

function DocumentFrame({ app, src, hello }: { app: App; src: string; hello: (app: App) => void }) {
  const [loaded, markLoaded] = useState(false);
  const [slow, setSlow] = useState(false);
  useEffect(() => {
    if (loaded) return;
    const timer = setTimeout(() => setSlow(true), 10000);
    return () => clearTimeout(timer);
  }, [loaded]);

  const target = new URL(src);
  const blocked =
    (location.protocol === 'https:' && target.protocol === 'http:') ||
    (target.origin === location.origin && /^\/(workspace|admin)(\/|$)/.test(target.pathname));
  const fallback = (
    <a href={app.url} target="_blank" rel="noopener noreferrer">
      在新标签页打开
      <ArrowUpRight size={16} />
    </a>
  );
  if (blocked) return <div className="frame-fallback">此地址无法在工作空间中嵌入。{fallback}</div>;
  const sandbox =
    'allow-scripts allow-forms allow-downloads allow-popups allow-popups-to-escape-sandbox';
  return (
    <>
      {!loaded && (
        <div className="frame-loader" role="status">
          <LoaderCircle size={18} />
          {slow ? '加载时间较长' : '正在打开 ' + app.name}
          {slow && fallback}
        </div>
      )}
      <iframe
        title={app.name}
        src={src}
        referrerPolicy="no-referrer"
        sandbox={target.origin === location.origin ? sandbox : sandbox + ' allow-same-origin'}
        allow={
          app.allowClipboard
            ? "clipboard-read 'src'; clipboard-write 'src'"
            : "clipboard-read 'none'; clipboard-write 'none'"
        }
        onLoad={() => {
          markLoaded(true);
          hello(app);
        }}
      />
    </>
  );
}
