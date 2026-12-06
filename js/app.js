// Ayam Gepuk Nekman · aplikasi pre-order (pembeli + admin)
import { createStore, DEFAULT_SETTINGS, localGuestId } from './store.js?v=20261206a';
const APP_VER = '20261206a';

const $ = s => document.querySelector(s), $$ = s => [...document.querySelectorAll(s)];
const esc = v => String(v ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const rm = n => 'RM' + (+n || 0).toFixed(2);
const DEF = { ...DEFAULT_SETTINGS };
// pusat pekan (anggaran) untuk pilihan kawasan & orientasi
const AREAS = [['Alor Pongsu (pekan)', 5.0330, 100.5830], ['Bagan Serai', 5.0108, 100.5414], ['Bukit Merah', 5.0258, 100.6631], ['Semanggol', 4.9930, 100.6300], ['Parit Buntar', 5.1253, 100.4931], ['Kuala Kurau', 5.0136, 100.4339], ['Kuala Gula', 4.9333, 100.4667], ['Selama', 5.2194, 100.6878], ['Taiping', 4.8500, 100.7333]];
const ST = { baru: ['Baru', '#e3a019'], sah: ['Disahkan', '#2563a8'], masak: ['Dimasak', '#8b5cf6'], hantar: ['Dalam hantaran', '#0e9488'], selesai: ['Selesai', '#2f8f4e'], batal: ['Batal', '#9ca3af'] };
const LIVE_SLOT = 'Segera (sesi live)';

let needSlotSave = false;
let store = null, me = null, guestUid = null, S = { ...DEF }, LV = {};
let all = [], mine = [], selId = null, unsubMine = null, unsubAll = null, unsubDaily = null, daily = {};
const q = { set: 1, ala: 0, teh: 0 }; const parts = { peha: 1, dada: 0 }; const style = { ori: 1, cri: 0 };
let method = 'pickup', pos = null, buyerPos = null, otype = 'pre', authMode = 'in';

/* ---------------- util ---------------- */
const toast = m => { const t = $('#toast'); t.textContent = m; t.classList.remove('hide'); clearTimeout(toast.h); toast.h = setTimeout(() => t.classList.add('hide'), 3400); };
const ymd = d => d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0');
const today = () => ymd(new Date());
const dLabel = s => { const d = new Date(s + 'T00:00'); return isNaN(d) ? s : d.toLocaleDateString('ms-MY', { weekday: 'long', day: 'numeric', month: 'short' }); };
function hav(a, b, c, d) { const R = 6371, r = x => x * Math.PI / 180, dl = r(c - a), dn = r(d - b); const h = Math.sin(dl / 2) ** 2 + Math.cos(r(a)) * Math.cos(r(c)) * Math.sin(dn / 2) ** 2; return 2 * R * Math.asin(Math.sqrt(h)); }
const bandsSorted = () => [...(S.bands || DEF.bands)].sort((x, y) => x.max - y.max);
const feeFor = km => { for (const b of bandsSorted()) if (km <= b.max) return b.fee; return null; };
const maxR = () => Math.max(15, ...bandsSorted().map(b => b.max));
const xy = (lat, lng) => [(lng - S.lng) * 111.32 * Math.cos(S.lat * Math.PI / 180), (lat - S.lat) * 110.57];
const waNum = p => { let d = String(p || '').replace(/\D/g, ''); if (d.startsWith('0')) d = '6' + d; return d; };
const pickName = x => String(x).split('|')[0].trim();
const closedDays = () => String(S.closed || '').split(',').map(x => x.trim()).filter(Boolean);
const qrSrc = () => S.qrData || S.qrImage || DEF.qrImage;
function parseCoord(t) {
  t = String(t || '');
  const m = t.match(/!3d(-?\d+\.\d+)!4d(-?\d+\.\d+)/) || t.match(/[@=](-?\d{1,2}\.\d{2,}),\s*(-?\d{2,3}\.\d{2,})/) || t.match(/(-?\d{1,2}\.\d{2,})\s*,\s*(-?\d{2,3}\.\d{2,})/);
  if (!m) return null; const la = +m[1], lo = +m[2];
  if (la < 0.5 || la > 7.5 || lo < 99 || lo > 120) return null; return { lat: la, lng: lo };
}
function compressImage(file, max = 900, qual = 0.7) {
  return new Promise((res, rej) => {
    if (!file || !/^image\//.test(file.type)) return rej(new Error('Sila pilih fail gambar.'));
    const fr = new FileReader();
    fr.onerror = () => rej(new Error('Tidak dapat baca fail.'));
    fr.onload = () => { const img = new Image(); img.onerror = () => rej(new Error('Gambar tidak sah.')); img.onload = () => {
      const k = Math.min(1, max / Math.max(img.width, img.height)), c = document.createElement('canvas');
      c.width = Math.round(img.width * k); c.height = Math.round(img.height * k);
      const g = c.getContext('2d'); g.fillStyle = '#fff'; g.fillRect(0, 0, c.width, c.height); g.drawImage(img, 0, 0, c.width, c.height);
      res(c.toDataURL('image/jpeg', qual)); }; img.src = fr.result; };
    fr.readAsDataURL(file);
  });
}
const modal = html => { $('#modalBody').innerHTML = html; $('#modal').classList.remove('hide'); };
// label untuk jadual .stack di telefon
new MutationObserver(() => { for (const c of document.querySelectorAll('.stack td:not([data-l])')) { let i = 0, p = c; while ((p = p.previousElementSibling)) i += p.colSpan; c.dataset.l = c.closest('table').rows[0].cells[i]?.textContent || ''; } }).observe(document.body, { childList: true, subtree: true });

/* ---------------- navigasi ---------------- */
function go(tab) {
  if ((tab === 'admin' || tab === 'sales') && !(me && me.isAdmin)) tab = 'account';
  $$('nav button').forEach(x => x.setAttribute('aria-selected', x.dataset.tab === tab));
  ['order', 'mine', 'account', 'admin', 'sales'].forEach(v => $('#v-' + v).classList.toggle('hide', v !== tab));
  try { history.replaceState(null, '', '#' + tab); } catch (e) {}
  requestAnimationFrame(() => {
    if (tab === 'order') { drawSummary(); pickMap && pickMap.invalidateSize(); }
    if (tab === 'admin') { drawAdmin(); drawLive(); drawClosed(); refreshAd(); adminMap && adminMap.invalidateSize(); }
    if (tab === 'sales') drawSales();
  });
}

/* ---------------- radar SVG (sandaran jika peta tidak dimuat) ---------------- */
function radar(svg, pts) {
  const W = svg.clientWidth, H = svg.clientHeight; if (!W || !H) return;
  const R = maxR(), cx = W / 2, cy = H / 2, s = (Math.min(W, H) / 2 - 26) / R, small = W < 420;
  let g = `<circle cx="${cx}" cy="${cy}" r="${15 * s}" fill="rgba(47,143,78,.10)"/>`;
  for (let k = 5; k <= R; k += 5) { const b = k === 15; g += `<circle cx="${cx}" cy="${cy}" r="${k * s}" fill="none" stroke="${b ? '#2f8f4e' : 'currentColor'}" stroke-opacity="${b ? .9 : .18}" stroke-width="${b ? 2.5 : 1}" ${b ? '' : 'stroke-dasharray="3 4"'}/><text x="${cx + 4}" y="${cy - k * s + 13}" font-size="11" fill="currentColor" opacity=".6">${k} km</text>`; }
  [['U', 0, -1], ['S', 0, 1], ['T', 1, 0], ['B', -1, 0]].forEach(([l, a, b]) => g += `<text x="${cx + a * (R * s + 14)}" y="${cy + b * (R * s + 14) + 4}" text-anchor="middle" font-size="12" font-weight="800" fill="currentColor" opacity=".7">${l}</text>`);
  if (!small) for (const [n, la, lo] of AREAS) { if (n.startsWith('Alor')) continue; const [x, y] = xy(la, lo); if (Math.hypot(x, y) > R) continue; g += `<circle cx="${cx + x * s}" cy="${cy - y * s}" r="2.5" fill="currentColor" opacity=".35"/><text x="${cx + x * s + 5}" y="${cy - y * s - 4}" font-size="10" fill="currentColor" opacity=".5">${esc(n)}</text>`; }
  g += `<circle cx="${cx}" cy="${cy}" r="9" fill="#c8321e" stroke="#fff" stroke-width="2"/><text x="${cx}" y="${cy + 24}" text-anchor="middle" font-size="11" font-weight="800" fill="#c8321e">Gerai</text>`;
  for (const p of pts) { let [x, y] = xy(p.lat, p.lng); const d = Math.hypot(x, y); if (d > R) { x = x / d * R; y = y / d * R; }
    const X = cx + x * s, Y = cy - y * s, c = p.color || '#2563a8', sel = p.id && p.id === selId;
    if (p.pulse) g += `<circle class="pulse" cx="${X}" cy="${Y}" r="6" fill="none" stroke="${c}" stroke-width="2"/>`;
    g += `<circle data-id="${esc(p.id || '')}" cx="${X}" cy="${Y}" r="${sel ? 9 : 6.5}" fill="${c}" stroke="#fff" stroke-width="2" style="cursor:pointer"><title>${esc(p.label || '')}</title></circle>`;
    if (p.tag && !small) g += `<text x="${X + 9}" y="${Y + 4}" font-size="11" font-weight="800" fill="currentColor">${esc(p.tag)}</text>`; }
  svg.innerHTML = g;
}

/* ---------------- peta Leaflet ---------------- */
const hasL = () => typeof window.L !== 'undefined';
let pickMap = null, pickMarker = null, pickStall = null, pickCircle = null;
let adminMap = null, adminLayer = null, adminRings = null;
const tile = () => L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', { maxZoom: 19, attribution: '&copy; OpenStreetMap' });
const dotIcon = (c, big) => L.divIcon({ className: '', html: `<span style="display:block;width:${big ? 22 : 18}px;height:${big ? 22 : 18}px;border-radius:50%;background:${c};border:3px solid #fff;box-shadow:0 1px 4px rgba(0,0,0,.4)"></span>`, iconSize: [big ? 22 : 18, big ? 22 : 18], iconAnchor: [big ? 11 : 9, big ? 11 : 9] });
function initPickMap() {
  if (!hasL() || pickMap) return;
  pickMap = L.map('pickMap', { scrollWheelZoom: false }).setView([S.lat, S.lng], 11); tile().addTo(pickMap);
  pickStall = L.marker([S.lat, S.lng], { icon: dotIcon('#c8321e', true) }).addTo(pickMap).bindPopup(esc(S.stallName || 'Gerai'));
  pickCircle = L.circle([S.lat, S.lng], { radius: 15000, color: '#2f8f4e', weight: 2, fillOpacity: .06 }).addTo(pickMap);
  pickMap.on('click', e => setPos({ lat: e.latlng.lat, lng: e.latlng.lng }, 'peta'));
}
function syncPickMap() {
  if (!pickMap) return;
  pickStall.setLatLng([S.lat, S.lng]); pickCircle.setLatLng([S.lat, S.lng]);
  if (pos) { if (!pickMarker) pickMarker = L.marker([pos.lat, pos.lng], { icon: dotIcon('#2563a8', true) }).addTo(pickMap); else pickMarker.setLatLng([pos.lat, pos.lng]); }
  else if (pickMarker) { pickMap.removeLayer(pickMarker); pickMarker = null; }
}
function initAdminMap() {
  if (adminMap) return;
  if (!hasL()) { $('#adminMap').classList.add('hide'); $('#radarBox').classList.remove('hide'); $('#mapNote').textContent = 'Peta dalam talian tidak dapat dimuat, radar ringkas dipaparkan. Klik titik untuk lihat pesanan.'; return; }
  adminMap = L.map('adminMap').setView([S.lat, S.lng], 10); tile().addTo(adminMap);
  adminRings = L.layerGroup().addTo(adminMap); adminLayer = L.layerGroup().addTo(adminMap);
}
function drawAdminMap(del) {
  if (!adminMap) { radar($('#radar'), del.map(o => ({ id: o.id, lat: o._lat, lng: o._lng, color: (ST[o.status] || ST.baru)[1], tag: String(o.name).split(' ')[0], label: `${o.id} · ${o.name} · ${o.km} km · ${o.pax} pax` }))); return; }
  adminRings.clearLayers(); adminLayer.clearLayers();
  for (let k = 5; k <= maxR(); k += 5) L.circle([S.lat, S.lng], { radius: k * 1000, color: k === 15 ? '#2f8f4e' : '#7a6455', weight: k === 15 ? 3 : 1, dashArray: k === 15 ? null : '4 6', fill: k === 15, fillOpacity: .05 }).addTo(adminRings).bindTooltip(k + ' km');
  L.marker([S.lat, S.lng], { icon: dotIcon('#c8321e', true) }).addTo(adminRings).bindPopup('<b>' + esc(S.stallName || 'Gerai') + '</b>');
  for (const o of del) {
    const c = (ST[o.status] || ST.baru)[1], pick = o.method === 'pickup';
    const icon = pick ? L.divIcon({ className: '', html: `<span style="display:block;width:18px;height:18px;border-radius:50%;background:#fff;border:4px solid ${c};box-shadow:0 1px 4px rgba(0,0,0,.4)"></span>`, iconSize: [18, 18], iconAnchor: [9, 9] }) : dotIcon(c, o.id === selId);
    const mk = L.marker([o._lat, o._lng], { icon }).addTo(adminLayer);
    mk.bindPopup(`<b>${esc(o.name)}</b><br>${esc(o.id)} · ${esc(o._km)} km · ${o.pax} pax<br>${pick ? 'Ambil: ' + esc(o.pickup || 'Gerai') : esc(o.slot)}<br><a href="https://www.google.com/maps/dir/?api=1&destination=${+o._lat},${+o._lng}" target="_blank" rel="noopener">Navigasi</a>`);
    mk.on('click', () => { selId = o.id; highlightRow(o.id); });
  }
}
function highlightRow(id) { $$('#tbl tr.sel').forEach(r => r.classList.remove('sel')); const r = document.querySelector(`#tbl tr[data-id="${CSS.escape(id)}"]`); if (r) { r.classList.add('sel'); r.scrollIntoView({ behavior: 'smooth', block: 'center' }); } }

/* ---------------- pembeli ---------------- */
function minDate() { const now = new Date(), [h, m] = String(S.cutoff || '21:00').split(':').map(Number), d = new Date(now); d.setDate(d.getDate() + ((now.getHours() * 60 + now.getMinutes()) < h * 60 + m ? 1 : 2)); return d; }
function fillDates() {
  const sel = $('#dDate'), prev = sel.value, prevPick = $('#pickPt').value;
  const picks = (S.pickups && S.pickups.length ? S.pickups : DEF.pickups).map(pickName).filter(Boolean);
  $('#pickPt').innerHTML = picks.map(n => `<option value="${esc(n)}">${esc(n)}</option>`).join('');
  if (picks.includes(prevPick)) $('#pickPt').value = prevPick;
  const slots = S.slots && S.slots.length ? S.slots : DEF.slots;
  const aPrev = $('#aSlot').value;
  $('#aSlot').innerHTML = '<option value="">Semua slot</option>' + slots.concat([LIVE_SLOT]).map(x => `<option>${esc(x)}</option>`).join('');
  $('#aSlot').value = aPrev;
  if (otype === 'live') { sel.innerHTML = `<option value="${today()}">${esc(dLabel(today()))} (hari ini)</option>`; $('#dSlot').innerHTML = `<option>${LIVE_SLOT}</option>`; }
  else {
    let d = minDate(), out = [], guard = 0;
    while (out.length < 3 && guard++ < 60) { const s = ymd(d); if (!closedDays().includes(s)) out.push(s); d.setDate(d.getDate() + 1); }
    const tmr = ymd(new Date(Date.now() + 864e5));
    sel.innerHTML = out.map(s => `<option value="${s}">${esc(dLabel(s))}${s === tmr ? ' (esok)' : ''}</option>`).join('');
    if (out.includes(prev)) sel.value = prev;
    const sp = $('#dSlot').value; $('#dSlot').innerHTML = slots.map(x => `<option>${esc(x)}</option>`).join(''); if (slots.includes(sp)) $('#dSlot').value = sp;
  }
  const now = new Date(), [h, m] = String(S.cutoff || '21:00').split(':').map(Number), left = h * 60 + m - (now.getHours() * 60 + now.getMinutes());
  $('#cutNote').textContent = !S.open ? 'Tempahan ditutup sementara. Sila cuba lagi nanti.' : left > 0 ? `Tempahan untuk esok ditutup jam ${S.cutoff} (lagi ${Math.floor(left / 60)} jam ${left % 60} minit). Selepas itu tempahan masuk untuk lusa.` : `Tempahan esok sudah ditutup jam ${S.cutoff}. Tempahan sekarang untuk lusa.`;
  const sl = $('#stallLink'); sl.href = `https://www.google.com/maps?q=${S.lat},${S.lng}`; sl.textContent = (S.stallName || 'Gerai') + ' di Google Maps';
}
function setMethod(v) {
  method = v; $$('#method button').forEach(x => x.setAttribute('aria-pressed', x.dataset.v === v));
  $('#locBox').classList.toggle('hide', v === 'pickup'); $('#addrBox').classList.toggle('hide', v === 'pickup'); $('#pickBox').classList.toggle('hide', v !== 'pickup');
  if (v === 'delivery') requestAnimationFrame(() => pickMap && pickMap.invalidateSize());
}
function applyDelivery() {
  const on = !!S.delivery;
  $('#delBtn').classList.toggle('hide', !on);
  $('#delNote').textContent = on ? '' : 'Penghantaran ditutup buat sementara waktu. Sila ambil sendiri di gerai atau titik ambil (percuma).';
  if (!on && method === 'delivery') setMethod('pickup');
}
function syncParts() {
  const pax = q.set + q.ala; let sum = parts.peha + parts.dada;
  if (sum < pax) parts.peha += pax - sum;
  while (parts.peha + parts.dada > pax) { if (parts.dada > 0) parts.dada--; else parts.peha--; }
  $('#pPeha').textContent = parts.peha; $('#pDada').textContent = parts.dada; $('#partPax').textContent = pax;
  if (style.ori + style.cri < pax) style.ori += pax - style.ori - style.cri;
  while (style.ori + style.cri > pax) { if (style.cri > 0) style.cri--; else style.ori--; }
  $('#sOri').textContent = style.ori; $('#sCri').textContent = style.cri; $('#stylePax').textContent = pax;
  $('#partBox').classList.toggle('hide', pax === 0);
}
function drawMenu() {
  const M = [['set', 'Set Ayam Gepuk + Teh Nekman', S.priceSet, 'Nasi, ayam gepuk, sambal merah, sambal kacang gajus, ulam dan sebotol Teh Tarik Nekman'], ['ala', 'Nasi Ayam Gepuk', S.priceAla, 'Nasi, ayam gepuk, sambal merah, sambal kacang gajus dan ulam'], ['teh', 'Teh Tarik Nekman (botol)', S.priceTeh, 'Botol tambahan, sejuk']];
  $('#menu').innerHTML = M.map(([k, n, p, d]) => `<div class="item ${q[k] ? 'on' : ''}"><img class="th" src="assets/${k === 'teh' ? 'teh' : 'ayam'}-thumb.jpg" alt="" loading="lazy">
  <div><b>${esc(n)}</b><div class="note">${esc(d)}</div><div style="display:flex;justify-content:space-between;align-items:center;gap:8px;flex-wrap:wrap"><span class="pr">${rm(p)}</span><span class="qty"><button type="button" data-k="${k}" data-d="-1" aria-label="Kurang ${esc(n)}">−</button><output>${q[k]}</output><button type="button" data-k="${k}" data-d="1" aria-label="Tambah ${esc(n)}">+</button></span></div></div></div>`).join('');
}
function calc() {
  const pax = q.set + q.ala, food = q.set * S.priceSet + q.ala * S.priceAla + q.teh * S.priceTeh;
  let km = null, fee = 0, ok = true;
  if (method === 'delivery') { if (pos) { km = hav(S.lat, S.lng, pos.lat, pos.lng); fee = feeFor(km); if (fee == null) { ok = false; fee = 0; } } else ok = false; }
  return { pax, food, km, fee, total: food + fee, ok };
}
function setPos(p, src) {
  pos = p; if (src !== 'coord') $('#coord').value = p ? `${p.lat.toFixed(6)}, ${p.lng.toFixed(6)}` : '';
  if (src !== 'area') $('#area').value = '';
  syncPickMap(); if (p && pickMap && src !== 'peta') pickMap.setView([p.lat, p.lng], 13);
  drawSummary();
}
function drawSummary() {
  const c = calc();
  syncParts();
  const lines = [q.set && [`${q.set} × Set + Teh Nekman`, q.set * S.priceSet], q.ala && [`${q.ala} × Nasi Ayam Gepuk`, q.ala * S.priceAla], q.teh && [`${q.teh} × Teh Tarik tambahan`, q.teh * S.priceTeh]].filter(Boolean);
  $('#chit').innerHTML = `<table>${lines.map(([a, b]) => `<tr><td>${esc(a)}</td><td>${rm(b)}</td></tr>`).join('') || '<tr><td class="note">Belum pilih menu</td><td></td></tr>'}
  ${q.set + q.ala ? `<tr><td class="note">Bahagian: Peha ${parts.peha} · Dada ${parts.dada}<br>Jenis: Original ${style.ori} · Crispy ${style.cri}</td><td></td></tr>` : ''}
  <tr><td>${method === 'pickup' ? 'Ambil: ' + esc($('#pickPt').value) : 'Caj hantar' + (c.km != null ? ` (${c.km.toFixed(1)} km)` : '')}</td><td>${method === 'pickup' ? 'Percuma' : c.km == null ? '—' : c.ok ? rm(c.fee) : 'Luar kawasan'}</td></tr>
  <tr class="tot"><td>Jumlah</td><td>${rm(c.total)}</td></tr></table>`;
  if (method === 'delivery') $('#distOut').innerHTML = !pos ? '<span class="note">Masukkan lokasi untuk kira jarak dan caj hantar.</span>' : c.ok ? `<span class="pill in">${c.km.toFixed(1)} km dari gerai · caj ${rm(c.fee)}</span>` : `<span class="pill out">${c.km.toFixed(1)} km · di luar kawasan ${maxR()} km</span> <span class="note">Sila pilih ambil sendiri atau WhatsApp kedai.</span>`;
  const pre = otype === 'pre';
  const qr = $('#cPay').value === 'QR';
  $('#qrBox').classList.toggle('hide', !qr); $('#qrAmt').textContent = rm(c.total);
  const src = qrSrc(); const img = $('#qrImg img');
  if (!img || img.dataset.src !== src) $('#qrImg').innerHTML = `<img data-src="${esc(src)}" src="${esc(src)}" alt="QR DuitNow Ayam Gepuk Nekman" style="width:100%;border-radius:12px;border:1px solid var(--line);background:#fff"><div style="display:flex;gap:6px;margin-top:6px"><button type="button" class="btn alt" id="qrBig" style="flex:1">Besarkan QR</button><a class="btn alt" id="qrSave" href="${esc(src)}" download="QR-Nekman.jpg" style="flex:1">Simpan QR</a></div><p class="note" style="margin-top:6px">Tip: tekan Simpan QR, buka Touch 'n Go atau apps bank, pilih Scan → ikon gambar, kemudian pilih QR yang disimpan.</p>`;
  $('#payNote').textContent = !qr ? (method === 'pickup' ? 'Bayar tunai semasa ambil makanan. Tempahan terus dihantar tanpa perlu bayar dahulu.' : 'Bayar tunai semasa makanan sampai.') : qr ? (S.bank ? 'Akaun: ' + S.bank + '.' : '') : 'Sediakan wang tunai semasa makanan sampai.';
  radar($('#miniRadar'), pos && method === 'delivery' ? [{ lat: pos.lat, lng: pos.lng, color: c.ok ? '#2f8f4e' : '#c8321e', pulse: 1, tag: 'Anda', label: 'Lokasi anda' }] : []);
}
function newId(date) { const a = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789'; let r = ''; const b = new Uint8Array(5); (crypto.getRandomValues ? crypto.getRandomValues(b) : b.forEach((_, i) => b[i] = Math.random() * 256)); b.forEach(x => r += a[x % a.length]); return 'NK' + date.slice(2).replace(/-/g, '') + '-' + r; }
function buildOrder(uid) {
  const c = calc(), now = new Date().toISOString(), date = $('#dDate').value;
  return { id: newId(date), uid, email: me ? me.email : '', date, slot: $('#dSlot').value, method, set: q.set, ala: q.ala, teh: q.teh, peha: parts.peha, dada: parts.dada, ori: style.ori, cri: style.cri, pax: c.pax, food: c.food, fee: c.fee, total: c.total,
    name: $('#cName').value.trim(), phone: $('#cPhone').value.trim(), addr: method === 'delivery' ? $('#cAddr').value.trim() : '', area: $('#area').value,
    lat: method === 'delivery' && pos ? +pos.lat.toFixed(6) : null, lng: method === 'delivery' && pos ? +pos.lng.toFixed(6) : null, km: method === 'delivery' && c.km != null ? +c.km.toFixed(2) : null,
    bLat: buyerPos ? +buyerPos.lat.toFixed(6) : null, bLng: buyerPos ? +buyerPos.lng.toFixed(6) : null, bAcc: buyerPos ? buyerPos.acc : null, bKm: buyerPos ? +hav(S.lat, S.lng, buyerPos.lat, buyerPos.lng).toFixed(2) : null,
    type: otype, pickup: method === 'pickup' ? $('#pickPt').value : '', pay: $('#cPay').value, payRef: $('#cRef').value.trim(), receipt: false, paid: false,
    note: $('#cNote').value.trim(), status: 'baru', src: 'web', createdAt: now, log: [{ s: 'baru', t: now }] };
}
const b64 = o => btoa(unescape(encodeURIComponent(JSON.stringify(o))));
function waText(o) {
  const { log, uid, email, ...lite } = o;
  return `*Tempahan Ayam Gepuk Nekman*\nNo: ${o.id}\nNama: ${o.name}\nTel: ${o.phone}\nTarikh: ${dLabel(o.date)}, ${o.slot}\n${o.set ? o.set + ' x Set + Teh Nekman\n' : ''}${o.ala ? o.ala + ' x Nasi Ayam Gepuk\n' : ''}${o.teh ? o.teh + ' x Teh Tarik\n' : ''}Bahagian: Peha ${o.peha || 0}, Dada ${o.dada || 0}\n${(o.ori != null || o.cri != null) ? `Jenis: Original ${o.ori || 0}, Crispy ${o.cri || 0}\n` : ''}${o.type === 'live' ? '(SESI LIVE HARI INI)\n' : ''}${o.method === 'pickup' ? 'Ambil (percuma): ' + (o.pickup || 'Gerai') : 'Hantar: ' + o.addr + (o.lat ? `\nPin: https://www.google.com/maps?q=${o.lat},${o.lng} (${o.km} km)` : '')}\nBayaran: ${o.pay === 'QR' ? 'QR DuitNow (ruj: ' + (o.payRef || '-') + ')' : 'Tunai (COD)'}\nJumlah: ${rm(o.total)}${o.note ? '\nCatatan: ' + o.note : ''}\n\nKOD:${b64(lite)}`;
}
function getGeo() {
  return new Promise((res, rej) => {
    if (!navigator.geolocation) return rej(new Error('Telefon ini tidak menyokong lokasi.'));
    navigator.geolocation.getCurrentPosition(p => res({ lat: p.coords.latitude, lng: p.coords.longitude, acc: Math.round(p.coords.accuracy || 0) }),
      e => rej(new Error(e.code === 1 ? 'Kebenaran lokasi ditolak. Buka tetapan pelayar (ikon kunci di sebelah alamat laman) dan benarkan Lokasi, kemudian cuba lagi. Jika dibuka dari WhatsApp atau Facebook, buka dalam Chrome atau Safari dahulu.' : 'Lokasi tidak dapat dikesan. Pastikan GPS/Lokasi telefon dihidupkan, kemudian cuba lagi.')),
      { enableHighAccuracy: true, timeout: 15000, maximumAge: 120000 });
  });
}
function drawGeo() {
  const t = $('#geoTxt'), b = $('#geoBtn'), box = $('#geoBox');
  if (buyerPos) { const km = hav(S.lat, S.lng, buyerPos.lat, buyerPos.lng); t.textContent = `Lokasi aktif: ${km.toFixed(1)} km dari gerai${buyerPos.acc ? ` (ketepatan ±${buyerPos.acc} m)` : ''}. Terima kasih.`; b.textContent = 'Kemas kini lokasi'; b.classList.add('alt'); box.style.borderColor = 'var(--ok)'; }
  else { t.textContent = (S.requireGeo === false ? 'Pilihan: ' : 'Wajib: ') + 'aktifkan lokasi supaya kedai tahu kawasan permintaan pembeli dan boleh merancang titik ambil serta penghantaran.'; b.textContent = 'Aktifkan lokasi saya'; b.classList.remove('alt'); box.style.borderColor = ''; }
}
async function askGeo(silent) {
  const b = $('#geoBtn'); b.disabled = true; b.textContent = 'Mengesan lokasi…';
  try { buyerPos = await getGeo(); if (method === 'delivery' && !pos) setPos({ lat: buyerPos.lat, lng: buyerPos.lng }, 'gps'); return true; }
  catch (e) { if (!silent) { $('#geoTxt').textContent = e.message; toast('Lokasi belum aktif'); } return false; }
  finally { b.disabled = false; if (buyerPos || silent) drawGeo(); else b.textContent = 'Cuba aktifkan lokasi lagi'; }
}
let submitting = false;
async function submit() {
  if (submitting) return;
  const c = calc(), m = $('#formMsg'); m.textContent = '';
  if (!S.open) return m.textContent = 'Tempahan ditutup sementara.';
  if (!c.pax) return m.textContent = 'Pilih sekurang-kurangnya satu ayam gepuk atau set.';
  if (otype === 'live') { const lv = liveState(); if (!lv.ok) return m.textContent = 'Sesi live tidak dibuka sekarang. Sila buat pre-order.'; if (c.pax > lv.left) return m.textContent = `Baki hanya ${lv.left} ayam untuk sesi live.`; if (lv.byPart && parts.peha > lv.lp) return m.textContent = `Baki peha hanya ${lv.lp}. Tukar sebahagian kepada dada.`; if (lv.byPart && parts.dada > lv.ld) return m.textContent = `Baki dada hanya ${lv.ld}. Tukar sebahagian kepada peha.`; }
  if (!$('#dDate').value) return m.textContent = 'Tiada tarikh tersedia. Semak tarikh cuti dalam tetapan.';
  if (!$('#cName').value.trim() || waNum($('#cPhone').value).length < 10) return m.textContent = 'Isi nama dan nombor telefon yang sah.';
  if (method === 'delivery' && !S.delivery) return m.textContent = 'Penghantaran ditutup sementara. Sila pilih ambil sendiri.';
  if (method === 'delivery') { if (!pos) return m.textContent = 'Masukkan lokasi penghantaran.'; if (!c.ok) return m.textContent = 'Lokasi di luar kawasan penghantaran. Pilih ambil sendiri.'; if (!$('#cAddr').value.trim()) return m.textContent = 'Isi alamat penuh.'; }
  if (!buyerPos && S.requireGeo !== false) { m.textContent = 'Mengesan lokasi anda…'; const ok = await askGeo(false); if (!ok) return m.textContent = 'Sila aktifkan lokasi untuk menempah. ' + $('#geoTxt').textContent; m.textContent = ''; }
  if ($('#cPay').value === 'QR' && $('#cRef').value.trim().length < 4) return m.textContent = 'Bayar melalui QR dahulu, kemudian isi no. rujukan transaksi.';
  const btn = $('#submit'); submitting = true; btn.disabled = true; btn.textContent = 'Menghantar…';
  let o = null;
  try {
    const uid = me ? me.uid : (guestUid || (guestUid = await store.ensureGuest()));
    o = buildOrder(uid);
    const f = $('#cRcpt').files && $('#cRcpt').files[0];
    let rc = null; if (f) { m.textContent = 'Memproses resit…'; try { rc = await compressImage(f); o.receipt = true; } catch (e) { m.textContent = e.message; } }
    let timedOut = false;
    await Promise.race([store.createOrder(o), new Promise((_, rej) => setTimeout(() => { timedOut = true; rej(new Error('timeout')); }, 20000))]).catch(e => {
      if (timedOut) { saveLocalOrder(o); rememberBuyer(o.name, o.phone); throw new Error('Sambungan internet lemah. Tempahan ' + o.id + ' akan dihantar sendiri apabila sambungan pulih. Semak tab Pesanan saya sebelum cuba lagi supaya tidak berganda.'); }
      throw e;
    });
    if (rc) { try { await store.saveReceipt(o.id, o.uid, rc); } catch (e) { toast('Resit tidak dapat disimpan, sila hantar melalui WhatsApp.'); } }
    if (o.type === 'live') await store.reserveLive(o.pax, o.peha || 0, o.dada || 0);
    const wa = S.wa ? `https://wa.me/${waNum(S.wa)}?text=${encodeURIComponent(waText(o))}` : '';
    $('#done').classList.remove('hide');
    $('#done').innerHTML = `<div class="chit"><h3>Tempahan diterima</h3><p>No. pesanan <b>${esc(o.id)}</b> untuk ${esc(dLabel(o.date))}, ${esc(o.slot)}. Cik Mas sudah boleh lihat tempahan ini. Status boleh disemak dalam tab Pesanan saya.</p>${wa ? `<a class="btn wa big" href="${esc(wa)}" target="_blank" rel="noopener">Sahkan melalui WhatsApp</a>` : ''}</div>`;
    m.textContent = ''; toast('Tempahan disimpan');
    saveLocalOrder(o); rememberBuyer(o.name, o.phone); if (!me) watchMine(o.uid);
    $('#cRef').value = ''; $('#cRcpt').value = ''; $('#cNote').value = '';
  } catch (e) { m.textContent = 'Gagal hantar: ' + e.message; }
  finally { submitting = false; btn.disabled = !S.open; btn.textContent = 'Hantar tempahan'; }
}

/* ---------------- pesanan saya (tanpa log masuk) ---------------- */
const LKEY = 'nekman_my_orders';
function localOrders() { try { return JSON.parse(localStorage.getItem(LKEY) || '[]'); } catch (e) { return []; } }
function saveLocalOrder(o) { const { log, ...lite } = o; const l = localOrders().filter(x => x.id !== o.id); l.push(lite); try { localStorage.setItem(LKEY, JSON.stringify(l.slice(-50))); } catch (e) {} }
function rememberBuyer(n, p) { try { localStorage.setItem('nekman_buyer', JSON.stringify({ n, p })); } catch (e) {} }
function recallBuyer() { try { const b = JSON.parse(localStorage.getItem('nekman_buyer') || 'null'); if (b) { if (!$('#cName').value) $('#cName').value = b.n || ''; if (!$('#cPhone').value) $('#cPhone').value = b.p || ''; } } catch (e) {} }
function watchMine(uid) {
  if (unsubMine) { unsubMine(); unsubMine = null; }
  if (!uid) return;
  unsubMine = store.watchMyOrders(uid, list => { mine = list; for (const o of list) saveLocalOrder(o); drawMine(); });
}
function drawMine() {
  const el = $('#mineList');
  const byId = {}; for (const o of localOrders()) byId[o.id] = o; for (const o of mine) byId[o.id] = o;
  const list = Object.values(byId);
  if (!list.length) { el.innerHTML = '<p class="note">Belum ada tempahan dari telefon ini. Tempahan yang anda buat akan tersenarai di sini.</p>'; return; }
  el.innerHTML = '<div class="kpis">' + [...list].sort((a, b) => String(b.createdAt).localeCompare(String(a.createdAt))).map(o => `<div class="kpi"><span>${esc(o.id)}</span><b>${rm(o.total)}</b><div>${esc(dLabel(o.date))}</div><div class="note">${esc(o.slot)} · ${o.pax} pax · ${o.method === 'pickup' ? 'Ambil: ' + esc(o.pickup || 'Gerai') : esc((o.km ?? '?') + ' km')}</div><div style="margin-top:6px"><span class="pill">${esc((ST[o.status] || ST.baru)[0])}</span> <span class="pill ${o.paid ? 'in' : ''}">${o.paid ? 'Dibayar' : o.pay === 'QR' ? 'Bayaran disemak' : 'Bayar tunai semasa ambil'}</span></div></div>`).join('') + '</div>';
}

/* ---------------- admin ---------------- */
function view() { const d = $('#aDate').value, sl = $('#aSlot').value, t = $('#aQ').value.trim().toLowerCase(); return all.filter(o => o.date === d && (!sl || o.slot === sl) && (!t || [o.name, o.phone, o.id].join(' ').toLowerCase().includes(t))); }
function drawAdmin() {
  if (!(me && me.isAdmin)) return;
  if (needSlotSave) { needSlotSave = false; store.saveSettings({ ...S }).catch(() => { needSlotSave = true; }); }
  initAdminMap();
  const L = view(), live = L.filter(o => o.status !== 'batal');
  const sum = k => live.reduce((a, o) => a + (+o[k] || 0), 0), pax = sum('pax'), teh = sum('set') + sum('teh'), unpaid = live.filter(o => !o.paid).reduce((a, o) => a + (+o.total || 0), 0);
  $('#kpis').innerHTML = [['Pesanan', live.length], ['Pax ayam', `${pax} / ${S.maxPerDay}`], ['Teh', teh], ['Jualan makanan', rm(sum('food'))], ['Caj hantar', rm(sum('fee'))], ['Jumlah kutipan', rm(sum('total'))], ['Belum bayar', rm(unpaid)]].map(([a, b]) => `<div class="kpi"><span>${a}</span><b>${esc(b)}</b></div>`).join('');
  const del = live.filter(o => o.method === 'delivery' && o.lat != null && o.lng != null);
  const dem = live.map(o => { const la = o.lat ?? o.bLat, lo = o.lng ?? o.bLng; return la == null || lo == null ? null : { ...o, _lat: +la, _lng: +lo, _km: +hav(S.lat, S.lng, +la, +lo).toFixed(1) }; }).filter(Boolean);
  drawAdminMap(dem);
  const B = [[0, 5], [5, 10], [10, 15], [15, 20], [20, 25], [25, 1e9]], cnt = B.map(([a, b]) => dem.filter(o => (o._km > a && o._km <= b) || (a === 0 && o._km === 0))); const mx = Math.max(1, ...cnt.map(x => x.length));
  $('#bars').innerHTML = B.map(([a, b], i) => `<div class="b"><span>${b > 1e8 ? '> 25 km' : a + '–' + b + ' km'}</span><span class="t"><i style="width:${cnt[i].length / mx * 100}%;${b > 15 ? 'background:var(--gold)' : ''}"></i></span><span>${cnt[i].length} · ${cnt[i].reduce((s, o) => s + (+o.pax || 0), 0)} pax</span></div>`).join('') + `<p class="note">Pembeli dengan lokasi: <b>${dem.length}</b> daripada ${live.length} · dalam 15 km: <b>${dem.filter(o => o._km <= 15).length}</b> · ambil sendiri: <b>${live.filter(o => o.method === 'pickup').length}</b></p>`;
  const slots = [...new Set(live.map(o => o.slot))];
  $('#prep').innerHTML = slots.length ? `<div class="scroll"><table class="list"><thead><tr><th>Slot</th><th>Set</th><th>Ala carte</th><th>Peha</th><th>Dada</th><th>Original</th><th>Crispy</th><th>Teh</th><th>Pax</th></tr></thead><tbody>${slots.map(s => { const x = live.filter(o => o.slot === s), f = k => x.reduce((a, o) => a + (+o[k] || 0), 0); return `<tr><td>${esc(s)}</td><td class="n">${f('set')}</td><td class="n">${f('ala')}</td><td class="n"><b>${f('peha')}</b></td><td class="n"><b>${f('dada')}</b></td><td class="n"><b>${x.reduce((a, o) => a + (o.ori != null || o.cri != null ? +o.ori || 0 : +o.pax || 0), 0)}</b></td><td class="n"><b>${f('cri')}</b></td><td class="n">${f('set') + f('teh')}</td><td class="n"><b>${f('pax')}</b></td></tr>`; }).join('')}</tbody></table></div>` : '<p class="note">Tiada pesanan untuk tarikh ini.</p>';
  $('#route').innerHTML = slots.map(s => { let left = del.filter(o => o.slot === s && o.status !== 'selesai'), cur = { lat: S.lat, lng: S.lng }, seq = [];
    while (left.length) { left.sort((a, b) => hav(cur.lat, cur.lng, a.lat, a.lng) - hav(cur.lat, cur.lng, b.lat, b.lng)); cur = left.shift(); seq.push(cur); }
    if (!seq.length) return ''; const url = 'https://www.google.com/maps/dir/' + [`${S.lat},${S.lng}`, ...seq.slice(0, 9).map(o => `${+o.lat},${+o.lng}`)].join('/');
    return `<div style="margin-top:8px"><b>${esc(s)}</b><ol class="route">${seq.map(o => `<li>${esc(o.name)} <span class="note">${esc(o.km)} km · ${o.pax} pax</span></li>`).join('')}</ol><a class="btn alt" href="${esc(url)}" target="_blank" rel="noopener">Buka laluan di Google Maps${seq.length > 9 ? ' (9 pertama)' : ''}</a></div>`; }).join('') || '<p class="note">Tiada penghantaran tertunggak.</p>';
  $('#tbl tbody').innerHTML = [...L].sort((a, b) => (a.km ?? -1) - (b.km ?? -1)).map(o => `<tr data-id="${esc(o.id)}" class="${o.id === selId ? 'sel' : ''}"><td><b>${esc(o.id)}</b><div class="note">${o.src === 'wa' ? 'WhatsApp' : 'Web'}</div></td>
  <td><span class="name">${esc(o.name)}</span><div class="note">${esc(o.phone)}</div><details><summary class="note">Butiran & jejak</summary>${o.addr ? `<p>${esc(o.addr)}</p>` : ''}${o.bLat != null ? `<p class="note"><a href="https://www.google.com/maps?q=${+o.bLat},${+o.bLng}" target="_blank" rel="noopener">Lokasi pembeli semasa menempah</a> · ${esc(o.bKm)} km dari gerai</p>` : '<p class="note">Lokasi pembeli: tiada</p>'}${o.note ? `<p><i>${esc(o.note)}</i></p>` : ''}<div class="note">${(o.log || []).map(l => esc((ST[l.s] || [l.s])[0] + ' · ' + new Date(l.t).toLocaleString('ms-MY', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' }))).join('<br>')}</div></details></td>
  <td>${o.set ? o.set + ' set<br>' : ''}${o.ala ? o.ala + ' ala carte<br>' : ''}${o.teh ? o.teh + ' teh<br>' : ''}${(o.peha || o.dada) ? `<span class="pill">P ${+o.peha || 0} · D ${+o.dada || 0}</span>` : ''}${(o.ori || o.cri) ? ` <span class="pill">Ori ${+o.ori || 0} · Cri ${+o.cri || 0}</span>` : ''}</td><td>${esc(o.slot)}</td>
  <td class="n">${o.method === 'pickup' ? 'Ambil · ' + esc(o.pickup || 'Gerai') : esc((o.km ?? '?') + ' km')}${o.type === 'live' ? '<div class="pill out">Live</div>' : ''}</td><td class="n"><b>${rm(o.total)}</b></td>
  <td><button type="button" class="btn alt" data-paid="${esc(o.id)}" style="min-height:36px;padding:4px 10px">${o.paid ? '✓ Dibayar' : o.pay === 'QR' ? 'QR · belum sah' : 'Tunai · belum bayar'}</button>${o.payRef ? `<div class="note">Ruj: ${esc(o.payRef)}</div>` : ''}${o.receipt ? `<button type="button" class="btn alt" data-rc="${esc(o.id)}" style="min-height:32px;padding:2px 10px;margin-top:4px">Lihat resit</button>` : ''}</td>
  <td><select data-st="${esc(o.id)}" style="min-width:9em" aria-label="Status ${esc(o.id)}">${Object.entries(ST).map(([k, [n]]) => `<option value="${k}" ${k === o.status ? 'selected' : ''}>${n}</option>`).join('')}</select></td>
  <td style="white-space:nowrap">${o.lat != null ? `<a class="btn alt" style="min-height:36px;padding:4px 10px" target="_blank" rel="noopener" href="https://www.google.com/maps/dir/?api=1&destination=${+o.lat},${+o.lng}">Peta</a> ` : ''}<a class="btn wa" style="min-height:36px;padding:4px 10px" target="_blank" rel="noopener" href="https://wa.me/${waNum(o.phone)}">WA</a> <button type="button" class="btn alt del" data-del="${esc(o.id)}" style="min-height:36px;padding:4px 10px" aria-label="Padam pesanan ${esc(o.id)}">Padam</button></td></tr>`).join('');
  $('#emptyNote').textContent = L.length ? '' : 'Tiada pesanan untuk tarikh dan tapisan ini.';
}
async function patch(o, ch) {
  const now = new Date().toISOString(), log = [...(o.log || [])];
  if (ch.status && ch.status !== o.status) log.push({ s: ch.status, t: now });
  if ('paid' in ch) log.push({ s: ch.paid ? 'Bayaran disahkan' : 'Bayaran dibatalkan', t: now });
  try { await store.updateOrder(o.id, { ...ch, log }); } catch (e) { toast('Gagal simpan: ' + e.message); drawAdmin(); }
}
function setForm() {
  $('#sOpen').value = S.open ? '1' : '0'; $('#sGeo').value = S.requireGeo === false ? '0' : '1'; $('#sDel').value = S.delivery ? '1' : '0'; $('#sCut').value = S.cutoff; $('#sWa').value = S.wa || ''; $('#sMax').value = S.maxPerDay; $('#sAla').value = S.priceAla; $('#sSet').value = S.priceSet; $('#sLat').value = S.lat; $('#sLng').value = S.lng;
  $('#sSlots').value = (S.slots || []).join('\n'); $('#sBands').value = bandsSorted().map(b => `${b.max} = ${b.fee}`).join('\n'); $('#sClosed').value = S.closed || '';
  $('#sQrPrev').innerHTML = `<img src="${esc(qrSrc())}" alt="QR semasa" style="width:100%;border-radius:8px">`; $('#sPick').value = (S.pickups || DEF.pickups).join('\n'); $('#sBank').value = S.bank || '';
}
async function saveSet() {
  const bands = $('#sBands').value.split('\n').map(l => l.match(/([\d.]+)\s*=\s*([\d.]+)/)).filter(Boolean).map(m => ({ max: +m[1], fee: +m[2] })).filter(b => b.max > 0);
  const lat = parseFloat($('#sLat').value), lng = parseFloat($('#sLng').value);
  if (!(lat > 0.5 && lat < 7.5 && lng > 99 && lng < 120)) return toast('Koordinat gerai tidak sah.');
  const ala = +$('#sAla').value || DEF.priceAla, set = +$('#sSet').value || DEF.priceSet;
  const n = { ...S, open: $('#sOpen').value === '1', requireGeo: $('#sGeo').value === '1', delivery: $('#sDel').value === '1', cutoff: $('#sCut').value || '21:00', wa: $('#sWa').value.trim(), maxPerDay: +$('#sMax').value || 150, priceAla: ala, priceSet: set, priceTeh: Math.max(0, set - ala),
    lat, lng, slots: (s => s.length ? s : DEF.slots)($('#sSlots').value.split('\n').map(s => s.trim()).filter(Boolean)), bands: bands.length ? bands : DEF.bands, closed: $('#sClosed').value.trim(),
    pickups: (p => p.length ? p : DEF.pickups)($('#sPick').value.split('\n').map(x => x.trim()).filter(Boolean)), bank: $('#sBank').value.trim() };
  const qf = $('#sQr').files && $('#sQr').files[0];
  if (qf) { try { n.qrData = await compressImage(qf, 1000, 0.85); } catch (e) { return toast(e.message); } }
  try { await store.saveSettings(n); $('#sQr').value = ''; toast('Tetapan disimpan'); } catch (e) { toast('Gagal simpan tetapan: ' + e.message); }
}
async function importWA() {
  const t = $('#imp').value, ms = [...t.matchAll(/KOD:([A-Za-z0-9+/=]+)/g)];
  if (!ms.length) return toast('Tiada baris KOD dijumpai');
  let n = 0, first = null;
  for (const m of ms) { try {
    const o = JSON.parse(decodeURIComponent(escape(atob(m[1])))); if (!o.id || all.some(x => x.id === o.id)) continue;
    const now = new Date().toISOString();
    const clean = { id: String(o.id).replace(/[^A-Za-z0-9-]/g, '').slice(0, 24), uid: me.uid, email: '', date: String(o.date).slice(0, 10), slot: String(o.slot || ''), method: o.method === 'pickup' ? 'pickup' : 'delivery', set: +o.set || 0, ala: +o.ala || 0, teh: +o.teh || 0, peha: +o.peha || 0, dada: +o.dada || 0, ori: +o.ori || 0, cri: +o.cri || 0, pax: +o.pax || 0, food: +o.food || 0, fee: +o.fee || 0, total: +o.total || 0,
      name: String(o.name || '').slice(0, 80), phone: String(o.phone || '').slice(0, 20), addr: String(o.addr || '').slice(0, 300), area: '', lat: o.lat == null ? null : +o.lat, lng: o.lng == null ? null : +o.lng, km: o.lat == null ? null : +hav(S.lat, S.lng, +o.lat, +o.lng).toFixed(2),
      bLat: o.bLat == null ? null : +o.bLat, bLng: o.bLng == null ? null : +o.bLng, bAcc: o.bAcc == null ? null : +o.bAcc, bKm: o.bLat == null ? null : +hav(S.lat, S.lng, +o.bLat, +o.bLng).toFixed(2),
      type: o.type === 'live' ? 'live' : 'pre', pickup: String(o.pickup || ''), pay: o.pay === 'QR' ? 'QR' : 'COD', payRef: String(o.payRef || '').slice(0, 40), receipt: false, paid: false, note: String(o.note || '').slice(0, 200), status: 'baru', src: 'wa', createdAt: String(o.createdAt || now), log: [{ s: 'baru', t: now }] };
    if (!clean.id || !/^\d{4}-\d{2}-\d{2}$/.test(clean.date)) continue;
    await store.createOrder(clean); n++; first = first || clean;
  } catch (e) { console.warn(e); } }
  if (!n) return toast('Tiada pesanan baharu (mungkin sudah diimport)');
  $('#imp').value = ''; toast(n + ' pesanan diimport'); $('#aDate').value = first.date; drawAdmin();
}
function csvText() { const H = ['id', 'date', 'slot', 'type', 'method', 'pickup', 'name', 'phone', 'addr', 'lat', 'lng', 'km', 'set', 'ala', 'teh', 'peha', 'dada', 'ori', 'cri', 'pax', 'food', 'fee', 'total', 'pay', 'payRef', 'paid', 'status', 'bLat', 'bLng', 'bKm', 'note']; return '﻿' + [H.join(',')].concat(view().map(o => H.map(h => '"' + String(o[h] ?? '').replace(/"/g, '""') + '"').join(','))).join('\r\n'); }
function csvCopy() { navigator.clipboard.writeText(csvText().slice(1)).then(() => toast('CSV disalin, tampal ke Excel')).catch(() => toast('Tidak dapat salin')); }
function csvDownload() { const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([csvText()], { type: 'text/csv;charset=utf-8' })); a.download = `nekman-${$('#aDate').value || 'pesanan'}.csv`; document.body.appendChild(a); a.click(); setTimeout(() => { URL.revokeObjectURL(a.href); a.remove(); }, 500); }

/* ---------------- pesanan akan datang & amaran pesanan baharu ---------------- */
let knownIds = new Set(), userPickedDate = false, newCount = 0;
function beep() { try { const C = window.AudioContext || window.webkitAudioContext; if (!C) return; const ac = beep.ac || (beep.ac = new C()); [0, .18, .36].forEach((t, i) => { const o = ac.createOscillator(), g = ac.createGain(); o.frequency.value = i === 2 ? 1175 : 880; g.gain.setValueAtTime(.0001, ac.currentTime + t); g.gain.exponentialRampToValueAtTime(.3, ac.currentTime + t + .02); g.gain.exponentialRampToValueAtTime(.0001, ac.currentTime + t + .16); o.connect(g).connect(ac.destination); o.start(ac.currentTime + t); o.stop(ac.currentTime + t + .17); }); } catch (e) {} }
function onOrdersArrived(list, first) {
  const fresh = list.filter(o => !knownIds.has(o.id));
  list.forEach(o => knownIds.add(o.id));
  if (first) {
    // tarikh lalai: tarikh terdekat (hari ini ke hadapan) yang ada pesanan
    if (!userPickedDate) { const up = [...new Set(list.filter(o => o.date >= today() && o.status !== 'batal').map(o => o.date))].sort(); if (up.length) $('#aDate').value = up[0]; }
  } else if (fresh.length) {
    newCount += fresh.length; const o = fresh[fresh.length - 1];
    toast(`Pesanan baharu: ${o.name} · ${dLabel(o.date)} · ${o.pax} ayam`);
    beep(); try { navigator.vibrate && navigator.vibrate([200, 100, 200]); } catch (e) {}
    document.title = `(${newCount}) Pesanan baharu · Nekman`;
    $('#newBadge').innerHTML = `<span class="pill out blinkPill">${newCount} pesanan baharu</span>`;
  }
  drawDateChips();
}
function clearNew() { newCount = 0; document.title = 'Ayam Gepuk Nekman · Pre-Order'; $('#newBadge').innerHTML = ''; }
function drawDateChips() {
  const el = $('#dateChips'); if (!el) return;
  const cnt = {}; for (const o of all) if (o.date >= today() && o.status !== 'batal') { cnt[o.date] = cnt[o.date] || { n: 0, pax: 0 }; cnt[o.date].n++; cnt[o.date].pax += +o.pax || 0; }
  const days = Object.keys(cnt).sort(), cur = $('#aDate').value;
  el.innerHTML = days.length ? days.map(d => `<button type="button" class="dchip ${d === cur ? 'on' : ''}" data-date="${d}"><b>${esc(d === today() ? 'Hari ini' : dLabel(d))}</b><span>${cnt[d].n} pesanan · ${cnt[d].pax} ayam</span></button>`).join('') : '<p class="note">Tiada pesanan akan datang lagi.</p>';
}

/* ---------------- padam pesanan ---------------- */
let pendingDel = [];
function askDelete(list) {
  pendingDel = list; if (!list.length) return toast('Tiada pesanan untuk dipadam');
  const rows = list.slice(0, 6).map(o => `<li>${esc(o.id)} · ${esc(o.name)} · ${rm(o.total)}</li>`).join('') + (list.length > 6 ? `<li>dan ${list.length - 6} lagi</li>` : '');
  modal(`<h3>Padam ${list.length} pesanan?</h3><ul class="ios-steps">${rows}</ul><p class="note" style="margin-top:8px">Pesanan dan resitnya akan dipadam terus dan tidak boleh dikembalikan. Untuk pesanan sebenar yang dibatalkan, lebih baik tukar status kepada Batal supaya rekod kekal.</p><div class="cbtn"><button type="button" class="btn" id="delYes" style="background:var(--red)">Ya, padam</button><button type="button" class="btn alt" id="delNo">Tidak</button></div>`);
}
async function doDelete() {
  const list = pendingDel; pendingDel = []; $('#modal').classList.add('hide');
  let ok = 0; for (const o of list) { try { await store.deleteOrder(o.id); ok++; } catch (e) { toast('Gagal padam ' + o.id + ': ' + e.message); } }
  if (ok) { if (selId && list.some(o => o.id === selId)) selId = null; toast(ok + ' pesanan dipadam'); }
}

/* ---------------- jualan live ---------------- */
const todayOrders = () => all.filter(o => o.date === today() && o.status !== 'batal');
const reservedToday = () => todayOrders().reduce((a, o) => a + (+o.pax || 0), 0);
// pesanan lama tanpa pilihan bahagian dikira sebagai peha
const resPartsToday = () => todayOrders().reduce((a, o) => { const pe = o.peha != null || o.dada != null ? +o.peha || 0 : +o.pax || 0; a.peha += pe; a.dada += +o.dada || 0; return a; }, { peha: 0, dada: 0 });
function liveState() {
  const set = LV.date === today(), byPart = set && (LV.stockPeha != null || LV.stockDada != null);
  const sp = byPart ? +LV.stockPeha || 0 : 0, sd = byPart ? +LV.stockDada || 0 : 0;
  const lp = byPart ? Math.max(0, sp - (+LV.walkinPeha || 0) - (+LV.resPeha || 0)) : 0, ld = byPart ? Math.max(0, sd - (+LV.walkinDada || 0) - (+LV.resDada || 0)) : 0;
  const stock = !set ? 0 : byPart ? sp + sd : +LV.stock || 0;
  const sold = !set ? 0 : (+LV.walkin || 0) + (+LV.reserved || 0);
  const left = !set ? 0 : byPart ? lp + ld : Math.max(0, stock - sold), open = set && LV.open !== false && !!S.open;
  return { set, byPart, stock, sold: Math.min(sold, stock), left, open, ok: open && left > 0, sp, sd, lp, ld, walkin: +LV.walkin || 0, reserved: +LV.reserved || 0, teh: Math.max(0, (+LV.tehStock || 0) - (+LV.walkinTeh || 0)) };
}
function partChip(label, left, stock, v) {
  const cls = !v.set || !v.open ? 'off' : left <= 0 ? 'out' : left <= Math.max(3, stock * .2) ? 'low' : '';
  return `<span class="partChip ${cls}">${label} <b>${left <= 0 && v.set ? 'HABIS' : left}</b></span>`;
}
function drawLive() {
  drawPapan();
  const v = liveState(), el = $('#live'), low = v.ok && v.left <= Math.max(5, v.stock * .15);
  el.className = 'live ' + (!v.set || !v.open ? 'off' : v.left <= 0 ? 'out' : low ? 'low' : 'on');
  $('#liveTitle').innerHTML = `<span class="liveTag">${!v.set || !v.open ? 'TUTUP' : v.left <= 0 ? 'HABIS' : 'LIVE'}</span> ` + esc(!v.set ? 'Jualan hari ini belum dibuka' : !v.open ? 'Jualan di gerai: TUTUP' : v.left <= 0 ? 'Jualan hari ini: HABIS' : low ? 'Jualan dibuka · hampir habis' : 'Jualan di gerai: DIBUKA');
  $('#liveSub').textContent = v.set ? `${v.sold} dijual daripada ${v.stock}${LV.updatedAt ? ' · kemas kini ' + new Date(LV.updatedAt).toLocaleTimeString('ms-MY', { hour: '2-digit', minute: '2-digit' }) : ''}${LV.tehStock ? ` · teh tinggal ${v.teh}` : ''}` : 'Kedai akan kemas kini stok apabila mula berniaga. Pre-order untuk esok tetap dibuka.';
  $('#partChips').innerHTML = v.set && v.byPart ? partChip('Peha atas + bawah', v.lp, v.sp, v) + partChip('Dada + sayap', v.ld, v.sd, v) : '';
  $('#liveBar').style.width = (v.stock ? v.left / v.stock * 100 : 0) + '%'; $('#liveBar').style.background = v.left <= 0 ? 'var(--red)' : low ? 'var(--gold)' : 'var(--ok)';
  $('#liveBig').innerHTML = `${v.set ? v.left : '—'}<small>baki ayam hari ini</small>`;
  const lb = $('#liveBtn'); lb.disabled = !v.ok; lb.style.opacity = v.ok ? 1 : .5;
  if (!v.ok && otype === 'live') { otype = 'pre'; $$('#otype button').forEach(x => x.setAttribute('aria-pressed', x.dataset.v === 'pre')); fillDates(); drawSummary(); }
  $('#otypeNote').textContent = otype === 'live' ? (v.byPart ? `Tempahan untuk hari ini. Baki di gerai: peha ${v.lp}, dada ${v.ld}.` : `Tempahan untuk hari ini, ditolak terus daripada baki ${v.left} ayam di gerai.`) : v.ok ? 'Pre-order untuk esok atau hari seterusnya. Mahu makan hari ini? Pilih sesi live.' : 'Pre-order dibuka sehari awal. Sesi live dibuka apabila kedai mula berniaga dan masih ada baki.';
  if (me && me.isAdmin) {
    $('#lKpi').innerHTML = [['Jumlah baki ayam', v.set ? v.left : '—'], ['Jualan kaunter', v.walkin], ['Tempahan hari ini', v.reserved], ['Teh tinggal', v.set ? v.teh : '—']].map(([a, b]) => `<div class="kpi"><span>${a}</span><b>${esc(b)}</b></div>`).join('');
    const setLeft = (id, val, stock) => { const e = $(id); e.textContent = v.set ? (val <= 0 ? 'HABIS' : val) : '—'; e.className = 'cleft' + (v.set && val <= 0 ? ' out' : v.set && val <= Math.max(3, stock * .2) ? ' low' : ''); };
    setLeft('#cLeftPeha', v.byPart ? v.lp : v.left, v.byPart ? v.sp : v.stock); setLeft('#cLeftDada', v.byPart ? v.ld : 0, v.sd); setLeft('#cLeftTeh', v.teh, +LV.tehStock || 0);
    $('#lToggle').textContent = v.set && LV.open !== false ? 'Tutup jualan' : 'Buka semula jualan'; $('#lToggle').disabled = !v.set;
    if (document.activeElement !== $('#lPeha')) $('#lPeha').value = v.set ? (v.byPart ? v.sp : (+LV.stock || 0)) : '';
    if (document.activeElement !== $('#lDada')) $('#lDada').value = v.set ? (v.byPart ? v.sd : 0) : '';
    if (document.activeElement !== $('#lTeh')) $('#lTeh').value = v.set ? (+LV.tehStock || 0) : '';
  }
}
/* ---------------- paparan papan live (TikTok LIVE / TV) ---------------- */
let papanQRDone = '';
function drawPapan() {
  if (!document.body.classList.contains('papan-mode')) return;
  const v = liveState(), low = v.ok && v.left <= Math.max(5, v.stock * .15);
  $('#v-papan').className = 'papan ' + (!v.set || !v.open ? 'off' : v.left <= 0 ? 'out' : low ? 'low' : 'on');
  $('#pStatus').textContent = !v.set ? 'JUALAN BELUM DIBUKA' : !v.open ? 'JUALAN DITUTUP' : v.left <= 0 ? 'HABIS DIJUAL' : low ? 'LIVE · HAMPIR HABIS' : 'LIVE · JUALAN DIBUKA';
  const card = (id, valId, left, stock) => { const c = $(id), out = v.set && left <= 0; c.className = 'pCard' + (out ? ' out' : v.set && v.open && left <= Math.max(3, stock * .2) ? ' low' : ''); $(valId).textContent = !v.set ? '—' : out ? 'HABIS' : left; };
  if (v.byPart || !v.set) { card('#pPehaCard', '#pvPeha', v.lp, v.sp); card('#pDadaCard', '#pvDada', v.ld, v.sd); $('#pDadaCard').style.display = ''; }
  else { card('#pPehaCard', '#pvPeha', v.left, v.stock); $('#pPehaCard .pLbl').textContent = 'Ayam gepuk'; $('#pDadaCard').style.display = 'none'; }
  $('#pTeh').textContent = v.set && LV.tehStock ? v.teh : '—'; $('#pAla').textContent = S.priceAla; $('#pSet').textContent = S.priceSet;
  $('#pTime').textContent = LV.updatedAt ? 'Kemas kini ' + new Date(LV.updatedAt).toLocaleTimeString('ms-MY', { hour: '2-digit', minute: '2-digit' }) : '';
  const url = appUrl(); $('#pUrl').textContent = url.replace(/^https?:\/\//, '').replace(/\/$/, '');
  if (papanQRDone !== url) { const cv = $('#pQR'), g = cv.getContext('2d'); g.clearRect(0, 0, cv.width, cv.height); drawQR(g, url, 0, 0, cv.width); papanQRDone = url; }
}
function setPapan(on) {
  document.body.classList.toggle('papan-mode', on); $('#v-papan').classList.toggle('hide', !on);
  if (on) { document.title = 'Papan LIVE · Ayam Gepuk Nekman'; drawPapan(); } else document.title = 'Ayam Gepuk Nekman · Pre-Order';
}

let lq = Promise.resolve();
const liveUpd = fn => { lq = lq.then(() => { const ch = fn(); if (ch) return store.updateLive(ch); }).catch(e => toast('Gagal kemas kini: ' + e.message)); };
function syncReserved() {
  if (!(me && me.isAdmin) || LV.date !== today() || !adminLoaded) return;
  const r = reservedToday(), rp = resPartsToday();
  if (r !== (+LV.reserved || 0) || rp.peha !== (+LV.resPeha || 0) || rp.dada !== (+LV.resDada || 0))
    liveUpd(() => { const r2 = reservedToday(), p2 = resPartsToday(); return (r2 !== (+LV.reserved || 0) || p2.peha !== (+LV.resPeha || 0) || p2.dada !== (+LV.resDada || 0)) ? { reserved: r2, resPeha: p2.peha, resDada: p2.dada } : null; });
}
async function startDay() {
  const sp = +$('#lPeha').value || 0, sd = +$('#lDada').value || 0; if (!sp && !sd) return toast('Masukkan stok peha dan/atau dada dahulu');
  const rp = resPartsToday();
  try { await store.setLive({ date: today(), open: true, stockPeha: sp, stockDada: sd, stock: sp + sd, tehStock: +$('#lTeh').value || 0, walkinPeha: 0, walkinDada: 0, walkin: 0, walkinTeh: 0, reserved: reservedToday(), resPeha: rp.peha, resDada: rp.dada }); toast('Jualan hari ini dibuka'); } catch (e) { toast('Gagal buka jualan: ' + e.message); }
}

/* ---------------- jualan harian ---------------- */
let lastDailyKey = '';
function saveDailyFromLive() {
  if (!(me && me.isAdmin) || !LV.date) return;
  const o = { walkin: +LV.walkin || 0, walkinPeha: +LV.walkinPeha || 0, walkinDada: +LV.walkinDada || 0, walkinTeh: +LV.walkinTeh || 0, stock: +LV.stock || 0, tehStock: +LV.tehStock || 0, priceAla: S.priceAla, priceTeh: S.priceTeh };
  const k = LV.date + JSON.stringify(o); if (k === lastDailyKey) return; lastDailyKey = k;
  store.saveDaily(LV.date, o);
}
const charts = {};
const C = { red: '#c8321e', gold: '#e3a019', ink: '#2a1a12', green: '#2f8f4e', blue: '#2563a8', mute: '#bba48f' };
function rangeDays() { const a = $('#rFrom').value, b = $('#rTo').value; if (!a || !b || a > b) return []; const out = []; const d = new Date(a + 'T00:00'), e = new Date(b + 'T00:00'); let g = 0; while (d <= e && g++ < 400) { out.push(ymd(d)); d.setDate(d.getDate() + 1); } return out; }
function setRange(n) { const t = new Date(); $('#rTo').value = ymd(t); const f = new Date(); f.setDate(f.getDate() - (n - 1)); $('#rFrom').value = ymd(f); $$('#rQuick button').forEach(x => x.setAttribute('aria-pressed', +x.dataset.d === n)); }
function salesData() {
  const days = rangeDays(), set = new Set(days);
  const ord = all.filter(o => set.has(o.date) && o.status !== 'batal');
  const rows = days.map(d => {
    const x = ord.filter(o => o.date === d), dl = daily[d] || (LV.date === d ? { walkin: +LV.walkin || 0, walkinTeh: +LV.walkinTeh || 0, stock: +LV.stock || 0 } : {});
    const pa = dl.priceAla ?? S.priceAla, pt = dl.priceTeh ?? S.priceTeh;
    const sum = (arr, k) => arr.reduce((a, o) => a + (+o[k] || 0), 0);
    const pre = x.filter(o => o.type !== 'live'), live = x.filter(o => o.type === 'live');
    const wk = +dl.walkin || 0, wt = +dl.walkinTeh || 0, wRM = wk * pa + wt * pt;
    return { d, orders: x.length, paxOnline: sum(x, 'pax'), paxPre: sum(pre, 'pax'), paxLive: sum(live, 'pax'), walkin: wk, walkTeh: wt, teh: sum(x, 'set') + sum(x, 'teh') + wt,
      rmPre: sum(pre, 'total'), rmLive: sum(live, 'total'), rmWalk: wRM, fee: sum(x, 'fee'), stock: +dl.stock || 0,
      rmQR: sum(x.filter(o => o.pay === 'QR'), 'total'), rmCash: sum(x.filter(o => o.pay !== 'QR'), 'total') + wRM,
      unpaid: sum(x.filter(o => !o.paid), 'total') };
  });
  const slots = {}; for (const o of ord) slots[o.slot || '—'] = (slots[o.slot || '—'] || 0) + (+o.pax || 0);
  return { days, rows, slots };
}
const shortDay = d => { const t = new Date(d + 'T00:00'); return t.toLocaleDateString('ms-MY', { day: 'numeric', month: 'short' }); };
function mkChart(id, cfg) {
  const el = $('#' + id); if (!el) return;
  if (typeof window.Chart === 'undefined') { el.parentElement.innerHTML = '<div class="chartMsg">Carta tidak dapat dimuat. Semak sambungan internet dan muat semula.</div>'; return; }
  if (charts[id]) { charts[id].destroy(); delete charts[id]; }
  try { charts[id] = new Chart(el, cfg); } catch (e) { console.warn('chart', id, e); }
}
function drawSales() {
  if (!(me && me.isAdmin) || $('#v-sales').classList.contains('hide')) return;
  const { days, rows, slots } = salesData();
  if (!days.length) { $('#rNote').textContent = 'Pilih julat tarikh yang sah.'; return; }
  const T = k => rows.reduce((a, r) => a + r[k], 0);
  const rm_ = T('rmPre') + T('rmLive') + T('rmWalk'), ayam = T('paxOnline') + T('walkin');
  const active = rows.filter(r => r.paxOnline + r.walkin > 0), best = rows.reduce((b, r) => (r.rmPre + r.rmLive + r.rmWalk) > (b ? b.rmPre + b.rmLive + b.rmWalk : -1) ? r : b, null);
  $('#rNote').textContent = `${days.length} hari (${shortDay(days[0])} – ${shortDay(days[days.length - 1])}) · ${active.length} hari ada jualan`;
  $('#rKpi').innerHTML = [['Jumlah jualan', rm(rm_)], ['Ayam terjual', ayam], ['Purata sehari', rm(active.length ? rm_ / active.length : 0)], ['Pesanan online', T('orders')], ['Walk-in kaunter', T('walkin')], ['Teh terjual', T('teh')], ['Belum bayar', rm(T('unpaid'))], ['Hari terbaik', best && (best.rmPre + best.rmLive + best.rmWalk) > 0 ? shortDay(best.d) : '—']].map(([a, b]) => `<div class="kpi"><span>${a}</span><b>${esc(b)}</b></div>`).join('');
  const labels = days.map(shortDay), grid = { color: 'rgba(122,100,85,.15)' }, tick = { color: '#7a6455' };
  const base = (extra = {}) => ({ responsive: true, maintainAspectRatio: false, animation: { duration: 300 }, plugins: { legend: { labels: { color: '#7a6455', boxWidth: 12 } }, tooltip: { mode: 'index', intersect: false } }, ...extra });
  mkChart('cDaily', { type: 'bar', data: { labels, datasets: [
    { label: 'Pre-order', data: rows.map(r => r.rmPre), backgroundColor: C.red, stack: 's' },
    { label: 'Sesi live', data: rows.map(r => r.rmLive), backgroundColor: C.gold, stack: 's' },
    { label: 'Walk-in', data: rows.map(r => r.rmWalk), backgroundColor: C.ink, stack: 's' }] },
    options: base({ scales: { x: { stacked: true, grid: { display: false }, ticks: tick }, y: { stacked: true, beginAtZero: true, grid, ticks: { ...tick, callback: v => 'RM' + v } } },
      plugins: { legend: { labels: { color: '#7a6455', boxWidth: 12 } }, tooltip: { mode: 'index', intersect: false, callbacks: { label: c => `${c.dataset.label}: ${rm(c.raw)}`, footer: it => 'Jumlah: ' + rm(it.reduce((a, c) => a + c.raw, 0)) } } } }) });
  mkChart('cPax', { type: 'line', data: { labels, datasets: [
    { label: 'Ayam terjual', data: rows.map(r => r.paxOnline + r.walkin), borderColor: C.red, backgroundColor: 'rgba(200,50,30,.12)', fill: true, tension: .3, pointRadius: 3 },
    { label: 'Stok dimasak', data: rows.map(r => r.stock || null), borderColor: C.green, borderDash: [6, 4], pointRadius: 2, spanGaps: true }] },
    options: base({ scales: { x: { grid: { display: false }, ticks: tick }, y: { beginAtZero: true, grid, ticks: { ...tick, precision: 0 } } } }) });
  const sk = Object.keys(slots);
  mkChart('cSlot', { type: 'bar', data: { labels: sk.length ? sk : ['Tiada data'], datasets: [{ label: 'Ayam', data: sk.length ? sk.map(k => slots[k]) : [0], backgroundColor: C.gold, borderRadius: 6 }] },
    options: base({ indexAxis: 'y', plugins: { legend: { display: false } }, scales: { x: { beginAtZero: true, grid, ticks: { ...tick, precision: 0 } }, y: { grid: { display: false }, ticks: tick } } }) });
  const ty = [T('paxPre'), T('paxLive'), T('walkin')];
  mkChart('cType', { type: 'doughnut', data: { labels: ['Pre-order', 'Sesi live', 'Walk-in'], datasets: [{ data: ty, backgroundColor: [C.red, C.gold, C.ink], borderWidth: 2, borderColor: '#fff' }] },
    options: base({ cutout: '58%', plugins: { legend: { position: 'bottom', labels: { color: '#7a6455', boxWidth: 12 } }, tooltip: { callbacks: { label: c => `${c.label}: ${c.raw} ayam (${ayam ? Math.round(c.raw / ayam * 100) : 0}%)` } } } }) });
  const pq = T('rmQR'), pc = T('rmCash');
  mkChart('cPayChart', { type: 'doughnut', data: { labels: ['Tunai', 'QR DuitNow'], datasets: [{ data: [pc, pq], backgroundColor: [C.green, C.blue], borderWidth: 2, borderColor: '#fff' }] },
    options: base({ cutout: '58%', plugins: { legend: { position: 'bottom', labels: { color: '#7a6455', boxWidth: 12 } }, tooltip: { callbacks: { label: c => `${c.label}: ${rm(c.raw)} (${pc + pq ? Math.round(c.raw / (pc + pq) * 100) : 0}%)` } } } }) });
  $('#rTbl tbody').innerHTML = [...rows].reverse().map(r => `<tr><td>${esc(dLabel(r.d))}</td><td class="n">${r.orders}</td><td class="n">${r.paxOnline}</td><td class="n">${r.walkin}</td><td class="n"><b>${r.paxOnline + r.walkin}</b></td><td class="n">${r.teh}</td><td class="n"><b>${rm(r.rmPre + r.rmLive + r.rmWalk)}</b></td><td class="n">${rm(r.unpaid)}</td></tr>`).join('');
  $('#rTbl tfoot').innerHTML = `<tr><td>Jumlah</td><td class="n">${T('orders')}</td><td class="n">${T('paxOnline')}</td><td class="n">${T('walkin')}</td><td class="n">${ayam}</td><td class="n">${T('teh')}</td><td class="n">${rm(rm_)}</td><td class="n">${rm(T('unpaid'))}</td></tr>`;
}
function salesCsv() {
  const { rows } = salesData();
  const H = ['tarikh', 'pesanan', 'ayam_online', 'ayam_preorder', 'ayam_live', 'walkin', 'jumlah_ayam', 'teh', 'rm_preorder', 'rm_live', 'rm_walkin', 'rm_jumlah', 'caj_hantar', 'rm_tunai', 'rm_qr', 'belum_bayar', 'stok'];
  const t = '﻿' + [H.join(',')].concat(rows.map(r => [r.d, r.orders, r.paxOnline, r.paxPre, r.paxLive, r.walkin, r.paxOnline + r.walkin, r.teh, r.rmPre.toFixed(2), r.rmLive.toFixed(2), r.rmWalk.toFixed(2), (r.rmPre + r.rmLive + r.rmWalk).toFixed(2), r.fee.toFixed(2), r.rmCash.toFixed(2), r.rmQR.toFixed(2), r.unpaid.toFixed(2), r.stock].join(','))).join('\r\n');
  const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([t], { type: 'text/csv;charset=utf-8' })); a.download = `jualan-nekman-${$('#rFrom').value}-hingga-${$('#rTo').value}.csv`; document.body.appendChild(a); a.click(); setTimeout(() => { URL.revokeObjectURL(a.href); a.remove(); }, 500);
}

/* ---------------- cuti / buka kedai ---------------- */
const fmtTime = t => { const [h, m] = String(t || '21:00').split(':').map(Number); const h12 = ((h + 11) % 12) + 1; return `${h12}:${String(m || 0).padStart(2, '0')} ${h < 12 ? 'pagi' : h < 14 ? 'tengah hari' : h < 19 ? 'petang' : 'malam'}`; };
function drawClosed() {
  const closed = !S.open, b = $('#closedBanner');
  b.classList.toggle('hide', !closed);
  if (closed) { $('#cbTitle').textContent = 'Kedai sedang bercuti'; $('#cbSub').textContent = [S.closedMsg, S.reopen ? 'Pre-order dibuka semula pada ' + dLabel(S.reopen) + '.' : 'Tempahan ditutup buat sementara waktu.'].filter(Boolean).join(' '); }
  $('#submit').disabled = closed || submitting; if (closed) $('#formMsg').textContent = 'Tempahan ditutup sementara kerana kedai bercuti.'; else if ($('#formMsg').textContent.startsWith('Tempahan ditutup sementara')) $('#formMsg').textContent = '';
  const c = $('#holCard'); if (!c) return;
  c.className = 'card holiday ' + (closed ? 'closed' : 'open');
  $('#holTitle').textContent = closed ? 'Kedai sedang bercuti' : 'Kedai dibuka';
  $('#holSub').textContent = closed ? 'Tiada tempahan baharu boleh dibuat. Tekan Buka semula apabila sedia menerima pre-order.' : 'Pembeli boleh membuat pre-order seperti biasa. Tekan Tutup untuk cuti untuk menghentikan tempahan baharu.';
  $('#holBtn').textContent = closed ? 'Buka semula pre-order' : 'Tutup untuk cuti';
  $('#holBtn').classList.toggle('alt', false); $('#holBtn').style.background = closed ? 'var(--ok)' : 'var(--red)';
  if (document.activeElement !== $('#holMsg')) $('#holMsg').value = S.closedMsg || '';
  if (document.activeElement !== $('#holDate')) $('#holDate').value = S.reopen || '';
}
async function toggleHoliday() {
  const b = $('#holBtn'); b.disabled = true;
  const closing = !!S.open;
  const n = { ...S, open: !closing, closedMsg: $('#holMsg').value.trim().slice(0, 160), reopen: closing ? ($('#holDate').value || '') : '' };
  try { await store.saveSettings(n); toast(closing ? 'Kedai ditutup. Tempahan baharu dihentikan.' : 'Kedai dibuka semula. Pre-order kembali aktif.'); }
  catch (e) { toast('Gagal simpan: ' + e.message); }
  finally { b.disabled = false; }
}

/* ---------------- iklan WhatsApp Status ---------------- */
let adType = 'pre', adDirty = false;
const appUrl = () => location.origin + location.pathname.replace(/index\.html$/, '');
function adText(t) {
  const url = appUrl(), next = dLabel(ymd(minDate())), cut = fmtTime(S.cutoff), v = liveState();
  const price = `Nasi Ayam Gepuk Sambal Kacang Gajus: RM${S.priceAla}\nSet Ayam Gepuk + Teh Tarik Nekman: RM${S.priceSet}`;
  const take = `Ambil sendiri PERCUMA di ${S.stallName || 'Gerai MDK Alor Pongsu'}.` + (S.delivery ? ' Penghantaran sekitar Alor Pongsu juga tersedia.' : '');
  if (t === 'live') return `*AYAM GEPUK NEKMAN ADA SEKARANG*\n\nJualan di ${S.stallName || 'gerai'} sedang dibuka${v.set && v.ok ? `, tinggal ${v.left} ayam lagi` : ''}.${v.set && v.byPart ? `\nPeha atas + bawah: ${v.lp > 0 ? v.lp : 'HABIS'}\nDada + sayap: ${v.ld > 0 ? v.ld : 'HABIS'}` : ''}\n\n${price}\n\nDatang terus ke gerai, atau tempah sesi live dalam apps dan ambil tanpa beratur:\n${url}`;
  if (t === 'last') return `*PANGGILAN TERAKHIR: PRE-ORDER ${next.toUpperCase()}*\n\nTempahan Ayam Gepuk Nekman untuk ${next} ditutup jam ${cut} ini.\n\n${price}\n\n${take}\nBayar tunai semasa ambil atau QR DuitNow.\n\nTempah sekarang, tak perlu daftar akaun:\n${url}`;
  if (t === 'cuti') return `*NOTIS CUTI AYAM GEPUK NEKMAN*\n\n${S.closedMsg || $('#holMsg').value.trim() || 'Kedai bercuti buat sementara waktu.'}\n${(S.reopen || $('#holDate').value) ? 'Kami buka semula pada ' + dLabel(S.reopen || $('#holDate').value) + '.' : 'Tarikh buka semula akan dimaklumkan.'}\n\nPre-order boleh dibuat semula melalui apps apabila kedai dibuka:\n${url}\n\nTerima kasih atas sokongan anda.`;
  return `*PRE-ORDER AYAM GEPUK NEKMAN DIBUKA*\n\nTempah hari ini, makan ${next}.\n\n${price}\n\n${take}\nBayar tunai semasa ambil atau QR DuitNow.\nTempahan untuk esok ditutup jam ${cut}.\n\nTempah di sini, tak perlu daftar akaun:\n${url}`;
}
const imgCache = {};
const loadImg = src => imgCache[src] || (imgCache[src] = new Promise((res, rej) => { const i = new Image(); i.onload = () => res(i); i.onerror = rej; i.src = src; }));
function wrapLines(g, text, maxW) { const words = String(text).split(/\s+/), lines = []; let cur = ''; for (const w of words) { const t = cur ? cur + ' ' + w : w; if (g.measureText(t).width > maxW && cur) { lines.push(cur); cur = w; } else cur = t; } if (cur) lines.push(cur); return lines; }
function rrect(g, x, y, w, h, r) { g.beginPath(); g.moveTo(x + r, y); g.arcTo(x + w, y, x + w, y + h, r); g.arcTo(x + w, y + h, x, y + h, r); g.arcTo(x, y + h, x, y, r); g.arcTo(x, y, x + w, y, r); g.closePath(); }
function drawQR(g, text, x, y, size) {
  if (typeof window.qrcode !== 'function') { g.fillStyle = '#2a1a12'; g.font = '800 26px "Nunito Sans", sans-serif'; g.fillText('QR', x + size / 2 - 20, y + size / 2); return; }
  const q = window.qrcode(0, 'M'); q.addData(text); q.make(); const n = q.getModuleCount(), cell = size / (n + 2);
  g.fillStyle = '#fff'; g.fillRect(x, y, size, size); g.fillStyle = '#2a1a12';
  for (let r = 0; r < n; r++) for (let c = 0; c < n; c++) if (q.isDark(r, c)) g.fillRect(Math.floor(x + (c + 1) * cell), Math.floor(y + (r + 1) * cell), Math.ceil(cell), Math.ceil(cell));
}
let adDrawToken = 0;
async function drawAd() {
  const cv = $('#adCanvas'); if (!cv || !(me && me.isAdmin)) return;
  const token = ++adDrawToken, g = cv.getContext('2d'), W = 1080, H = 1920, t = adType, v = liveState();
  try { if (document.fonts && document.fonts.ready) await Promise.race([document.fonts.ready, new Promise(r => setTimeout(r, 1500))]); } catch (e) {}
  let logo = null, food = null; try { [logo, food] = await Promise.all([loadImg('assets/logo.svg'), loadImg('assets/ayam.jpg')]); } catch (e) {}
  if (token !== adDrawToken) return;
  const H1 = '800 {s}px "Baloo 2", "Nunito Sans", system-ui, sans-serif', B = '{w} {s}px "Nunito Sans", system-ui, sans-serif';
  const f = (tpl, sz, w = 800) => tpl.replace('{s}', sz).replace('{w}', w);
  g.fillStyle = t === 'cuti' ? '#2a1a12' : '#c8321e'; g.fillRect(0, 0, W, H);
  if (logo) { const lw = 500, lh = lw * logo.height / logo.width; g.drawImage(logo, (W - lw) / 2, 50, lw, lh); }
  const title = { pre: 'PRE-ORDER DIBUKA', live: 'ADA DI GERAI SEKARANG', last: 'PANGGILAN TERAKHIR', cuti: 'KEDAI BERCUTI' }[t];
  const sub = t === 'pre' ? 'Tempah hari ini, makan ' + dLabel(ymd(minDate())) : t === 'live' ? (v.set && v.ok ? `Tinggal ${v.left} ayam lagi hari ini` : 'Jualan di gerai sedang dibuka') : t === 'last' ? `Pre-order ditutup jam ${fmtTime(S.cutoff)} ini` : ((S.reopen || $('#holDate').value) ? 'Buka semula ' + dLabel(S.reopen || $('#holDate').value) : 'Tarikh buka semula akan dimaklumkan');
  g.textAlign = 'center'; g.fillStyle = '#ffffff'; g.font = f(H1, 96);
  let y = 440; for (const ln of wrapLines(g, title, 960)) { g.fillText(ln, W / 2, y); y += 96; }
  g.fillStyle = '#ffe3a3'; g.font = f(B, 44, 800); for (const ln of wrapLines(g, sub, 960)) { g.fillText(ln, W / 2, y + 6); y += 54; }
  const py = Math.max(y + 36, 640), ph = 1450 - py;
  g.save(); rrect(g, 70, py, 940, ph, 44); g.clip();
  if (food) { const r = Math.max(940 / food.width, ph / food.height), w = food.width * r, h = food.height * r; g.drawImage(food, 70 + (940 - w) / 2, py + (ph - h) / 2, w, h); } else { g.fillStyle = '#e3a019'; g.fillRect(70, py, 940, ph); }
  if (t === 'cuti') { g.fillStyle = 'rgba(42,26,18,.55)'; g.fillRect(70, py, 940, ph); g.fillStyle = '#fff'; g.font = f(B, 46, 800); let yy = py + ph / 2 - 30; for (const ln of wrapLines(g, S.closedMsg || $('#holMsg').value.trim() || 'Terima kasih atas sokongan anda', 820)) { g.fillText(ln, W / 2, yy); yy += 58; } }
  g.restore();
  if (t !== 'cuti') {
    const chips = [[`Nasi Ayam Gepuk RM${S.priceAla}`, '#ffffff', '#c8321e'], [`Set + Teh Nekman RM${S.priceSet}`, '#f6c21a', '#2a1a12']];
    g.font = f(H1, 46); let cy = 1480;
    for (const [txt, bg, fg] of chips) { const w = g.measureText(txt).width + 64; g.fillStyle = bg; rrect(g, (W - w) / 2, cy, w, 76, 38); g.fill(); g.fillStyle = fg; g.fillText(txt, W / 2, cy + 54); cy += 92; }
  }
  const by = 1680; g.fillStyle = '#ffffff'; rrect(g, 70, by, 940, 200, 32); g.fill();
  drawQR(g, appUrl(), 86, by + 16, 168);
  g.textAlign = 'left'; g.fillStyle = '#c8321e'; g.font = f(H1, 44); g.fillText(t === 'cuti' ? 'Simpan pautan apps' : 'Imbas untuk tempah', 282, by + 68);
  g.fillStyle = '#2a1a12'; g.font = f(B, 26, 800); const host = appUrl().replace(/^https?:\/\//, '').replace(/\/$/, ''); g.fillText(host.length > 44 ? host.slice(0, 43) + '…' : host, 282, by + 112);
  g.fillStyle = '#6a5547'; g.font = f(B, 26, 600); g.fillText(t === 'cuti' ? 'Pre-order dibuka semula selepas cuti' : 'Ambil percuma · tunai atau QR · tak perlu daftar', 282, by + 152);
}
function refreshAd(force) {
  if (!(me && me.isAdmin) || !$('#adText')) return;
  if (force || !adDirty) { $('#adText').value = adText(adType); adDirty = false; }
  $('#adWa').href = 'https://wa.me/?text=' + encodeURIComponent($('#adText').value);
  drawAd();
}
async function shareAd() {
  const cv = $('#adCanvas'); await drawAd();
  cv.toBlob(async blob => {
    if (!blob) return toast('Gagal menjana gambar');
    const file = new File([blob], `iklan-nekman-${adType}.png`, { type: 'image/png' });
    try {
      if (navigator.canShare && navigator.canShare({ files: [file] })) { await navigator.share({ files: [file], text: $('#adText').value }); return; }
    } catch (e) { if (e && e.name === 'AbortError') return; }
    saveBlob(blob, file.name); toast('Gambar disimpan. Buka WhatsApp → Status → pilih gambar ini.');
  }, 'image/png');
}
function saveBlob(blob, name) { const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = name; document.body.appendChild(a); a.click(); setTimeout(() => { URL.revokeObjectURL(a.href); a.remove(); }, 800); }

/* ---------------- akaun ---------------- */
let adminLoaded = false;
function onUser(u) {
  if (u && u.isGuest) { guestUid = u.uid; u = null; }
  me = u;
  $('#who').textContent = u ? (u.name || u.email) + (u.isAdmin ? ' · Admin' : '') : '';
  $('#authBtn').textContent = u ? 'Log keluar' : 'Admin';
  $('#tabAdmin').classList.toggle('hide', !(u && u.isAdmin)); $('#tabSales').classList.toggle('hide', !(u && u.isAdmin));
  $('#tabAccount').classList.toggle('hide', !u);
  $('#authOut').classList.toggle('hide', !!u); $('#authIn').classList.toggle('hide', !u);
  if (u) { $('#meEmail').textContent = u.email; $('#meName').value = u.name || ''; $('#mePhone').value = u.phone || '';
    if (!$('#cName').value) $('#cName').value = u.name || ''; if (!$('#cPhone').value) $('#cPhone').value = u.phone || ''; }
  mine = []; watchMine(u ? u.uid : guestUid);
  if (unsubAll) { unsubAll(); unsubAll = null; } all = []; adminLoaded = false;
  if (u && u.isAdmin) {
    const from = ymd(new Date(Date.now() - 120 * 864e5)), st = $('#aStatus'); st.textContent = 'Memuat pesanan…';
    const tm = setTimeout(() => st.textContent = 'Data belum dapat dicapai. Semak sambungan internet.', 10000);
    unsubAll = store.watchAllOrders(from, list => { clearTimeout(tm); const first = !adminLoaded; all = list; adminLoaded = true; onOrdersArrived(list, first); st.textContent = `Dikemas kini secara langsung · ${new Date().toLocaleTimeString('ms-MY', { hour: '2-digit', minute: '2-digit' })} · ${store.mode === 'online' ? 'Dalam talian (Firebase)' : 'MOD DEMO: data di peranti ini sahaja'} · versi ${APP_VER}`; drawAdmin(); drawLive(); syncReserved(); drawSales(); }, e => { clearTimeout(tm); st.textContent = 'Ralat memuat data: ' + e.message; });
    if (unsubDaily) unsubDaily(); unsubDaily = store.watchDaily(from, list => { daily = {}; for (const x of list) daily[x.date] = x; drawSales(); });
  }
  drawMine(); drawSummary(); drawLive();
  const cur = (location.hash || '#order').slice(1);
  if (cur === 'admin') go(u && u.isAdmin ? 'admin' : (u ? 'order' : 'account'));
}
async function doAuth(fn, okMsg) { const m = $('#authMsg'); m.textContent = 'Sila tunggu…'; try { const u = await fn(); if (u) onUser(u); m.textContent = ''; if (okMsg) toast(okMsg); go(u && u.isAdmin ? 'admin' : 'order'); } catch (e) { m.textContent = e.message; } }

/* ---------------- event ---------------- */
function bind() {
  $$('nav button').forEach(b => b.onclick = () => go(b.dataset.tab));
  $('#authBtn').onclick = async () => { if (me) { await store.signOut(); toast('Log keluar'); go('order'); } else go('account'); };
  $('#logout2').onclick = async () => { await store.signOut(); toast('Log keluar'); go('order'); };
  $('#authTabs').onclick = e => { const b = e.target.closest('button'); if (!b) return; authMode = b.dataset.v; $$('#authTabs button').forEach(x => x.setAttribute('aria-pressed', x === b)); $('#fIn').classList.toggle('hide', authMode !== 'in'); $('#fUp').classList.toggle('hide', authMode !== 'up'); $('#authMsg').textContent = ''; };
  $('#fIn').onsubmit = e => { e.preventDefault(); doAuth(() => store.signIn($('#inEmail').value, $('#inPw').value), 'Log masuk berjaya'); };
  $('#fUp').onsubmit = e => { e.preventDefault(); const ph = $('#upPhone').value.trim(); if (waNum(ph).length < 10) { $('#authMsg').textContent = 'No. telefon tidak sah.'; return; } doAuth(() => store.signUp($('#upEmail').value, $('#upPw').value, $('#upName').value.trim(), ph), 'Akaun berjaya didaftar'); };
  $('#forgot').onclick = async () => { const em = $('#inEmail').value.trim(); if (!em) { $('#authMsg').textContent = 'Isi emel dahulu.'; return; } try { await store.resetPassword(em); $('#authMsg').textContent = 'Emel set semula kata laluan telah dihantar.'; } catch (e) { $('#authMsg').textContent = e.message; } };
  $('#meSave').onclick = async () => { try { await store.saveProfile($('#meName').value.trim(), $('#mePhone').value.trim()); $('#meMsg').textContent = 'Profil disimpan.'; onUserLite(); } catch (e) { $('#meMsg').textContent = e.message; } };
  $('#pwChange').onclick = async () => { const a = $('#pwNew').value, b = $('#pwNew2').value; if (a.length < 6) return $('#meMsg').textContent = 'Kata laluan sekurang-kurangnya 6 aksara.'; if (a !== b) return $('#meMsg').textContent = 'Kata laluan tidak sama.'; try { await store.changePassword(a); $('#pwNew').value = $('#pwNew2').value = ''; $('#meMsg').textContent = 'Kata laluan ditukar.'; } catch (e) { $('#meMsg').textContent = e.message; } };

  $('#partBox').onclick = e => { const b = e.target.closest('button[data-p]'); if (!b) return; const k = b.dataset.p, o = k === 'peha' ? 'dada' : 'peha', d = +b.dataset.d;
    if (d > 0 && parts[o] > 0) { parts[k]++; parts[o]--; } else if (d < 0 && parts[k] > 0) { parts[k]--; parts[o]++; } drawSummary(); };
  $('#styleBox').onclick = e => { const b = e.target.closest('button[data-s]'); if (!b) return; const k = b.dataset.s, o = k === 'ori' ? 'cri' : 'ori', d = +b.dataset.d;
    if (d > 0 && style[o] > 0) { style[k]++; style[o]--; } else if (d < 0 && style[k] > 0) { style[k]--; style[o]++; } drawSummary(); };
  $('#menu').onclick = e => { const b = e.target.closest('button[data-k]'); if (!b) return; const k = b.dataset.k; q[k] = Math.max(0, Math.min(50, q[k] + +b.dataset.d)); drawMenu(); drawSummary(); };
  $('#method').onclick = e => { const b = e.target.closest('button'); if (!b || b.classList.contains('hide')) return; if (b.dataset.v === 'delivery' && !S.delivery) return; setMethod(b.dataset.v); drawSummary(); };
  $('#pickPt').onchange = drawSummary;
  $('#otype').onclick = e => { const b = e.target.closest('button'); if (!b || b.disabled) return; otype = b.dataset.v; $$('#otype button').forEach(x => x.setAttribute('aria-pressed', x === b)); fillDates(); drawLive(); drawSummary(); };
  $('#area').innerHTML = '<option value="">Pilih kawasan</option>' + AREAS.map(([n]) => `<option>${esc(n)}</option>`).join('');
  $('#coord').oninput = () => { const p = parseCoord($('#coord').value); if (p) setPos(p, 'coord'); else if (!$('#coord').value.trim()) setPos(null, 'coord'); else drawSummary(); };
  $('#area').onchange = () => { const a = AREAS.find(x => x[0] === $('#area').value); if (a) setPos({ lat: a[1], lng: a[2] }, 'area'); };
  $('#gpsBtn').onclick = () => {
    if (!navigator.geolocation) return toast('Peranti ini tidak menyokong GPS.');
    const b = $('#gpsBtn'); b.disabled = true; b.textContent = 'Mencari lokasi…';
    navigator.geolocation.getCurrentPosition(p => { b.disabled = false; b.textContent = 'Guna lokasi GPS saya'; buyerPos = { lat: p.coords.latitude, lng: p.coords.longitude, acc: Math.round(p.coords.accuracy || 0) }; drawGeo(); setPos({ lat: p.coords.latitude, lng: p.coords.longitude }, 'gps'); toast('Lokasi GPS ditemui (ketepatan ±' + Math.round(p.coords.accuracy) + ' m)'); },
      er => { b.disabled = false; b.textContent = 'Guna lokasi GPS saya'; toast(er.code === 1 ? 'Kebenaran lokasi ditolak. Benarkan lokasi dalam tetapan pelayar.' : 'Tidak dapat mengesan lokasi. Cuba lagi atau ketik pada peta.'); },
      { enableHighAccuracy: true, timeout: 15000, maximumAge: 60000 });
  };
  $('#cPay').onchange = drawSummary; $('#submit').onclick = submit;
  $('#geoBtn').onclick = () => askGeo(false);
  $('#qrImg').addEventListener('click', e => { if (e.target.id === 'qrBig') modal(`<img src="${esc(qrSrc())}" alt="QR DuitNow">`); });
  $('#goMenu').onclick = e => { e.preventDefault(); $('#menu').scrollIntoView({ behavior: 'smooth', block: 'start' }); };
  $('#modalClose').onclick = () => $('#modal').classList.add('hide');
  $('#modalBody').addEventListener('click', e => { if (e.target.id === 'delYes') doDelete(); if (e.target.id === 'delNo') { pendingDel = []; $('#modal').classList.add('hide'); } });
  $('#delBatal').onclick = () => askDelete(view().filter(o => o.status === 'batal'));
  $('#modal').onclick = e => { if (e.target.id === 'modal') $('#modal').classList.add('hide'); };

  $('#aDate').oninput = () => { userPickedDate = true; drawAdmin(); drawDateChips(); };
  $('#dateChips').onclick = e => { const b = e.target.closest('[data-date]'); if (!b) return; userPickedDate = true; $('#aDate').value = b.dataset.date; clearNew(); drawAdmin(); drawDateChips(); }; $('#aSlot').onchange = drawAdmin; $('#aQ').oninput = drawAdmin; $('#csv').onclick = csvCopy; $('#csvDl').onclick = csvDownload;
  $('#saveSet').onclick = saveSet;
  $('#holBtn').onclick = toggleHoliday;
  $('#holMsg').onchange = $('#holDate').onchange = () => { if (adType === 'cuti') refreshAd(true); };
  $('#adType').onclick = e => { const b = e.target.closest('button[data-v]'); if (!b) return; adType = b.dataset.v; $$('#adType button').forEach(x => x.setAttribute('aria-pressed', x === b)); refreshAd(true); };
  $('#adText').oninput = () => { adDirty = true; $('#adWa').href = 'https://wa.me/?text=' + encodeURIComponent($('#adText').value); };
  $('#adCopy').onclick = () => navigator.clipboard.writeText($('#adText').value).then(() => toast('Teks disalin. Tampal di WhatsApp atau Facebook.')).catch(() => toast('Tidak dapat salin'));
  $('#adShare').onclick = shareAd;
  $('#adSave').onclick = async () => { await drawAd(); $('#adCanvas').toBlob(b => b && saveBlob(b, `iklan-nekman-${adType}.png`), 'image/png'); };
  $('#rQuick').onclick = e => { const b = e.target.closest('button[data-d]'); if (!b) return; setRange(+b.dataset.d); drawSales(); };
  $('#rFrom').oninput = $('#rTo').oninput = () => { $$('#rQuick button').forEach(x => x.setAttribute('aria-pressed', 'false')); drawSales(); };
  $('#rCsv').onclick = salesCsv; $('#impBtn').onclick = importWA;
  $('#sLoc').oninput = () => { const p = parseCoord($('#sLoc').value); $('#sLocMsg').textContent = p ? `Koordinat dibaca: ${p.lat.toFixed(6)}, ${p.lng.toFixed(6)}. Tekan Simpan tetapan.` : ($('#sLoc').value ? 'Tidak dapat baca koordinat. Guna pautan penuh google.com/maps, bukan pautan pendek.' : ''); if (p) { $('#sLat').value = p.lat; $('#sLng').value = p.lng; } };
  $('#sGps').onclick = () => { if (!navigator.geolocation) return toast('GPS tidak disokong.'); navigator.geolocation.getCurrentPosition(p => { $('#sLat').value = p.coords.latitude.toFixed(7); $('#sLng').value = p.coords.longitude.toFixed(7); $('#sLocMsg').textContent = 'Lokasi GPS dibaca. Tekan Simpan tetapan.'; }, () => toast('Tidak dapat mengesan lokasi.'), { enableHighAccuracy: true, timeout: 15000 }); };
  $('#lStart').onclick = startDay;
  $('#lSave').onclick = () => { if (LV.date !== today()) return startDay(); liveUpd(() => { const sp = +$('#lPeha').value || 0, sd = +$('#lDada').value || 0; return { stockPeha: sp, stockDada: sd, stock: sp + sd, tehStock: +$('#lTeh').value || 0 }; }); toast('Stok dikemas kini'); };
  $('#lToggle').onclick = () => liveUpd(() => ({ open: LV.open === false }));
  $('#v-admin').addEventListener('click', e => { const b = e.target.closest('button[data-w],button[data-t]'); if (!b) return; if (LV.date !== today()) return toast('Tekan Mula jualan hari ini dahulu'); const w = b.dataset.w, t = b.dataset.t, part = b.dataset.part;
    liveUpd(() => {
      if (t) { const cur = +LV.walkinTeh || 0, max = +LV.tehStock || 0, nv = Math.max(0, Math.min(max, cur + +t)); if (nv === cur) { toast(+t > 0 ? 'Stok teh sudah habis. Kemas kini stok jika ada tambahan.' : 'Tiada jualan teh untuk dibatalkan.'); return null; } return { walkinTeh: nv }; }
      const dada = part === 'dada', k = dada ? 'walkinDada' : 'walkinPeha', o = dada ? 'walkinPeha' : 'walkinDada';
      const stock = dada ? +LV.stockDada || 0 : +LV.stockPeha || 0, res = dada ? +LV.resDada || 0 : +LV.resPeha || 0, cur = +LV[k] || 0;
      const nv = Math.max(0, Math.min(Math.max(0, stock - res), cur + +w)), name = dada ? 'dada + sayap' : 'peha atas + bawah';
      if (nv === cur) { toast(+w > 0 ? `Stok ${name} sudah habis. Kemas kini stok jika ada tambahan.` : `Tiada jualan ${name} untuk dibatalkan.`); return null; }
      if (nv < cur + +w && +w > 0) toast(`Hanya ${nv - cur} ${name} lagi dalam stok. Direkod ${nv - cur}.`);
      return { [k]: nv, walkin: nv + (+LV[o] || 0) };
    }); });
  $('#radar').onclick = e => { const id = e.target.getAttribute && e.target.getAttribute('data-id'); if (!id) return; selId = id; drawAdmin(); highlightRow(id); };
  $('#tbl').onchange = e => { const id = e.target.dataset.st; if (!id) return; const o = all.find(x => x.id === id); o && patch(o, { status: e.target.value }); };
  $('#tbl').onclick = async e => {
    const pb = e.target.closest('[data-paid]'), rb = e.target.closest('[data-rc]'), db_ = e.target.closest('[data-del]');
    if (db_) { const o = all.find(x => x.id === db_.dataset.del); if (o) askDelete([o]); return; }
    if (pb) { const o = all.find(x => x.id === pb.dataset.paid); o && patch(o, { paid: !o.paid }); }
    if (rb) { try { const d = await store.getReceipt(rb.dataset.rc); modal(d && /^data:image\//.test(d) ? `<b>Resit ${esc(rb.dataset.rc)}</b><img src="${esc(d)}" alt="Resit bayaran" style="margin-top:8px">` : '<p>Resit tidak dijumpai.</p>'); } catch (er) { toast('Gagal buka resit'); } }
  };
  new ResizeObserver(() => drawSummary()).observe($('#miniRadar'));
  new ResizeObserver(() => { if (!adminMap) drawAdmin(); }).observe($('#radar'));
  window.addEventListener('hashchange', () => { const t = location.hash.slice(1); if (t === 'papan') return setPapan(true); setPapan(false); if (['order', 'mine', 'account', 'admin', 'sales'].includes(t)) go(t); });
  $('#pFull').onclick = () => { const e = document.documentElement; (document.fullscreenElement ? document.exitFullscreen() : (e.requestFullscreen ? e.requestFullscreen() : Promise.reject())).catch(() => toast('Skrin penuh tidak disokong. Tekan F11 di komputer.')); };
}
function onUserLite() { if (!me) return; me = { ...me, name: $('#meName').value.trim(), phone: $('#mePhone').value.trim() }; $('#who').textContent = (me.name || me.email) + (me.isAdmin ? ' · Admin' : ''); }

/* ---------------- pasang apps (PWA) ---------------- */
let deferredPrompt = null;
const isStandalone = () => (window.matchMedia && matchMedia('(display-mode: standalone)').matches) || navigator.standalone === true;
const isIOS = () => /iphone|ipad|ipod/i.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
const lsGet = k => { try { return localStorage.getItem(k); } catch (e) { return null; } };
const lsSet = (k, v) => { try { localStorage.setItem(k, v); } catch (e) {} };
function showInstallBar() {
  if (isStandalone()) return;
  const t = +lsGet('nekman_install_dismiss') || 0; if (Date.now() - t < 3 * 864e5) return;
  $('#installTxt').textContent = isIOS() ? 'iPhone: tekan butang Kongsi, kemudian Tambah ke Skrin Utama.' : 'Buka terus dari skrin utama telefon, seperti apps biasa.';
  $('#installBar').classList.remove('hide');
}
function installHelp() {
  if (isIOS()) modal(`<h3>Pasang di iPhone / iPad</h3><ol class="ios-steps"><li>Buka laman ini dalam <b>Safari</b> (bukan dalam WhatsApp atau Facebook).</li><li>Tekan butang <b>Kongsi</b> (petak dengan anak panah ke atas) di bawah skrin.</li><li>Skrol dan pilih <b>Tambah ke Skrin Utama</b> (Add to Home Screen).</li><li>Tekan <b>Tambah</b>. Ikon Nekman akan muncul di skrin utama.</li></ol>`);
  else modal(`<h3>Pasang di Android</h3><ol class="ios-steps"><li>Buka laman ini dalam <b>Chrome</b> (bukan dalam WhatsApp atau Facebook).</li><li>Tekan menu <b>⋮</b> di penjuru kanan atas.</li><li>Pilih <b>Pasang apl</b> (Install app) atau <b>Tambah ke skrin utama</b>.</li><li>Tekan <b>Pasang</b>. Ikon Nekman akan muncul bersama apps lain.</li></ol>`);
}
async function doInstall() {
  if (deferredPrompt) {
    deferredPrompt.prompt();
    try { const r = await deferredPrompt.userChoice; if (r && r.outcome === 'accepted') toast('Apps sedang dipasang'); } catch (e) {}
    deferredPrompt = null; $('#installBar').classList.add('hide');
  } else installHelp();
}
window.addEventListener('beforeinstallprompt', e => { e.preventDefault(); deferredPrompt = e; showInstallBar(); });
window.addEventListener('appinstalled', () => { deferredPrompt = null; $('#installBar').classList.add('hide'); toast('Apps Nekman sudah dipasang'); });

/* ---------------- mula ---------------- */
async function main() {
  bind();
  $('#installBtn').onclick = doInstall; $('#installBtn2').onclick = doInstall;
  $('#installX').onclick = () => { lsSet('nekman_install_dismiss', String(Date.now())); $('#installBar').classList.add('hide'); };
  if (isIOS() && !isStandalone()) showInstallBar();
  { const t = new Date(); t.setDate(t.getDate() + 1); $('#aDate').value = ymd(t); }
  setRange(7);
  applyDelivery(); drawGeo(); drawClosed(); fillDates(); drawMenu(); drawSummary(); setForm(); drawMine(); drawLive();
  initPickMap();
  // jika kebenaran lokasi sudah diberi sebelum ini, kesan terus tanpa pop-up
  try { if (navigator.permissions) navigator.permissions.query({ name: 'geolocation' }).then(r => { if (r.state === 'granted') askGeo(true); }).catch(() => {}); } catch (e) {}
  try { store = await createStore(); }
  catch (e) {
    console.error(e);
    $('#liveTitle').textContent = 'Tidak dapat sambung ke pangkalan data';
    $('#liveSub').textContent = 'Semak sambungan internet, kemudian muat semula halaman. Jika masalah berterusan, semak konfigurasi Firebase dalam js/config.js.';
    $('#submit').disabled = true; $('#formMsg').textContent = 'Tempahan tidak dapat dihantar sehingga sambungan pulih.';
    return;
  }
  if (store.mode === 'demo') { $('#modeTag').textContent = 'MOD DEMO'; $('#modeTag').classList.remove('hide'); $('#demoNote').textContent = 'Mod demo: data disimpan dalam pelayar peranti ini sahaja. Daftar akaun admin melalui butang Admin. Pembeli tidak perlu log masuk. Sambung Firebase (lihat README) supaya semua pengguna berkongsi data.'; }
  store.watchSettings(s => { S = { ...DEF, ...(s || {}) }; if ((+S.slotsVer || 0) < DEF.slotsVer) { S.slots = DEF.slots.slice(); S.slotsVer = DEF.slotsVer; needSlotSave = true; } applyDelivery(); drawGeo(); drawClosed(); refreshAd(); fillDates(); drawMenu(); drawSummary(); setForm(); syncPickMap(); drawAdmin(); drawLive(); });
  store.watchLive(l => { LV = l || {}; drawLive(); syncReserved(); saveDailyFromLive(); if (adType === 'live') refreshAd(); });
  recallBuyer();
  if (store.mode === 'demo') guestUid = localGuestId();
  store.onAuth(onUser);
  const t = (location.hash || '').slice(1); if (t === 'papan') setPapan(true); else if (['mine', 'account'].includes(t)) go(t);
  setInterval(() => { fillDates(); drawLive(); }, 60000);
  if ('serviceWorker' in navigator && (location.protocol === 'https:' || location.hostname === 'localhost' || location.hostname === '127.0.0.1')) navigator.serviceWorker.register('sw.js').catch(() => {});
}
main();
