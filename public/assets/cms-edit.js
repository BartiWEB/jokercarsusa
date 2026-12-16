/* Edycja treści prosto na stronie (tylko zalogowany admin, adres ?edytuj=1).
   Klikasz w tekst i piszesz. Zdjęcia: klik w zdjęcie → podmiana. Zapis: żółty pasek. */
(function () {
  const body = document.querySelector('[data-cms-body]');
  if (!body) return;
  const css = document.createElement('style');
  css.textContent = `.rv{opacity:1!important;transform:none!important}
  [data-cms-body] [contenteditable=true]{outline:1px dashed rgba(255,194,51,.55);outline-offset:3px;border-radius:4px;cursor:text}
  [data-cms-body] [contenteditable=true]:focus{outline:2px solid #FFC233;background:rgba(255,194,51,.06)}
  [data-cms-body] img.cms-img{outline:2px dashed rgba(255,194,51,.7);cursor:pointer}
  #cmsbar{position:fixed;left:0;right:0;bottom:0;z-index:9999;background:#FFC233;color:#060E1C;font:700 14.5px Inter,sans-serif;display:flex;gap:10px;align-items:center;padding:10px 16px;flex-wrap:wrap;box-shadow:0 -10px 30px rgba(0,0,0,.35)}
  #cmsbar button,#cmsbar a{font:800 14px Inter,sans-serif;border:0;border-radius:10px;padding:10px 14px;cursor:pointer;background:#060E1C;color:#fff;text-decoration:none}
  #cmsbar .g{background:transparent;color:#060E1C;border:2px solid #060E1C}#cmsbar span{margin-right:auto}`;
  document.head.append(css);

  // elementy z tekstem: nagłówki, akapity, listy, przyciski/linki, etykiety, komórki
  const SEL = 'h1,h2,h3,h4,p,li,blockquote,figcaption,td,th,dt,dd,summary,.eye,.chip,.lead,label,b,strong,span,a,button,small,div';
  const hasOwnText = el => [...el.childNodes].some(n => n.nodeType === 3 && n.textContent.trim());
  for (const el of body.querySelectorAll(SEL)) {
    if (el.closest('[data-cms-keep],script,style,svg,select')) continue;
    if (!hasOwnText(el) || el.closest('[data-cms-edit]')) continue; // edytuj najwyższy element z tekstem
    el.setAttribute('contenteditable', 'true'); el.setAttribute('data-cms-edit', ''); el.spellcheck = true;
  }
  // klik w link w trybie edycji nie przenosi na inną stronę
  body.addEventListener('click', e => { const a = e.target.closest('a,button'); if (a && body.contains(a)) e.preventDefault(); }, true);
  body.addEventListener('paste', e => { if (!e.target.closest('[contenteditable=true]')) return; e.preventDefault(); document.execCommand('insertText', false, (e.clipboardData || window.clipboardData).getData('text/plain')); });
  body.addEventListener('keydown', e => { if (e.key === 'Enter' && !e.shiftKey && e.target.closest('h1,h2,h3,h4,a,button,.chip,.eye,label,b,span')) e.preventDefault(); });

  // zdjęcia: klik → podmiana na wgrane z dysku
  body.querySelectorAll('img').forEach(img => {
    if (img.closest('[data-cms-keep]')) return;
    img.classList.add('cms-img'); img.title = 'Kliknij, aby podmienić zdjęcie';
    img.addEventListener('click', e => {
      e.preventDefault(); e.stopPropagation();
      const inp = document.createElement('input'); inp.type = 'file'; inp.accept = 'image/*';
      inp.onchange = async () => {
        const fd = new FormData(); fd.append('files', inp.files[0]);
        msg('Wgrywam zdjęcie…');
        const r = await fetch('/admin/api/upload', { method: 'POST', body: fd }).then(r => r.json()).catch(() => ({}));
        if (r.ok && r.urls[0]) { img.src = r.urls[0]; img.removeAttribute('srcset'); const s = img.closest('picture'); if (s) s.querySelectorAll('source').forEach(x => x.remove()); changed = true; msg('Zdjęcie podmienione – pamiętaj o „Zapisz”.'); }
        else msg('Nie udało się wgrać zdjęcia.');
      };
      inp.click();
    });
  });

  let changed = false;
  body.addEventListener('input', () => { changed = true; });
  addEventListener('beforeunload', e => { if (changed) { e.preventDefault(); e.returnValue = ''; } });

  const bar = document.createElement('div'); bar.id = 'cmsbar';
  bar.innerHTML = '<span id="cmsmsg">✎ Tryb edycji: kliknij w tekst lub zdjęcie i zmień. Animacje i interaktywne elementy działają po zapisie.</span><button type="button" class="g" id="cmsno">Wyjdź bez zapisu</button><button type="button" id="cmsok">Zapisz zmiany</button>';
  document.body.append(bar);
  const msg = t => { document.getElementById('cmsmsg').textContent = t; };

  function serialize() {
    const c = body.cloneNode(true);
    c.querySelectorAll('[data-cms-keep]').forEach(k => k.replaceWith(document.createComment(k.getAttribute('data-cms-keep'))));
    c.querySelectorAll('[data-cms-edit]').forEach(el => { el.removeAttribute('contenteditable'); el.removeAttribute('data-cms-edit'); el.removeAttribute('spellcheck'); });
    c.querySelectorAll('img.cms-img').forEach(i => { i.classList.remove('cms-img'); if (!i.className) i.removeAttribute('class'); i.removeAttribute('title'); });
    return c.innerHTML.trim();
  }
  document.getElementById('cmsno').onclick = () => { changed = false; location.href = location.pathname; };
  const save = async () => {
    msg('Zapisuję…');
    const r = await fetch('/admin/api/pages', { method: 'PUT', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ path: window.CMS_PAGE, body: serialize() }) }).then(r => r.json()).catch(() => ({}));
    if (r.ok) { changed = false; msg('✓ Zapisano. Zmiany są już na stronie.'); } else msg('Nie zapisano: ' + (r.error || 'błąd połączenia / wylogowano'));
  };
  document.getElementById('cmsok').onclick = save;
  addEventListener('keydown', e => { if ((e.ctrlKey || e.metaKey) && e.key === 's') { e.preventDefault(); save(); } });
})();
