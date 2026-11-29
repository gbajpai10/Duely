// Dakshina — fee tracking for gyms, schools, tuition and any business.
import { createStore, firebase, uid, cloudErr } from './store.js';
import { TEMPLATES, CYCLES, MESSAGE_KINDS, PLACEHOLDERS, CUSTOM_IDEAS } from './templates.js';

const $app = document.getElementById('app');
const $sheet = document.body.appendChild(document.createElement('div'));
let view = 'home', sheet = null, filter = 'all', q = '', toastT = null, authed = false, busy = false;
let draftTpl = 'gym', reportMonth = null;

const store = createStore(() => { render(); if (sheet && !sheet.form) renderSheet(); });
window.dk = store; // handy for debugging from the console

// ---------- small helpers ----------
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const money = n => Number(n || 0).toLocaleString('en-IN', { maximumFractionDigits: 2 });
const rs = n => '₹' + money(n);
const short = n => { n = Number(n || 0); if (n >= 1e7) return '₹' + (n / 1e7).toFixed(n >= 1e8 ? 0 : 1) + ' Cr'; if (n >= 1e5) return '₹' + (n / 1e5).toFixed(n >= 1e6 ? 0 : 1) + ' L'; return rs(Math.round(n)); };
const pad = n => String(n).padStart(2, '0');
const ymd = d => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
const parse = s => { const [y, m, d] = String(s).split('-').map(Number); return new Date(y, m - 1, d); };
const today = () => ymd(new Date());
const addDays = (s, n) => { const d = parse(s); d.setDate(d.getDate() + n); return ymd(d); };
const addMonths = (s, n, anchor) => {
  const d = parse(s), day = anchor || d.getDate();
  const t = new Date(d.getFullYear(), d.getMonth() + n, 1);
  t.setDate(Math.min(day, new Date(t.getFullYear(), t.getMonth() + 1, 0).getDate()));
  return ymd(t);
};
const diffDays = (a, b) => Math.round((parse(a) - parse(b)) / 864e5);
const nice = (s, withYear) => {
  if (!s) return '—';
  const d = parse(s), o = { day: 'numeric', month: 'short' };
  if (withYear || d.getFullYear() !== new Date().getFullYear()) o.year = 'numeric';
  return d.toLocaleDateString('en-IN', o);
};
const ago = ts => { const d = Math.floor((Date.now() - ts) / 864e5); return d <= 0 ? 'today' : d === 1 ? 'yesterday' : d + ' days ago'; };
const initials = n => String(n || '?').trim().split(/\s+/).slice(0, 2).map(w => w[0]).join('').toUpperCase();
const ym = s => String(s).slice(0, 7);
const monthName = k => parse(k + '-01').toLocaleDateString('en-IN', { month: 'short' });
const biz = () => store.biz || {};
const noun = (pl) => (pl ? biz().nounPlural : biz().noun) || (pl ? 'Members' : 'Member');
const remindDays = () => Number(biz().remindDays ?? 3);
const I = {
  gear: '<svg class="ico" viewBox="0 0 24 24"><circle cx="12" cy="12" r="3"/><path d="M19.4 15a1.7 1.7 0 0 0 .3 1.8l.1.1a2 2 0 1 1-2.8 2.8l-.1-.1a1.7 1.7 0 0 0-1.8-.3 1.7 1.7 0 0 0-1 1.5V21a2 2 0 1 1-4 0v-.1a1.7 1.7 0 0 0-1.1-1.5 1.7 1.7 0 0 0-1.8.3l-.1.1a2 2 0 1 1-2.8-2.8l.1-.1a1.7 1.7 0 0 0 .3-1.8 1.7 1.7 0 0 0-1.5-1H3a2 2 0 1 1 0-4h.1a1.7 1.7 0 0 0 1.5-1.1 1.7 1.7 0 0 0-.3-1.8l-.1-.1a2 2 0 1 1 2.8-2.8l.1.1a1.7 1.7 0 0 0 1.8.3H9a1.7 1.7 0 0 0 1-1.5V3a2 2 0 1 1 4 0v.1a1.7 1.7 0 0 0 1 1.5 1.7 1.7 0 0 0 1.8-.3l.1-.1a2 2 0 1 1 2.8 2.8l-.1.1a1.7 1.7 0 0 0-.3 1.8V9a1.7 1.7 0 0 0 1.5 1H21a2 2 0 1 1 0 4h-.1a1.7 1.7 0 0 0-1.5 1z"/></svg>',
  home: '<svg viewBox="0 0 24 24"><path d="M3 10.5 12 3l9 7.5"/><path d="M5 9.5V21h14V9.5"/><path d="M10 21v-6h4v6"/></svg>',
  people: '<svg viewBox="0 0 24 24"><circle cx="9" cy="8" r="3.5"/><path d="M2.5 20c.8-3.6 3.3-5.5 6.5-5.5s5.7 1.9 6.5 5.5"/><path d="M16 4.6a3.5 3.5 0 0 1 0 6.8M18 14.8c2 .7 3.2 2.4 3.6 5.2"/></svg>',
  bell: '<svg viewBox="0 0 24 24"><path d="M6 8a6 6 0 1 1 12 0c0 7 3 8 3 8H3s3-1 3-8"/><path d="M10.3 21a1.9 1.9 0 0 0 3.4 0"/></svg>',
  chart: '<svg viewBox="0 0 24 24"><path d="M3 21h18"/><rect x="5" y="11" width="3" height="7" rx="1"/><rect x="10.5" y="6" width="3" height="12" rx="1"/><rect x="16" y="13" width="3" height="5" rx="1"/></svg>',
  search: '<svg viewBox="0 0 24 24"><circle cx="11" cy="11" r="7"/><path d="m20 20-3.5-3.5"/></svg>',
  down: '<svg class="ico" viewBox="0 0 24 24" style="width:18px;height:18px"><path d="m6 9 6 6 6-6"/></svg>',
  plus: '<svg class="ico" viewBox="0 0 24 24"><path d="M12 5v14M5 12h14"/></svg>',
};
const toast = msg => {
  document.querySelector('.toast')?.remove();
  const t = document.body.appendChild(document.createElement('div'));
  t.className = 'toast'; t.setAttribute('role', 'status'); t.textContent = msg;
  clearTimeout(toastT); toastT = setTimeout(() => t.remove(), 2800);
};
const safe = fn => async (...a) => { try { return await fn(...a); } catch (e) { console.error(e); toast(cloudErr(e)); } };

// ---------- fee logic ----------
const advance = (m, s, k = 1) => {
  const c = CYCLES[m.cycle] || CYCLES.monthly;
  if (!c.months) return null;
  return addMonths(s, k * c.months, m.dueDay);
};

// Where a person stands today: state, amount owed, cycles owed, days late / days left.
function due(m) {
  const t = today(), amt = Number(m.amount) || 0, credit = Number(m.credit) || 0;
  if (m.status === 'paused' || m.status === 'left') return { state: 'paused', amount: 0, label: m.status === 'left' ? 'Left' : 'Paused' };
  if (!m.nextDue) return { state: 'done', amount: 0, label: 'Fully paid' };
  let n = 0, d = m.nextDue;
  if (m.cycle === 'once') n = d <= t ? 1 : 0;
  else while (d && d <= t && n < 60) { n++; d = advance(m, d); }
  const late = diffDays(t, m.nextDue);
  if (n > 0) {
    const a = Math.max(0, n * amt - credit);
    return { state: late > 0 ? 'late' : 'today', amount: a, cycles: n, days: late, label: late > 0 ? (late === 1 ? '1 day late' : late + ' days late') : 'Due today' };
  }
  const left = -late, a = Math.max(0, amt - credit);
  if (left <= remindDays()) return { state: 'soon', amount: a, cycles: 1, days: left, label: left === 1 ? 'Due tomorrow' : 'Due in ' + left + ' days' };
  return { state: 'ok', amount: a, cycles: 0, days: left, label: 'Paid up' };
}

// Apply a payment to a person: returns their new nextDue / credit and the period it covered.
function apply(m, amount) {
  const amt = Number(m.amount) || 0;
  let total = Number(amount) + (Number(m.credit) || 0), next = m.nextDue, cycles = 0;
  if (next && m.cycle === 'once') { if (amt <= total) { total -= amt; cycles = 1; next = null; } }
  else if (next && amt > 0) while (total + 0.001 >= amt && cycles < 120) { total -= amt; cycles++; next = advance(m, next); }
  return { nextDue: next, credit: Math.round(total * 100) / 100, cycles, from: m.nextDue || null, to: next && cycles ? addDays(next, -1) : null };
}

const ORDER = { late: 0, today: 1, soon: 2, ok: 3, done: 4, paused: 5 };
const sorted = list => list.map(m => [m, due(m)]).sort((a, b) =>
  ORDER[a[1].state] - ORDER[b[1].state] || (a[1].state === 'late' ? b[1].days - a[1].days : 0) ||
  String(a[0].nextDue || '9').localeCompare(String(b[0].nextDue || '9')) || a[0].name.localeCompare(b[0].name));

function summary() {
  const t = today(), mk = ym(t), end = addDays(addMonths(mk + '-01', 1), -1);
  let lateN = 0, lateAmt = 0, soonN = 0, soonAmt = 0, active = 0, pendingMonth = 0;
  for (const m of store.members) {
    const d = due(m);
    if (d.state !== 'paused') active++;
    if (d.state === 'late' || d.state === 'today') { lateN += d.state === 'late'; lateAmt += d.amount; pendingMonth += d.amount; }
    if (d.state === 'today') { soonN++; soonAmt += d.amount; }
    if (d.state === 'soon') { soonN++; soonAmt += d.amount; }
    if ((d.state === 'soon' || d.state === 'ok') && m.nextDue <= end) pendingMonth += d.amount;
  }
  const paidMonth = store.payments.filter(p => ym(p.date) === mk).reduce((s, p) => s + Number(p.amount), 0);
  const paidToday = store.payments.filter(p => p.date === t).reduce((s, p) => s + Number(p.amount), 0);
  return { lateN, lateAmt, soonN, soonAmt, active, paidMonth, paidToday, pendingMonth, expected: paidMonth + pendingMonth };
}

// ---------- messages ----------
const kindFor = d => d.state === 'late' ? 'overdue' : d.state === 'today' ? 'today' : 'upcoming';
const phoneDigits = p => {
  let d = String(p || '').replace(/\D/g, '');
  const cc = String(biz().cc || '91');
  if (d.length === 11 && d[0] === '0') d = d.slice(1);
  if (d.length === 10) d = cc + d;
  return d;
};
function payLink(m, amount) {
  const b = biz();
  if (!b.upi) return '';
  const u = new URL('pay.html', location.href);
  u.search = '';
  u.searchParams.set('pa', b.upi);
  u.searchParams.set('pn', b.payee || b.name || '');
  if (amount > 0) u.searchParams.set('am', String(amount));
  u.searchParams.set('tn', (m.name + ' ' + (m.plan || '')).slice(0, 40));
  return u.toString();
}
function fill(tpl, m, extra = {}) {
  const b = biz(), d = due(m);
  const amount = extra.amount ?? (d.amount || m.amount);
  const vals = {
    name: m.name, guardian: m.guardian || (b.guardian ? 'Parent' : m.name), amount: money(amount), due_date: nice(m.nextDue, true),
    days: Math.max(0, d.days || 0), plan: m.plan || '', business: b.name || '', pay_link: payLink(m, amount),
    upi: b.upi || '', phone: b.phone || '', next_due: m.nextDue ? nice(m.nextDue, true) : 'none — fully paid', ...extra,
  };
  let lines = String(tpl || '').split('\n');
  if (!b.upi) lines = lines.filter(l => !l.includes('{pay_link}') && !l.includes('{upi}'));
  return lines.join('\n').replace(/\{(\w+)\}/g, (all, k) => (k in vals ? vals[k] : all));
}
const waHref = (m, text) => 'https://wa.me/' + phoneDigits(m.phone) + '?text=' + encodeURIComponent(text);
const smsHref = (m, text) => 'sms:+' + phoneDigits(m.phone) + '?&body=' + encodeURIComponent(text);
const sendBtns = (m, kind, text, small) => !m.phone ? '<span class="pill">No phone</span>' :
  `<a class="wa" href="${esc(waHref(m, text))}" target="_blank" rel="noopener" data-log="${m.id}" data-kind="${kind}" data-via="whatsapp">${small ? '' : 'WhatsApp'}${small ? 'WA' : ''}</a>` +
  `<a class="sms" href="${esc(smsHref(m, text))}" data-log="${m.id}" data-kind="${kind}" data-via="sms">SMS</a>`;

