import { useEffect, useRef, useState } from 'react';
import { ArrowUpRight, PanelsTopLeft, Search, X, LayoutGrid, List, SearchX } from 'lucide-react';
import { launchHref } from '../lib/workspace';
import { AppIcon } from './AppIcon';
import type { Catalog } from '../lib/catalog';
import '../styles/directory.css';

export default function Directory({ catalog }: { catalog: Catalog }) {
  const [category, choose] = useState('all');
  const [query, search] = useState('');
  const [list, setList] = useState(false);
  const input = useRef<HTMLInputElement>(null);
  const { apps, categories } = catalog;
  const filters = [{ id: 'all', name: '全部应用' }, ...categories];
  if (apps.some((a) => !a.category)) filters.push({ id: 'none', name: '未分类' });

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (
        e.key === '/' &&
        !e.ctrlKey &&
        !e.metaKey &&
        !e.altKey &&
        document.activeElement !== input.current
      ) {
        e.preventDefault();
        input.current?.focus();
      }
    };
    const sync = (e: StorageEvent) => {
      if (e.key === 'starport:updated' || e.key === 'starport:identity') window.location.reload();
    };
    const back = (e: PageTransitionEvent) => {
      if (e.persisted) window.location.reload();
    };
    try {
      setList(localStorage.getItem('starport:view') === 'list');
    } catch {}
    window.addEventListener('keydown', onKey);
    window.addEventListener('storage', sync);
    window.addEventListener('pageshow', back);
    return () => {
      window.removeEventListener('keydown', onKey);
      window.removeEventListener('storage', sync);
      window.removeEventListener('pageshow', back);
    };
  }, []);

  const results = apps.filter(
    (a) =>
      (category === 'all' || (a.category ?? 'none') === category) &&
      [a.name, a.description, new URL(a.url).hostname].some((text) =>
        text.toLowerCase().includes(query.trim().toLowerCase()),
      ),
  );
  return (
    <>
      <div className="harbor">
        <img src="/harbor.webp" alt="" fetchPriority="high" className="scene" />
        <div className="wrap introduction">
          <h1>
            浮星坞
            <svg viewBox="0 0 48 46" aria-hidden="true">
              <path d="M15 8Q17 23 30 24Q17 26 15 40Q13 26 0 24Q13 23 15 8M34 0Q35 9 43 10Q35 11 34 20Q33 11 25 10Q33 9 34 0M37 30Q38 35 43 36Q38 37 37 42Q36 37 31 36Q36 35 37 30" />
            </svg>
          </h1>
          <p>
            一只狐狸的数字港湾，
            <br className="mobile-break" />
            应用与灵感在此停靠。
          </p>
          <div className="app-search">
            <Search size={20} />
            <input
              ref={input}
              aria-label="搜索应用"
              placeholder="搜索应用…"
              value={query}
              onChange={(e) => search(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === 'Escape') search('');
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
                <X size={18} />
              </button>
            ) : (
              <kbd>/</kbd>
            )}
          </div>
        </div>
      </div>
      <section aria-label="应用目录" className="wrap directory">
        <div className="directory-tools">
          <div className="filters" aria-label="按分类筛选" role="group">
            {filters.map((f) => (
              <button
                key={f.id}
                aria-pressed={category === f.id}
                onClick={(e) => {
                  choose(f.id);
                  e.currentTarget.scrollIntoView({ block: 'nearest', inline: 'nearest' });
                }}
              >
                {f.name}
                {f.id === 'all' && <span>{apps.length}</span>}
              </button>
            ))}
          </div>
          <div className="view-mode" aria-label="切换视图" role="group">
            {[LayoutGrid, List].map((Symbol, i) => (
              <button
                key={i}
                aria-label={i ? '列表视图' : '网格视图'}
                aria-pressed={list === !!i}
                onClick={() => {
                  setList(!!i);
                  try {
                    localStorage.setItem('starport:view', i ? 'list' : 'grid');
                  } catch {}
                }}
              >
                <Symbol size={17} />
              </button>
            ))}
          </div>
        </div>
        <div className={list ? 'apps compact' : 'apps'}>
          {results.map((app) => (
            <a className="app-card" key={app.id} {...launchHref(app)}>
              <AppIcon icon={app.icon} />
              <div className="app-copy">
                <h2>{app.name}</h2>
                <p>{app.description || new URL(app.url).hostname}</p>
              </div>
              {app.openMode === 'workspace' ? (
                <PanelsTopLeft size={17} className="open-app" aria-hidden="true" />
              ) : (
                <ArrowUpRight size={18} className="open-app" aria-hidden="true" />
              )}
            </a>
          ))}
        </div>
        {!results.length && (
          <div className="empty" role="status">
            <SearchX size={26} />
            {apps.length ? '没有找到匹配的应用' : '暂时没有上架的应用'}
            {!!apps.length && (
              <button
                onClick={() => {
                  search('');
                  choose('all');
                }}
              >
                查看全部应用
              </button>
            )}
          </div>
        )}
      </section>
    </>
  );
}
