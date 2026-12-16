{
const $$=(s,r=document)=>[...r.querySelectorAll(s)];
// menu mobilne
$$('.burger').forEach(b=>b.addEventListener('click',()=>{const m=document.getElementById(b.dataset.menu);const o=m.classList.toggle('open');b.setAttribute('aria-expanded',o)}));
// pojawianie się przy scrollu
const rvo=new IntersectionObserver(es=>es.forEach(e=>{if(e.isIntersecting){e.target.classList.add('in');rvo.unobserve(e.target)}}),{threshold:.12});
$$('.rv').forEach(el=>rvo.observe(el));
// liczniki
const fmt=n=>n.toLocaleString('pl-PL');
const cno=new IntersectionObserver(es=>es.forEach(e=>{if(!e.isIntersecting)return;cno.unobserve(e.target);const el=e.target,to=+el.dataset.count,suf=el.dataset.suf||'';const t0=performance.now();const step=t=>{const p=Math.min(1,(t-t0)/1600);el.textContent=fmt(Math.round(to*(1-Math.pow(1-p,3))))+suf;if(p<1)requestAnimationFrame(step)};requestAnimationFrame(step)}),{threshold:.4});
$$('[data-count]').forEach(el=>cno.observe(el));
// formularze – wysyłka na e-mail biura (/api/formularz). Pola opisuje tekst etykiety.
const fieldName=el=>{const l=el.closest('label');let t=el.name||el.getAttribute('aria-label')||'';if(!t&&l){t=[...l.childNodes].filter(n=>n.nodeType===3).map(n=>n.textContent).join(' ').trim()}return (t||el.placeholder||'Pole').replace(/\s*\*$/,'').slice(0,80)};
$$('form[data-demo]').forEach(f=>f.addEventListener('submit',async e=>{e.preventDefault();if(!f.reportValidity())return;if(f._check&&!f._check())return;
 const btn=f.querySelector('[type=submit]');btn.disabled=true;
 const fields=[];f.querySelectorAll('input,select,textarea').forEach(el=>{if(el.type==='submit'||el.type==='hidden')return;if(el.type==='checkbox'){fields.push([el.closest('.rodo')?'Zgoda RODO':fieldName(el),el.checked?'TAK':'NIE']);return}if(el.type==='radio'){if(!el.checked)return;const g=el.closest('.seg')?.parentElement?.querySelector('span'),lt=(el.closest('label')?.textContent||'').trim();fields.push([(g&&g.textContent.trim())||el.dataset.label||'Wybór',el.value&&el.value!=='on'?el.value:lt]);return}fields.push([fieldName(el),el.value])});
 f.querySelectorAll('[aria-pressed=true]').forEach(b=>fields.push([(b.closest('[data-label]')||{}).dataset?.label||'Wybór',b.textContent.trim()]));
 let ok=f.querySelector('.ok');if(!ok){ok=document.createElement('div');ok.className='ok';f.append(ok)}
 try{const r=await fetch('/api/formularz',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({form:f.dataset.form||document.title,page:location.pathname,fields,hp:(f.querySelector('[name=website]')||{}).value||'',rent:f._rent||undefined})});
  if(!r.ok){let j={};try{j=await r.json()}catch(_){}throw j.error||0}ok.textContent=f.dataset.demo;f.dispatchEvent(new Event('sent'))}catch(er){ok.textContent=typeof er==='string'?er:'Nie udało się wysłać. Zadzwoń: +48 697 452 600.';btn.disabled=false}}));
// tryb dzienny / nocny (domyślnie nocny, wybór zapamiętany)
$$('[data-theme-toggle]').forEach(b=>{const upd=()=>{const l=document.documentElement.classList.contains('light');b.setAttribute('aria-pressed',l);b.title=l?'Włącz tryb nocny':'Włącz tryb dzienny';b.setAttribute('aria-label',b.title)};upd();b.addEventListener('click',()=>{const l=document.documentElement.classList.toggle('light');try{localStorage.setItem('jcTheme',l?'light':'dark')}catch(e){}$$('[data-theme-toggle]').forEach(x=>x.dispatchEvent(new Event('thm')))});b.addEventListener('thm',upd)});
// rok w stopce
$$('[data-year]').forEach(e=>e.textContent=new Date().getFullYear());
}

/* „SPRZEDANE” na zdjęciach sprzedanych aut (lista z serwera: window.SOLD) */
(function () {
  const S = new Set(window.SOLD || []); if (!S.size) return;
  const mark = () => document.querySelectorAll('a[href*="/listing/"]').forEach(a => {
    const m = (a.getAttribute('href') || '').match(/\/listing\/([^/]+)\//); if (!m || !S.has(m[1])) return;
    const card = a.closest('.car,.ccard') || a, im = card.querySelector('.im');
    if (!im || im.querySelector('.soldx')) return;
    im.classList.add('is-sold'); im.insertAdjacentHTML('beforeend', '<span class="soldx sm" role="img" aria-label="Sprzedane"></span>');
  });
  mark(); new MutationObserver(mark).observe(document.body, { childList: true, subtree: true });
})();
// po wejściu z kotwicą (np. „Chcę takie” → #zapytanie) dociągnij do formularza, gdy zdjęcia zmienią wysokość strony
addEventListener('load',()=>{const h=location.hash;if(!/^#[\w-]+$/.test(h))return;const t=document.querySelector(h);if(!t)return;setTimeout(()=>{t.scrollIntoView({behavior:'smooth',block:'start'});const i=t.querySelector('form input:not([type=hidden]):not([type=checkbox])');if(i&&h==='#zapytanie')i.focus({preventScroll:true})},250)});