// Who should get a reminder now (not already reminded for this due date, and overdue repeats every few days)
function needsReminder(m) {
  const d = due(m);
  if (!['late', 'today', 'soon'].includes(d.state) || !m.phone) return null;
  const kind = kindFor(d), r = m.lastReminder;
  if (r && r.due === m.nextDue && r.kind === kind) {
    if (kind !== 'overdue') return null;
    if ((Date.now() - r.at) / 864e5 < Number(biz().repeatDays ?? 3)) return null;
  }
  return { m, d, kind };
}
const reminderList = () => sorted(store.members).map(([m]) => needsReminder(m)).filter(Boolean);

async function logSend(m, kind, via) {
  const at = Date.now();
  await store.put('members', { ...m, lastReminder: { at, kind, via, due: m.nextDue || null } });
  await store.put('logs', { id: uid(), memberId: m.id, name: m.name, kind, via, at, by: store.user?.uid || null });
}

// ---------- rendering ----------
function render() {
  document.documentElement.dataset.theme = localStorage.getItem('dakshina.theme') || '';
  if (!store.mode) { document.body.className = 'bare'; $app.innerHTML = landing(); return; }
  if (!store.ready) { document.body.className = 'bare'; $app.innerHTML = '<main><p style="color:var(--mute)">Opening your books…</p></main>'; return; }
  if (!store.biz) {
    if (store.bizList.length) { const last = store.lastOpened(); store.open(store.bizList.some(b => b.id === last) ? last : store.bizList[0].id); return; }
    document.body.className = 'bare'; $app.innerHTML = onboarding(); return;
  }
  document.body.className = '';
  const pages = { home, members, remind, reports, settings };
  $app.innerHTML = (pages[view] || home)() + tabs() + (store.error ? `<div class="toast" style="bottom:calc(150px + env(safe-area-inset-bottom))">${esc(store.error)}</div>` : '');
}

const tabs = () => {
  const n = reminderList().length;
  const t = (v, icon, label) => `<button class="${view === v ? 'on' : ''}" data-act="view" data-v="${v}" aria-label="${label}">${icon}<span>${label}</span></button>`;
  return `<nav class="tabs">${t('home', I.home, 'Home')}${t('members', I.people, noun(true))}
  <button class="fab" data-act="collect" aria-label="Collect a payment"><span class="c">₹</span><span>Collect</span></button>
  ${t('remind', I.bell, 'Reminders').replace('</button>', n ? `<b class="badge">${n}</b></button>` : '</button>')}${t('reports', I.chart, 'Reports')}</nav>`;
};

const topbar = () => `<div class="bar"><button class="bizbtn" data-act="switch"><span>${esc(biz().name)}</span>${I.down}</button>
  <button class="ibtn" data-act="view" data-v="settings" aria-label="Settings">${I.gear}</button></div>`;
const smallHero = (title, sub) => `<header class="hero">${topbar()}<h1>${esc(title)}</h1>${sub ? `<div class="sub">${sub}</div>` : ''}</header>`;

function ring(pct) {
  const r = 54, c = 2 * Math.PI * r, p = Math.max(0, Math.min(1, pct));
  return `<div class="ring"><svg viewBox="0 0 132 132" aria-hidden="true"><circle cx="66" cy="66" r="${r}" fill="none" stroke="#ffffff22" stroke-width="12"/>
  <circle cx="66" cy="66" r="${r}" fill="none" stroke="url(#g)" stroke-width="12" stroke-linecap="round" stroke-dasharray="${c * p} ${c}"/>
  <defs><linearGradient id="g" x1="0" x2="1"><stop offset="0" stop-color="#f2cf7a"/><stop offset="1" stop-color="#d4a23a"/></linearGradient></defs></svg>
  <div class="in"><div><b>${Math.round(p * 100)}%</b><small>collected</small></div></div></div>`;
}

const personRow = (m, d, right) => `<button class="row" data-act="member" data-id="${m.id}">
  <span class="av ${d.state}">${esc(initials(m.name))}</span>
  <span class="main"><span class="t" style="display:block">${esc(m.name)}</span><span class="m" style="display:block">${esc(m.plan || '')}${m.fields && Object.values(m.fields).find(Boolean) ? ' · ' + esc(Object.values(m.fields).find(Boolean)) : ''}</span></span>
  <span class="r">${right ?? `<span class="amt ${d.state === 'late' ? 'late' : ''}">${d.state === 'ok' || d.state === 'done' || d.state === 'paused' ? '' : rs(d.amount)}</span><br><span class="pill p-${d.state}">${esc(d.state === 'ok' ? 'Next ' + nice(m.nextDue) : d.label)}</span>`}</span></button>`;

function home() {
  const s = summary(), rem = reminderList();
  const pct = s.expected ? s.paidMonth / s.expected : (s.paidMonth ? 1 : 0);
  const mon = new Date().toLocaleDateString('en-IN', { month: 'long' });
  const late = sorted(store.members).filter(([, d]) => d.state === 'late' || d.state === 'today').slice(0, 5);
  const recent = [...store.payments].sort((a, b) => (b.createdAt || 0) - (a.createdAt || 0)).slice(0, 5);
  const byId = Object.fromEntries(store.members.map(m => [m.id, m]));
  return `<header class="hero">${topbar()}
  <div class="ring-wrap">${ring(pct)}<div><div class="k">Collected in ${mon}</div><div class="big num">${rs(s.paidMonth)}</div>
  <div class="of">of ${rs(s.expected)} expected</div>${s.paidToday ? `<div class="k" style="margin-top:6px">+${rs(s.paidToday)} today</div>` : ''}</div></div></header>
  <main>
  ${store.members.length ? '' : `<div class="empty"><h3>Add your first ${esc(noun().toLowerCase())}</h3><p>Then Dakshina tracks their fee, reminds them on WhatsApp and gives them a receipt.</p><button class="btn" data-act="add-member">Add ${esc(noun().toLowerCase())}</button></div>`}
  <div class="stats">
    <button class="stat late" data-act="filter" data-v="late"><b class="num">${short(s.lateAmt)}</b><small>Pending · ${s.lateN} late${s.lateN !== 1 ? '' : ''}</small></button>
    <button class="stat soon" data-act="filter" data-v="soon"><b class="num">${short(s.soonAmt)}</b><small>Due in ${remindDays()} days · ${s.soonN}</small></button>
    <button class="stat" data-act="filter" data-v="all"><b class="num">${s.active}</b><small>Active ${esc(noun(true).toLowerCase())}</small></button>
    <button class="stat paid" data-act="view" data-v="reports"><b class="num">${short(s.paidToday)}</b><small>Collected today</small></button>
  </div>
  <div class="sec">${rem.length ? `<button class="cta" data-act="queue"><span class="ic">💬</span><span><b>Send ${rem.length} reminder${rem.length > 1 ? 's' : ''}</b><small>WhatsApp or SMS, one tap each</small></span></button>`
    : `<button class="cta quiet" data-act="view" data-v="remind"><span class="ic" style="background:var(--chip)">✅</span><span><b>All reminders sent</b><small>Nobody needs a nudge right now</small></span></button>`}</div>
  ${late.length ? `<div class="sec"><h2>Needs attention <button class="link" data-act="filter" data-v="late">See all</button></h2><div class="list">${late.map(([m, d]) => personRow(m, d)).join('')}</div></div>` : ''}
  <div class="sec"><h2>Recent payments ${store.payments.length ? '<button class="link" data-act="view" data-v="reports">Reports</button>' : ''}</h2>
  ${recent.length ? `<div class="list">${recent.map(p => `<button class="row" data-act="receipt" data-id="${p.id}"><span class="av ok">₹</span>
    <span class="main"><span class="t" style="display:block">${esc(p.name || byId[p.memberId]?.name || '')}</span><span class="m" style="display:block">${nice(p.date)} · ${esc(p.mode)}${p.receiptNo ? ' · #' + esc(p.receiptNo) : ''}</span></span>
    <span class="amt paid">${rs(p.amount)}</span></button>`).join('')}</div>` : `<div class="empty">Payments you collect show up here. Tap <b>₹ Collect</b> below.</div>`}</div>
  ${store.mode === 'local' ? `<p class="foot">Saved on this phone only · <button class="link" data-act="view" data-v="settings" style="font-size:13px">Sync &amp; add staff</button></p>` : ''}
  </main>`;
}

function members() {
  const all = sorted(store.members);
  const cnt = k => all.filter(([, d]) => k === 'all' ? d.state !== 'paused' : k === 'late' ? (d.state === 'late' || d.state === 'today') : k === 'soon' ? d.state === 'soon' : k === 'ok' ? (d.state === 'ok' || d.state === 'done') : d.state === 'paused').length;
  const chip = (k, l) => `<button class="${filter === k ? 'on' : ''}" data-act="filter" data-v="${k}">${l}<i>${cnt(k)}</i></button>`;
  return `${smallHero(noun(true), `${cnt('all')} active · ${cnt('late')} with dues`)}
  <main>
  <div class="actions" style="justify-content:space-between"><button class="btn" data-act="add-member">${I.plus} Add ${esc(noun().toLowerCase())}</button>
  <button class="btn alt" data-act="bulk">Paste a list</button></div>
  <div class="search" style="margin-top:12px">${I.search}<input id="q" type="search" placeholder="Search name, phone, ${esc((biz().fields || [])[0] || 'batch').toLowerCase()}…" value="${esc(q)}" autocomplete="off"></div>
  <div class="chips">${chip('all', 'All')}${chip('late', 'Dues')}${chip('soon', 'Due soon')}${chip('ok', 'Paid up')}${chip('paused', 'Paused')}</div>
  <div class="list" id="mlist">${memberList()}</div></main>`;
}
function memberList() {
  const qq = q.trim().toLowerCase();
  const list = sorted(store.members).filter(([m, d]) => {
    if (filter === 'late' && !(d.state === 'late' || d.state === 'today')) return false;
    if (filter === 'soon' && d.state !== 'soon') return false;
    if (filter === 'ok' && !(d.state === 'ok' || d.state === 'done')) return false;
    if (filter === 'paused' && d.state !== 'paused') return false;
    if (filter === 'all' && d.state === 'paused' && !qq) return false;
    if (!qq) return true;
    return [m.name, m.phone, m.guardian, m.plan, ...Object.values(m.fields || {})].join(' ').toLowerCase().includes(qq);
  });
  if (!store.members.length) return `<div class="empty"><h3>No ${esc(noun(true).toLowerCase())} yet</h3><p>Add them one by one, pick from your contacts, or paste a list.</p></div>`;
  if (!list.length) return `<div class="empty">Nobody here.</div>`;
  return list.map(([m, d]) => personRow(m, d)).join('');
}

