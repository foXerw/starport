import { useEffect, useState, type MouseEvent, type ReactNode, type RefObject } from 'react';
import { ArrowUpRight, ChevronDown, Search, X, SearchX, Layers } from 'lucide-react';
import { AppIcon } from '../AppIcon';
import { launchHref } from '../../lib/workspace';
import type { App, Catalog } from '../../lib/catalog';

function Clock() {
  const [time, tick] = useState<Date>();
  useEffect(() => {
    tick(new Date());
    const timer = window.setInterval(() => tick(new Date()), 10000);
    return () => clearInterval(timer);
  }, []);
  return (
    <div className="desk-time">
      <div>
        {time?.toTimeString().slice(0, 5) ?? '––:––'}
        <svg width="38" height="36" viewBox="0 0 48 46" aria-hidden="true">
          <path d="M15 8Q17 23 30 24Q17 26 15 40Q13 26 0 24Q13 23 15 8M34 0Q35 9 43 10Q35 11 34 20Q33 11 25 10Q33 9 34 0M37 30Q38 35 43 36Q38 37 37 42Q36 37 31 36Q36 35 37 30" />
        </svg>
      </div>
      <p>{time?.toLocaleDateString('zh-CN', { month: 'long', day: 'numeric', weekday: 'long' })}</p>
    </div>
  );
}

export default function Launcher({
  catalog,
  hidden,
  launch,
  input,
  extras,
  widgets,
}: {
  catalog: Catalog;
  extras: ReactNode;
  widgets: ReactNode;
  hidden: boolean;
  launch: (e: MouseEvent<HTMLAnchorElement>, app: App) => void;
  input: RefObject<HTMLInputElement | null>;
}) {
  const [query, search] = useState('');
  const [category, select] = useState('all');
  const { apps, categories } = catalog;
  const filters = [{ id: 'all', name: '全部分类' }, ...categories];
  if (apps.some((a) => !a.category)) filters.push({ id: 'none', name: '未分类' });
  const current = filters.some((c) => c.id === category) ? category : 'all';
  const results = apps.filter(
    (a) =>
      (current === 'all' || (a.category ?? 'none') === current) &&
      [a.name, a.description, new URL(a.url).hostname].some((v) =>
        v.toLowerCase().includes(query.trim().toLowerCase()),
      ),
  );
  return (
    <section className="launcher" hidden={hidden} aria-label="启动台">
      <div className="desk-art" />
      <div className="launcher-inner">
        <div className="desk-hero">
          <Clock />
          <div className="desk-search">
            <Search size={18} />
            <input
              ref={input}
              placeholder="搜索应用…"
              aria-label="搜索应用"
              value={query}
              onChange={(e) => search(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === 'Escape') search('');
                if (e.key === 'Enter' && !e.nativeEvent.isComposing)
                  document.querySelector<HTMLAnchorElement>('.desk-grid a')?.click();
              }}
            />
            {query ? (
              <button
                aria-label="清空搜索"
                onClick={() => {
                  search('');
                  input.current?.focus();
                }}
              >
                <X size={17} />
              </button>
            ) : (
              <kbd>/</kbd>
            )}
          </div>
        </div>
        {extras}
        <div className="library-heading">
          <h1>
            <Layers size={19} />
            应用库<span>{results.length}</span>
          </h1>
          <div className="library-filter">
            <select value={current} onChange={(e) => select(e.target.value)} aria-label="按分类筛选">
              {filters.map((c) => (
                <option value={c.id} key={c.id}>
                  {c.name}
                </option>
              ))}
            </select>
            <ChevronDown size={15} />
          </div>
        </div>
        <div className="desk-grid">
          {results.map((app) => (
            <a key={app.id} {...launchHref(app)} onClick={(e) => launch(e, app)}>
              <span className="desk-icon">
                <AppIcon icon={app.icon} />
                {app.openMode !== 'workspace' && <ArrowUpRight size={17} className="launch-badge" />}
              </span>
              <span>{app.name}</span>
            </a>
          ))}
        </div>
        {!query && current === 'all' && widgets}
        {!results.length && (
          <div className="desk-empty" role="status">
            <SearchX size={28} />
            {apps.length ? (
              <>
                没有找到匹配的应用
                <button
                  onClick={() => {
                    select('all');
                    search('');
                  }}
                >
                  查看全部应用
                </button>
              </>
            ) : (
              '暂无已上架应用'
            )}
          </div>
        )}
      </div>
    </section>
  );
}
