import { useState, type SubmitEvent } from 'react';
import { ArrowLeft, ArrowRight, Eye, EyeOff, KeyRound } from 'lucide-react';

export default function Login({ enabled }: { enabled: boolean }) {
  const [visible, show] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  async function submit(event: SubmitEvent<HTMLFormElement>) {
    event.preventDefault();
    const password = new FormData(event.currentTarget).get('password');
    setBusy(true);
    setError('');
    try {
      const response = await fetch('/api/session', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', 'X-Starport': '1' },
        body: JSON.stringify({ password }),
      });
      if (response.ok) {
        try {
          localStorage.setItem('starport:identity', String(Date.now()));
        } catch {}
        return window.location.reload();
      }
      setError((await response.json()).error);
    } catch {
      setError('连接失败，请稍后重试');
    }
    setBusy(false);
  }
  return (
    <div className="login">
      <form className="login-box" onSubmit={submit} method="post">
        <a className="wordmark" href="/">
          <img src="/favicon.svg" width="39" alt="" />
          Starport
        </a>
        <h1>管理后台</h1>
        {enabled ? (
          <>
            <label htmlFor="password">管理密码</label>
            <div className="password-box">
              <KeyRound size={17} />
              <input
                id="password"
                name="password"
                required
                type={visible ? 'text' : 'password'}
                placeholder="请输入管理密码"
                autoComplete="current-password"
              />
              <button
                type="button"
                onClick={() => show(!visible)}
                aria-label={visible ? '隐藏密码' : '显示密码'}
              >
                {visible ? <EyeOff size={18} /> : <Eye size={18} />}
              </button>
            </div>
            {error && <p role="alert">{error}</p>}
            <button className="primary" type="submit" disabled={busy}>
              {busy ? '正在登录…' : '登录'}
              <ArrowRight size={17} />
            </button>
          </>
        ) : (
          <p>后台尚未启用。请在服务端设置至少 12 位的 ADMIN_PASSWORD，然后重启服务。</p>
        )}
        <a className="return" href="/">
          <ArrowLeft size={15} />
          返回首页
        </a>
      </form>
    </div>
  );
}