function remind() {
  const rem = reminderList();
  const all = sorted(store.members).filter(([, d]) => ['late', 'today', 'soon'].includes(d.state));
  const group = (title, states) => {
    const rows = all.filter(([, d]) => states.includes(d.state));
    if (!rows.length) return '';
    return `<div class="sec"><h2>${title} <span class="pill">${rows.length}</span></h2><div class="list">${rows.map(([m, d]) => {
      const kind = kindFor(d), text = fill(biz().messages?.[kind], m);
      const r = m.lastReminder && m.lastReminder.due === m.nextDue ? `Sent ${ago(m.lastReminder.at)} by ${m.lastReminder.via === 'sms' ? 'SMS' : 'WhatsApp'}` : 'Not reminded yet';
      return `<div class="row"><button class="main" data-act="member" data-id="${m.id}" style="background:none;border:0;padding:0;text-align:left">
        <span class="t" style="display:block">${esc(m.name)} · <span class="amt ${d.state === 'late' ? 'late' : ''}" style="font-size:15px">${rs(d.amount)}</span></span>
        <span class="m" style="display:block">${esc(d.label)} · ${esc(r)}</span></button>${sendBtns(m, kind, text, true)}</div>`;
    }).join('')}</div></div>`;
  };
  const logs = [...store.logs].sort((a, b) => b.at - a.at).slice(0, 15);
  return `${smallHero('Reminders', rem.length ? `${rem.length} to send today` : 'You are all caught up')}
  <main>
  ${rem.length ? `<button class="cta" data-act="queue"><span class="ic">💬</span><span><b>Send ${rem.length} reminder${rem.length > 1 ? 's' : ''} one by one</b><small>Each opens WhatsApp with the message ready. Tap send, come back, next.</small></span></button>` : ''}
  ${!biz().upi ? `<div class="warn" style="margin-top:12px"><b>Add your UPI ID</b> and every reminder carries a pay link with the exact amount and a QR code. <button class="link" data-act="view" data-v="settings">Add it in Settings</button></div>` : ''}
  ${group('Late', ['late'])}${group('Due today', ['today'])}${group(`Due in the next ${remindDays()} days`, ['soon'])}
  ${!all.length ? `<div class="empty" style="margin-top:16px"><h3>Nothing due</h3><p>People show up here ${remindDays()} days before their due date, and stay until they pay.</p></div>` : ''}
  <div class="sec"><h2>Messages</h2><div class="list">
   <button class="row" data-act="templates"><span class="av" style="background:var(--brass);color:#1d1606">✎</span><span class="main"><span class="t" style="display:block">Edit message templates</span><span class="m" style="display:block">English or Hindi, with name, amount, due date and pay link</span></span></button>
   <button class="row" data-act="automation"><span class="av" style="background:#25d366;color:#05301a">⚡</span><span class="main"><span class="t" style="display:block">Fully automatic sending</span><span class="m" style="display:block">How messages could go out on their own, and what it costs</span></span></button>
  </div></div>
  ${logs.length ? `<div class="sec"><h2>Sent recently</h2><div class="list">${logs.map(l => `<div class="row"><span class="main"><span class="t" style="display:block;font-size:16px">${esc(l.name)}</span><span class="m" style="display:block">${esc(MESSAGE_KINDS[l.kind] || l.kind)} · ${l.via === 'sms' ? 'SMS' : 'WhatsApp'}</span></span><span class="m">${ago(l.at)}</span></div>`).join('')}</div></div>` : ''}
  </main>`;
}

function reports() {
  const now = today(), cur = ym(now);
  const months = [...Array(6)].map((_, i) => ym(addMonths(cur + '-01', i - 5)));
  const sel = reportMonth && months.includes(reportMonth) ? reportMonth : cur;
  const tot = k => store.payments.filter(p => ym(p.date) === k).reduce((s, p) => s + Number(p.amount), 0);
  const vals = months.map(tot), max = Math.max(1, ...vals);
  const pays = store.payments.filter(p => ym(p.date) === sel);
  const total = vals[months.indexOf(sel)];
  const by = key => { const o = {}; for (const p of pays) o[p[key] || '—'] = (o[p[key] || '—'] || 0) + Number(p.amount); return Object.entries(o).sort((a, b) => b[1] - a[1]); };
  const split = rows => rows.length ? `<div class="split">${rows.map(([k, v]) => `<div><div class="r1"><span>${esc(k)}</span><b class="num">${rs(v)}</b></div><div class="meter"><i style="width:${(v / total) * 100}%"></i></div></div>`).join('')}</div>` : '<div class="empty">No payments this month.</div>';
  const s = summary();
  const outstanding = store.members.reduce((a, m) => { const d = due(m); return a + (d.state === 'late' || d.state === 'today' ? d.amount : 0); }, 0);
  const mrr = store.members.filter(m => m.status !== 'paused' && m.status !== 'left' && m.cycle !== 'once').reduce((a, m) => a + Number(m.amount || 0) / ((CYCLES[m.cycle] || CYCLES.monthly).months || 1), 0);
  return `${smallHero('Reports', `${monthName(sel)} ${sel.slice(0, 4)}: ${rs(total)} collected`)}
  <main>
  <div class="stats"><div class="stat paid"><b class="num">${short(total)}</b><small>Collected in ${monthName(sel)} · ${pays.length} payments</small></div>
  <div class="stat late"><b class="num">${short(outstanding)}</b><small>Outstanding today</small></div>
  <div class="stat"><b class="num">${short(mrr)}</b><small>Monthly fee value of active plans</small></div>
  <div class="stat soon"><b class="num">${short(s.soonAmt)}</b><small>Coming due in ${remindDays()} days</small></div></div>
  <div class="sec"><h2>Last 6 months</h2><div class="bars" role="img" aria-label="Fees collected per month">${months.map((k, i) => `<div class="${k === sel ? 'cur' : ''}" data-act="rmonth" data-v="${k}" style="cursor:pointer"><b>${vals[i] ? short(vals[i]).replace('₹', '') : ''}</b><i style="height:${(vals[i] / max) * 120}px"></i>${monthName(k)}</div>`).join('')}</div>
  <p class="m" style="color:var(--mute);font-size:13px;text-align:center;margin:4px 0 0">Tap a month to see its breakdown</p></div>
  <div class="sec"><h2>By payment mode</h2>${split(by('mode'))}</div>
  <div class="sec"><h2>By plan</h2>${split(by('plan'))}</div>
  <div class="sec"><h2>Payments in ${monthName(sel)}</h2>${pays.length ? `<div class="list">${pays.sort((a, b) => b.date.localeCompare(a.date)).map(p => `<button class="row" data-act="receipt" data-id="${p.id}"><span class="main"><span class="t" style="display:block;font-size:16px">${esc(p.name)}</span><span class="m" style="display:block">${nice(p.date)} · ${esc(p.mode)} · ${esc(p.plan || '')}</span></span><span class="amt paid">${rs(p.amount)}</span></button>`).join('')}</div>` : '<div class="empty">Nothing yet.</div>'}</div>
  <div class="sec"><h2>Download</h2><div class="actions"><button class="btn alt" data-act="csv" data-v="members">${esc(noun(true))} (CSV)</button><button class="btn alt" data-act="csv" data-v="payments">All payments (CSV)</button></div>
  <p style="color:var(--mute);font-size:14px">Opens in Excel or Google Sheets.</p></div>
  </main>`;
}

function settings() {
  const b = biz(), cloud = store.mode === 'cloud';
  const isOwner = !cloud || b.ownerId === store.user?.uid;
  const team = Object.entries(b.team || {});
  return `${smallHero('Settings', esc(TEMPLATES[b.type]?.label || 'Business'))}
  <main>
  <form data-form="biz">
   <h2 class="h2">Business</h2>
   <label class="fld"><span>Business name</span><input name="name" value="${esc(b.name)}" required maxlength="80"></label>
   <div class="two"><label class="fld"><span>Your phone</span><input name="phone" type="tel" value="${esc(b.phone)}" placeholder="98765 43210"></label>
   <label class="fld"><span>Country code</span><input name="cc" inputmode="numeric" value="${esc(b.cc || '91')}" maxlength="4"></label></div>
   <label class="fld"><span>Address (printed on receipts)</span><input name="address" value="${esc(b.address)}"></label>
   <label class="fld"><span>UPI ID for payments</span><input name="upi" value="${esc(b.upi)}" placeholder="yourname@okhdfcbank" autocapitalize="off" autocorrect="off" spellcheck="false"><small>Reminders get a link that opens any UPI app with the amount filled in, plus a QR code.</small></label>
   <label class="fld"><span>Name shown in UPI apps</span><input name="payee" value="${esc(b.payee)}" placeholder="${esc(b.name)}"></label>
   <div class="h2" style="margin-top:22px">People</div>
   <div class="two"><label class="fld"><span>Call one person a</span><input name="noun" value="${esc(b.noun)}" maxlength="20"></label>
   <label class="fld"><span>Many people</span><input name="nounPlural" value="${esc(b.nounPlural)}" maxlength="20"></label></div>
   <label class="fld"><span>Phone field label</span><input name="phoneLabel" value="${esc(b.phoneLabel)}" maxlength="30"></label>
   <label class="fld" style="grid-template-columns:auto 1fr;align-items:center;gap:10px"><input type="checkbox" name="guardian" ${b.guardian ? 'checked' : ''} style="width:22px;min-height:22px"><span style="color:var(--ink)">Messages go to a parent or guardian</span></label>
   <label class="fld"><span>Extra details you keep for each person</span><input name="fields" value="${esc((b.fields || []).join(', '))}" placeholder="Batch, Trainer, Class"><small>Separate with commas.</small></label>
   <div class="h2" style="margin-top:22px">Reminders</div>
   <div class="two"><label class="fld"><span>Remind this many days before</span><input name="remindDays" type="number" min="0" max="30" value="${esc(b.remindDays ?? 3)}"></label>
   <label class="fld"><span>Repeat late reminders every (days)</span><input name="repeatDays" type="number" min="1" max="30" value="${esc(b.repeatDays ?? 3)}"></label></div>
   <button class="btn wide" style="margin-top:16px">Save</button>
  </form>
  <div class="sec"><h2>Fee plans <button class="link" data-act="plan">+ Add plan</button></h2><div class="list">
   ${(b.plans || []).map(p => `<button class="row" data-act="plan" data-id="${p.id}"><span class="main"><span class="t" style="display:block">${esc(p.name)}</span><span class="m" style="display:block">${esc((CYCLES[p.cycle] || CYCLES.monthly).label)} · ${store.members.filter(m => m.planId === p.id).length} people</span></span><span class="amt">${rs(p.amount)}</span></button>`).join('') || '<div class="empty">No plans yet.</div>'}
  </div></div>
  <div class="sec"><h2>Messages</h2><button class="btn alt wide" data-act="templates">Edit WhatsApp &amp; SMS templates</button></div>
  <div class="sec"><h2>Sync &amp; staff</h2>
   ${cloud ? `<div class="note">Signed in as <b>${esc(store.user?.email || store.user?.displayName)}</b>. Everything syncs live to every device and staff member.</div>
     <div class="list" style="margin-top:10px">${team.map(([id, t]) => `<div class="row"><span class="av">${esc(initials(t.name))}</span><span class="main"><span class="t" style="display:block;font-size:16px">${esc(t.name)}</span><span class="m" style="display:block">${t.role === 'owner' ? 'Owner' : 'Staff'}</span></span>${isOwner && t.role !== 'owner' ? `<button class="btn alt sm" data-act="rm-staff" data-id="${id}">Remove</button>` : ''}</div>`).join('')}</div>
     <div class="note" style="margin-top:10px">Staff join code: <b class="num" style="font-size:20px;letter-spacing:.05em">${esc(b.joinCode)}</b><br>Staff open Dakshina, sign in, tap <b>Join with a code</b>. They can collect fees and send reminders.</div>
     <div class="actions" style="margin-top:8px"><a class="wa" target="_blank" rel="noopener" href="${esc('https://wa.me/?text=' + encodeURIComponent(`Join ${b.name} on Dakshina to manage fees:\n${location.origin + location.pathname}\nCode: ${b.joinCode}`))}">Share code</a>${isOwner ? '<button class="btn alt sm" data-act="newcode">New code</button>' : ''}</div>`
    : `<div class="note"><b>Saved on this phone only.</b> Sign in to back it up, open it on any device and let staff collect fees too. Your data moves across with you.</div><button class="btn wide" style="margin-top:10px" data-act="signin">Sign in to sync</button>`}
  </div>
  <div class="sec"><h2>Data</h2><div class="actions"><button class="btn alt" data-act="backup">Download backup</button><label class="btn alt">Restore backup<input type="file" accept="application/json" data-act="restore" hidden></label></div></div>
  <div class="sec"><h2>Look</h2><div class="chips">${['', 'light', 'dark'].map(t => `<button class="${(localStorage.getItem('dakshina.theme') || '') === t ? 'on' : ''}" data-act="theme" data-v="${t}">${t ? t[0].toUpperCase() + t.slice(1) : 'Match phone'}</button>`).join('')}</div></div>
  <div class="sec"><h2>Account</h2><div class="actions">${cloud ? '<button class="btn alt" data-act="signout">Sign out</button>' : '<button class="btn alt" data-act="leave-local">Switch to signed-in mode</button>'}
   ${isOwner ? '<button class="btn danger" data-act="del-biz">Delete this business</button>' : ''}</div></div>
  <p class="foot">Dakshina · <a href="privacy.html">Privacy</a> · <a href="https://github.com/gbajpai10/Dakshina" target="_blank" rel="noopener">Source</a></p>
  </main>`;
}

