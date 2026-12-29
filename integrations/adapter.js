// Installed by scripts/connect-apps.mjs into an isolated static build.
(() => {
  if (window.parent === window) return;
  const origin = '__STARPORT_ORIGIN__';
  const channel = 'starport/v1';
  const send = (type, payload) => window.parent.postMessage({ channel, type, payload }, origin);
  let connected = false;
  const source = document.getElementById('source');
  function picker() {
    if (source) {
      const button = document.createElement('button');
      button.textContent = '选配图';
      button.className = 'text';
      button.type = 'button';
      button.onclick = () => send('pick-image');
      document.getElementById('pickMedia')?.after(button);
    } else {
      const modal = document.getElementById('modal');
      function addButton() {
        const bar = modal.querySelector('.copybar');
        if (!bar || !modal.matches('.detail[open]') || bar.querySelector('[data-starport]')) return;
        const button = document.createElement('button');
        button.dataset.starport = 'send';
        button.className = 'primary';
        button.textContent = '发送到浮星坞';
        button.onclick = () => {
          const url = modal.querySelector('input[readonly]')?.value;
          if (!/^https?:\/\//i.test(url)) {
            document.getElementById('dialogError').textContent = '请先上传图片，获得公开网址后再发送。';
            return;
          }
          send('share', {
            kind: 'image',
            url,
            name: document.getElementById('dialogTitle').textContent,
          });
        };
        bar.prepend(button);
      }
      if (modal) {
        new MutationObserver(addButton).observe(modal, {
          childList: true,
          subtree: true,
          attributes: true,
          attributeFilter: ['open'],
        });
        addButton();
      }
    }
    window.addEventListener('keydown', (e) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        send('palette');
      }
    });
  }
  window.addEventListener('message', (e) => {
    if (e.source !== window.parent || e.origin !== origin || e.data?.channel !== channel) return;
    if (e.data.type === 'hello') {
      if (!connected) picker();
      connected = true;
      send('ready');
    }
    if (!connected) return;
    if (e.data.type === 'theme' && /^#[a-f0-9]{6}$/i.test(e.data.accent)) {
      document.documentElement.style.setProperty('--starport-accent', e.data.accent);
    }
    if (e.data.type !== 'receive' || !source) return;
    const p = e.data.payload;
    if (!p) return;
    let text = '';
    if (p.kind === 'image' || p.kind === 'link') {
      let url;
      try {
        url = new URL(p.url);
      } catch {
        return;
      }
      if (!['http:', 'https:'].includes(url.protocol) || url.username || url.password) return;
      const href = url.href.replaceAll('(', '%28').replaceAll(')', '%29');
      const name = String(p.name || '配图').replace(/[\[\]\\\r\n]/g, '');
      text = p.kind === 'image' ? '![' + name + '](' + href + ')' : href;
    } else if (p.kind === 'text' && typeof p.text === 'string') text = p.text;
    if (!text) return;
    const front = source.value.match(/^---\r?\n[\s\S]*?\r?\n---(?:\r?\n|$)/)?.[0]?.length || 0;
    const at = source.selectionStart < front ? source.value.length : source.selectionStart;
    // Never replace a selected range or edit YAML metadata.
    source.setRangeText(text, at, at, 'end');
    source.dispatchEvent(new Event('input', { bubbles: true }));
    source.focus();
  });
})();
