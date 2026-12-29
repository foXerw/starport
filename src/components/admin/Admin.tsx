import { useEffect, useRef, useState, type SubmitEvent } from 'react';
import {
  ArrowUpRight,
  PanelsTopLeft,
  CircleCheck,
  Folder,
  Layers,
  LayoutGrid,
  LogOut,
  Server,
  Pencil,
  Plus,
  Search,
  Trash2,
} from 'lucide-react';
import { AppIcon } from '../AppIcon';
import { catalogSchema, type App, type Catalog, type Category } from '../../lib/catalog';
import { Actions, Editor, Modal } from './Editor';
import { Discovery } from './Discovery';
import { Order, SortableList } from './SortableList';

type Dialog =
  | { kind: 'app'; item: App }
  | { kind: 'category'; item: Category }
  | { kind: 'remove'; item: App | Category };

function upsert<T extends { id: string }>(items: T[], item: T) {
  return items.some((x) => x.id === item.id)
    ? items.map((x) => (x.id === item.id ? item : x))
    : [...items, item];
}

function reorder<T>(items: T[], from: number, to: number) {
  const result = items.slice();
  result.splice(to, 0, ...result.splice(from, 1));
  return result;
}

export default function Admin({ initial }: { initial: Catalog }) {
  const [catalog, update] = useState(initial);
  const [discover, setDiscover] = useState(false);
  const [manageCategories, setTab] = useState(false);
  const [query, search] = useState('');
  const [filter, setFilter] = useState('all');
  const [status, setStatus] = useState('all');
  const [dialog, setDialog] = useState<Dialog | null>(null);
  const [error, setError] = useState('');
  const [toast, notify] = useState('');
  const [busy, wait] = useState(false);
  const timer = useRef<number>(undefined);
  const { apps, categories } = catalog;
  const visible = apps.filter(
    (a) =>
      (filter === 'all' || (a.category ?? 'none') === filter) &&
      (status === 'all' || a.published === (status === 'on')) &&
      [a.name, a.url, a.description].some((t) => t.toLowerCase().includes(query.toLowerCase().trim())),
  );
  const cannotSort = busy || (!manageCategories && visible.length !== apps.length);
  const ordered = manageCategories ? categories : visible;

  useEffect(() => {
    const check = (e: PageTransitionEvent) => {
      if (e.persisted) window.location.reload();
    };
    window.addEventListener('pageshow', check);
    return () => {
      window.clearTimeout(timer.current);
      window.removeEventListener('pageshow', check);
    };
  }, []);

  function open(next: Dialog | null) {
    setError('');
    setDialog(next);
  }
  const close = () => open(null);
  function clearFilters() {
    search('');
    setStatus('all');
    setFilter('all');
  }

  async function save(patch: Partial<Catalog>, message: string) {
    if (busy) return;
    const result = catalogSchema.safeParse({ ...catalog, ...patch });
    if (!result.success) {
      const issue = result.error.issues[0];
      setError(issue.code === 'custom' ? issue.message : '请检查应用信息、图标大小和目录数量');
      return;
    }
    wait(true);
    setError('');
    try {
      const response = await fetch('/api/catalog', {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json', 'X-Starport': '1' },
        body: JSON.stringify(result.data),
      });
      if (response.status === 401) return window.location.reload();
      const data = await response.json();
      if (!response.ok) return setError(data.error || '保存失败');
      update(data);
      if (dialog?.kind === 'app' || (dialog?.kind === 'remove' && manageCategories)) clearFilters();
      close();
      notify(message);
      window.clearTimeout(timer.current);
      timer.current = window.setTimeout(() => notify(''), 2200);
      try {
        localStorage.setItem('starport:updated', String(Date.now()));
      } catch {}
    } catch {
      setError('网络异常，请检查连接并刷新确认是否已保存');
    } finally {
      wait(false);
    }
  }

  async function logout() {
    try {
      const response = await fetch('/api/session', {
        method: 'DELETE',
        headers: { 'X-Starport': '1', 'Content-Type': 'application/json' },
      });
      if (!response.ok) throw Error();
      try {
        localStorage.setItem('starport:identity', String(Date.now()));
      } catch {}
      window.location.replace('/admin/');
    } catch {
      setError('退出失败，请重试');
    }
  }
  function move(from: number, to: number) {
    if (cannotSort) return;
    save(
      manageCategories
        ? { categories: reorder(categories, from, to) }
        : { apps: reorder(apps, from, to) },
      '排序已保存',
    );
  }
  function create() {
    const id = crypto.randomUUID();
    if (manageCategories) open({ kind: 'category', item: { id, name: '' } });
    else
      open({
        kind: 'app',
        item: {
          id,
          name: '',
          description: '',
          icon: 'orbit',
          url: '',
          published: true,
          category: categories.find((c) => c.id === filter)?.id || null,
        },
      });
  }
  function saveCategory(event: SubmitEvent<HTMLFormElement>) {
    event.preventDefault();
    if (dialog?.kind !== 'category') return;
    const name = String(new FormData(event.currentTarget).get('name')).trim();
    if (!name) return setError('请填写分类名称');
    save({ categories: upsert(categories, { ...dialog.item, name }) }, '分类已保存');
  }
  function remove(event: SubmitEvent) {
    event.preventDefault();
    if (dialog?.kind !== 'remove') return;
    const id = dialog.item.id;
    if (manageCategories)
      save(
        {
          categories: categories.filter((c) => c.id !== id),
          apps: apps.map((a) => (a.category === id ? { ...a, category: null } : a)),
        },
        '分类已删除',
      );
    else save({ apps: apps.filter((a) => a.id !== id) }, '应用已删除');
  }

  const subject = manageCategories ? '分类' : '应用';
  const title =
    dialog?.kind === 'remove'
      ? '删除' + subject
      : (ordered.some((x) => x.id === dialog?.item.id) ? '编辑' : '添加') + subject;
  return (
    <div className="management-panel">
      <header>
        <div className="wrap panel-nav">
          <a href="/" className="wordmark">
            <img src="/favicon.svg" width="36" alt="" />
            Starport
          </a>
          <a href="/" target="_blank" rel="noopener" className="text-button">
            查看首页
            <ArrowUpRight size={16} />
          </a>
          <button onClick={logout} className="icon-button" title="退出登录" aria-label="退出登录">
            <LogOut size={18} />
          </button>
        </div>
        <div className="wrap panel-title">
          <div>
            <h1>管理后台</h1>
            <p>
              {apps.length} 个应用 · {apps.filter((a) => a.published).length} 个已上架 ·{' '}
              {categories.length} 个分类
            </p>
          </div>
          <button className="primary" disabled={busy} onClick={create}>
            <Plus size={18} />
            添加{subject}
          </button>
        </div>
      </header>
      <section className="wrap dashboard">
        <div className="panel-tabs">
          {[LayoutGrid, Layers].map((Icon, i) => (
            <button
              key={i}
              aria-pressed={!discover && manageCategories === !!i}
              disabled={busy}
              onClick={() => {
                setDiscover(false);
                setTab(!!i);
                setError('');
              }}
            >
              <Icon size={17} />
              {i ? '分类管理' : '应用管理'}
            </button>
          ))}
          <button
            aria-pressed={discover}
            disabled={busy}
            onClick={() => {
              setTab(false);
              setDiscover(true);
            }}
          >
            <Server size={17} />
            发现应用
          </button>
        </div>
        {discover ? (
          <Discovery
            apps={apps}
            busy={busy}
            add={(s) =>
              open({
                kind: 'app',
                item: {
                  id: crypto.randomUUID(),
                  name: s.name.slice(0, 40),
                  url: 'https://' + s.host,
                  icon: 'globe',
                  description: '',
                  category: null,
                  published: false,
                  private: true,
                },
              })
            }
          />
        ) : (
          <>
            {!manageCategories && (
              <div className="panel-filters">
                <label>
                  <Search size={17} />
                  <input
                    aria-label="搜索应用"
                    type="search"
                    value={query}
                    placeholder="搜索应用或网址"
                    onChange={(e) => search(e.target.value)}
                  />
                </label>
                <select aria-label="筛选分类" value={filter} onChange={(e) => setFilter(e.target.value)}>
                  <option value="all">全部分类</option>
                  {categories.map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.name}
                    </option>
                  ))}
                  <option value="none">未分类</option>
                </select>
                <select aria-label="筛选状态" value={status} onChange={(e) => setStatus(e.target.value)}>
                  <option value="all">全部状态</option>
                  <option value="on">已上架</option>
                  <option value="off">已下架</option>
                </select>
              </div>
            )}
            {!dialog && error && (
              <p role="alert" className="problem">
                {error}
              </p>
            )}
            <div className={'panel-table ' + (manageCategories ? 'categories' : '')}>
              <div className="panel-row heading">
                <span>排序</span>
                <span>{subject}名称</span>
                <span>{manageCategories ? '应用数量' : '分类'}</span>
                {!manageCategories && <span>上架状态</span>}
                <span>操作</span>
              </div>
              <SortableList disabled={cannotSort} move={move}>
                {ordered.map((item, i) => {
                  const app = manageCategories ? null : visible[i];
                  const category = categories.find((c) => c.id === app?.category)?.name || '未分类';
                  return (
                    <div key={item.id} className="panel-row entry">
                      <Order
                        name={item.name}
                        total={ordered.length}
                        index={i}
                        disabled={cannotSort}
                        move={move}
                      />
                      {app ? (
                        <>
                          <div className="identity">
                            <AppIcon icon={app.icon} />
                            <div>
                              <b title={app.openMode === 'workspace' ? '工作空间' : '新标签页'}>
                                {app.name}
                                {app.openMode === 'workspace' ? (
                                  <PanelsTopLeft size={14} aria-label="工作空间" />
                                ) : (
                                  <ArrowUpRight size={14} aria-label="新标签页" />
                                )}
                              </b>
                              <a
                                href={app.url}
                                title={app.url}
                                target="_blank"
                                rel="noopener noreferrer"
                              >
                                {app.url.replace(/^https?:\/\//i, '')}
                              </a>
                            </div>
                          </div>
                          <span className="cat-name">{category}</span>
                          <button
                            role="switch"
                            disabled={busy}
                            aria-checked={app.published}
                            className="status-toggle"
                            aria-label={(app.published ? '下架' : '上架') + app.name}
                            onClick={() =>
                              save(
                                { apps: upsert(apps, { ...app, published: !app.published }) },
                                app.published ? '应用已下架' : '应用已上架',
                              )
                            }
                          >
                            <span className="switch">
                              <span />
                            </span>
                            {app.published ? '已上架' : '已下架'}
                          </button>
                        </>
                      ) : (
                        <>
                          <span className="identity">
                            <Folder size={21} />
                            <b>{item.name}</b>
                          </span>
                          <span className="cat-name">
                            {apps.filter((a) => a.category === item.id).length} 个应用
                          </span>
                        </>
                      )}
                      <div className="row-actions">
                        <button
                          className="icon-button"
                          title="编辑"
                          aria-label={'编辑' + item.name}
                          disabled={busy}
                          onClick={() =>
                            open(app ? { kind: 'app', item: app } : { kind: 'category', item })
                          }
                        >
                          <Pencil size={16} />
                        </button>
                        <button
                          className="icon-button remove"
                          title="删除"
                          aria-label={'删除' + item.name}
                          disabled={busy}
                          onClick={() => open({ kind: 'remove', item })}
                        >
                          <Trash2 size={16} />
                        </button>
                      </div>
                    </div>
                  );
                })}
              </SortableList>
              {!ordered.length && (
                <div className="no-results">
                  {manageCategories ? (
                    '暂无分类'
                  ) : apps.length ? (
                    <>
                      无匹配应用{' '}
                      <button type="button" onClick={clearFilters}>
                        清空筛选
                      </button>
                    </>
                  ) : (
                    '暂无应用'
                  )}
                </div>
              )}
            </div>
            <p className="sort-tip">
              {cannotSort && !busy
                ? '清空筛选后可调整排序。'
                : '拖动左侧手柄或使用上下箭头排序，修改后自动保存。'}
            </p>
          </>
        )}
      </section>
      {toast && (
        <div className="toast" role="status">
          <CircleCheck size={18} />
          {toast}
        </div>
      )}
      {dialog && (
        <Modal title={title} close={close} busy={busy} message={error}>
          {dialog.kind === 'app' && (
            <Editor
              initial={dialog.item}
              creating={!apps.some((a) => a.id === dialog.item.id)}
              categories={categories}
              close={close}
              busy={busy}
              submit={(a, c) =>
                save(
                  { apps: upsert(apps, a), categories: c ? [...categories, c] : categories },
                  a.published ? '已保存并上架' : '已保存，应用未上架',
                )
              }
            />
          )}
          {dialog.kind === 'category' && (
            <form onSubmit={saveCategory}>
              <label>
                分类名称
                <input
                  required
                  name="name"
                  defaultValue={dialog.item.name}
                  maxLength={18}
                  placeholder="例如 效率工具"
                />
              </label>
              <Actions close={close} busy={busy} />
            </form>
          )}
          {dialog.kind === 'remove' && (
            <form onSubmit={remove}>
              <p>
                确认删除「{dialog.item.name}」？
                {manageCategories
                  ? '该分类下的应用将移至未分类，上架状态保持不变。'
                  : '这会移除浮星坞中的入口，原应用不受影响。'}
              </p>
              <Actions close={close} busy={busy} text="确认删除" danger />
            </form>
          )}
        </Modal>
      )}
    </div>
  );
}