// ---------- landing & onboarding ----------
function landing() {
  return `<div class="land"><header class="hero"><div class="bar"><div class="brand"><i>₹</i>Dakshina</div></div>
  <div class="coin" aria-hidden="true">₹</div>
  <h1>Dakshina<small>दक्षिणा · fees, collected gracefully</small></h1>
  <p class="lede">Track fees for your gym, school, tuition class or any business. Know who has paid, who hasn't, and remind them on WhatsApp in one tap.</p></header>
  <main style="flex:1">
   <div class="feat">
    <div><span>📒</span><span><b>Every fee in one place</b><small>Plans, due dates, part payments and advance payments worked out for you.</small></span></div>
    <div><span>💬</span><span><b>WhatsApp &amp; SMS reminders</b><small>Polite messages in English or Hindi with the exact amount and a UPI pay link.</small></span></div>
    <div><span>🧾</span><span><b>Instant receipts</b><small>Send a receipt on WhatsApp the moment you collect, or print it.</small></span></div>
    <div><span>🏋️</span><span><b>Ready for gyms, schools &amp; tuition</b><small>Or set up your own: dance, music, yoga, hostel, rent…</small></span></div>
   </div>
   <div style="display:grid;gap:10px;margin-top:22px">
    <button class="btn brass wide" data-act="start-local" style="min-height:54px;font-size:17px">Start now · no sign-up</button>
    <button class="btn wide" data-act="signin" style="min-height:54px">Sign in to sync &amp; add staff</button>
   </div>
   <p class="foot">Start on this phone and sign in later. Your data comes with you.</p>
  </main></div>`;
}

function onboarding() {
  const t = TEMPLATES[draftTpl];
  return `<div class="land"><header class="hero"><div class="bar"><div class="brand"><i>₹</i>Dakshina</div><span style="flex:1"></span>
   ${store.mode === 'cloud' ? '<button class="ibtn" data-act="signout" aria-label="Sign out" style="width:auto;padding:0 14px;border-radius:99px;font-size:14px">Sign out</button>' : '<button class="ibtn" data-act="back-landing" aria-label="Back" style="width:auto;padding:0 14px;border-radius:99px;font-size:14px">Back</button>'}</div>
  <h1>Set up your business</h1><div class="sub">Pick a starting template. You can change everything later.</div></header>
  <main>${newBizForm(t)}
  ${store.mode === 'cloud' ? `<div class="hr"></div><button class="btn alt wide" data-act="join">Join a business with a staff code</button>` : ''}
  </main></div>`;
}
const newBizForm = t => `<form data-form="newbiz">
  <div class="tpl">${Object.entries(TEMPLATES).map(([k, v]) => `<button type="button" class="${k === draftTpl ? 'on' : ''}" data-act="tpl" data-v="${k}"><span>${v.icon}</span><b>${esc(v.label)}</b><small>${esc(v.blurb)}</small></button>`).join('')}</div>
  <label class="fld"><span>Business name</span><input name="name" required maxlength="80" placeholder="${esc({ gym: 'Iron Temple Fitness', school: 'Saraswati Vidya Mandir', tuition: 'Gupta Sir Classes', custom: 'Nritya Dance Academy' }[draftTpl])}"></label>
  ${draftTpl === 'custom' ? `<label class="fld"><span>What do you run?</span><input name="kind" list="ideas" placeholder="e.g. Music classes"><datalist id="ideas">${CUSTOM_IDEAS.map(i => `<option value="${esc(i)}">`).join('')}</datalist></label>
   <div class="two"><label class="fld"><span>Monthly fee (₹)</span><input name="fee" type="number" inputmode="decimal" min="0" value="1000"></label><label class="fld"><span>Call people</span><select name="noun"><option>Member</option><option>Student</option><option>Client</option><option>Tenant</option><option>Resident</option></select></label></div>` : ''}
  <label class="fld"><span>UPI ID (optional)</span><input name="upi" placeholder="yourname@okaxis" autocapitalize="off" autocorrect="off" spellcheck="false"><small>Adds a pay link with the amount to every reminder.</small></label>
  <label class="fld"><span>Message language</span><select name="lang"><option value="en">English</option><option value="hi">हिन्दी (Hindi)</option></select></label>
  <label class="fld" style="grid-template-columns:auto 1fr;align-items:center;gap:10px"><input type="checkbox" name="samples" checked style="width:22px;min-height:22px"><span style="color:var(--ink)">Add a few sample ${esc(t.nounPlural.toLowerCase())} so I can look around <small style="display:block">Delete them any time</small></span></label>
  <button class="btn brass wide" style="margin-top:18px;min-height:54px;font-size:17px">Create ${esc(t.label.toLowerCase())}</button>
  <div class="note" style="margin-top:12px">Comes with ${t.plans.length} ready-made plans: ${t.plans.slice(0, 3).map(p => esc(p.name) + ' ' + rs(p.amount)).join(', ')}${t.plans.length > 3 ? '…' : ''}</div>
</form>`;

function buildBiz(fd) {
  const t = TEMPLATES[draftTpl];
  const custom = draftTpl === 'custom';
  const nounS = custom ? (fd.get('noun') || 'Member') : t.noun;
  const plans = t.plans.map(p => ({ ...p, id: uid(8) }));
  if (custom) { plans[0].amount = Number(fd.get('fee')) || 0; if (fd.get('kind')) plans[0].name = fd.get('kind') + ' — monthly fee'; }
  const lang = fd.get('lang') || 'en';
  const data = {
    name: fd.get('name').trim(), type: draftTpl, kind: custom ? fd.get('kind') || '' : '', noun: nounS, nounPlural: custom ? nounS + 's' : t.nounPlural,
    phoneLabel: t.phoneLabel, guardian: t.guardian, plans, fields: [...t.fields], lang,
    messages: { ...(lang === 'hi' ? t.messagesHi : t.messages) }, upi: (fd.get('upi') || '').trim(), payee: '', phone: '', address: '', cc: '91',
    remindDays: 3, repeatDays: 3, receiptSeq: 0,
  };
  const seed = { members: [], payments: [], logs: [] };
  if (fd.get('samples')) {
    const offsets = [-12, -3, 0, 2, 9, 18, 25, -40];
    t.samples.forEach((row, i) => {
      const plan = plans[i % Math.min(plans.length, 3)] || plans[0];
      const months = (CYCLES[plan.cycle] || CYCLES.monthly).months || 1;
      const nextDue = addDays(today(), offsets[i % offsets.length]);
      const fields = {}; t.fields.forEach((f, j) => { if (row[j + 1]) fields[f] = row[j + 1]; });
      const sur = row[0].split(' ').slice(-1)[0];
      const m = { id: uid(), name: row[0], phone: '98' + String(10000000 + Math.floor(Math.random() * 89999999)), guardian: t.guardian ? (i % 2 ? 'Mrs. ' : 'Mr. ') + sur : '',
        planId: plan.id, plan: plan.name, amount: plan.amount, cycle: plan.cycle, dueDay: parse(nextDue).getDate(), nextDue, credit: 0,
        fields, notes: '', status: 'active', joined: addMonths(nextDue, -months * 4), createdAt: Date.now() - i, sample: true };
      seed.members.push(m);
      for (let k = 1; k <= 4; k++) {
        const date = addDays(addMonths(nextDue, -months * k), Math.floor(Math.random() * 4));
        if (date > today()) continue;
        data.receiptSeq++;
        seed.payments.push({ id: uid(), memberId: m.id, name: m.name, plan: m.plan, amount: plan.amount, date, mode: ['UPI', 'Cash', 'UPI', 'Card'][(i + k) % 4], note: '', receiptNo: String(data.receiptSeq), cycles: 1, from: addMonths(nextDue, -months * k), to: addDays(addMonths(nextDue, -months * (k - 1)), -1), createdAt: parse(date).getTime(), sample: true });
      }
    });
  }
  return { data, seed };
}

// ---------- sheets ----------
function openSheet(s) {
  // The sign-in sheet loads Firebase on demand; start watching auth the first time it opens.
  if (s.type === 'signin' && authed) { const w = authed; authed = null; w().catch(() => toast('Could not reach the sign-in service.')); }
  const had = !!sheet; sheet = s; renderSheet(); if (!had) history.pushState({ sheet: 1 }, ''); }
function closeSheet(fromPop) { if (!sheet) return; sheet = null; $sheet.innerHTML = ''; if (!fromPop && history.state?.sheet) history.back(); render(); }
window.addEventListener('popstate', () => { if (sheet) closeSheet(true); });
const shell = (title, body, sub = '') => `<div class="scrim" data-act="scrim"><div class="sheet" role="dialog" aria-modal="true" aria-label="${esc(title)}"><div class="grab"></div>
  <div class="hd"><div><h2>${esc(title)}</h2>${sub ? `<div style="color:var(--mute);font-size:14px">${sub}</div>` : ''}</div><button class="x" data-act="close" aria-label="Close">×</button></div>${body}</div></div>`;

function renderSheet() {
  if (!sheet) { $sheet.innerHTML = ''; return; }
  const fns = { member: sMember, memberForm: sMemberForm, collect: sCollect, receipt: sReceipt, plan: sPlan, templates: sTemplates, switch: sSwitch, newbiz: sNewBiz, signin: sSignin, queue: sQueue, join: sJoin, bulk: sBulk, automation: sAutomation, pick: sPick };
  const html = fns[sheet.type]();
  const scroller = $sheet.querySelector('.sheet'), top = scroller ? scroller.scrollTop : 0;
  $sheet.innerHTML = html;
  const ns = $sheet.querySelector('.sheet'); if (ns && scroller) ns.scrollTop = top;
  if (sheet.focus) { $sheet.querySelector(sheet.focus)?.focus(); sheet.focus = null; }
}

