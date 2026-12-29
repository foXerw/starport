import { useEffect, useState, useRef } from 'react';
import type { Report } from '../../lib/microverse';
type InstallEvent = Event & { prompt: () => Promise<void> };
export function useDevice(admin: boolean, onError: (text: string) => void) {
  const [prompt, save] = useState<InstallEvent | null>(null);
  const [alerts, allow] = useState(false);
  const [messages, list] = useState<string[]>([]);
  const [report, update] = useState<Report | null>(null);
  const previous = useRef<Report | null>(null);
  function notify(message: string) {
    list((m) => [message, ...m].slice(0, 40));
    if (alerts && Notification.permission === 'granted' && 'serviceWorker' in navigator) {
      navigator.serviceWorker
        .getRegistration()
        .then((reg) => reg?.showNotification('浮星坞', { body: message, icon: '/starport-192.png' }))
        .catch(() => allow(false));
    }
  }
  useEffect(() => {
    const available = (e: Event) => {
      e.preventDefault();
      save(e as InstallEvent);
    };
    window.addEventListener('beforeinstallprompt', available);
    if ('serviceWorker' in navigator && import.meta.env.PROD)
      navigator.serviceWorker
        .register('/workspace-sw.js', { scope: '/workspace/' })
        .catch(() => onError('当前浏览器无法开启离线启动台'));
    try {
      allow(
        'Notification' in window &&
          Notification.permission === 'granted' &&
          localStorage.getItem('starport:alerts') === 'yes',
      );
    } catch {}
    return () => window.removeEventListener('beforeinstallprompt', available);
  }, []);
  useEffect(() => {
    if (!admin) return;
    const ac = new AbortController();
    async function check() {
      try {
        const res = await fetch('/api/microverse', { signal: ac.signal });
        if (!res.ok) {
          update(null);
          return;
        }
        const data: Report | null = await res.json();
        if (data && data.generated !== previous.current?.generated) {
          for (const s of data.services) {
            const old = previous.current?.services.find((p) => p.host === s.host);
            if (old && old.status !== s.status)
              notify(s.name + (s.status === 'running' ? ' 已启动' : ' 已停止'));
            if (s.failed && !old?.failed) notify(s.name + ' 更新异常');
            else if (s.update && !old?.update) notify(s.name + ' 有新版本');
          }
        }
        previous.current = data;
        update(data);
      } catch {}
    }
    void check();
    const timer = setInterval(check, 60000);
    return () => {
      ac.abort();
      clearInterval(timer);
    };
  }, [admin, alerts]);
  async function enable() {
    try {
      if (!('Notification' in window) || !('serviceWorker' in navigator)) throw Error();
      if (!alerts && (await Notification.requestPermission()) !== 'granted') throw Error();
      localStorage.setItem('starport:alerts', alerts ? 'no' : 'yes');
      allow(!alerts);
    } catch {
      onError('系统通知不可用，请检查浏览器权限。');
    }
  }
  return {
    alerts,
    enable,
    install: prompt
      ? async () => {
          await prompt.prompt();
          save(null);
        }
      : null,
    report,
    messages,
    clear: () => list([]),
    notify,
  };
}
