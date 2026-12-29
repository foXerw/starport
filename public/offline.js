const nav = document.querySelector('nav');
const search = document.querySelector('input');
document.querySelector('button').onclick = () => location.reload();
function draw() {
  nav.replaceChildren();
  try {
    for (const app of JSON.parse(localStorage.getItem('starport:offline') || '[]')) {
      const url = new URL(app.url);
      if (
        !['http:', 'https:'].includes(url.protocol) ||
        !app.name.toLowerCase().includes(search.value.toLowerCase())
      )
        continue;
      const a = document.createElement('a');
      a.href = url.href;
      a.textContent = app.name + ' ↗';
      a.target = '_blank';
      a.rel = 'noopener noreferrer';
      nav.append(a);
    }
  } catch {}
}
search.oninput = draw;
draw();