function sMember() {
  const m = store.members.find(x => x.id === sheet.id);
  if (!m) return shell('Not found', '<div class="empty">This person was removed.</div>');
  const d = due(m), kind = kindFor(d), text = fill(biz().messages?.[kind], m);
  const pays = store.payments.filter(p => p.memberId === m.id).sort((a, b) => b.date.localeCompare(a.date) || (b.createdAt || 0) - (a.createdAt || 0));
  const head = { late: 'Pending', today: 'Due today', soon: 'Due ' + nice(m.nextDue), ok: 'Paid up', done: 'Fully paid', paused: d.label }[d.state];
  return shell(m.name, `<div class="mhead"><span class="av ${d.state}">${esc(initials(m.name))}</span><div><div style="font-weight:600">${esc(m.plan)} · ${rs(m.amount)}${(CYCLES[m.cycle] || CYCLES.monthly).short}</div>
   <div style="color:var(--mute);font-size:14px">${m.phone ? esc(m.phone) : 'No phone'}${m.guardian ? ' · ' + esc(m.guardian) : ''}</div></div></div>
  <div class="duebox ${d.state}"><div style="font-size:14px;color:var(--mute);font-weight:600">${esc(head)}</div>
   ${d.state === 'late' || d.state === 'today' || d.state === 'soon' ? `<div class="amt num">${rs(d.amount)}</div><div style="font-size:14px">${esc(d.label)}${d.cycles > 1 ? ` · ${d.cycles} periods` : ''}${m.credit ? ` · ${rs(m.credit)} already paid towards it` : ''}</div>`
    : d.state === 'ok' ? `<div class="amt num paid">✓ Till ${nice(addDays(m.nextDue, -1), true)}</div><div style="font-size:14px">Next ${rs(d.amount)} on ${nice(m.nextDue, true)}${m.credit ? ` · ${rs(m.credit)} advance` : ''}</div>`
    : `<div style="font-size:15px">${d.state === 'done' ? 'Nothing more to pay.' : 'No reminders while paused.'}</div>`}
   <div class="actions" style="margin-top:12px">${d.state !== 'paused' && d.state !== 'done' ? `<button class="btn brass" data-act="collect" data-id="${m.id}">₹ Collect</button>` : ''}
   ${d.state !== 'paused' && d.state !== 'done' && d.state !== 'ok' ? sendBtns(m, kind, text) : m.phone ? `<a class="wa" target="_blank" rel="noopener" href="${esc('https://wa.me/' + phoneDigits(m.phone))}">Chat</a><a class="sms" href="tel:+${phoneDigits(m.phone)}">Call</a>` : ''}</div>
   ${m.lastReminder ? `<div style="font-size:13px;color:var(--mute);margin-top:8px">Last reminder ${ago(m.lastReminder.at)} on ${m.lastReminder.via === 'sms' ? 'SMS' : 'WhatsApp'}</div>` : ''}</div>
  <dl class="kv">${m.joined ? `<dt>Joined</dt><dd>${nice(m.joined, true)}</dd>` : ''}${Object.entries(m.fields || {}).filter(([, v]) => v).map(([k, v]) => `<dt>${esc(k)}</dt><dd>${esc(v)}</dd>`).join('')}${m.notes ? `<dt>Notes</dt><dd>${esc(m.notes)}</dd>` : ''}</dl>
  <div class="actions" style="margin-top:14px"><button class="btn alt sm" data-act="edit-member" data-id="${m.id}">Edit</button>
   <button class="btn alt sm" data-act="pause" data-id="${m.id}">${m.status === 'paused' ? 'Resume' : 'Pause'}</button>
   ${m.phone ? `<a class="sms" style="min-height:38px" target="_blank" rel="noopener" href="${esc(waHref(m, fill(biz().messages?.welcome, m)))}" data-log="${m.id}" data-kind="welcome" data-via="whatsapp">Send welcome</a>` : ''}
   <button class="btn alt sm" data-act="del-member" data-id="${m.id}" style="color:var(--late)">Delete</button></div>
  <div class="sec"><h2>Payments <span class="pill">${rs(pays.reduce((s, p) => s + Number(p.amount), 0))}</span></h2>
  ${pays.length ? `<div class="list">${pays.map(p => `<button class="row" data-act="receipt" data-id="${p.id}"><span class="main"><span class="t" style="display:block;font-size:16px">${nice(p.date, true)} · ${esc(p.mode)}</span><span class="m" style="display:block">${p.from && p.to ? 'For ' + nice(p.from) + ' – ' + nice(p.to) : esc(p.note || 'Part payment')}</span></span><span class="amt paid">${rs(p.amount)}</span></button>`).join('')}</div>` : '<div class="empty">No payments yet.</div>'}</div>`);
}

function sMemberForm() {
  const m = sheet.id ? store.members.find(x => x.id === sheet.id) : null;
  const b = biz(), plans = b.plans || [];
  const v = m || {};
  return shell(m ? 'Edit ' + m.name : 'Add ' + noun().toLowerCase(), `<form data-form="member">
   ${!m && 'contacts' in navigator && 'ContactsManager' in window ? `<button type="button" class="btn alt wide" data-act="contact">📇 Pick from contacts</button>` : ''}
   <label class="fld"><span>${esc(noun())} name</span><input name="name" required maxlength="80" value="${esc(v.name)}" autocomplete="off"></label>
   ${b.guardian ? `<label class="fld"><span>Parent / guardian name</span><input name="guardian" maxlength="80" value="${esc(v.guardian)}"></label>` : ''}
   <label class="fld"><span>${esc(b.phoneLabel || 'Phone')} (WhatsApp)</span><input name="phone" type="tel" inputmode="tel" value="${esc(v.phone)}" placeholder="98765 43210"></label>
   <label class="fld"><span>Plan</span><select name="planId">${plans.map(p => `<option value="${p.id}" ${v.planId === p.id ? 'selected' : ''}>${esc(p.name)} — ${rs(p.amount)}${(CYCLES[p.cycle] || CYCLES.monthly).short}</option>`).join('')}<option value="" ${m && !v.planId ? 'selected' : ''}>Custom amount…</option></select></label>
   <div class="two"><label class="fld"><span>Fee (₹)</span><input name="amount" type="number" inputmode="decimal" min="0" step="any" value="${esc(v.amount ?? plans[0]?.amount ?? '')}"></label>
   <label class="fld"><span>Repeats</span><select name="cycle">${Object.entries(CYCLES).map(([k, c]) => `<option value="${k}" ${(v.cycle || plans[0]?.cycle || 'monthly') === k ? 'selected' : ''}>${c.label}</option>`).join('')}</select></label></div>
   <label class="fld"><span>${m ? 'Next due date' : 'First fee due on'}</span><input name="nextDue" type="date" value="${esc(m ? (v.nextDue || '') : today())}"><small>${m ? 'Leave empty if nothing more is due.' : 'Use today if they pay when they join.'}</small></label>
   ${!m ? `<label class="fld" style="grid-template-columns:auto 1fr;align-items:center;gap:10px"><input type="checkbox" name="collectNow" checked style="width:22px;min-height:22px"><span style="color:var(--ink)">Collect the first fee now</span></label>` : ''}
   ${(b.fields || []).map(f => `<label class="fld"><span>${esc(f)}</span><input name="f:${esc(f)}" value="${esc(v.fields?.[f])}" maxlength="80"></label>`).join('')}
   <label class="fld"><span>Notes</span><input name="notes" value="${esc(v.notes)}" maxlength="300"></label>
   <button class="btn wide" style="margin-top:16px">${m ? 'Save' : 'Add ' + esc(noun().toLowerCase())}</button></form>`);
}

function sPick() {
  const list = sorted(store.members).filter(([, d]) => d.state !== 'paused' && d.state !== 'done');
  const qq = (sheet.q || '').toLowerCase();
  const rows = list.filter(([m]) => !qq || (m.name + ' ' + (m.phone || '') + ' ' + Object.values(m.fields || {}).join(' ')).toLowerCase().includes(qq));
  return shell('Collect from…', `<div class="search">${I.search}<input id="pq" type="search" placeholder="Search ${esc(noun(true).toLowerCase())}" value="${esc(sheet.q || '')}" autocomplete="off"></div>
   <div class="list" id="plist">${rows.length ? rows.map(([m, d]) => personRow(m, d).replace('data-act="member"', 'data-act="collect"')).join('') : `<div class="empty">No one found. <button class="link" data-act="add-member">Add ${esc(noun().toLowerCase())}</button></div>`}</div>`);
}

function sCollect() {
  const m = store.members.find(x => x.id === sheet.id);
  if (!m) return shell('Collect', '<div class="empty">Not found.</div>');
  const d = due(m), amt = sheet.amount ?? (d.amount || m.amount);
  const preview = apply(m, Number(amt) || 0);
  const modes = ['UPI', 'Cash', 'Card', 'Bank'];
  return shell('Collect fee', `<form data-form="collect">
   <div class="row" style="box-shadow:none"><span class="av ${d.state}">${esc(initials(m.name))}</span><span class="main"><span class="t" style="display:block">${esc(m.name)}</span><span class="m" style="display:block">${esc(m.plan)} · ${rs(m.amount)}${(CYCLES[m.cycle] || CYCLES.monthly).short}</span></span><span class="pill p-${d.state}">${esc(d.state === 'ok' ? 'Paid up' : d.label)}</span></div>
   <label class="fld"><span>Amount received</span><div class="bigamt"><span>₹</span><input name="amount" id="camt" type="number" inputmode="decimal" min="1" step="any" required value="${esc(amt)}"></div></label>
   <div class="chips" style="margin-top:8px">${[...new Set([d.amount, Number(m.amount), Number(m.amount) * 2, Number(m.amount) * 3].filter(x => x > 0))].map(x => `<button type="button" data-act="camt" data-v="${x}" class="${Number(amt) === x ? 'on' : ''}">${rs(x)}</button>`).join('')}</div>
   <div class="note" id="cprev" style="margin-top:8px">${previewText(m, preview, amt)}</div>
   <div class="fld"><span>Paid by</span><div class="modes">${modes.map(x => `<button type="button" data-act="mode" data-v="${x}" class="${(sheet.mode || 'UPI') === x ? 'on' : ''}">${x}</button>`).join('')}</div></div>
   <div class="two"><label class="fld"><span>Date</span><input name="date" type="date" value="${today()}" max="${today()}"></label>
   <label class="fld"><span>Note (optional)</span><input name="note" maxlength="120" placeholder="UPI ref, cheque no…"></label></div>
   <button class="btn brass wide" style="margin-top:16px;min-height:54px;font-size:17px">Save payment</button></form>`, '');
}
function previewText(m, p, amt) {
  if (!(Number(amt) > 0)) return 'Enter the amount received.';
  if (!m.nextDue) return `Adds ${rs(amt)} as advance.`;
  if (!p.cycles) return `Part payment. ${rs(Number(m.amount) - p.credit)} still left for the period from ${nice(m.nextDue)}.`;
  return `Covers <b>${p.cycles} period${p.cycles > 1 ? 's' : ''}</b>${p.to ? ` (${nice(p.from)} – ${nice(p.to)})` : ''}. ${p.nextDue ? `Next due <b>${nice(p.nextDue, true)}</b>.` : '<b>Fully paid.</b>'}${p.credit ? ` ${rs(p.credit)} kept as advance.` : ''}`;
}

