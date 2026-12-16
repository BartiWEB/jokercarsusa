// Wysyłka e-maili przez SMTP (nodemailer). Bez SMTP_HOST maile trafiają tylko do logu serwera.
// Na cyber_Folks: SMTP_HOST=s8.cyber-folks.pl, port 465, SMTP_USER = MAIL_FROM = skrzynka nadawcza.
const nodemailer = require('nodemailer');

const transporter = process.env.SMTP_HOST ? nodemailer.createTransport({
  host: process.env.SMTP_HOST,
  port: +(process.env.SMTP_PORT || 465),
  secure: String(process.env.SMTP_SECURE || (process.env.SMTP_PORT == 587 ? 'false' : 'true')) === 'true',
  auth: process.env.SMTP_USER ? { user: process.env.SMTP_USER, pass: process.env.SMTP_PASS } : undefined
}) : null;

const FROM = () => process.env.MAIL_FROM || 'JOKER CARS USA <biuro@jokercarsusa.pl>';
const TO = () => process.env.MAIL_TO || 'biuro@jokercarsusa.pl';
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

// wysyła bez przerywania odpowiedzi – błąd trafia do logu
function send(msg, what = 'mail') {
  if (!transporter) { console.log(`[${what}] SMTP nie skonfigurowany – mail tylko w logu:\n${msg.subject}\n${msg.text || ''}`); return Promise.resolve(false); }
  return transporter.sendMail({ from: FROM(), replyTo: process.env.REPLY_TO || undefined, ...msg }).then(() => true)
    .catch(err => { console.error(`[${what}] błąd wysyłki do ${msg.to}:`, err.message); return false; });
}

// prosty, czytelny szablon maila w kolorach Jokera
function layout(title, rowsHtml, foot = '') {
  return `<div style="background:#F3F6FA;padding:24px;font:15px/1.6 Arial,sans-serif;color:#0B1A30">
<div style="max-width:560px;margin:0 auto;background:#fff;border-radius:14px;overflow:hidden">
<div style="background:#0B1A30;color:#fff;padding:18px 22px;font-weight:800;font-size:18px">JOKER CARS USA <span style="color:#F72723">·</span> ${esc(title)}</div>
<div style="padding:20px 22px">${rowsHtml}</div>
${foot ? `<div style="padding:14px 22px;background:#F3F6FA;font-size:13px;color:#5B6B82">${foot}</div>` : ''}</div></div>`;
}
const table = rows => '<table style="width:100%;border-collapse:collapse">' + rows.map(([k, v]) =>
  `<tr><td style="padding:6px 12px 6px 0;color:#5B6B82;vertical-align:top;width:38%;word-break:break-word">${esc(k)}</td><td style="padding:6px 0;font-weight:600">${esc(v).replace(/\n/g, '<br>')}</td></tr>`).join('') + '</table>';

// test z panelu admina: zwraca opis błędu zamiast go połykać
async function test(to) {
  if (!transporter) return { ok: false, error: 'SMTP nie jest ustawiony (brak SMTP_HOST w zmiennych aplikacji).' };
  try { await transporter.verify(); await transporter.sendMail({ from: FROM(), to, subject: 'Test poczty – JOKER CARS USA', text: 'To jest testowa wiadomość z panelu admina. Poczta działa.', html: layout('Test poczty', '<p>To jest testowa wiadomość z panelu admina. <b>Poczta działa.</b></p>') }); return { ok: true }; }
  catch (e) { return { ok: false, error: e.message }; }
}

module.exports = { test, send, layout, table, esc, FROM, TO, enabled: () => !!transporter };
