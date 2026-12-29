import { useEffect, useState } from 'react';
import {
  CalendarDays,
  ChevronLeft,
  ChevronRight,
  Check,
  Plus,
  X,
  CloudSun,
  ListChecks,
  Server,
  NotebookPen,
  Send,
} from 'lucide-react';
import type { Prefs } from '../../lib/desktop';
import type { Report } from '../../lib/microverse';
export type Patch = (changes: Partial<Prefs>) => void;
function Calendar() {
  const [offset, shift] = useState(0);
  const [now, tick] = useState<Date>();
  useEffect(() => {
    tick(new Date());
    const t = setInterval(() => tick(new Date()), 60000);
    return () => clearInterval(t);
  }, []);
  if (!now) return null;
  const date = new Date(now.getFullYear(), now.getMonth() + offset, 1);
  const count = new Date(date.getFullYear(), date.getMonth() + 1, 0).getDate();
  return (
    <article className="calendar">
      <header>
        <CalendarDays size={16} />
        <strong>
          {date.getFullYear()} 年 {date.getMonth() + 1} 月
        </strong>
        <button aria-label="上个月" onClick={() => shift(offset - 1)}>
          <ChevronLeft size={16} />
        </button>
        <button aria-label="下个月" onClick={() => shift(offset + 1)}>
          <ChevronRight size={16} />
        </button>
      </header>
      <div>
        {[...'日一二三四五六'].map((day) => (
          <small key={day}>{day}</small>
        ))}
        {Array.from({ length: count }, (_, i) => (
          <span
            className={offset === 0 && i + 1 === now.getDate() ? 'today' : ''}
            key={i}
            style={i === 0 ? { gridColumnStart: date.getDay() + 1 } : {}}
          >
            {i + 1}
          </span>
        ))}
      </div>
    </article>
  );
}
function Weather({ city }: { city: string }) {
  const [report, set] = useState('');
  useEffect(() => {
    const ac = new AbortController();
    const read = async (url: string) =>
      (
        await fetch(url, { signal: ac.signal, credentials: 'omit', referrerPolicy: 'no-referrer' })
      ).json();
    async function update() {
      try {
        const data = await read(
          'https://geocoding-api.open-meteo.com/v1/search?count=1&language=zh&name=' +
            encodeURIComponent(city),
        );
        if (!data.results?.length) return set('没有找到城市');
        const { latitude, longitude } = data.results[0];
        const { current } = await read(
          'https://api.open-meteo.com/v1/forecast?latitude=' +
            Number(latitude) +
            '&longitude=' +
            Number(longitude) +
            '&current=temperature_2m,wind_speed_10m',
        );
        set(
          Math.round(current.temperature_2m) +
            '°C · 风速 ' +
            Math.round(current.wind_speed_10m) +
            ' km/h',
        );
      } catch {
        if (!ac.signal.aborted) set('暂时无法获取天气');
      }
    }
    set('');
    void update();
    const timer = setInterval(update, 1800000);
    return () => {
      ac.abort();
      clearInterval(timer);
    };
  }, [city]);
  return (
    <a href="https://open-meteo.com/" target="_blank" rel="noreferrer">
      <CloudSun size={17} />
      {city} {report || '更新中…'} <small>Open-Meteo</small>
    </a>
  );
}
export function Widgets({
  prefs,
  patch,
  report,
  settings,
  share,
}: {
  share: (text: string) => void;
  prefs: Prefs;
  patch: Patch;
  report: Report | null;
  settings: () => void;
}) {
  const { todos, city } = prefs;
  return (
    <div className="widgets">
      <Calendar />
      <article className="tasks">
        <header>
          <ListChecks size={17} />
          <strong>我的待办</strong>
          {todos.filter((t) => !t.done).length}
        </header>
        <form
          onSubmit={(e) => {
            e.preventDefault();
            const input = e.currentTarget.elements.namedItem('task') as HTMLInputElement;
            if (input.value.trim() && todos.length < 60) {
              patch({ todos: [{ text: input.value.trim(), done: false }, ...todos] });
              input.value = '';
            }
          }}
        >
          <input
            name="task"
            autoComplete="off"
            placeholder={todos.length >= 60 ? '待办已满' : '添加一条待办…'}
            aria-label="添加待办"
            maxLength={120}
          />
          <button aria-label="新增待办" disabled={todos.length >= 60}>
            <Plus size={17} />
          </button>
        </form>
        <div>
          {todos.map((task, i) => (
            <div key={i}>
              <button
                role="checkbox"
                aria-checked={task.done}
                onClick={() =>
                  patch({ todos: todos.map((t, j) => (i === j ? { ...t, done: !t.done } : t)) })
                }
              >
                <span>{task.done && <Check size={12} />}</span>
                {task.text}
              </button>
              <button
                aria-label={'删除待办' + task.text}
                onClick={() => patch({ todos: todos.filter((_, j) => j !== i) })}
              >
                <X size={14} />
              </button>
            </div>
          ))}
        </div>
      </article>
      <article className="weather">
        <header>
          <NotebookPen size={16} />
          <strong>便签</strong>
          <button
            disabled={!prefs.note.trim()}
            onClick={() => share(prefs.note)}
            aria-label="发送便签"
            title="发送到应用"
          >
            <Send size={15} />
          </button>
        </header>
        <textarea
          placeholder="随手记下想法…"
          aria-label="桌面便签"
          value={prefs.note}
          maxLength={4096}
          onChange={(e) => patch({ note: e.target.value })}
        />
        {city ? (
          <Weather city={city} />
        ) : (
          <button onClick={settings}>
            <CloudSun size={18} />
            设置天气城市
            <ChevronRight size={15} />
          </button>
        )}
        {report && (
          <a href="/admin/" target="_blank" rel="noreferrer">
            <Server size={16} />
            服务运行 {report.services.filter((s) => s.status === 'running').length} /{' '}
            {report.services.length} · {report.services.filter((s) => s.update).length} 可更新
          </a>
        )}
      </article>
    </div>
  );
}