function sReceipt() {
  const p = store.payments.find(x => x.id === sheet.id);
  if (!p) return shell('Receipt', '<div class="empty">This payment was deleted.</div>');
  const m = store.members.find(x => x.id === p.memberId) || { id: p.memberId, name: p.name, phone: '' };
  const b = biz();
  const text = fill(b.messages?.receipt, m, { paid: money(p.amount), receipt_no: p.receiptNo || p.id.slice(0, 6), amount: p.amount });
  const latest = store.payments.filter(x => x.memberId === p.memberId).sort((a, c) => (c.createdAt || 0) - (a.createdAt || 0))[0];
  return shell(sheet.fresh ? 'Payment saved ✓' : 'Receipt', `<div class="receipt">
   <div class="stamp">PAID</div>
   <div style="font-size:13px;color:#6a6f8d;margin-top:8px">RECEIPT #${esc(p.receiptNo || p.id.slice(0, 6))}</div>
   <h3>${esc(b.name)}</h3>${b.address ? `<div style="font-size:13px;color:#6a6f8d">${esc(b.address)}</div>` : ''}${b.phone ? `<div style="font-size:13px;color:#6a6f8d">${esc(b.phone)}</div>` : ''}
   <div class="paid">${rs(p.amount)}</div>
   <dl class="kv"><dt>Received from</dt><dd>${esc(p.name)}${m.guardian ? ` (${esc(m.guardian)})` : ''}</dd><dt>Date</dt><dd>${nice(p.date, true)}</dd><dt>Mode</dt><dd>${esc(p.mode)}</dd>
   <dt>For</dt><dd>${esc(p.plan || '')}${p.from && p.to ? `<br>${nice(p.from, true)} – ${nice(p.to, true)}` : ''}</dd>${p.note ? `<dt>Note</dt><dd>${esc(p.note)}</dd>` : ''}
   ${m.nextDue !== undefined ? `<dt>Next due</dt><dd>${m.nextDue ? nice(m.nextDue, true) : '—'}</dd>` : ''}</dl></div>
   <div class="actions" style="margin-top:14px">${m.phone ? sendBtns(m, 'receipt', text) : '<span class="pill">No phone saved</span>'}<button class="btn alt sm" data-act="print">Print / PDF</button>
   ${latest && latest.id === p.id ? `<button class="btn alt sm" data-act="undo-pay" data-id="${p.id}" style="color:var(--late)">Delete payment</button>` : ''}</div>
   ${sheet.fresh ? `<button class="btn wide" style="margin-top:14px" data-act="close">Done</button>` : ''}`);
}

function sPlan() {
  const p = (biz().plans || []).find(x => x.id === sheet.id) || {};
  return shell(sheet.id ? 'Edit plan' : 'New plan', `<form data-form="plan">
   <label class="fld"><span>Plan name</span><input name="name" required maxlength="60" value="${esc(p.name)}" placeholder="e.g. Morning batch — monthly"></label>
   <div class="two"><label class="fld"><span>Fee (₹)</span><input name="amount" type="number" inputmode="decimal" min="0" step="any" required value="${esc(p.amount)}"></label>
   <label class="fld"><span>Repeats</span><select name="cycle">${Object.entries(CYCLES).map(([k, c]) => `<option value="${k}" ${(p.cycle || 'monthly') === k ? 'selected' : ''}>${c.label}</option>`).join('')}</select></label></div>
   ${sheet.id ? `<label class="fld" style="grid-template-columns:auto 1fr;align-items:center;gap:10px"><input type="checkbox" name="apply" style="width:22px;min-height:22px"><span style="color:var(--ink)">Also update the fee for everyone on this plan</span></label>` : ''}
   <div class="actions" style="margin-top:16px"><button class="btn" style="flex:1">Save plan</button>${sheet.id ? '<button type="button" class="btn alt" data-act="del-plan" style="color:var(--late)">Delete</button>' : ''}</div></form>`);
}

function sTemplates() {
  const b = biz(), k = sheet.kind || 'upcoming', t = TEMPLATES[b.type] || TEMPLATES.custom;
  const sample = store.members[0] || { id: 'x', name: b.guardian ? 'Aarav' : 'Rohit', guardian: 'Mr. Sharma', plan: b.plans?.[0]?.name || 'Monthly fee', amount: b.plans?.[0]?.amount || 1000, cycle: 'monthly', nextDue: addDays(today(), 2) };
  const val = sheet.draft ?? b.messages?.[k] ?? '';
  return shell('Message templates', `<div class="chips">${Object.entries(MESSAGE_KINDS).map(([kk, l]) => `<button class="${k === kk ? 'on' : ''}" data-act="tkind" data-v="${kk}">${l}</button>`).join('')}</div>
   <form data-form="tpl"><label class="fld"><span>${esc(MESSAGE_KINDS[k])}</span><textarea name="text" id="ttext" rows="7">${esc(val)}</textarea></label>
   <div style="font-size:13px;color:var(--mute);margin-top:6px">Tap to insert:</div><div class="phs">${PLACEHOLDERS.map(p => `<button type="button" data-act="ph" data-v="${p}">{${p}}</button>`).join('')}</div>
   <div style="font-size:13px;color:var(--mute);margin-top:14px">Preview</div><div class="msg" id="tprev">${esc(fill(val, sample, k === 'receipt' ? { paid: money(sample.amount), receipt_no: '1024' } : {}))}</div>
   <div class="actions" style="margin-top:14px"><button class="btn" style="flex:1">Save</button><button type="button" class="btn alt" data-act="tpreset" data-v="en">English</button><button type="button" class="btn alt" data-act="tpreset" data-v="hi">हिन्दी</button></div>
   <p style="font-size:13px;color:var(--mute)">“English” and “हिन्दी” reset this message to the starter text for ${esc(t.label.toLowerCase())}. If you haven't added a UPI ID, lines with {pay_link} are left out.</p></form>`);
}

function sSwitch() {
  return shell('Your businesses', `<div class="list">${store.bizList.map(b => `<button class="row" data-act="open-biz" data-id="${b.id}"><span class="av" style="background:var(--brass);color:#1d1606">${TEMPLATES[b.type]?.icon || '✨'}</span><span class="main"><span class="t" style="display:block">${esc(b.name)}</span><span class="m" style="display:block">${esc(TEMPLATES[b.type]?.label || '')}${store.mode === 'cloud' && b.ownerId !== store.user?.uid ? ' · staff' : ''}</span></span>${b.id === store.biz?.id ? '<span class="pill p-ok">Open</span>' : ''}</button>`).join('')}</div>
   <div class="actions" style="margin-top:14px"><button class="btn" data-act="newbiz">${I.plus} Add another business</button>${store.mode === 'cloud' ? '<button class="btn alt" data-act="join">Join with a code</button>' : ''}</div>`);
}
const sNewBiz = () => shell('New business', newBizForm(TEMPLATES[draftTpl]));

function sSignin() {
  const create = sheet.create;
  return shell(create ? 'Create account' : 'Sign in', `<button class="btn gbtn wide" data-act="google" style="min-height:52px"><svg width="20" height="20" viewBox="0 0 48 48"><path fill="#EA4335" d="M24 9.5c3.5 0 6.6 1.2 9.1 3.6l6.8-6.8C35.8 2.4 30.3 0 24 0 14.6 0 6.6 5.4 2.7 13.3l7.9 6.1C12.5 13.6 17.8 9.5 24 9.5z"/><path fill="#4285F4" d="M46.5 24.5c0-1.6-.1-3.1-.4-4.5H24v9h12.7c-.6 3-2.3 5.5-4.8 7.2l7.6 5.9c4.4-4.1 7-10.1 7-17.6z"/><path fill="#FBBC05" d="M10.6 28.6A14.5 14.5 0 0 1 9.5 24c0-1.6.3-3.2.8-4.6l-7.9-6.1A24 24 0 0 0 0 24c0 3.9.9 7.5 2.7 10.7l7.9-6.1z"/><path fill="#34A853" d="M24 48c6.5 0 11.9-2.1 15.9-5.8l-7.6-5.9c-2.1 1.4-4.9 2.3-8.3 2.3-6.2 0-11.5-4.1-13.4-9.9l-7.9 6.1C6.6 42.6 14.6 48 24 48z"/></svg>Continue with Google</button>
   <div class="hr"></div>
   <form data-form="email">${create ? '<label class="fld"><span>Your name</span><input name="dname" autocomplete="name" required></label>' : ''}
   <label class="fld"><span>Email</span><input name="email" type="email" autocomplete="email" required></label>
   <label class="fld"><span>Password</span><input name="pw" type="password" autocomplete="${create ? 'new-password' : 'current-password'}" minlength="6" required></label>
   <button class="btn wide" style="margin-top:14px">${create ? 'Create account' : 'Sign in'}</button></form>
   <div class="actions" style="margin-top:10px;justify-content:space-between"><button class="link" data-act="signin-toggle">${create ? 'I already have an account' : 'New here? Create an account'}</button>${create ? '' : '<button class="link" data-act="reset">Forgot password?</button>'}</div>
   ${store.mode === 'local' && store.bizList.length ? `<div class="note" style="margin-top:12px">Your ${store.bizList.length} business${store.bizList.length > 1 ? 'es' : ''} on this phone will be copied to your account.</div>` : ''}`);
}

function sQueue() {
  const list = sheet.list;
  const i = sheet.i || 0;
  if (i >= list.length) return shell('All done 🎉', `<div class="empty"><h3>${sheet.sent} sent, ${sheet.skipped} skipped</h3><p>Dakshina will bring late payers back here every ${esc(biz().repeatDays ?? 3)} days until they pay.</p></div><button class="btn wide" style="margin-top:14px" data-act="close">Done</button>`);
  const m = store.members.find(x => x.id === list[i]) || {};
  const d = due(m), kind = kindFor(d), text = fill(biz().messages?.[kind], m);
  return shell('Send reminders', `<div style="display:flex;justify-content:space-between;font-size:14px;color:var(--mute)"><span>${i + 1} of ${list.length}</span><span>${sheet.sent} sent</span></div>
   <div class="qprog"><i style="width:${(i / list.length) * 100}%"></i></div>
   <div class="qcard"><div class="mhead"><span class="av ${d.state}">${esc(initials(m.name))}</span><div><div style="font-weight:700;font-size:19px">${esc(m.name)}</div><div style="color:var(--mute);font-size:14px">${esc(m.phone)} · ${esc(d.label)}</div></div>
   <span class="amt ${d.state === 'late' ? 'late' : ''}" style="margin-left:auto;font-size:22px">${rs(d.amount)}</span></div>
   <div class="msg">${esc(text)}</div></div>
   <div style="display:grid;grid-template-columns:2fr 1fr;gap:8px;margin-top:14px">
    <a class="wa" style="justify-content:center;min-height:54px;font-size:16px" href="${esc(waHref(m, text))}" target="_blank" rel="noopener" data-log="${m.id}" data-kind="${kind}" data-via="whatsapp" data-next="1">Send on WhatsApp</a>
    <a class="sms" style="justify-content:center;min-height:54px;font-size:16px" href="${esc(smsHref(m, text))}" data-log="${m.id}" data-kind="${kind}" data-via="sms" data-next="1">SMS</a></div>
   <div class="actions" style="margin-top:8px;justify-content:space-between"><button class="link" data-act="qskip">Skip</button><button class="link" data-act="collect" data-id="${m.id}">They already paid → Collect</button></div>`);
}

const sJoin = () => shell('Join a business', `<form data-form="join"><p style="margin:0;color:var(--mute)">Ask the owner for the staff code in their Settings.</p>
  <label class="fld"><span>Staff code</span><input name="code" required placeholder="ABCD-EFGH" autocapitalize="characters" autocomplete="off" style="font-size:22px;letter-spacing:.08em"></label>
  <button class="btn wide" style="margin-top:14px">Join</button></form>`);

