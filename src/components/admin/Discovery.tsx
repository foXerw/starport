import { useEffect, useState } from 'react';
import { RefreshCw, Plus, Server } from 'lucide-react';
import type { App } from '../../lib/catalog';
import type { Report, Service } from '../../lib/microverse';

export function Discovery({
  apps,
  add,
  busy,
}: {
  apps: App[];
  add: (service: Service) => void;
  busy: boolean;
}) {
  const [data, setData] = useState<Report | null>();
  const [error, fail] = useState('');
  async function load() {
    fail('');
    try {
      const res = await fetch('/api/microverse');
      if (!res.ok) throw Error();
      setData(await res.json());
    } catch {
      fail('读取失败，请检查报告文件和管理会话。');
    }
  }
  useEffect(() => {
    void load();
    const timer = setInterval(load, 60000);
    return () => clearInterval(timer);
  }, []);
  return (
    <div className="discovery">
      <div>
        <Server size={18} />
        <strong>Microverse</strong>
        <button className="secondary" onClick={load}>
          <RefreshCw size={14} />
          刷新
        </button>
      </div>
      {error ? (
        <p role="alert">{error}</p>
      ) : data === undefined ? (
        <p>正在读取…</p>
      ) : !data ? (
        <p>
          尚未连接。请在 Microverse 主机运行只读导出工具，并在浮星坞设置 MICROVERSE_REPORT。配置方法见
          README。
        </p>
      ) : (
        <>
          <p>
            采集于 {new Date(data.generated).toLocaleString()} · {data.services.length} 个入口{' '}
            {Date.now() - data.generated > 600000 && ' · 数据可能已过期'}
          </p>
          {data.services.map((s) => {
            const linked = apps.find((a) => new URL(a.url).hostname === s.host);
            return (
              <div key={s.host}>
                <span>
                  <b>{s.name}</b>
                  <small>{s.host}</small>
                </span>
                <span>
                  {s.status === 'running' ? '运行中' : '已停止'} {s.version && '· ' + s.version}
                  <small>{s.failed ? '更新异常' : s.update ? '有新版本' : ''}</small>
                </span>
                {linked ? (
                  <small>{linked.published ? '已上架' : '已收录'}</small>
                ) : (
                  <button disabled={busy} className="secondary" onClick={() => add(s)}>
                    <Plus size={14} />
                    收录
                  </button>
                )}
              </div>
            );
          })}
        </>
      )}
    </div>
  );
}
