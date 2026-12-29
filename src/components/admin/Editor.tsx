import { useState, useEffect, useRef, type SubmitEvent, type ReactNode } from 'react';
import { Check, Upload, X } from 'lucide-react';
import { AppIcon, symbols } from '../AppIcon';
import { icons, type App, type Category } from '../../lib/catalog';

export function Modal({
  title,
  children,
  close,
  busy,
  message,
}: {
  title: string;
  children: ReactNode;
  close: () => void;
  busy: boolean;
  message: string;
}) {
  const ref = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    const dialog = ref.current!;
    dialog.showModal();
    return () => dialog.close();
  }, []);
  return (
    <dialog
      aria-labelledby="dialog-title"
      ref={ref}
      onCancel={(e) => {
        e.preventDefault();
        if (!busy) close();
      }}
    >
      <div className="modal-title">
        <h2 id="dialog-title">{title}</h2>
        <button type="button" className="icon-button" aria-label="关闭" onClick={close} disabled={busy}>
          <X size={20} />
        </button>
      </div>
      {message && (
        <div role="alert" className="problem">
          {message}
        </div>
      )}
      {children}
    </dialog>
  );
}

export function Actions({
  close,
  busy,
  text = '保存',
  danger = false,
}: {
  close: () => void;
  busy: boolean;
  text?: string;
  danger?: boolean;
}) {
  return (
    <div className="actions">
      <button type="button" className="secondary" onClick={close} disabled={busy}>
        取消
      </button>
      <button type="submit" className={danger ? 'danger' : 'primary'} disabled={busy}>
        {busy ? '请稍候…' : text}
      </button>
    </div>
  );
}

async function thumbnail(file: File) {
  if (
    !['image/webp', 'image/png', 'image/jpeg', 'image/svg+xml'].includes(file.type) ||
    file.size > 5 * 1024 * 1024
  )
    throw Error('请选择 5 MB 以内的 PNG、JPG、WebP 或 SVG 图片');
  const url = URL.createObjectURL(file);
  try {
    const image = new Image();
    image.src = url;
    await image.decode();
    const canvas = document.createElement('canvas');
    canvas.width = canvas.height = 128;
    const context = canvas.getContext('2d')!;
    const scale = Math.min(128 / image.width, 128 / image.height);
    const w = image.width * scale,
      h = image.height * scale;
    context.drawImage(image, (128 - w) / 2, (128 - h) / 2, w, h);
    const result = canvas.toDataURL('image/webp', 0.92);
    if (!result.startsWith('data:image/webp;')) throw Error();
    return result;
  } catch {
    throw Error('图片无法处理，请换一张图片或使用支持 WebP 的浏览器');
  } finally {
    URL.revokeObjectURL(url);
  }
}

export function Editor({
  initial,
  categories,
  submit,
  close,
  busy,
}: {
  initial: App;
  categories: Category[];
  submit: (app: App, category?: Category) => void;
  close: () => void;
  busy: boolean;
}) {
  const [icon, setIcon] = useState(initial.icon);
  const [uploading, setUploading] = useState(false);
  const [error, setError] = useState('');
  const [published, publish] = useState(initial.published);
  const [category, choose] = useState(initial.category || '');
  const file = useRef<HTMLInputElement>(null);
  const [expanded, expand] = useState(false);
  async function upload(image?: File) {
    if (!image) return;
    setUploading(true);
    setError('');
    try {
      setIcon(await thumbnail(image));
      expand(false);
    } catch (err) {
      setError((err as Error).message);
    } finally {
      setUploading(false);
      if (file.current) file.current.value = '';
    }
  }
  function save(event: SubmitEvent<HTMLFormElement>) {
    event.preventDefault();
    const fields = new FormData(event.currentTarget);
    const get = (key: string) => String(fields.get(key) || '').trim();
    const url = get('url');
    const name = get('name');
    if (!name) return setError('请填写应用名称');
    const custom = category === '+';
    const newCategory = custom ? { id: crypto.randomUUID(), name: get('categoryName') } : undefined;
    if (newCategory && !newCategory.name) return setError('请填写分类名称');
    submit(
      {
        ...initial,
        name,
        url: /^[^/:]+(\.[^/:]+)+(:\d+)?(\/.*)?$/.test(url) ? 'https://' + url : url,
        icon,
        description: get('description'),
        category: newCategory?.id || category || null,
        published,
      },
      newCategory,
    );
  }
  return (
    <form className="editor" onSubmit={save}>
      <div className="icon-choice">
        <AppIcon icon={icon} />
        <button
          type="button"
          className="secondary"
          aria-expanded={expanded}
          onClick={() => expand(!expanded)}
        >
          选择图标
        </button>
        <button
          type="button"
          className="text-button"
          disabled={uploading}
          onClick={() => file.current?.click()}
        >
          <Upload size={16} />
          上传图片
        </button>
        <input
          hidden
          type="file"
          aria-label="上传应用图标"
          ref={file}
          accept="image/png,image/jpeg,image/webp,image/svg+xml"
          onChange={(e) => upload(e.target.files?.[0])}
        />
      </div>
      {expanded && (
        <div className="icon-grid">
          {icons.map((id) => (
            <button
              key={id}
              type="button"
              aria-pressed={icon === id}
              aria-label={symbols[id][1]}
              onClick={() => {
                setIcon(id);
                expand(false);
              }}
            >
              <AppIcon icon={id} />
            </button>
          ))}
        </div>
      )}
      <label>
        应用名称
        <input
          name="name"
          maxLength={40}
          placeholder="例如 星夜相册"
          defaultValue={initial.name}
          required
        />
      </label>
      <label>
        应用网址
        <input
          name="url"
          inputMode="url"
          autoCapitalize="none"
          spellCheck={false}
          placeholder="https://example.com"
          maxLength={2048}
          defaultValue={initial.url}
          required
        />
      </label>
      <label>
        简介 <small>选填</small>
        <input
          name="description"
          placeholder="用一句话介绍这个应用"
          defaultValue={initial.description}
          maxLength={100}
        />
      </label>
      <label>
        分类
        <select value={category} onChange={(e) => choose(e.target.value)}>
          <option value="">未分类</option>
          {categories.map((c) => (
            <option value={c.id} key={c.id}>
              {c.name}
            </option>
          ))}
          <option value="+">＋ 新建分类</option>
        </select>
      </label>
      {category === '+' && (
        <label>
          新分类名称
          <input name="categoryName" required maxLength={18} placeholder="例如 摄影作品" />
        </label>
      )}
      <div className="publication">
        <span>上架到首页</span>
        <button
          type="button"
          className="switch"
          role="switch"
          aria-label="上架到首页"
          aria-checked={published}
          onClick={() => publish(!published)}
        >
          <span>{published && <Check size={11} />}</span>
        </button>
      </div>
      {error && <p role="alert">{error}</p>}
      <Actions
        close={close}
        busy={busy || uploading}
        text={initial.name ? '保存修改' : published ? '保存并上架' : '保存应用'}
      />
    </form>
  );
}