const sBulk = () => shell('Paste a list', `<form data-form="bulk"><p style="margin:0;color:var(--mute)">One person per line: name, phone. You can copy a column pair straight from Excel or Google Sheets.</p>
  <label class="fld"><span>People</span><textarea name="text" rows="8" placeholder="Rohit Sharma, 98765 43210\nPriya Nair, 91234 56789"></textarea></label>
  <label class="fld"><span>Put everyone on</span><select name="planId">${(biz().plans || []).map(p => `<option value="${p.id}">${esc(p.name)} — ${rs(p.amount)}</option>`).join('')}</select></label>
  <label class="fld"><span>First due date</span><input name="nextDue" type="date" value="${today()}"></label>
  <button class="btn wide" style="margin-top:14px">Add everyone</button></form>`);

const sAutomation = () => shell('Fully automatic sending', `<div style="display:grid;gap:12px;font-size:15.5px">
  <p style="margin:0">Right now Dakshina gets each message ready, with the right name and amount, and you tap <b>Send</b>. It costs nothing and goes out from your own WhatsApp, so people recognise the number and reply.</p>
  <div class="note"><b>For messages that go out by themselves at 9 am, with no tap:</b><br>• <b>WhatsApp:</b> you need a WhatsApp Business API number (through Meta or a provider like Interakt, AiSensy or Wati) and Meta-approved templates. Meta charges per delivered message; fee reminders count as “utility” messages, which cost far less than marketing ones.<br>• <b>SMS:</b> India requires DLT registration of your sender ID and templates with a telecom operator, then a gateway such as MSG91 or Twilio.<br>• Dakshina would also need a small scheduled server job (Firebase Cloud Functions on the pay-as-you-go plan) to send each morning.</div>
  <p style="margin:0">This is the next thing to build once you choose a WhatsApp provider. The templates you write here can be reused for it.</p></div>`);

// ---------- actions ----------
const actions = {
  view: (el) => { view = el.dataset.v; scrollTo(0, 0); closeSheet(); render(); },
  filter: el => { filter = el.dataset.v; view = 'members'; closeSheet(); render(); },
  close: () => closeSheet(),
  scrim: () => closeSheet(),
  'start-local': () => { localStorage.setItem('dakshina.mode', 'local'); store.useLocal(); },
  'back-landing': () => { localStorage.removeItem('dakshina.mode'); store.mode = null; render(); },
  'leave-local': () => openSheet({ type: 'signin', form: true }),
  signin: () => openSheet({ type: 'signin', form: true }),
  'signin-toggle': () => { sheet.create = !sheet.create; renderSheet(); },
  google: safe(async () => { const f = await firebase(); await f.signInWithPopup(f.auth, new f.GoogleAuthProvider()); }),
  reset: safe(async () => {
    const email = $sheet.querySelector('[name=email]')?.value;
    if (!email) return toast('Type your email first');
    const f = await firebase(); await f.sendPasswordResetEmail(f.auth, email); toast('Password reset link sent to ' + email);
  }),
  signout: safe(async () => { const f = await firebase(); await f.signOut(f.auth); localStorage.removeItem('dakshina.mode'); location.reload(); }),
  tpl: el => { draftTpl = el.dataset.v; if (sheet?.type === 'newbiz') renderSheet(); else render(); },
  switch: () => openSheet({ type: 'switch' }),
  'open-biz': el => { store.open(el.dataset.id); view = 'home'; closeSheet(); },
  newbiz: () => { draftTpl = 'gym'; openSheet({ type: 'newbiz', form: true }); },
  join: () => openSheet({ type: 'join', form: true }),
  member: el => openSheet({ type: 'member', id: el.dataset.id }),
  'add-member': () => openSheet({ type: 'memberForm', form: true, focus: '[name=name]' }),
  'edit-member': el => openSheet({ type: 'memberForm', id: el.dataset.id, form: true }),
  bulk: () => openSheet({ type: 'bulk', form: true }),
  collect: el => {
    const id = el.dataset.id;
    if (!id) {
      if (!store.members.length) return openSheet({ type: 'memberForm', form: true, focus: '[name=name]' });
      return openSheet({ type: 'pick', focus: '#pq' });
    }
    openSheet({ type: 'collect', id, form: true, mode: 'UPI', focus: '#camt' });
  },
  camt: el => { const i = $sheet.querySelector('#camt'); i.value = el.dataset.v; i.dispatchEvent(new Event('input', { bubbles: true })); $sheet.querySelectorAll('[data-act=camt]').forEach(b => b.classList.toggle('on', b === el)); },
  mode: el => { sheet.mode = el.dataset.v; $sheet.querySelectorAll('[data-act=mode]').forEach(b => b.classList.toggle('on', b === el)); },
  receipt: el => openSheet({ type: 'receipt', id: el.dataset.id }),
  print: () => window.print(),
  pause: safe(async el => { const m = store.members.find(x => x.id === el.dataset.id); await store.put('members', { ...m, status: m.status === 'paused' ? 'active' : 'paused' }); toast(m.status === 'paused' ? 'Resumed' : 'Paused. No reminders until you resume.'); }),
  'del-member': safe(async el => {
    const m = store.members.find(x => x.id === el.dataset.id);
    if (!confirm(`Delete ${m.name}? Their payment history stays in reports.`)) return;
    closeSheet(); await store.del('members', m.id); toast('Deleted');
  }),
  'undo-pay': safe(async el => {
    const p = store.payments.find(x => x.id === el.dataset.id);
    if (!confirm(`Delete this ${rs(p.amount)} payment? Their due date goes back to ${p.prev ? nice(p.prev.nextDue, true) || 'before' : 'before'}.`)) return;
    const m = store.members.find(x => x.id === p.memberId);
    if (m && p.prev) await store.put('members', { ...m, nextDue: p.prev.nextDue, credit: p.prev.credit });
    closeSheet(); await store.del('payments', p.id); toast('Payment deleted');
  }),
  queue: () => { const list = reminderList().map(r => r.m.id); openSheet({ type: 'queue', list, i: 0, sent: 0, skipped: 0 }); },
  qskip: () => { sheet.i++; sheet.skipped++; renderSheet(); },
  templates: () => openSheet({ type: 'templates', form: true, kind: 'upcoming' }),
  automation: () => openSheet({ type: 'automation' }),
  tkind: el => { sheet.kind = el.dataset.v; sheet.draft = null; renderSheet(); },
  ph: el => { const t = $sheet.querySelector('#ttext'); const s = t.selectionStart ?? t.value.length; t.value = t.value.slice(0, s) + '{' + el.dataset.v + '}' + t.value.slice(t.selectionEnd ?? s); t.focus(); t.selectionStart = t.selectionEnd = s + el.dataset.v.length + 2; t.dispatchEvent(new Event('input', { bubbles: true })); },
  tpreset: el => { const t = TEMPLATES[biz().type] || TEMPLATES.custom; sheet.draft = (el.dataset.v === 'hi' ? t.messagesHi : t.messages)[sheet.kind || 'upcoming']; renderSheet(); },
  plan: el => openSheet({ type: 'plan', id: el.dataset.id, form: true }),
  'del-plan': safe(async () => {
    const used = store.members.filter(m => m.planId === sheet.id).length;
    if (!confirm(used ? `${used} people are on this plan. They keep their current fee. Delete the plan?` : 'Delete this plan?')) return;
    await store.saveBiz({ plans: biz().plans.filter(p => p.id !== sheet.id) }); closeSheet(); toast('Plan deleted');
  }),
  rmonth: el => { reportMonth = el.dataset.v; render(); },
  csv: el => downloadCsv(el.dataset.v),
  backup: () => {
    const data = { app: 'dakshina', version: 1, exportedAt: new Date().toISOString(), biz: { ...biz() }, members: store.members, payments: store.payments, logs: store.logs };
    ['memberIds', 'team', 'joinCode', 'ownerId', 'joinAttempt'].forEach(k => delete data.biz[k]);
    download(`dakshina-${slug(biz().name)}-${today()}.json`, JSON.stringify(data, null, 1), 'application/json');
  },
  theme: el => { localStorage.setItem('dakshina.theme', el.dataset.v); render(); },
  newcode: safe(async () => { await store.newJoinCode(); toast('New code made. The old one no longer works.'); }),
  'rm-staff': safe(async el => { if (confirm('Remove this staff member? They lose access straight away.')) await store.removeStaff(el.dataset.id); }),
  'del-biz': safe(async () => {
    const n = biz().name;
    if (prompt(`This deletes ${n} with all ${store.members.length} people and ${store.payments.length} payments. Type DELETE to confirm.`) !== 'DELETE') return;
    await store.deleteBiz(); view = 'home'; toast(n + ' deleted');
  }),
  contact: safe(async () => {
    const [c] = await navigator.contacts.select(['name', 'tel'], { multiple: false });
    if (!c) return;
    const f = $sheet.querySelector('form');
    if (c.name?.[0]) f.name.value = c.name[0];
    if (c.tel?.[0]) f.phone.value = c.tel[0];
  }),
};

document.addEventListener('click', ev => {
  const log = ev.target.closest('[data-log]');
  if (log) {
    const m = store.members.find(x => x.id === log.dataset.log);
    if (m) safe(logSend)(m, log.dataset.kind, log.dataset.via);
    if (log.dataset.next && sheet?.type === 'queue') { setTimeout(() => { sheet.i++; sheet.sent++; renderSheet(); }, 400); }
    return; // let the link open WhatsApp / Messages
  }
  const el = ev.target.closest('[data-act]');
  if (!el || el.tagName === 'INPUT') return;
  if (el.dataset.act === 'scrim' && ev.target !== el) return; // clicks inside a sheet
  const fn = actions[el.dataset.act];
  if (fn) { ev.preventDefault(); fn(el, ev); }
});

document.addEventListener('input', ev => {
  const t = ev.target;
  if (t.id === 'q') { q = t.value; document.getElementById('mlist').innerHTML = memberList(); }
  if (t.id === 'pq') { sheet.q = t.value; const el = $sheet.querySelector('#plist'); const tmp = document.createElement('div'); tmp.innerHTML = sPick(); el.innerHTML = tmp.querySelector('#plist').innerHTML; }
  if (t.id === 'camt') {
    const m = store.members.find(x => x.id === sheet.id);
    sheet.amount = t.value;
    $sheet.querySelector('#cprev').innerHTML = previewText(m, apply(m, Number(t.value) || 0), t.value);
  }
  if (t.id === 'ttext') {
    sheet.draft = t.value;
    const sample = store.members[0] || { id: 'x', name: 'Rohit', guardian: 'Mr. Sharma', plan: biz().plans?.[0]?.name || 'Monthly fee', amount: biz().plans?.[0]?.amount || 1000, cycle: 'monthly', nextDue: addDays(today(), 2) };
    $sheet.querySelector('#tprev').textContent = fill(t.value, sample, sheet.kind === 'receipt' ? { paid: money(sample.amount), receipt_no: '1024' } : {});
  }
  if (t.name === 'planId' && t.form?.dataset.form === 'member') {
    const p = (biz().plans || []).find(x => x.id === t.value);
    if (p) { t.form.amount.value = p.amount; t.form.cycle.value = p.cycle; }
  }
});
document.addEventListener('change', ev => {
  if (ev.target.dataset?.act === 'restore') restore(ev.target.files[0]);
});

document.addEventListener('submit', async ev => {
  const form = ev.target.closest('form[data-form]');
  if (!form) return;
  ev.preventDefault();
  if (busy) return;
  busy = true; const btn = form.querySelector('button:not([type=button])'); if (btn) btn.disabled = true;
  try { await (forms[form.dataset.form])(new FormData(form), form); }
  catch (e) { console.error(e); toast(authMsg(e) || cloudErr(e)); }
  finally { busy = false; if (btn && btn.isConnected) btn.disabled = false; }
});

const forms = {
  async newbiz(fd) {
    if (store.mode === 'cloud' && !store.user) throw new Error('Please sign in again.');
    const { data, seed } = buildBiz(fd);
    const id = await store.createBiz(data, seed);
    sheet = null; $sheet.innerHTML = '';
    if (history.state?.sheet) history.back();
    view = 'home'; await store.open(id); toast(`${data.name} is ready 🎉`);
  },
  async member(fd) {
    const b = biz(), old = sheet.id ? store.members.find(x => x.id === sheet.id) : null;
    const plan = (b.plans || []).find(p => p.id === fd.get('planId'));
    const fields = {}; (b.fields || []).forEach(f => { const v = (fd.get('f:' + f) || '').trim(); if (v) fields[f] = v; });
    const nextDue = fd.get('nextDue') || null;
    const m = {
      ...(old || { id: uid(), createdAt: Date.now(), credit: 0, status: 'active', joined: today() }),
      name: fd.get('name').trim(), guardian: (fd.get('guardian') || '').trim(), phone: (fd.get('phone') || '').trim(),
      planId: plan ? plan.id : '', plan: plan ? plan.name : 'Custom fee', amount: Number(fd.get('amount')) || 0, cycle: fd.get('cycle') || 'monthly',
      nextDue, fields, notes: (fd.get('notes') || '').trim(),
    };
    if (nextDue && (!old || old.nextDue !== nextDue)) m.dueDay = parse(nextDue).getDate();
    await store.put('members', m);
    if (!old && fd.get('collectNow') && nextDue) { sheet = { type: 'collect', id: m.id, form: true, mode: 'UPI', focus: '#camt' }; renderSheet(); toast(m.name + ' added'); return; }
    sheet = old ? { type: 'member', id: m.id } : { type: 'member', id: m.id }; renderSheet(); toast(old ? 'Saved' : m.name + ' added');
  },
  async collect(fd) {
    const m = store.members.find(x => x.id === sheet.id);
    const amount = Number(fd.get('amount'));
    if (!(amount > 0)) throw new Error('Enter the amount received');
    const r = apply(m, amount);
    const seq = (Number(biz().receiptSeq) || 0) + 1;
    const p = { id: uid(), memberId: m.id, name: m.name, plan: m.plan, amount, date: fd.get('date') || today(), mode: sheet.mode || 'UPI', note: (fd.get('note') || '').trim(),
      receiptNo: String(seq), cycles: r.cycles, from: r.cycles ? r.from : null, to: r.to, prev: { nextDue: m.nextDue || null, credit: m.credit || 0 }, createdAt: Date.now(), by: store.user?.uid || null };
    await store.put('members', { ...m, nextDue: r.nextDue, credit: r.credit });
    await store.put('payments', p);
    store.saveBiz({ receiptSeq: seq }).catch(() => {});
    sheet = { type: 'receipt', id: p.id, fresh: true }; renderSheet();
  },
  async plan(fd) {
    const plans = [...(biz().plans || [])];
    const p = { id: sheet.id || uid(8), name: fd.get('name').trim(), amount: Number(fd.get('amount')) || 0, cycle: fd.get('cycle') };
    const i = plans.findIndex(x => x.id === p.id); if (i >= 0) plans[i] = p; else plans.push(p);
    await store.saveBiz({ plans });
    if (fd.get('apply')) await store.putMany('members', store.members.filter(m => m.planId === p.id).map(m => ({ ...m, plan: p.name, amount: p.amount, cycle: p.cycle })));
    closeSheet(); toast('Plan saved');
  },
  async tpl(fd) {
    await store.saveBiz({ messages: { ...(biz().messages || {}), [sheet.kind || 'upcoming']: fd.get('text') } });
    sheet.draft = null; toast('Message saved'); renderSheet();
  },
  async biz(fd) {
    const g = k => (fd.get(k) || '').trim();
    await store.saveBiz({
      name: g('name'), phone: g('phone'), cc: g('cc').replace(/\D/g, '') || '91', address: g('address'), upi: g('upi'), payee: g('payee'),
      noun: g('noun') || 'Member', nounPlural: g('nounPlural') || 'Members', phoneLabel: g('phoneLabel') || 'Phone', guardian: !!fd.get('guardian'),
      fields: g('fields').split(',').map(s => s.trim()).filter(Boolean).slice(0, 12),
      remindDays: Math.max(0, Math.min(30, Number(g('remindDays')) || 0)), repeatDays: Math.max(1, Math.min(30, Number(g('repeatDays')) || 3)),
    });
    toast('Settings saved');
  },
  async email(fd) {
    const f = await firebase();
    if (sheet.create) {
      const c = await f.createUserWithEmailAndPassword(f.auth, fd.get('email'), fd.get('pw'));
      await f.updateProfile(c.user, { displayName: fd.get('dname') });
    } else await f.signInWithEmailAndPassword(f.auth, fd.get('email'), fd.get('pw'));
  },
  async join(fd) {
    const id = await store.join(fd.get('code'));
    closeSheet(); setTimeout(() => store.open(id), 600); toast('Joined 🎉');
  },
  async bulk(fd) {
    const plan = (biz().plans || []).find(p => p.id === fd.get('planId')) || {};
    const nextDue = fd.get('nextDue') || today();
    const rows = String(fd.get('text') || '').split('\n').map(l => l.trim()).filter(Boolean).map(l => {
      const parts = l.split(/\t|,|;/).map(s => s.trim());
      let phone = parts.find((p, i) => i > 0 && /\d{6,}/.test(p.replace(/\D/g, ''))) || '';
      let name = parts[0];
      if (!phone) { const mm = l.match(/(\+?\d[\d\s-]{8,}\d)/); if (mm) { phone = mm[1]; name = l.replace(mm[1], '').replace(/[,;\t]+/g, ' ').trim(); } }
      return { id: uid(), name: name || 'Unnamed', phone, guardian: '', planId: plan.id || '', plan: plan.name || 'Custom fee', amount: plan.amount || 0, cycle: plan.cycle || 'monthly', nextDue, dueDay: parse(nextDue).getDate(), credit: 0, fields: {}, notes: '', status: 'active', joined: today(), createdAt: Date.now() };
    });
    if (!rows.length) throw new Error('Paste at least one line');
    await store.putMany('members', rows); closeSheet(); view = 'members'; filter = 'all'; render(); toast(rows.length + ' added');
  },
};

function authMsg(e) {
  const c = e?.code || '';
  const map = { 'auth/invalid-credential': 'Wrong email or password.', 'auth/wrong-password': 'Wrong email or password.', 'auth/user-not-found': 'No account with that email. Create one?', 'auth/email-already-in-use': 'That email already has an account. Sign in instead.', 'auth/weak-password': 'Use at least 6 characters.', 'auth/popup-closed-by-user': 'Sign-in was cancelled.', 'auth/unauthorized-domain': 'This web address is not allowed to sign in yet. Add it under Firebase → Authentication → Authorized domains.', 'auth/network-request-failed': 'No internet connection.' };
  return map[c] || (c.startsWith('auth/') ? e.message : (e?.message && !c ? e.message : ''));
}

// ---------- files ----------
const slug = s => String(s || 'business').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
function download(name, text, type) {
  const a = document.createElement('a');
  a.href = URL.createObjectURL(new Blob([text], { type })); a.download = name; document.body.appendChild(a); a.click();
  setTimeout(() => { URL.revokeObjectURL(a.href); a.remove(); }, 1000);
}
function downloadCsv(kind) {
  const cell = v => { const s = String(v ?? ''); return /[",\n]/.test(s) ? '"' + s.replace(/"/g, '""') + '"' : s; };
  let rows;
  if (kind === 'members') {
    const f = biz().fields || [];
    rows = [['Name', 'Guardian', 'Phone', 'Plan', 'Fee', 'Repeats', 'Next due', 'Status', 'Amount pending', ...f, 'Notes'],
      ...sorted(store.members).map(([m, d]) => [m.name, m.guardian, m.phone, m.plan, m.amount, (CYCLES[m.cycle] || {}).label, m.nextDue || '', d.label, d.state === 'late' || d.state === 'today' ? d.amount : 0, ...f.map(x => m.fields?.[x] || ''), m.notes])];
  } else {
    rows = [['Receipt', 'Date', 'Name', 'Plan', 'Amount', 'Mode', 'Period from', 'Period to', 'Note'],
      ...[...store.payments].sort((a, b) => a.date.localeCompare(b.date)).map(p => [p.receiptNo, p.date, p.name, p.plan, p.amount, p.mode, p.from || '', p.to || '', p.note])];
  }
  download(`${slug(biz().name)}-${kind}-${today()}.csv`, '﻿' + rows.map(r => r.map(cell).join(',')).join('\n'), 'text/csv');
}
async function restore(file) {
  if (!file) return;
  try {
    const d = JSON.parse(await file.text());
    if (d.app !== 'dakshina' || !d.biz) throw new Error('This is not a Dakshina backup file.');
    if (!confirm(`Restore “${d.biz.name}” with ${d.members.length} people and ${d.payments.length} payments as a new business?`)) return;
    const { id, createdAt, ...meta } = d.biz;
    const nid = await store.createBiz(meta, { members: d.members, payments: d.payments, logs: d.logs || [] });
    await store.open(nid); view = 'home'; toast('Restored');
  } catch (e) { toast(e.message); }
}

// Move businesses kept on this phone into the signed-in account (once).
async function migrateLocal() {
  let raw; try { raw = JSON.parse(localStorage.getItem('dakshina.v1') || '{"biz":{}}'); } catch { return; }
  const list = Object.values(raw.biz || {});
  if (!list.length) return;
  let first = null;
  for (const b of list) {
    const { members = {}, payments = {}, logs = {}, id, createdAt, ...meta } = b;
    const nid = await store.createBiz(meta, { members: Object.values(members), payments: Object.values(payments), logs: Object.values(logs) });
    first = first || nid;
    delete raw.biz[id]; localStorage.setItem('dakshina.v1', JSON.stringify(raw));
  }
  toast(`Moved ${list.length} business${list.length > 1 ? 'es' : ''} to your account ✓`);
  return first;
}

// ---------- boot ----------
async function boot() {
  const mode = localStorage.getItem('dakshina.mode');
  // Watch Firebase auth once cloud is in use (or the moment someone opens the sign-in sheet)
  const watchAuth = async () => {
    const f = await firebase();
    f.onAuthStateChanged(f.auth, async u => {
      if (u) {
        const wasLocal = localStorage.getItem('dakshina.mode') !== 'cloud';
        localStorage.setItem('dakshina.mode', 'cloud');
        if (sheet?.type === 'signin') closeSheet();
        await store.useCloud(u);
        if (wasLocal) { try { const id = await migrateLocal(); if (id) store.open(id); } catch (e) { toast(cloudErr(e)); } }
      } else if (localStorage.getItem('dakshina.mode') === 'cloud') { localStorage.removeItem('dakshina.mode'); store.mode = null; store.ready = false; render(); }
    });
  };
  if (mode === 'cloud') {
    store.mode = 'cloud'; store.ready = false; render();
    watchAuth().catch(() => { store.error = 'Could not reach the sign-in service. Check your internet.'; store.ready = true; render(); });
    return;
  }
  authed = watchAuth;
  if (mode === 'local') store.useLocal(); else render();
}
boot();
