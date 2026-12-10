const API_CONFIG = {
  baseUrl: '/api',
  useMockFallback: true
};

const MATCHES_VERSION = 'v5-gw10-dec2026';

const TIER_CONFIG = {
  FIRST:  { name: 'First Class',  price: 200, capacity: 2000, rows: 100, cols: 20 },
  SECOND: { name: 'Second Class', price: 100, capacity: 3000, rows: 120, cols: 25 },
  THIRD:  { name: 'Third Class',  price: 75,  capacity: 5000, rows: 200, cols: 25 }
};

const ADMIN_EMAILS = ['admin@kickticket.local'];
const GATE_STAFF_EMAILS = ['gate@kickticket.local', 'staff@kickticket.local'];
const GATE_ADMIN_PASS = 'Admin123';
const GATE_STAFF_PASS = 'Gate123';

const TEAM_CODES = {
  'al ahly':                'AHLY',
  'zamalek':                'ZSC',
  'ceramica cleopatra':     'CER',
  'pyramids':               'PYR',
  'al masry':               'MAS',
  'enppi':                  'ENPPI',
  'ismaily':                'ISMAIL',
  'ghazl el mahalla':       'GHAZL',
  'smouha':                 'SMOUHA',
  'modern sport':           'MODERN',
  'zed':                    'ZED',
  'talaea el gaish':        'TALAEA',
  'wadi degla':             'WADI',
  'national bank of egypt': 'NBE',
  'el gouna':               'GOUNA',
  'al ittihad':             'ITTIHAD',
  'petrojet':               'PETRO',
  'al mokawloon al arab':   'MOKAWLOON',
  'canal sc':               'CANAL',
  'olympic el qanah':       'QANAH',
  'asyut petroleum':        'ASYUT',
  'abu qir fertilizers':    'ABUQIR',
  'egypt':                  'EGY',
  'senegal':                'SEN',
  'mamelodi sundowns':      'SUN',
  'esperance':              'EST',
  'rs berkane':             'RSB',
  'usm algier':             'USMA',
  'raja casablanca':        'RAJA',
  'young africans':         'YANGA',
  'al hilal omdurman':      'HILAL',
  'horoya ac':              'HOROYA',
  'asko kara':              'ASKO',
  'mc alger':               'MCA'
};

function getTeamCode(name) {
  const raw = String(name || '').trim();
  const key = raw.toLowerCase();
  if (TEAM_CODES[key]) return TEAM_CODES[key];
  const clean = raw.replace(/[^a-zA-Z\u0600-\u06FF]/g, '').slice(0, 6).toUpperCase();
  return clean || raw.toUpperCase();
}

function getTeamSlug(name) {
  return String(name || '').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '');
}

// Team logos: put files in the "logos" folder named like the slug, e.g. logos/al-ahly.png
// If a logo file is missing, it is simply hidden and the team code shows alone.
function renderTeamLabel(name) {
  const full = String(name || '').trim();
  const code = getTeamCode(full);
  const slug = getTeamSlug(full);
  const logo = slug
    ? `<img class="team-logo" src="logos/${esc(slug)}.png" alt="" loading="lazy" onerror="this.remove()">`
    : '';
  return `<span class="team-badge" title="${esc(full)}">${logo}<span class="team-code">${esc(code)}</span></span>`;
}

function renderMatchTitleInline(homeTeam, awayTeam) {
  return `<span class="vs-inline">${renderTeamLabel(homeTeam)} <span class="muted">vs</span> ${renderTeamLabel(awayTeam)}</span>`;
}

function renderMatchTitleFromString(matchTitle) {
  const parts = String(matchTitle || '').split(/\s+vs\s+/i);
  if (parts.length === 2) return renderMatchTitleInline(parts[0], parts[1]);
  return esc(matchTitle);
}

function getSeatPrice(seatLabel, fallback = 200) {
  const sec = parseSeat(seatLabel).section.toUpperCase();
  return TIER_CONFIG[sec]?.price ?? fallback;
}

function makeMatchObj(id, homeTeam, awayTeam, tournament, dateLabel, venue) {
  return {
    id,
    homeTeam,
    awayTeam,
    tournament,
    dateLabel,
    venue,
    basePrice: 75,
    capacity: 10000,
    sold: 0,
    tiers: {
      FIRST:  { label: 'First Class',  price: 200, capacity: 2000, sold: 0, rows: 100, cols: 20 },
      SECOND: { label: 'Second Class', price: 100, capacity: 3000, sold: 0, rows: 120, cols: 25 },
      THIRD:  { label: 'Third Class',  price: 75,  capacity: 5000, sold: 0, rows: 200, cols: 25 }
    },
    takenSeats: [],
    heldSeats: []
  };
}

const DEFAULT_MATCHES = [
  makeMatchObj('talaea-wadi-gw10', 'Talaea El Gaish', 'Wadi Degla', 'Egyptian Premier League', 'Tue, 8/12 · 5:00 PM', 'Military Sports Authority Stadium'),
  makeMatchObj('nbe-gouna-gw10', 'National Bank of Egypt', 'El Gouna', 'Egyptian Premier League', 'Tue, 8/12 · 5:00 PM', 'Suez Stadium'),
  makeMatchObj('ceramica-mokawloon-gw10', 'Ceramica Cleopatra', 'Al Mokawloon Al Arab', 'Egyptian Premier League', 'Tue, 8/12 · 8:00 PM', 'Borg El Arab Stadium'),
  makeMatchObj('ittihad-enppi-gw10', 'Al Ittihad', 'ENPPI', 'Egyptian Premier League', 'Tue, 8/12 · 8:00 PM', 'Alexandria Stadium'),
  makeMatchObj('modern-canal-gw10', 'Modern Sport', 'Canal SC', 'Egyptian Premier League', 'Wed, 9/12 · 8:00 PM', 'Cairo International Stadium'),
  makeMatchObj('zamalek-masry-gw10', 'Zamalek', 'Al Masry', 'Egyptian Premier League', 'Wed, 9/12 · 8:00 PM', 'Borg El Arab Stadium'),
  makeMatchObj('petrojet-pyramids-gw10', 'Petrojet', 'Pyramids', 'Egyptian Premier League', 'Thu, 10/12 · 5:00 PM', 'Suez Stadium'),
  makeMatchObj('asyut-zed-gw10', 'Asyut Petroleum', 'ZED', 'Egyptian Premier League', 'Thu, 10/12 · 5:00 PM', 'Borg El Arab Stadium'),
  makeMatchObj('abuqir-smouha-gw10', 'Abu Qir Fertilizers', 'Smouha', 'Egyptian Premier League', 'Thu, 10/12 · 8:00 PM', 'Alexandria Stadium'),
  makeMatchObj('ghazl-ahly-gw10', 'Ghazl El Mahalla', 'Al Ahly', 'Egyptian Premier League', 'Thu, 10/12 · 8:00 PM', 'Ghazl El Mahalla Stadium')
];

const DEFAULT_TICKETS = [
  {
    code: 'KT-TALAEA-001',
    matchId: 'talaea-wadi-gw10',
    matchTitle: 'Talaea El Gaish vs Wadi Degla',
    details: 'Egyptian Premier League · Tue, 8/12 · 5:00 PM',
    venue: 'Military Sports Authority Stadium',
    seat: 'Section FIRST, Row 1, Seat 1',
    seatDisplay: 'First Class · Row 1 · Seat 1',
    holderName: 'Demo Fan',
    price: 200,
    status: 'Valid'
  }
];

let SERVER_ONLINE = false;

const esc = v => String(v ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

function parseMatchTimestamp(dateLabel) {
  const now = new Date();
  const s = String(dateLabel || '').trim();
  const mDate = s.match(/(\d{1,2})[/-](\d{1,2})(?:[/-](\d{2,4}))?/);
  if (!mDate) return null;

  const day = Number(mDate[1]);
  const month = Number(mDate[2]);
  let year = now.getFullYear();
  if (mDate[3]) {
    year = Number(mDate[3]) + (mDate[3].length === 2 ? 2000 : 0);
  } else {
    const curMonth = now.getMonth() + 1;
    if (curMonth >= 11 && month <= 2) year += 1;
    else if (curMonth <= 2 && month >= 11) year -= 1;
  }

  let hour = 23;
  let minute = 59;
  const mTime = s.match(/(\d{1,2}):(\d{2})\s*(AM|PM)?/i);
  if (mTime) {
    hour = Number(mTime[1]);
    minute = Number(mTime[2]);
    const ampm = (mTime[3] || '').toUpperCase();
    if (ampm === 'PM' && hour < 12) hour += 12;
    else if (ampm === 'AM' && hour === 12) hour = 0;
  }

  const dt = new Date(year, month - 1, day, hour, minute, 0, 0);
  return Number.isNaN(dt.getTime()) ? null : dt.getTime();
}

function isMatchExpired(matchObj) {
  const ts = parseMatchTimestamp(matchObj?.dateLabel);
  return ts !== null && Date.now() >= ts;
}

function filterActiveMatches(list) {
  return (Array.isArray(list) ? list : []).filter(m => !isMatchExpired(m));
}

function normalizeSeatLabel(s) {
  const parsed = parseSeat(s);
  return `Section ${parsed.section}, Row ${parsed.row}, Seat ${parsed.seat}`;
}

function normalizeServerMatch(m) {
  const home = m.homeTeam || m.home_team || '';
  const away = m.awayTeam || m.away_team || '';
  const basePrice = Number(m.basePrice ?? m.base_price ?? 75) || 75;
  const capacity = Number(m.capacity) || 10000;
  const sold = Number(m.sold) || 0;
  const dateLabel = m.dateLabel || m.date_label || '';
  const venue = m.venue || '';
  const tournament = m.tournament || 'Egyptian Premier League';

  const firstSold = Number(m.sold_first ?? m.tiers?.FIRST?.sold ?? 0) || 0;
  const secondSold = Number(m.sold_second ?? m.tiers?.SECOND?.sold ?? 0) || 0;
  const thirdSold = Number(m.sold_third ?? m.tiers?.THIRD?.sold ?? 0) || 0;

  const takenSeats = Array.isArray(m.takenSeats)
    ? m.takenSeats.map(normalizeSeatLabel)
    : (Array.isArray(m.taken_seats) ? m.taken_seats.map(normalizeSeatLabel) : []);

  const heldSeats = Array.isArray(m.heldSeats)
    ? m.heldSeats.map(normalizeSeatLabel)
    : (Array.isArray(m.held_seats) ? m.held_seats.map(normalizeSeatLabel) : []);

  return {
    id: String(m.id),
    homeTeam: home,
    awayTeam: away,
    tournament,
    dateLabel,
    venue,
    basePrice,
    capacity,
    sold,
    tiers: {
      FIRST: {
        label: 'First Class',
        price: Number(m.tiers?.FIRST?.price ?? Math.round(basePrice * 200 / 75)) || 200,
        capacity: Number(m.tiers?.FIRST?.capacity ?? 2000) || 2000,
        sold: firstSold,
        rows: 100,
        cols: 20
      },
      SECOND: {
        label: 'Second Class',
        price: Number(m.tiers?.SECOND?.price ?? Math.round(basePrice * 100 / 75)) || 100,
        capacity: Number(m.tiers?.SECOND?.capacity ?? 3000) || 3000,
        sold: secondSold,
        rows: 120,
        cols: 25
      },
      THIRD: {
        label: 'Third Class',
        price: Number(m.tiers?.THIRD?.price ?? basePrice) || 75,
        capacity: Number(m.tiers?.THIRD?.capacity ?? 5000) || 5000,
        sold: thirdSold,
        rows: 200,
        cols: 25
      }
    },
    takenSeats,
    heldSeats
  };
}

function normalizeServerTicket(rawTicket, fallbackMatch, fallbackUser, fallbackCardHolder) {
  const secRaw = String(rawTicket.section || 'FIRST').trim().toUpperCase();
  const secKey = secRaw.startsWith('1') || secRaw.includes('FIRST') ? 'FIRST'
    : secRaw.startsWith('2') || secRaw.includes('SECOND') ? 'SECOND'
    : secRaw.startsWith('3') || secRaw.includes('THIRD') ? 'THIRD' : secRaw;

  const seatObj = parseSeat(
    rawTicket.seat ||
    `Section ${secKey}, Row ${rawTicket.row_no || 1}, Seat ${rawTicket.seat_no || 1}`
  );
  const home = rawTicket.home_team || fallbackMatch?.homeTeam || '';
  const away = rawTicket.away_team || fallbackMatch?.awayTeam || '';
  const matchTitle = rawTicket.matchTitle || (home && away ? `${home} vs ${away}` : 'Match Ticket');
  const tName = rawTicket.tournament || fallbackMatch?.tournament || '';
  const dLabel = rawTicket.date_label || fallbackMatch?.dateLabel || '';
  const details = rawTicket.details || ([tName, dLabel].filter(Boolean).join(' · ') || 'Kick Ticket');

  return {
    code: rawTicket.code,
    matchId: String(rawTicket.match_id || rawTicket.matchId || fallbackMatch?.id || ''),
    matchTitle,
    details,
    venue: rawTicket.venue || fallbackMatch?.venue || '',
    seat: seatObj.label,
    seatDisplay: formatSeatDisplay(seatObj),
    holderName: rawTicket.holder_name || rawTicket.holderName || fallbackCardHolder || fallbackUser?.name || 'Fan',
    price: Number(rawTicket.price ?? getSeatPrice(seatObj.label, fallbackMatch?.basePrice || 75)),
    status: rawTicket.status || 'Valid'
  };
}

function enableMobilePinchAndPan() {
  let vp = document.querySelector('meta[name="viewport"]');
  if (!vp) {
    vp = document.createElement('meta');
    vp.name = 'viewport';
    document.head.append(vp);
  }
  vp.setAttribute('content', 'width=device-width, initial-scale=1.0, minimum-scale=0.5, maximum-scale=5.0, user-scalable=yes');
}

function injectMobilePolishStyles() {
  enableMobilePinchAndPan();
  if (document.getElementById('kt-mobile-polish-style')) return;
  const style = document.createElement('style');
  style.id = 'kt-mobile-polish-style';
  style.textContent = `
    *, *::before, *::after { box-sizing: border-box; }
    html, body { width: 100%; max-width: 100%; margin: 0; overflow-x: hidden; }
    body { position: relative; }
    main, .nav { width: 100%; max-width: 1180px; margin-left: auto; margin-right: auto; padding-left: 16px; padding-right: 16px; }
    img, video, canvas, svg, iframe, table { max-width: 100%; }
    .seats, #seats-container { max-width: 100%; overflow-x: auto; -webkit-overflow-scrolling: touch; }
    .seat-row { width: max-content; margin-left: auto; margin-right: auto; }
    .seat.taken, .seat[disabled].taken {
      background: #475569 !important;
      color: #cbd5e1 !important;
      border-color: #64748b !important;
      opacity: 0.72 !important;
      cursor: not-allowed !important;
    }
    .profile-menu-wrap { position: relative; display: inline-flex; align-items: center; flex-shrink: 0; margin-left: auto; }
    .profile-dropdown { position: absolute; top: calc(100% + 8px); right: 0; left: auto; min-width: 230px; max-width: calc(100vw - 24px); z-index: 9999; box-sizing: border-box; white-space: normal; overflow-wrap: anywhere; }
    .profile-dropdown .profile-meta, .profile-dropdown .profile-item { white-space: normal; overflow-wrap: anywhere; text-align: left; }
    .kt-pw-wrap { position: relative; display: block; width: 100%; flex: 0 0 100%; }
    .kt-pw-wrap input { width: 100% !important; max-width: 100% !important; flex: none !important; padding-right: 42px !important; }
    .kt-pw-toggle { position: absolute; right: 12px; top: 50%; transform: translateY(-50%); background: transparent; border: none; color: #475569; cursor: pointer; padding: 4px; display: inline-flex; align-items: center; justify-content: center; border-radius: 6px; z-index: 3; }
    .kt-pw-toggle:hover { color: #0f172a; background: rgba(15, 23, 42, 0.08); }
    .kt-forgot-row { display: block; width: 100%; flex: 0 0 100%; margin-top: 6px; text-align: right; }
    .kt-modal-backdrop { position: fixed; inset: 0; background: rgba(2, 6, 23, 0.72); display: flex; align-items: center; justify-content: center; padding: 16px; z-index: 10000; }
    .kt-modal-backdrop[hidden] { display: none !important; }
    .kt-modal-card { width: 100%; max-width: 430px; background: var(--card, #0f172a); border: 1px solid var(--line, #1e293b); border-radius: 16px; padding: 20px; display: flex; flex-direction: column; gap: 14px; box-shadow: 0 20px 50px rgba(0, 0, 0, 0.45); }
    .kt-field { display: flex; flex-direction: column; gap: 6px; }
    .kt-field label { font-size: 13px; font-weight: 600; color: var(--muted, #94a3b8); }
    .kt-field input { width: 100%; padding: 10px 12px; border-radius: 10px; border: 1px solid var(--line, #334155); background: rgba(15, 23, 42, 0.7); color: var(--text, #f8fafc); font-size: 14px; }
    .kt-stadium-card { margin-bottom: 16px; padding: 14px 16px; border-radius: 14px; border: 1px solid var(--line, #1e293b); background: rgba(15, 23, 42, 0.45); display: flex; flex-direction: column; gap: 10px; }
    .kt-stadium-head { display: flex; justify-content: space-between; align-items: center; gap: 8px; flex-wrap: wrap; }
    .kt-stadium-diagram { display: grid; grid-template-columns: 64px 1fr 64px; grid-template-rows: auto auto auto; gap: 8px; align-items: center; }
    .kt-stand-box { border: 1px solid transparent; border-radius: 10px; padding: 8px 10px; text-align: center; cursor: pointer; transition: transform 0.15s ease, border-color 0.15s ease, opacity 0.15s ease; color: #f8fafc; }
    .kt-stand-box:hover { transform: translateY(-1px); filter: brightness(1.08); }
    .kt-stand-box.is-active { border-color: #f8fafc; box-shadow: 0 0 0 2px rgba(248, 250, 252, 0.25); }
    .kt-stand-first { grid-column: 2; grid-row: 1; background: rgba(245, 158, 11, 0.22); border-color: rgba(245, 158, 11, 0.55); }
    .kt-stand-third-l { grid-column: 1; grid-row: 2; background: rgba(16, 185, 129, 0.2); border-color: rgba(16, 185, 129, 0.5); writing-mode: vertical-rl; text-orientation: mixed; min-height: 92px; padding: 10px 6px; }
    .kt-pitch-box { grid-column: 2; grid-row: 2; min-height: 92px; border-radius: 10px; border: 1px solid rgba(74, 222, 128, 0.35); background: linear-gradient(90deg, rgba(22, 101, 52, 0.55) 0%, rgba(21, 128, 61, 0.65) 50%, rgba(22, 101, 52, 0.55) 100%); display: flex; flex-direction: column; align-items: center; justify-content: center; gap: 3px; font-size: 12px; font-weight: 700; color: #dcfce7; }
    .kt-stand-third-r { grid-column: 3; grid-row: 2; background: rgba(16, 185, 129, 0.2); border-color: rgba(16, 185, 129, 0.5); writing-mode: vertical-rl; text-orientation: mixed; min-height: 92px; padding: 10px 6px; }
    .kt-stand-second { grid-column: 2; grid-row: 3; background: rgba(56, 189, 248, 0.2); border-color: rgba(56, 189, 248, 0.5); }
    .kt-stand-title { font-size: 12px; font-weight: 700; line-height: 1.25; }
    .kt-stand-sub { font-size: 11px; opacity: 0.88; margin-top: 2px; }
    #admin-matches-section { width: 100%; overflow-x: auto; }
    #admin-matches-section .table {
      display: grid !important;
      grid-template-columns: minmax(140px, 1.3fr) minmax(130px, 1.1fr) minmax(140px, 1.2fr) minmax(120px, 1fr) minmax(110px, 1fr) auto !important;
      gap: 12px !important;
      align-items: center !important;
      min-width: 780px;
    }
    #admin-matches-section .table > * { min-width: 0; overflow-wrap: anywhere; }
    @media (max-width: 640px) {
      .nav { flex-wrap: wrap; gap: 8px; }
      .profile-dropdown { right: 0; left: auto; width: min(260px, calc(100vw - 24px)); }
      .kt-stadium-diagram { grid-template-columns: 48px 1fr 48px; }
      h1, h2, h3, .card, .ticket-box, .row > div { max-width: 100%; overflow-wrap: anywhere; word-break: break-word; }
      h1 { font-size: clamp(22px, 6.5vw, 32px) !important; line-height: 1.25 !important; }
      .ticket-box .row, .ticket-meta, .seat-summary-grid { display: grid !important; grid-template-columns: repeat(2, minmax(0, 1fr)) !important; gap: 10px !important; align-items: start !important; }
      .ticket-box .row > *, .ticket-meta > *, .seat-summary-grid > * { min-width: 0; }
      .btn { max-width: 100%; white-space: normal; text-align: center; }
    }
  `;
  document.head.append(style);
}

function attachPasswordEyeToggle(inputEl) {
  if (!inputEl || inputEl.dataset.eyeAttached === '1') return;
  inputEl.dataset.eyeAttached = '1';

  const eyeOpenSvg = `<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M1 12s4-8 11-8 11 8 11 8-4 8-11 8-11-8-11-8z"/><circle cx="12" cy="12" r="3"/></svg>`;
  const eyeClosedSvg = `<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M17.94 17.94A10.94 10.94 0 0 1 12 20c-7 0-11-8-11-8a18.45 18.45 0 0 1 5.06-5.94M9.9 4.24A9.12 9.12 0 0 1 12 4c7 0 11 8 11 8a18.5 18.5 0 0 1-2.16 3.19m-6.72-1.07a3 3 0 1 1-4.24-4.24"/><line x1="1" y1="1" x2="23" y2="23"/></svg>`;

  const wrap = document.createElement('div');
  wrap.className = 'kt-pw-wrap';
  inputEl.parentNode.insertBefore(wrap, inputEl);
  wrap.append(inputEl);

  const btn = document.createElement('button');
  btn.type = 'button';
  btn.className = 'kt-pw-toggle';
  btn.setAttribute('aria-label', 'Show password');
  btn.title = 'Show / Hide password';
  btn.innerHTML = eyeOpenSvg;

  btn.addEventListener('click', () => {
    const isHidden = inputEl.type === 'password';
    inputEl.type = isHidden ? 'text' : 'password';
    btn.innerHTML = isHidden ? eyeClosedSvg : eyeOpenSvg;
    btn.setAttribute('aria-label', isHidden ? 'Hide password' : 'Show password');
    inputEl.focus();
  });

  wrap.append(btn);
}

function ensureMatchesVersion() {
  try {
    if (localStorage.getItem('kickTicketMatchesVersion') !== MATCHES_VERSION) {
      localStorage.setItem('kickTicketMatches', JSON.stringify(filterActiveMatches(DEFAULT_MATCHES)));
      localStorage.setItem('kickTicketUserTickets', JSON.stringify(DEFAULT_TICKETS));
      localStorage.removeItem('selectedMatch');
      localStorage.removeItem('activeTicketCode');
      localStorage.setItem('kickTicketMatchesVersion', MATCHES_VERSION);
    }
  } catch (_) {}
}

function getCurrentPageName() {
  return window.location.pathname.split('/').pop() || 'index.html';
}

function getCurrentUser() {
  try {
    return JSON.parse(localStorage.getItem('currentUser') || 'null');
  } catch (_) {
    return null;
  }
}

function isAdminUser(user = getCurrentUser()) {
  if (!user) return false;
  if (user.role === 'admin' || user.isAdmin === true) return true;
  const em = String(user.email || '').trim().toLowerCase();
  return ADMIN_EMAILS.map(x => x.toLowerCase()).includes(em);
}

function isGateStaffUser(user = getCurrentUser()) {
  if (!user) return false;
  if (user.role === 'gate' || user.role === 'staff' || user.isGateStaff === true || localStorage.getItem('gateSession') === 'true') return true;
  const em = String(user.email || '').trim().toLowerCase();
  return GATE_STAFF_EMAILS.map(x => x.toLowerCase()).includes(em);
}

function isUserAuthenticated() {
  return Boolean(getCurrentUser());
}

function enforceAuthGate() {
  const page = getCurrentPageName();
  if (page === 'login.html') return true;
  if (!isUserAuthenticated()) {
    localStorage.setItem('returnTo', page === '' ? 'index.html' : page);
    window.location.href = 'login.html';
    return false;
  }
  if (isAdminUser() && page !== 'admin.html' && page !== 'account.html') {
    window.location.href = 'admin.html';
    return false;
  }
  if (page === 'admin.html' && !isAdminUser()) {
    window.location.href = isGateStaffUser() ? 'gate.html' : 'index.html';
    return false;
  }
  if (page === 'gate.html' && !isGateStaffUser() && !isAdminUser()) {
    window.location.href = 'index.html';
    return false;
  }
  return true;
}

function getUserInitials(user) {
  const rawName = String(user?.name || '').trim();
  if (rawName) {
    const parts = rawName.split(/\s+/).filter(Boolean);
    if (parts.length >= 2) return (parts[0][0] + parts[parts.length - 1][0]).toUpperCase();
    return rawName.slice(0, 2).toUpperCase();
  }
  const emailHead = String(user?.email || '').split('@')[0].replace(/[^a-zA-Z0-9\u0600-\u06FF]/g, '');
  return emailHead ? emailHead.slice(0, 2).toUpperCase() : 'GF';
}

function performLogout() {
  localStorage.removeItem('currentUser');
  localStorage.removeItem('authToken');
  localStorage.removeItem('returnTo');
  localStorage.removeItem('gateSession');
  sessionStorage.removeItem('adminToken');
  sessionStorage.removeItem('adminAuthorized');
  window.location.href = 'login.html';
}

async function apiRequest(endpoint, options = {}) {
  const token = (endpoint.startsWith('/admin') && sessionStorage.getItem('adminToken')) || localStorage.getItem('authToken');
  const headers = {
    'Content-Type': 'application/json',
    ...(token ? { Authorization: `Bearer ${token}` } : {}),
    ...(options.headers || {})
  };
  const response = await fetch(`${API_CONFIG.baseUrl}${endpoint}`, { ...options, headers });
  if (!response.ok) {
    const err = await response.json().catch(() => ({}));
    const e = new Error(err.error || err.message || `HTTP ${response.status}`);
    e.status = response.status;
    throw e;
  }
  return response.json();
}

async function syncFromServer() {
  if (!API_CONFIG.baseUrl || window.location.protocol === 'file:') {
    SERVER_ONLINE = false;
    return;
  }
  try {
    const ctl = new AbortController();
    const timer = setTimeout(() => ctl.abort(), 15000);
    const data = await apiRequest('/matches', { signal: ctl.signal });
    clearTimeout(timer);
    const rawMatches = Array.isArray(data) ? data : (Array.isArray(data?.matches) ? data.matches : null);
    if (!rawMatches) throw new Error('bad response');
    SERVER_ONLINE = true;
    saveMatches(filterActiveMatches(rawMatches.map(normalizeServerMatch)));
  } catch (_) {
    SERVER_ONLINE = false;
    return;
  }
  if (!isGateStaffUser() && !isAdminUser()) {
    try {
      const srvData = await apiRequest('/tickets');
      const rawList = Array.isArray(srvData) ? srvData : (Array.isArray(srvData?.tickets) ? srvData.tickets : null);
      if (Array.isArray(rawList)) {
        const user = getCurrentUser();
        const normalized = rawList.map(t => normalizeServerTicket(t, null, user, null));
        saveTickets(normalized);
      }
    } catch (_) {}
  }
}

function requireLogin() {
  if (isUserAuthenticated()) return true;
  localStorage.setItem('returnTo', getCurrentPageName() || 'index.html');
  window.location.href = 'login.html';
  return false;
}

function getMatches() {
  ensureMatchesVersion();
  try {
    const raw = localStorage.getItem('kickTicketMatches');
    if (raw) {
      const parsed = JSON.parse(raw);
      if (Array.isArray(parsed)) {
        const active = filterActiveMatches(parsed);
        if (active.length !== parsed.length) saveMatches(active);
        return active;
      }
    }
  } catch (_) {}
  const fallback = filterActiveMatches(DEFAULT_MATCHES);
  saveMatches(fallback);
  return fallback;
}

function saveMatches(matches) {
  localStorage.setItem('kickTicketMatches', JSON.stringify(filterActiveMatches(matches)));
  localStorage.setItem('kickTicketMatchesVersion', MATCHES_VERSION);
}

function getTickets() {
  ensureMatchesVersion();
  try {
    const raw = localStorage.getItem('kickTicketUserTickets');
    if (raw) {
      const parsed = JSON.parse(raw);
      if (Array.isArray(parsed)) return parsed;
    }
  } catch (_) {}
  localStorage.setItem('kickTicketUserTickets', JSON.stringify(DEFAULT_TICKETS));
  return DEFAULT_TICKETS;
}

function saveTickets(tickets) {
  localStorage.setItem('kickTicketUserTickets', JSON.stringify(tickets));
}

function parseSeat(seatStr) {
  const clean = (seatStr || 'Section FIRST, Row 1, Seat 1').replace(/·/g, ',');
  const m = clean.match(/Section\s+([^,]+),\s*Row\s+([^,]+),\s*Seat\s+(.+)/i);
  if (m) {
    return { section: m[1].trim().toUpperCase(), row: m[2].trim(), seat: m[3].trim(), label: `Section ${m[1].trim().toUpperCase()}, Row ${m[2].trim()}, Seat ${m[3].trim()}` };
  }
  return { section: 'FIRST', row: '1', seat: '1', label: 'Section FIRST, Row 1, Seat 1' };
}

function formatSeatDisplay(seatObj) {
  const tierName = TIER_CONFIG[seatObj.section]?.name || `Section ${seatObj.section}`;
  return `${tierName} · Row ${seatObj.row} · Seat ${seatObj.seat}`;
}

function getSelectedMatch() {
  const matches = getMatches();
  const id = localStorage.getItem('selectedMatch') || matches[0]?.id;
  return matches.find(m => String(m.id) === String(id)) || matches[0];
}

function openUpdateProfileModal(onSaved) {
  const user = getCurrentUser();
  if (!user) {
    window.location.href = 'login.html';
    return;
  }

  let modal = document.getElementById('kt-update-profile-modal');
  if (!modal) {
    modal = document.createElement('div');
    modal.id = 'kt-update-profile-modal';
    modal.className = 'kt-modal-backdrop';
    modal.hidden = true;
    modal.innerHTML = `
      <div class="kt-modal-card" role="dialog" aria-modal="true" aria-labelledby="kt-up-title">
        <div class="row" style="justify-content:space-between;align-items:center">
          <h3 id="kt-up-title" style="margin:0;font-size:18px">Update Profile</h3>
          <button type="button" class="btn sm alt" id="kt-up-close">Close</button>
        </div>
        <form id="kt-up-form" style="display:flex;flex-direction:column;gap:12px">
          <div class="kt-field">
            <label for="kt-up-name">Full Name</label>
            <input type="text" id="kt-up-name" required placeholder="Your name" />
          </div>
          <div class="kt-field">
            <label for="kt-up-username">Username (optional)</label>
            <input type="text" id="kt-up-username" placeholder="@username or username" />
          </div>
          <div class="kt-field">
            <label for="kt-up-phone">Phone Number</label>
            <input type="tel" id="kt-up-phone" placeholder="01xxxxxxxxx" />
          </div>
          <div class="kt-field">
            <label for="kt-up-email">Email (Gmail)</label>
            <input type="email" id="kt-up-email" readonly style="opacity:0.75;cursor:not-allowed" />
          </div>
          <div class="kt-field">
            <label for="kt-up-current-pw">Current Password (required to save)</label>
            <input type="password" id="kt-up-current-pw" required autocomplete="current-password" placeholder="Enter your password" />
            <button type="button" id="kt-up-forgot" style="background:none;border:none;color:#38bdf8;cursor:pointer;padding:0;margin-top:6px;font-size:13px;text-decoration:underline;align-self:flex-start">نسيت كلمة السر؟</button>
          </div>
          <div id="kt-up-err" style="color:#FCA5A5;font-size:13px;min-height:16px"></div>
          <div class="row" style="justify-content:flex-end;gap:8px;margin-top:4px">
            <button type="button" class="btn sm alt" id="kt-up-cancel">Cancel</button>
            <button type="submit" class="btn sm" id="kt-up-save">Save Changes</button>
          </div>
        </form>
      </div>
    `;
    document.body.append(modal);
  }

  const nameInput = modal.querySelector('#kt-up-name');
  const userInput = modal.querySelector('#kt-up-username');
  const phoneInput = modal.querySelector('#kt-up-phone');
  const emailInput = modal.querySelector('#kt-up-email');
  const errBox = modal.querySelector('#kt-up-err');
  const form = modal.querySelector('#kt-up-form');
  const currentPwInput = modal.querySelector('#kt-up-current-pw');
  currentPwInput.value = '';
  if (typeof attachPasswordEyeToggle === 'function' && !currentPwInput.dataset.eye) {
    currentPwInput.dataset.eye = '1';
    try { attachPasswordEyeToggle(currentPwInput); } catch (_) {}
  }
  modal.querySelector('#kt-up-forgot').onclick = () => {
    localStorage.setItem('returnTo', getCurrentPageName() || 'index.html');
    window.location.href = 'login.html?forgot=1';
  };

  nameInput.value = user.name || '';
  userInput.value = user.username || '';
  phoneInput.value = user.phone || '';
  emailInput.value = user.email || '';
  errBox.textContent = '';
  modal.hidden = false;
  nameInput.focus();

  const closeModal = () => { modal.hidden = true; };
  modal.querySelector('#kt-up-close').onclick = closeModal;
  modal.querySelector('#kt-up-cancel').onclick = closeModal;
  modal.onclick = e => { if (e.target === modal) closeModal(); };

  form.onsubmit = async e => {
    e.preventDefault();
    errBox.textContent = '';
    const updatedName = nameInput.value.trim();
    const updatedUsername = userInput.value.trim();
    const updatedPhone = phoneInput.value.trim();
    if (!updatedName) {
      errBox.textContent = 'Please enter your name.';
      return;
    }

    const nextUser = {
      ...user,
      name: updatedName,
      username: updatedUsername,
      phone: updatedPhone
    };

    const currentPassword = currentPwInput.value;
    if (!currentPassword) {
      errBox.textContent = 'اكتب كلمة السر الحالية علشان تحفظ التعديلات.';
      currentPwInput.focus();
      return;
    }

    if (!isAdminUser(user) && !isGateStaffUser(user)) {
      const saveBtn = modal.querySelector('#kt-up-save');
      saveBtn.disabled = true;
      try {
        const res = await apiRequest('/profile', {
          method: 'PUT',
          body: JSON.stringify({
            email: user.email,
            name: updatedName,
            username: updatedUsername,
            phone: updatedPhone,
            current_password: currentPassword
          })
        });
        if (res?.user) Object.assign(nextUser, res.user);
      } catch (err) {
        saveBtn.disabled = false;
        if (err.status === 403) {
          errBox.textContent = 'كلمة السر غير صحيحة. جرّب تاني أو اضغط "نسيت كلمة السر؟".';
          currentPwInput.select();
        } else if (err.status === 401) {
          errBox.textContent = 'انتهت الجلسة. سجّل دخول تاني.';
        } else if (err.status === 400) {
          errBox.textContent = 'اكتب كلمة السر الحالية علشان تحفظ التعديلات.';
        } else {
          errBox.textContent = 'حصلت مشكلة ومتحفظش التعديل. جرّب تاني.';
        }
        return;
      }
      saveBtn.disabled = false;
    }

    localStorage.setItem('currentUser', JSON.stringify(nextUser));
    closeModal();
    if (typeof onSaved === 'function') onSaved(nextUser);
  };
}

function updateNavbarAuth() {
  const nav = document.querySelector('.nav');
  if (!nav) return;

  nav.querySelectorAll('#admin-nav-link, a[href="admin.html"], a[href="gate.html"]').forEach(el => el.remove());

  if (isAdminUser()) {
    nav.querySelectorAll('a').forEach(a => {
      if (!a.classList.contains('logo')) a.remove();
    });
    const logo = nav.querySelector('a.logo');
    if (logo) logo.setAttribute('href', 'admin.html');
  } else if (isGateStaffUser()) {
    nav.querySelectorAll('a[href="my-tickets.html"], a[href="tickets.html"]').forEach(el => el.remove());
    nav.querySelectorAll('a').forEach(a => {
      const href = a.getAttribute('href') || '';
      if (!a.classList.contains('logo') && href !== 'index.html' && href !== 'gate.html') a.remove();
    });
  }

  const user = getCurrentUser();
  const authed = isUserAuthenticated();
  const initials = authed ? getUserInitials(user) : 'GF';
  const displayName = authed ? (user?.name || user?.email || 'Account') : 'Guest Fan';
  const displayEmail = authed ? (user?.email || '') : 'Not signed in';

  let wrap = nav.querySelector('.profile-menu-wrap');
  if (!wrap) {
    wrap = document.createElement('div');
    wrap.className = 'profile-menu-wrap';
    const loginLink = nav.querySelector('a[href="login.html"]');
    if (loginLink) loginLink.replaceWith(wrap);
    else nav.append(wrap);
  }

  wrap.innerHTML = `
    <button class="profile-avatar-btn" type="button" title="${esc(displayName)}" aria-label="My account">${esc(initials)}</button>
  `;

  const btn = wrap.querySelector('.profile-avatar-btn');
  if (getCurrentPageName() === 'account.html') btn.setAttribute('aria-current', 'page');
  btn.addEventListener('click', () => {
    if (authed) {
      window.location.href = 'account.html';
    } else {
      localStorage.setItem('returnTo', getCurrentPageName() || 'index.html');
      window.location.href = 'login.html';
    }
  });
}

/* ===== Account page ===== */
function initAccountPage() {
  const box = document.getElementById('account-page');
  if (!box) return;
  const user = getCurrentUser();
  if (!user) return;

  const role = isAdminUser(user) ? 'Admin' : isGateStaffUser(user) ? 'Gate Staff' : 'Fan';
  const username = user.username ? '@' + String(user.username).replace(/^@/, '') : '';
  let ticketsCount = 0;
  try { ticketsCount = (getTickets() || []).length; } catch (_) {}

  box.innerHTML = `
    <div class="kt-account-head">
      <span class="kt-account-avatar">${esc(getUserInitials(user))}</span>
      <div class="kt-account-names">
        <h1>${esc(user.name || user.email || 'My Account')}</h1>
        ${username ? `<span class="muted">${esc(username)}</span>` : ''}
      </div>
    </div>

    <div class="kt-account-grid">
      <div class="kt-account-item"><span>👤 Full name</span><b>${esc(user.name || '—')}</b></div>
      <div class="kt-account-item"><span>🔖 Username</span><b>${esc(username || '—')}</b></div>
      <div class="kt-account-item"><span>📧 Email</span><b>${esc(user.email || '—')}</b></div>
      <div class="kt-account-item"><span>📱 Phone</span><b>${esc(user.phone || '—')}</b></div>
      <div class="kt-account-item"><span>🛡️ Account type</span><b>${esc(role)}</b></div>
      ${role === 'Fan' ? `<div class="kt-account-item"><span>🎟️ My tickets</span><b>${ticketsCount}</b></div>` : ''}
    </div>

    <div class="kt-account-actions">
      <button class="btn" type="button" id="account-update">✏️ Update Profile</button>
      <button class="btn alt kt-logout-btn" type="button" id="account-logout">🚪 Logout</button>
    </div>
  `;

  box.querySelector('#account-update').addEventListener('click', () => {
    openUpdateProfileModal(() => {
      updateNavbarAuth();
      initAccountPage();
    });
  });
  box.querySelector('#account-logout').addEventListener('click', performLogout);
}

function applyMatchAndSeatBindings() {
  const match = getSelectedMatch();
  if (match) {
    document.querySelectorAll('[data-match-title]').forEach(el => { el.innerHTML = renderMatchTitleInline(match.homeTeam, match.awayTeam); });
    document.querySelectorAll('[data-match-details]').forEach(el => { el.textContent = `${match.tournament} · ${match.dateLabel}`; });
    document.querySelectorAll('[data-match-venue]').forEach(el => { el.textContent = match.venue; });
  }
  const seat = parseSeat(localStorage.getItem('selectedSeat'));
  const tierName = TIER_CONFIG[seat.section]?.name || `Section ${seat.section}`;
  document.querySelectorAll('[data-match-seat]').forEach(el => { el.textContent = formatSeatDisplay(seat); });
  document.querySelectorAll('[data-seat-section]').forEach(el => (el.textContent = tierName));
  document.querySelectorAll('[data-seat-row]').forEach(el => (el.textContent = seat.row));
  document.querySelectorAll('[data-seat-number]').forEach(el => (el.textContent = seat.seat));
}

function initAuthPage() {
  document.querySelectorAll('.tabs button').forEach(tab => {
    tab.addEventListener('click', () => {
      document.querySelectorAll('.tabs button').forEach(b => b.setAttribute('aria-selected', b === tab));
      document.querySelectorAll('[data-reg]').forEach(el => (el.hidden = tab.dataset.tab !== 'register'));
      const go = document.getElementById('auth-go');
      if (go) go.textContent = tab.dataset.tab === 'register' ? 'Create account' : 'Log in';
    });
  });

  const authForm = document.querySelector('form.auth');
  if (!authForm) return;

  const tabsBar = document.querySelector('.tabs');
  const errEl = document.createElement('p');
  errEl.setAttribute('role', 'alert');
  errEl.style.cssText = 'color:#FCA5A5;margin:0;font-size:14px';
  document.getElementById('auth-go')?.before(errEl);

  const pwInput = document.getElementById('pw');
  if (pwInput) attachPasswordEyeToggle(pwInput);

  if (pwInput && !document.getElementById('forgot-password-view')) {
    const forgotLinkWrap = document.createElement('div');
    forgotLinkWrap.className = 'kt-forgot-row';
    forgotLinkWrap.innerHTML = `<button type="button" id="forgot-password-link" style="background:none;border:none;color:#38bdf8;cursor:pointer;padding:0;font-size:13px;text-decoration:underline">نسيت كلمة السر؟ (OTP)</button>`;
    const pwContainer = pwInput.closest('.kt-pw-wrap') || pwInput;
    pwContainer.insertAdjacentElement('afterend', forgotLinkWrap);

    const recoveryView = document.createElement('div');
    recoveryView.id = 'forgot-password-view';
    recoveryView.hidden = true;
    recoveryView.style.cssText = 'display:flex;flex-direction:column;gap:14px;padding:6px 0';
    recoveryView.innerHTML = `
      <div style="display:flex;justify-content:space-between;align-items:center;gap:8px">
        <div>
          <h2 style="margin:0;font-size:20px">استعادة كلمة السر</h2>
          <div class="muted" style="font-size:13px;margin-top:2px">أدخل الجيميل لإرسال رمز تحقق صالح لمدة 3 دقائق</div>
        </div>
        <button type="button" class="btn sm alt" id="fp-back-login">العودة للدخول</button>
      </div>

      <div style="display:flex;flex-direction:column;gap:6px">
        <label for="fp-contact" style="font-size:13px;font-weight:600">الجيميل</label>
        <input type="text" id="fp-contact" placeholder="example@gmail.com" style="width:100%;padding:10px 12px;border-radius:10px;border:1px solid var(--line);background:var(--card);color:var(--text)" />
      </div>

      <div style="display:flex;gap:8px;flex-wrap:wrap;align-items:center">
        <button type="button" class="btn" id="fp-send-otp">إرسال الرمز</button>
        <span id="fp-timer" style="font-size:13px;font-weight:700;color:#38bdf8"></span>
      </div>

      <div id="fp-msg" style="font-size:13px;color:#93c5fd;min-height:18px"></div>

      <div id="fp-step2" hidden style="display:flex;flex-direction:column;gap:12px;padding-top:6px;border-top:1px solid var(--line)">
        <div style="display:flex;flex-direction:column;gap:6px">
          <label for="fp-otp" style="font-size:13px;font-weight:600">رمز التحقق (OTP)</label>
          <input type="text" id="fp-otp" maxlength="6" placeholder="أدخل الكود المكون من 6 أرقام" style="width:100%;padding:10px 12px;border-radius:10px;border:1px solid var(--line);background:var(--card);color:var(--text);letter-spacing:3px" />
        </div>
        <div style="display:flex;flex-direction:column;gap:6px">
          <label for="fp-new-pw" style="font-size:13px;font-weight:600">كلمة المرور الجديدة</label>
          <input type="password" id="fp-new-pw" placeholder="أدخل كلمة المرور الجديدة" style="width:100%;padding:10px 12px;border-radius:10px;border:1px solid var(--line);background:var(--card);color:var(--text)" />
        </div>
        <button type="button" class="btn" id="fp-confirm-reset">حفظ كلمة المرور الجديدة</button>
      </div>
    `;
    authForm.parentElement?.append(recoveryView);
    attachPasswordEyeToggle(recoveryView.querySelector('#fp-new-pw'));

    const OTP_WINDOW_SEC = 180;
    let countdownInterval = null;
    let resolvedEmail = '';

    const formatClock = sec => {
      const m = String(Math.floor(sec / 60)).padStart(2, '0');
      const s = String(sec % 60).padStart(2, '0');
      return `${m}:${s}`;
    };

    const sendBtn = recoveryView.querySelector('#fp-send-otp');
    const timerEl = recoveryView.querySelector('#fp-timer');
    const msgEl = recoveryView.querySelector('#fp-msg');
    const step2El = recoveryView.querySelector('#fp-step2');

    const startCountdown = () => {
      if (countdownInterval) clearInterval(countdownInterval);
      let left = OTP_WINDOW_SEC;
      sendBtn.disabled = true;
      sendBtn.textContent = 'إعادة إرسال الرمز';
      timerEl.style.color = '#38bdf8';
      timerEl.textContent = `الرمز صالح خلال ${formatClock(left)}`;

      countdownInterval = setInterval(() => {
        left -= 1;
        if (left > 0) {
          timerEl.textContent = `الرمز صالح خلال ${formatClock(left)}`;
        } else {
          clearInterval(countdownInterval);
          countdownInterval = null;
          timerEl.style.color = '#FCA5A5';
          timerEl.textContent = 'انتهت مدة الـ 3 دقائق — يمكنك إعادة إرسال رمز جديد الآن';
          sendBtn.disabled = false;
        }
      }, 1000);
    };

    const showRecoveryScreen = () => {
      authForm.hidden = true;
      if (tabsBar) tabsBar.hidden = true;
      recoveryView.hidden = false;
      const curEm = document.getElementById('em')?.value?.trim();
      const fpContact = recoveryView.querySelector('#fp-contact');
      if (curEm && fpContact && !fpContact.value) fpContact.value = curEm;
      msgEl.textContent = '';
      msgEl.style.color = '#93c5fd';
      fpContact?.focus();
    };

    const showLoginScreen = () => {
      recoveryView.hidden = true;
      authForm.hidden = false;
      if (tabsBar) tabsBar.hidden = false;
      errEl.textContent = '';
    };

    forgotLinkWrap.querySelector('#forgot-password-link').addEventListener('click', showRecoveryScreen);
    if (new URLSearchParams(window.location.search).get('forgot') === '1') {
      showRecoveryScreen();
      const contactInput = recoveryView.querySelector('#fp-contact');
      const savedUser = getCurrentUser();
      if (contactInput && savedUser?.email && !contactInput.value) contactInput.value = savedUser.email;
    }
    recoveryView.querySelector('#fp-back-login').addEventListener('click', showLoginScreen);

    sendBtn.addEventListener('click', async () => {
      const contact = recoveryView.querySelector('#fp-contact').value.trim();
      msgEl.style.color = '#93c5fd';
      msgEl.textContent = '';
      if (!contact) {
        msgEl.style.color = '#FCA5A5';
        msgEl.textContent = 'أدخل الجيميل أولاً';
        return;
      }
      sendBtn.disabled = true;
      try {
        const body = contact.includes('@') ? { email: contact } : { phone: contact };
        const res = await apiRequest('/auth/forgot-password', { method: 'POST', body: JSON.stringify(body) });
        resolvedEmail = res.email || contact;
        step2El.hidden = false;
        msgEl.style.color = '#4ade80';
        msgEl.textContent = res.devOtp
          ? `${res.message} — كود الاختبار: ${res.devOtp}`
          : (res.message || 'تم إرسال الرمز إلى الجيميل، أدخله خلال 3 دقائق');
        startCountdown();
      } catch (err) {
        sendBtn.disabled = false;
        msgEl.style.color = '#FCA5A5';
        msgEl.textContent = err.message || 'تعذر إرسال الرمز';
      }
    });

    recoveryView.querySelector('#fp-confirm-reset').addEventListener('click', async () => {
      const otp = recoveryView.querySelector('#fp-otp').value.trim();
      const newPassword = recoveryView.querySelector('#fp-new-pw').value;
      if (!otp || !newPassword) {
        msgEl.style.color = '#FCA5A5';
        msgEl.textContent = 'أدخل رمز OTP وكلمة المرور الجديدة';
        return;
      }
      try {
        const res = await apiRequest('/auth/reset-password', {
          method: 'POST',
          body: JSON.stringify({ email: resolvedEmail, otp, newPassword })
        });
        if (countdownInterval) clearInterval(countdownInterval);
        timerEl.textContent = '';
        sendBtn.disabled = false;
        sendBtn.textContent = 'إرسال الرمز';
        msgEl.style.color = '#4ade80';
        msgEl.textContent = `${res.message || 'تم تحديث كلمة المرور بنجاح'} — يمكنك الآن العودة وتسجيل الدخول.`;
        const emField = document.getElementById('em');
        const pwField = document.getElementById('pw');
        if (emField && resolvedEmail) emField.value = resolvedEmail;
        if (pwField && newPassword) pwField.value = newPassword;
      } catch (err) {
        msgEl.style.color = '#FCA5A5';
        msgEl.textContent = err.message || 'تعذر تغيير كلمة المرور';
      }
    });
  }

  authForm.addEventListener('submit', async event => {
    event.preventDefault();
    errEl.textContent = '';
    const mode = document.querySelector('.tabs button[aria-selected="true"]')?.dataset.tab || 'login';
    const email = document.getElementById('em')?.value?.trim() || '';
    const password = document.getElementById('pw')?.value || '';
    const name = document.getElementById('fn')?.value?.trim() || email.split('@')[0] || 'Fan';
    const phone = document.getElementById('ph')?.value?.trim() || '';

    if (!email || !password) {
      errEl.textContent = 'أدخل البريد الإلكتروني وكلمة المرور';
      return;
    }

    const emailLower = email.toLowerCase();
    const looksLikeAdminEmail = ADMIN_EMAILS.map(x => x.toLowerCase()).includes(emailLower);
    const looksLikeGateEmail = GATE_STAFF_EMAILS.map(x => x.toLowerCase()).includes(emailLower);

    if (mode === 'login' && (looksLikeAdminEmail || looksLikeGateEmail)) {
      const expectedPass = looksLikeAdminEmail ? GATE_ADMIN_PASS : GATE_STAFF_PASS;
      if (password !== expectedPass) {
        errEl.textContent = 'بيانات الدخول غير صحيحة';
        return;
      }
      localStorage.setItem('currentUser', JSON.stringify({
        name: name || (looksLikeAdminEmail ? 'Admin' : 'Gate Staff'),
        email, phone, isAdmin: looksLikeAdminEmail, isGateStaff: looksLikeGateEmail
      }));
      localStorage.removeItem('returnTo');
      if (looksLikeAdminEmail) {
        localStorage.removeItem('gateSession');
        sessionStorage.setItem('adminAuthorized', 'true');
        window.location.href = 'admin.html';
      } else {
        localStorage.setItem('gateSession', 'true');
        window.location.href = 'gate.html';
      }
      return;
    }

    try {
      const res = await apiRequest(mode === 'register' ? '/auth/register' : '/auth/login', {
        method: 'POST',
        body: JSON.stringify({ name, email, phone, password })
      });
      localStorage.removeItem('gateSession');
      if (res.token) {
        localStorage.setItem('authToken', res.token);
      }
      localStorage.setItem('currentUser', JSON.stringify({
        ...(res.user || { name, email, phone }),
        isAdmin: false,
        isGateStaff: false
      }));
      const back = localStorage.getItem('returnTo');
      localStorage.removeItem('returnTo');
      window.location.href = (back && back !== 'admin.html' && back !== 'gate.html') ? back : 'index.html';
    } catch (err) {
      errEl.textContent = err.message || 'تعذر إتمام العملية';
    }
  });
}

function initMatchesPage() {
  const grid = document.getElementById('matches-grid');
  if (!grid) return;
  const gateMode = isGateStaffUser();
  const matches = getMatches();

  grid.innerHTML = matches.map(m => {
    const hCode = getTeamCode(m.homeTeam);
    const aCode = getTeamCode(m.awayTeam);
    const actionBtn = gateMode
      ? `<a class="btn sm" data-gate-match="${esc(m.id)}" href="gate.html">Verify</a>`
      : `<a class="btn" data-match="${esc(m.id)}" href="seats.html">Book tickets</a>`;
    return `
    <article class="card"
      data-tournament="${esc(m.tournament)}"
      data-date="${esc(m.dateLabel)}"
      data-team="${esc(m.homeTeam)} ${esc(hCode)} vs ${esc(m.awayTeam)} ${esc(aCode)}"
      data-venue="${esc(m.venue)}">
      <div class="muted">${esc(m.tournament)} · ${esc(m.dateLabel)}</div>
      <div class="teams">${renderTeamLabel(m.homeTeam)} <span class="muted" style="font-size:15px">vs</span> ${renderTeamLabel(m.awayTeam)}</div>
      <div class="muted">${esc(m.venue)}</div>
      ${gateMode ? '' : `<div class="muted" style="font-size:13px">1st: EGP 200 · 2nd: EGP 100 · 3rd: EGP 75</div>`}
      <div class="row">${gateMode ? `<span class="muted">Ticket verification</span>` : `<b>From EGP 75</b>`}${actionBtn}</div>
    </article>
  `;
  }).join('');

  grid.querySelectorAll('[data-match]').forEach(link => {
    link.addEventListener('click', () => localStorage.setItem('selectedMatch', link.dataset.match));
  });
  grid.querySelectorAll('[data-gate-match]').forEach(link => {
    link.addEventListener('click', () => localStorage.setItem('gateSelectedMatchId', link.dataset.gateMatch));
  });

  const filters = document.getElementById('match-filters');
  const search = document.getElementById('match-search');
  const status = document.getElementById('search-status');
  const tournamentSelect = document.getElementById('tournament-select');
  if (tournamentSelect) {
    const names = [...new Set(matches.map(m => m.tournament).filter(Boolean))];
    const current = tournamentSelect.value;
    tournamentSelect.innerHTML = '<option value="ALL">All tournaments</option>' +
      names.map(n => `<option value="${esc(n)}">${esc(n)}</option>`).join('');
    if (names.includes(current)) tournamentSelect.value = current;
  }
  if (!filters || !search) return;

  let activeFilter = 'team';
  const placeholders = { tournament: 'Search tournament', date: 'Search date (e.g. 8/12 or Tue)', team: 'Search team (e.g. AHLY, ZSC)', venue: 'Search venue' };
  const norm = v => (v || '').toLocaleLowerCase('en').replace(/\s+/g, ' ').trim();

  const applyFilter = () => {
    const q = norm(search.value);
    const selectedTournament = tournamentSelect ? tournamentSelect.value : 'ALL';
    const cards = [...grid.querySelectorAll('.card')];
    let visible = 0;
    cards.forEach(card => {
      const tournamentOk = !selectedTournament || selectedTournament === 'ALL' || card.dataset.tournament === selectedTournament;
      const target = activeFilter === 'team' ? card.dataset.team : activeFilter === 'venue' ? card.dataset.venue : activeFilter === 'date' ? card.dataset.date : activeFilter === 'tournament' ? card.dataset.tournament : card.textContent;
      const ok = tournamentOk && (!q || norm(target).includes(q));
      card.hidden = !ok;
      if (ok) visible++;
    });
    if (status) {
      const tLabel = selectedTournament && selectedTournament !== 'ALL' ? ` in ${selectedTournament}` : '';
      status.textContent = q ? (visible === 1 ? `1 match found${tLabel}` : `${visible} matches found${tLabel}`) : `${visible} upcoming matches${tLabel}`;
    }
  };

  if (tournamentSelect) tournamentSelect.addEventListener('change', applyFilter);
  search.addEventListener('input', applyFilter);
  filters.addEventListener('submit', e => { e.preventDefault(); applyFilter(); });
  filters.querySelectorAll('[data-filter]').forEach(btn => {
    btn.addEventListener('click', () => {
      activeFilter = btn.dataset.filter;
      filters.querySelectorAll('[data-filter]').forEach(b => b.setAttribute('aria-pressed', b === btn));
      search.placeholder = placeholders[activeFilter];
      search.focus();
      applyFilter();
    });
  });
  applyFilter();
}

function initSeatsPage() {
  const seatsContainer = document.getElementById('seats-container') || document.querySelector('.seats');
  const continueBtn = document.getElementById('continue-booking');
  const out = document.getElementById('selection');
  const tierTabs = document.getElementById('tier-tabs');
  const rowSelect = document.getElementById('row-select');
  const tierHeading = document.getElementById('tier-heading');
  const tierAvail = document.getElementById('tier-availability');
  const priceEl = document.getElementById('seat-price') || document.querySelector('aside .row b');
  if (!seatsContainer) return;

  const match = getSelectedMatch();
  if (!match || isMatchExpired(match)) {
    window.location.href = 'index.html';
    return;
  }
  let activeTier = 'FIRST';
  let activeRow = 1;
  localStorage.removeItem('selectedSeat');

  const normSeatKey = s => normalizeSeatLabel(s).toLowerCase();
  const takenSet = new Set((match?.takenSeats || []).map(normSeatKey));
  const heldSet = new Set((match?.heldSeats || []).map(normSeatKey));

  const getTierInfo = tierKey => {
    const base = TIER_CONFIG[tierKey];
    const srv = match?.tiers?.[tierKey];
    return { ...base, price: srv?.price ?? base.price, capacity: srv?.capacity ?? base.capacity, sold: srv?.sold ?? 0, rows: srv?.rows ?? base.rows, cols: srv?.cols ?? base.cols };
  };

  let stadiumCard = document.getElementById('kt-stadium-map');
  if (!stadiumCard && seatsContainer.parentElement) {
    stadiumCard = document.createElement('div');
    stadiumCard.id = 'kt-stadium-map';
    stadiumCard.className = 'kt-stadium-card';
    stadiumCard.innerHTML = `
      <div class="kt-stadium-head">
        <b style="font-size:13px">Stadium Stand Map</b>
        <span class="muted" style="font-size:12px">Click any stand to select tier</span>
      </div>
      <div class="kt-stadium-diagram">
        <button type="button" class="kt-stand-box kt-stand-first" data-map-tier="FIRST">
          <div class="kt-stand-title">1st Class · Main VIP Side</div>
          <div class="kt-stand-sub">EGP 200</div>
        </button>
        <button type="button" class="kt-stand-box kt-stand-third-l" data-map-tier="THIRD">
          <div class="kt-stand-title">3rd Class · Left</div>
        </button>
        <div class="kt-pitch-box">
          <span>PITCH</span>
          <span class="muted" style="font-size:10px">${esc(getTeamCode(match.homeTeam))} vs ${esc(getTeamCode(match.awayTeam))}</span>
        </div>
        <button type="button" class="kt-stand-box kt-stand-third-r" data-map-tier="THIRD">
          <div class="kt-stand-title">3rd Class · Right</div>
        </button>
        <button type="button" class="kt-stand-box kt-stand-second" data-map-tier="SECOND">
          <div class="kt-stand-title">2nd Class · Opposite Stand</div>
          <div class="kt-stand-sub">EGP 100</div>
        </button>
      </div>
    `;
    seatsContainer.parentElement.insertBefore(stadiumCard, seatsContainer);

    stadiumCard.querySelectorAll('[data-map-tier]').forEach(box => {
      box.addEventListener('click', () => {
        const targetTier = box.dataset.mapTier;
        const tabBtn = tierTabs?.querySelector(`[data-tier="${targetTier}"]`);
        if (tabBtn) {
          tabBtn.click();
        } else {
          activeTier = targetTier;
          activeRow = 1;
          localStorage.removeItem('selectedSeat');
          if (out) out.textContent = 'No seat selected';
          if (continueBtn) continueBtn.disabled = true;
          renderRowsDropdown();
          renderSeatsForRow();
        }
      });
    });
  }

  const syncStadiumHighlight = () => {
    if (!stadiumCard) return;
    stadiumCard.querySelectorAll('[data-map-tier]').forEach(box => {
      box.classList.toggle('is-active', box.dataset.mapTier === activeTier);
    });
  };

  const renderRowsDropdown = () => {
    if (!rowSelect) return;
    const info = getTierInfo(activeTier);
    rowSelect.innerHTML = Array.from({ length: info.rows }, (_, i) => `<option value="${i + 1}">Row ${i + 1}</option>`).join('');
    rowSelect.value = String(activeRow);
  };

  const renderSeatsForRow = () => {
    const info = getTierInfo(activeTier);
    if (tierHeading) tierHeading.textContent = `${info.name} (EGP ${info.price})`;
    if (tierAvail) tierAvail.textContent = `${Math.max(0, info.capacity - info.sold).toLocaleString('en-US')} of ${info.capacity.toLocaleString('en-US')} tickets available`;
    if (priceEl) priceEl.textContent = `EGP ${info.price}`;
    syncStadiumHighlight();

    let html = '';
    for (let start = 1; start <= info.cols; start += 10) {
      html += '<div class="seat-row">';
      for (let s = start; s < start + 10 && s <= info.cols; s++) {
        const label = `Section ${activeTier}, Row ${activeRow}, Seat ${s}`;
        const key = normSeatKey(label);
        const isTaken = takenSet.has(key);
        const isHeld = heldSet.has(key);
        const cls = isTaken ? 'seat taken' : isHeld ? 'seat held' : 'seat';
        const dis = (isTaken || isHeld) ? 'disabled' : '';
        html += `<button aria-label="${label}" aria-pressed="false" class="${cls}" ${dis} type="button" title="${isTaken ? 'Taken seat' : `Seat ${s}`}" style="font-size:11px;font-weight:600;color:#ffffff">${s}</button>`;
      }
      html += '</div>';
    }
    seatsContainer.innerHTML = html;

    seatsContainer.querySelectorAll('.seat:not(:disabled)').forEach(seat => {
      seat.addEventListener('click', () => {
        seatsContainer.querySelectorAll('.seat.selected').forEach(s => { s.classList.remove('selected'); s.setAttribute('aria-pressed', 'false'); });
        seat.classList.add('selected');
        seat.setAttribute('aria-pressed', 'true');
        const label = seat.getAttribute('aria-label');
        if (out) out.textContent = formatSeatDisplay(parseSeat(label));
        localStorage.setItem('selectedSeat', label);
        if (continueBtn) continueBtn.disabled = false;
      });
    });
  };

  if (tierTabs) {
    tierTabs.querySelectorAll('[data-tier]').forEach(btn => {
      btn.addEventListener('click', () => {
        activeTier = btn.dataset.tier;
        activeRow = 1;
        localStorage.removeItem('selectedSeat');
        if (out) out.textContent = 'No seat selected';
        if (continueBtn) continueBtn.disabled = true;
        tierTabs.querySelectorAll('[data-tier]').forEach(b => b.setAttribute('aria-pressed', b === btn));
        renderRowsDropdown();
        renderSeatsForRow();
      });
    });
  }

  if (rowSelect) {
    rowSelect.addEventListener('change', () => {
      activeRow = Number(rowSelect.value) || 1;
      localStorage.removeItem('selectedSeat');
      if (out) out.textContent = 'No seat selected';
      if (continueBtn) continueBtn.disabled = true;
      renderSeatsForRow();
    });
  }

  if (continueBtn) {
    continueBtn.disabled = true;
    continueBtn.addEventListener('click', async () => {
      const label = localStorage.getItem('selectedSeat');
      if (!label) return;
      window.location.href = 'checkout.html';
    });
  }

  renderRowsDropdown();
  renderSeatsForRow();
}

function initCheckoutPage() {
  const form = document.querySelector('form[action="ticket.html"]');
  if (!form) return;

  const match = getSelectedMatch();
  if (!match || isMatchExpired(match)) {
    window.location.href = 'index.html';
    return;
  }
  const seatLabel = localStorage.getItem('selectedSeat') || 'Section FIRST, Row 1, Seat 1';
  const seatObj = parseSeat(seatLabel);
  const unitPrice = getSeatPrice(seatObj.label, match.basePrice);
  const priceText = `EGP ${unitPrice}`;
  const payBtn = form.querySelector('button[type="submit"]');
  const totalEl = document.querySelector('.card .row b');
  if (payBtn) payBtn.textContent = `Pay ${priceText}`;
  if (totalEl) totalEl.textContent = priceText;

  const warnBox = document.querySelector('.warn');
  let seconds = 10 * 60;
  if (warnBox) {
    const tick = () => {
      const m = String(Math.floor(seconds / 60)).padStart(2, '0');
      const s = String(seconds % 60).padStart(2, '0');
      warnBox.textContent = `Seat held for ${m}:${s} minutes`;
      if (seconds > 0) seconds--;
    };
    tick();
    setInterval(tick, 1000);
  }

  form.addEventListener('submit', async event => {
    event.preventDefault();
    const user = getCurrentUser();
    const cardHolder = document.getElementById('nm')?.value?.trim();

    if (SERVER_ONLINE) {
      const digits = (document.getElementById('cn')?.value || '').replace(/\D/g, '');
      payBtn.disabled = true;
      try {
        const res = await apiRequest('/orders', {
          method: 'POST',
          body: JSON.stringify({
            matchId: match.id,
            seat: seatObj.label,
            cardHolder: cardHolder || user?.name || 'Fan',
            cardLast4: digits.slice(-4),
            userEmail: user?.email || ''
          })
        });
        const firstSrvTicket = Array.isArray(res?.tickets) ? res.tickets[0] : (res?.ticket || res);
        if (!firstSrvTicket?.code) {
          throw new Error('لم يتم استلام كود التذكرة من السيرفر');
        }
        const savedTicket = normalizeServerTicket(firstSrvTicket, match, user, cardHolder);
        saveTickets([savedTicket, ...getTickets().filter(t => t.code !== savedTicket.code)]);
        localStorage.setItem('activeTicketCode', savedTicket.code);

        const matches = getMatches();
        const idx = matches.findIndex(m => String(m.id) === String(match.id));
        if (idx !== -1) {
          matches[idx].takenSeats = [...new Set([...(matches[idx].takenSeats || []).map(normalizeSeatLabel), normalizeSeatLabel(seatObj.label)])];
          saveMatches(matches);
        }

        window.location.href = 'ticket.html';
        return;
      } catch (e) {
        payBtn.disabled = false;
        alert(e.message || 'تعذر إتمام الحجز على السيرفر');
        if (e.status === 409) window.location.href = 'seats.html';
        return;
      }
    }

    const code = `KT-${Math.random().toString(36).substring(2, 8).toUpperCase()}`;
    const newTicket = {
      code, matchId: match.id, matchTitle: `${match.homeTeam} vs ${match.awayTeam}`,
      details: `${match.tournament} · ${match.dateLabel}`, venue: match.venue,
      seat: seatObj.label, seatDisplay: formatSeatDisplay(seatObj),
      holderName: cardHolder || user?.name || 'Fan', price: unitPrice, status: 'Valid'
    };
    saveTickets([newTicket, ...getTickets()]);
    localStorage.setItem('activeTicketCode', code);

    const matches = getMatches();
    const idx = matches.findIndex(m => String(m.id) === String(match.id));
    if (idx !== -1) {
      matches[idx].sold = (Number(matches[idx].sold) || 0) + 1;
      if (matches[idx].tiers?.[seatObj.section]) matches[idx].tiers[seatObj.section].sold = (Number(matches[idx].tiers[seatObj.section].sold) || 0) + 1;
      matches[idx].takenSeats = [...new Set([...(matches[idx].takenSeats || []).map(normalizeSeatLabel), normalizeSeatLabel(seatObj.label)])];
      saveMatches(matches);
    }
    window.location.href = 'ticket.html';
  });
}

function initTicketPage() {
  const box = document.querySelector('.ticket-box');
  if (!box) return;
  const tickets = getTickets();
  const activeCode = localStorage.getItem('activeTicketCode');
  const ticket = tickets.find(t => t.code === activeCode) || tickets[0];
  if (!ticket) return;

  const titleEl = box.querySelector('[data-match-title]');
  const detailsEl = box.querySelector('[data-match-details]');
  if (titleEl) titleEl.innerHTML = renderMatchTitleFromString(ticket.matchTitle);
  if (detailsEl) detailsEl.textContent = `${ticket.details} · Code: ${ticket.code}`;

  const qrEl = box.querySelector('#ticket-qr');
  if (qrEl && window.renderQr) {
    try { renderQr(qrEl, ticket.code); } catch (_) { qrEl.textContent = ticket.code; }
  }

  const seat = parseSeat(ticket.seat);
  const tierName = TIER_CONFIG[seat.section]?.name || `Section ${seat.section}`;
  box.querySelectorAll('[data-seat-section]').forEach(el => (el.textContent = tierName));
  box.querySelectorAll('[data-seat-row]').forEach(el => (el.textContent = seat.row));
  box.querySelectorAll('[data-seat-number]').forEach(el => (el.textContent = seat.seat));

  const statusEl = box.querySelector('.row b[style]');
  if (statusEl) {
    statusEl.textContent = ticket.status;
    statusEl.style.color = ticket.status === 'Used' ? 'var(--muted)' : 'var(--accent)';
  }
}

function initMyTicketsPage() {
  const list = document.getElementById('my-tickets-list');
  if (!list) return;
  const tickets = getTickets();
  if (!tickets.length) {
    list.innerHTML = `<div class="card"><div class="muted">You don't have any tickets yet.</div><a class="btn" href="index.html">Browse matches</a></div>`;
    return;
  }
  list.innerHTML = tickets.map(t => {
    const seatLabel = t.seatDisplay || formatSeatDisplay(parseSeat(t.seat));
    return `
    <article class="card row">
      <div>
        <h2>${renderMatchTitleFromString(t.matchTitle)}</h2>
        <div class="muted">${esc(t.details)} · ${esc(t.venue)} · ${esc(seatLabel)}</div>
        <div class="muted" style="font-size:12px;margin-top:4px">Ticket Code: <b>${esc(t.code)}</b> · EGP ${esc(t.price ?? '')}</div>
      </div>
      <div class="row">
        <span class="chip ${t.status === 'Used' ? 'used' : 'ok'}">${esc(t.status)}</span>
        <a class="btn sm" data-ticket-code="${esc(t.code)}" href="ticket.html">View QR</a>
      </div>
    </article>`;
  }).join('');
  list.querySelectorAll('[data-ticket-code]').forEach(btn => {
    btn.addEventListener('click', () => localStorage.setItem('activeTicketCode', btn.dataset.ticketCode));
  });
}

function initGatePage() {
  const codeInput = document.querySelector('input[aria-label="Ticket code"]');
  const validateBtn = [...document.querySelectorAll('button')].find(b => b.textContent.trim() === 'Validate');
  const resultCard = document.getElementById('gate-result-card');
  if (!codeInput || !validateBtn || !resultCard) return;

  const chip = document.getElementById('gate-status-chip');
  const titleEl = document.getElementById('gate-match-title');
  const seatEl = document.getElementById('gate-match-seat');
  const holderEl = document.getElementById('gate-holder-name');
  const confirmBtn = document.getElementById('gate-confirm-btn');
  const qrWrap = document.getElementById('gate-qr-wrap');
  const qrEl = document.getElementById('gate-qr');
  const scanHint = document.getElementById('gate-scan-hint');

  let matchedTicket = null;
  const matches = getMatches();
  const savedMatchId = localStorage.getItem('gateSelectedMatchId');
  let selectedMatchFilter = savedMatchId ? (matches.find(x => String(x.id) === String(savedMatchId)) || null) : null;
  if (savedMatchId) localStorage.removeItem('gateSelectedMatchId');

  let cameraStream = null;
  let scanTimer = null;
  let jsQrLoadingPromise = null;

  const ensureJsQr = () => {
    if (typeof window.jsQR === 'function') return Promise.resolve(window.jsQR);
    if (jsQrLoadingPromise) return jsQrLoadingPromise;
    jsQrLoadingPromise = new Promise(resolve => {
      const s = document.createElement('script');
      s.src = 'https://cdn.jsdelivr.net/npm/jsqr@1.4.0/dist/jsQR.min.js';
      s.async = true;
      s.onload = () => resolve(typeof window.jsQR === 'function' ? window.jsQR : null);
      s.onerror = () => resolve(null);
      document.head.append(s);
    });
    return jsQrLoadingPromise;
  };

  const mainEl = document.querySelector('main');
  if (mainEl && !document.getElementById('gate-matches-list')) {
    const matchesPanel = document.createElement('section');
    matchesPanel.className = 'card';
    matchesPanel.id = 'gate-matches-list';
    matchesPanel.innerHTML = `
      <div class="row">
        <div>
          <h2>Matches</h2>
          <div class="muted" id="gate-active-match-note">${selectedMatchFilter ? `Selected: ${esc(getTeamCode(selectedMatchFilter.homeTeam))} vs ${esc(getTeamCode(selectedMatchFilter.awayTeam))}` : 'All matches'}</div>
        </div>
        <button class="btn sm alt" type="button" id="gate-clear-match">All matches</button>
      </div>
      ${matches.map(m => `
        <div class="row" style="padding:10px 0;border-top:1px solid var(--line)">
          <div>
            <div>${renderMatchTitleInline(m.homeTeam, m.awayTeam)}</div>
            <div class="muted" style="font-size:13px">${esc(m.tournament)} · ${esc(m.dateLabel)} · ${esc(m.venue)}</div>
          </div>
          <button class="btn sm" type="button" data-gate-verify-match="${esc(m.id)}">Verify</button>
        </div>
      `).join('')}
    `;
    mainEl.append(matchesPanel);

    const noteEl = matchesPanel.querySelector('#gate-active-match-note');
    matchesPanel.querySelector('#gate-clear-match')?.addEventListener('click', () => {
      selectedMatchFilter = null;
      if (noteEl) noteEl.textContent = 'All matches';
      codeInput.placeholder = 'Enter or scan ticket code (e.g. KT-TALAEA-001)';
      codeInput.focus();
    });
    matchesPanel.querySelectorAll('[data-gate-verify-match]').forEach(b => {
      b.addEventListener('click', () => {
        const mObj = matches.find(x => String(x.id) === String(b.dataset.gateVerifyMatch));
        selectedMatchFilter = mObj || null;
        if (mObj) {
          const pair = `${getTeamCode(mObj.homeTeam)} vs ${getTeamCode(mObj.awayTeam)}`;
          if (noteEl) noteEl.textContent = `Selected: ${pair}`;
          codeInput.placeholder = `Scan or enter code for ${pair}`;
          codeInput.focus();
          codeInput.scrollIntoView({ behavior: 'smooth', block: 'center' });
        }
      });
    });
  }

  let camBtn = document.getElementById('gate-camera-btn');
  let camBox = document.getElementById('gate-camera-box');
  if (scanHint && !camBtn) {
    camBtn = document.createElement('button');
    camBtn.type = 'button';
    camBtn.className = 'btn sm';
    camBtn.id = 'gate-camera-btn';
    camBtn.textContent = 'Scan QR Camera';

    camBox = document.createElement('div');
    camBox.id = 'gate-camera-box';
    camBox.hidden = true;
    camBox.style.cssText = 'display:flex;flex-direction:column;gap:8px;width:100%;align-items:center';
    camBox.innerHTML = `
      <video id="gate-video" playsinline muted style="width:100%;max-width:240px;border-radius:12px;background:#000"></video>
      <div class="muted" id="gate-cam-status" style="font-size:12px">Point camera at fan QR</div>
      <button type="button" class="btn sm alt" id="gate-stop-cam-btn">Close Camera</button>
    `;
    scanHint.parentElement?.append(camBtn, camBox);
  }

  const stopCamera = () => {
    if (scanTimer) { clearInterval(scanTimer); scanTimer = null; }
    if (cameraStream) { cameraStream.getTracks().forEach(t => t.stop()); cameraStream = null; }
    if (camBox) camBox.hidden = true;
    if (camBtn) camBtn.hidden = false;
  };

  const updateGateQr = rawVal => {
    const val = String(rawVal || '').trim().toUpperCase();
    if (!qrWrap || !qrEl) return;
    if (!val || !window.renderQr || val.length > 42) {
      qrWrap.hidden = true;
      qrEl.innerHTML = '';
      if (scanHint && (!camBox || camBox.hidden)) scanHint.hidden = false;
      return;
    }
    try {
      renderQr(qrEl, val, 150);
      qrWrap.hidden = false;
      if (scanHint) scanHint.hidden = true;
    } catch (_) {
      qrWrap.hidden = true;
      if (scanHint) scanHint.hidden = false;
    }
  };

  const showMessage = (chipText, title, detail) => {
    matchedTicket = null;
    resultCard.hidden = false;
    chip.textContent = chipText;
    chip.className = 'chip bad';
    titleEl.textContent = title;
    seatEl.textContent = detail;
    holderEl.textContent = '';
    confirmBtn.hidden = true;
  };

  const runValidateCode = async rawCode => {
    const code = String(rawCode || '').trim().toUpperCase();
    if (!code) return;
    codeInput.value = code;
    updateGateQr(code);
    matchedTicket = null;

    if (SERVER_ONLINE) {
      try {
        const res = await apiRequest('/gate/scan', { method: 'POST', body: JSON.stringify({ code }) });
        if (res && res.ticket) {
          matchedTicket = normalizeServerTicket(res.ticket, null, null, null);
        }
      } catch (_) {}
    }
    if (!matchedTicket) {
      matchedTicket = getTickets().find(t => t.code.toUpperCase() === code) || null;
    }

    resultCard.hidden = false;
    if (!matchedTicket) {
      showMessage('Invalid', 'Ticket not found', 'Check the QR or ticket code and try again');
      return;
    }
    if (selectedMatchFilter && matchedTicket.matchId && String(matchedTicket.matchId) !== String(selectedMatchFilter.id)) {
      const mName = `${getTeamCode(selectedMatchFilter.homeTeam)} vs ${getTeamCode(selectedMatchFilter.awayTeam)}`;
      showMessage('Wrong match', 'Ticket belongs to another match', `Selected match: ${mName}`);
      return;
    }

    titleEl.innerHTML = renderMatchTitleFromString(matchedTicket.matchTitle);
    seatEl.textContent = matchedTicket.seatDisplay || formatSeatDisplay(parseSeat(matchedTicket.seat));
    holderEl.textContent = `Ticket holder: ${matchedTicket.holderName || 'Fan'}`;

    if (matchedTicket.status === 'Used') {
      chip.textContent = 'Used · Already scanned';
      chip.className = 'chip used';
      confirmBtn.hidden = true;
    } else {
      chip.textContent = 'Valid';
      chip.className = 'chip ok';
      confirmBtn.hidden = false;
      confirmBtn.disabled = false;
    }
  };

  if (camBtn && camBox) {
    camBtn.addEventListener('click', async () => {
      const statusTxt = document.getElementById('gate-cam-status');
      const videoEl = document.getElementById('gate-video');
      const getUserMediaFn =
        (navigator.mediaDevices && typeof navigator.mediaDevices.getUserMedia === 'function'
          ? navigator.mediaDevices.getUserMedia.bind(navigator.mediaDevices)
          : null) ||
        (navigator.getUserMedia ? (c => new Promise((res, rej) => navigator.getUserMedia(c, res, rej))) : null);

      if (!getUserMediaFn) {
        if (statusTxt) statusTxt.textContent = 'Camera not available in this browser (use localhost or HTTPS).';
        camBox.hidden = false;
        return;
      }
      try {
        cameraStream = await getUserMediaFn({ video: { facingMode: 'environment' } });
        if (videoEl) { videoEl.srcObject = cameraStream; await videoEl.play(); }
        camBtn.hidden = true;
        camBox.hidden = false;
        if (scanHint) scanHint.hidden = true;
        const hasDetector = typeof window.BarcodeDetector === 'function';
        const detector = hasDetector ? new window.BarcodeDetector({ formats: ['qr_code'] }) : null;
        const jsQrFn = hasDetector ? null : await ensureJsQr();
        const canvas = document.createElement('canvas');
        const ctx = canvas.getContext('2d', { willReadFrequently: true });

        if (statusTxt) {
          statusTxt.textContent = (hasDetector || jsQrFn)
            ? 'Scanning QR code...'
            : 'Camera active. Enter code or paste scanned value.';
        }

        if ((detector || jsQrFn) && videoEl) {
          scanTimer = setInterval(async () => {
            try {
              if (videoEl.readyState < 2) return;
              if (detector) {
                const codes = await detector.detect(videoEl);
                if (codes && codes.length && codes[0].rawValue) {
                  const foundCode = String(codes[0].rawValue).trim();
                  stopCamera();
                  await runValidateCode(foundCode);
                  return;
                }
              }
              if (jsQrFn && ctx && videoEl.videoWidth && videoEl.videoHeight) {
                canvas.width = videoEl.videoWidth;
                canvas.height = videoEl.videoHeight;
                ctx.drawImage(videoEl, 0, 0, canvas.width, canvas.height);
                const imgData = ctx.getImageData(0, 0, canvas.width, canvas.height);
                const decoded = jsQrFn(imgData.data, imgData.width, imgData.height);
                if (decoded && decoded.data) {
                  const foundCode = String(decoded.data).trim();
                  stopCamera();
                  await runValidateCode(foundCode);
                }
              }
            } catch (_) {}
          }, 350);
        }
      } catch (_) {
        if (statusTxt) statusTxt.textContent = 'Could not access camera. Enter code manually.';
        camBox.hidden = false;
      }
    });
    document.getElementById('gate-stop-cam-btn')?.addEventListener('click', stopCamera);
  }

  codeInput.addEventListener('input', () => updateGateQr(codeInput.value));
  validateBtn.addEventListener('click', () => runValidateCode(codeInput.value));

  if (confirmBtn) {
    confirmBtn.addEventListener('click', async () => {
      if (!matchedTicket) return;
      if (SERVER_ONLINE) {
        try { await apiRequest('/gate/confirm', { method: 'POST', body: JSON.stringify({ code: matchedTicket.code }) }); } catch (_) {}
      }
      const tickets = getTickets();
      const idx = tickets.findIndex(t => t.code === matchedTicket.code);
      if (idx !== -1) tickets[idx].status = 'Used';
      else tickets.unshift({ ...matchedTicket, status: 'Used' });
      saveTickets(tickets);
      matchedTicket.status = 'Used';
      chip.textContent = 'Used · Entry confirmed';
      chip.className = 'chip used';
      confirmBtn.disabled = true;
    });
  }
}

function initAdminPage() {
  const adminGate = document.getElementById('admin-gate');
  const adminContent = document.getElementById('admin-content');
  const adminLoginForm = document.getElementById('admin-login-form');
  if (adminGate && adminContent) {
    adminGate.style.setProperty('display', 'none', 'important');
    adminGate.setAttribute('hidden', '');
    if (isAdminUser()) {
      adminContent.style.setProperty('filter', 'none', 'important');
      adminContent.style.setProperty('pointer-events', 'auto', 'important');
      adminContent.style.setProperty('user-select', 'auto', 'important');
    } else {
      window.location.href = isGateStaffUser() ? 'gate.html' : 'index.html';
      return;
    }
  }
  if (adminLoginForm) adminLoginForm.hidden = true;

  const statsEl = document.querySelector('.stats');
  const tableSection = document.getElementById('admin-matches-section');
  if (!statsEl || !tableSection) return;

  const renderAdmin = () => {
    const matches = getMatches();
    const totalSold = matches.reduce((s, m) => s + (Number(m.sold) || 0), 0);
    const totalCap = matches.reduce((s, m) => s + (Number(m.capacity) || 0), 0);
    const revenue = matches.reduce((s, m) => {
      if (m.tiers) {
        return s + (Number(m.tiers.FIRST?.sold) || 0) * (Number(m.tiers.FIRST?.price) || 200)
          + (Number(m.tiers.SECOND?.sold) || 0) * (Number(m.tiers.SECOND?.price) || 100)
          + (Number(m.tiers.THIRD?.sold) || 0) * (Number(m.tiers.THIRD?.price) || 75);
      }
      return s + (Number(m.sold) || 0) * (Number(m.basePrice) || 75);
    }, 0);
    const avgCap = totalCap ? ((totalSold / totalCap) * 100).toFixed(1) : '0.0';
    const vals = statsEl.querySelectorAll('.stat-card b');
    const notes = statsEl.querySelectorAll('.stat-card small');
    if (vals[0]) vals[0].textContent = String(matches.length);
    if (vals[1]) vals[1].textContent = totalSold.toLocaleString('en-US');
    if (vals[2]) vals[2].textContent = revenue >= 1e6 ? `EGP ${(revenue / 1e6).toFixed(3)}M` : `EGP ${revenue.toLocaleString('en-US')}`;
    if (vals[3]) vals[3].textContent = `${avgCap}%`;
    if (notes[3]) notes[3].textContent = `${totalSold.toLocaleString('en-US')} of ${totalCap.toLocaleString('en-US')} seats`;

    const barsContainer = document.querySelector('.sales-bars');
    if (barsContainer) {
      const top4 = [...matches].map(m => ({ name: `${getTeamCode(m.homeTeam)} vs ${getTeamCode(m.awayTeam)}`, pct: m.capacity ? Math.min(100, ((m.sold / m.capacity) * 100)).toFixed(1) : '0.0' })).sort((a, b) => Number(b.pct) - Number(a.pct)).slice(0, 4);
      barsContainer.innerHTML = top4.map(item => `<div class="sales-bar"><div class="bar-label"><span>${esc(item.name)}</span><b>${item.pct}%</b></div><div class="bar-track"><span style="width:${item.pct}%"></span></div></div>`).join('');
    }

    tableSection.innerHTML = `
      <h2>Manage matches and pricing</h2>
      <div class="table head"><span>Match</span><span>Date</span><span>Stadium</span><span>Tiers (1st/2nd/3rd)</span><span>Sold / Capacity</span><span></span></div>
      ${matches.map(m => `<div class="table"><div>${renderMatchTitleInline(m.homeTeam, m.awayTeam)}</div><span>${esc(m.dateLabel)}</span><span>${esc(m.venue)}</span><span>200 / 100 / 75 EGP</span><span>${Number(m.sold).toLocaleString('en-US')} / ${Number(m.capacity).toLocaleString('en-US')}</span><span style="display:flex;gap:6px"><button class="btn sm" data-edit-match="${esc(m.id)}" type="button">Edit</button><button class="btn sm alt" data-del-match="${esc(m.id)}" type="button">Delete</button></span></div>`).join('')}
    `;
    tableSection.querySelectorAll('[data-edit-match]').forEach(btn => btn.addEventListener('click', () => openModal(btn.dataset.editMatch)));
    tableSection.querySelectorAll('[data-del-match]').forEach(btn => {
      btn.addEventListener('click', async () => {
        const mid = btn.dataset.delMatch;
        if (SERVER_ONLINE) {
          try {
            await apiRequest(`/admin/matches/${encodeURIComponent(mid)}`, { method: 'DELETE' });
            const fresh = await apiRequest('/matches');
            const list = Array.isArray(fresh) ? fresh : (fresh?.matches || []);
            saveMatches(list.map(normalizeServerMatch));
          } catch (_) {}
        } else {
          saveMatches(getMatches().filter(x => String(x.id) !== String(mid)));
        }
        renderAdmin();
      });
    });
  };

  const modal = document.getElementById('match-modal');
  const form = document.getElementById('match-form');
  const addBtn = document.getElementById('add-match-btn');
  const closeBtn = document.getElementById('close-match-modal');

  const openModal = (matchId = '') => {
    if (!modal || !form) return;
    const existing = getMatches().find(m => String(m.id) === String(matchId));
    document.getElementById('match-modal-title').textContent = existing ? 'Edit match' : 'Add match';
    document.getElementById('m-id').value = existing ? existing.id : '';
    document.getElementById('m-home').value = existing ? existing.homeTeam : '';
    document.getElementById('m-away').value = existing ? existing.awayTeam : '';
    document.getElementById('m-tournament').value = existing ? existing.tournament : 'Egyptian Premier League';
    document.getElementById('m-date').value = existing ? existing.dateLabel : '';
    document.getElementById('m-venue').value = existing ? existing.venue : '';
    document.getElementById('m-price').value = existing ? existing.basePrice : 75;
    document.getElementById('m-capacity').value = existing ? existing.capacity : 10000;
    modal.hidden = false;
  };

  if (addBtn) addBtn.addEventListener('click', () => openModal(''));
  if (closeBtn && modal) closeBtn.addEventListener('click', () => (modal.hidden = true));
  if (form && modal) {
    form.addEventListener('submit', async e => {
      e.preventDefault();
      const id = document.getElementById('m-id').value;
      const payload = {
        homeTeam: document.getElementById('m-home').value.trim(),
        awayTeam: document.getElementById('m-away').value.trim(),
        tournament: document.getElementById('m-tournament').value.trim(),
        dateLabel: document.getElementById('m-date').value.trim(),
        venue: document.getElementById('m-venue').value.trim(),
        basePrice: Number(document.getElementById('m-price').value) || 75,
        capacity: Number(document.getElementById('m-capacity').value) || 10000
      };
      if (isMatchExpired(payload)) {
        alert('هذا الموعد قد انتهى بالفعل، اختر تاريخ ووقت مستقبلي.');
        return;
      }
      if (SERVER_ONLINE) {
        try {
          await apiRequest(id ? `/admin/matches/${encodeURIComponent(id)}` : '/admin/matches', { method: id ? 'PUT' : 'POST', body: JSON.stringify(payload) });
          const fresh = await apiRequest('/matches');
          const list = Array.isArray(fresh) ? fresh : (fresh?.matches || []);
          saveMatches(list.map(normalizeServerMatch));
        } catch (err) { alert(err.message); return; }
      } else {
        const matches = getMatches();
        if (id) {
          const idx = matches.findIndex(m => String(m.id) === String(id));
          if (idx !== -1) matches[idx] = { ...matches[idx], ...payload };
        } else {
          matches.unshift({
            id: `${payload.homeTeam}-${payload.awayTeam}-${Date.now().toString(36)}`.toLowerCase().replace(/\s+/g, '-'),
            ...payload, sold: 0,
            tiers: {
              FIRST: { label: 'First Class', price: 200, capacity: 2000, sold: 0, rows: 100, cols: 20 },
              SECOND: { label: 'Second Class', price: 100, capacity: 3000, sold: 0, rows: 120, cols: 25 },
              THIRD: { label: 'Third Class', price: 75, capacity: 5000, sold: 0, rows: 200, cols: 25 }
            },
            takenSeats: [], heldSeats: []
          });
        }
        saveMatches(matches);
      }
      modal.hidden = true;
      renderAdmin();
    });
  }
  renderAdmin();
}

function startAutoExpiryWatcher() {
  setInterval(() => {
    const raw = localStorage.getItem('kickTicketMatches');
    if (!raw) return;
    try {
      const parsed = JSON.parse(raw);
      const active = filterActiveMatches(parsed);
      if (active.length !== parsed.length) {
        saveMatches(active);
        if (document.getElementById('matches-grid')) initMatchesPage();
        if (document.getElementById('admin-matches-section')) initAdminPage();
  initAccountPage();
      }
    } catch (_) {}
  }, 15000);
}

document.addEventListener('DOMContentLoaded', async () => {
  injectMobilePolishStyles();
  ensureMatchesVersion();
  if (!enforceAuthGate()) return;
  updateNavbarAuth();
  applyMatchAndSeatBindings();
  initAuthPage();
  initMatchesPage();
  initSeatsPage();
  initCheckoutPage();
  initTicketPage();
  initMyTicketsPage();
  initGatePage();
  initAdminPage();
  initAccountPage();
  await syncFromServer();
  updateNavbarAuth();
  if (document.getElementById('matches-grid')) initMatchesPage();
  if (document.getElementById('seats-container') || document.querySelector('.seats')) initSeatsPage();
  if (document.getElementById('my-tickets-list')) initMyTicketsPage();
  if (document.getElementById('ticket-qr')) initTicketPage();
  if (document.getElementById('admin-matches-section')) initAdminPage();
  startAutoExpiryWatcher();
});

/* ===== Mobile: centered page + manual pinch zoom & pan ===== */
(function () {
  function setupMobileView() {
    enableMobilePinchAndPan();
    document.getElementById('mobileZoomBar')?.remove();

    // Clear any old zoom/transform that pushed the page sideways
    const main = document.querySelector('main');
    if (main) {
      main.style.zoom = '';
      main.style.transform = 'none';
    }

    // Start at the left edge so nothing is hidden
    requestAnimationFrame(() => {
      window.scrollTo(0, window.scrollY);
      // Centre the seat map inside its own box if it is wider than the screen
      const seats = document.getElementById('seats-container') || document.querySelector('.seats');
      if (seats && seats.scrollWidth > seats.clientWidth) {
        seats.scrollLeft = (seats.scrollWidth - seats.clientWidth) / 2;
      }
    });
  }

  // Run once on load only. No resize listener, so the page never
  // snaps back while you are zooming or moving it with your fingers.
  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', setupMobileView);
  } else {
    setupMobileView();
  }
})();
/* ===== Login page: show only the login/register form ===== */
(function () {
  const page = window.location.pathname.split('/').pop() || 'index.html';
  if (page === 'login.html') {
    document.documentElement.classList.add('auth-only');
  }
})();

/* ===== Mark the current page tab in the nav ===== */
(function () {
  function markActiveTab() {
    const page = window.location.pathname.split('/').pop() || 'index.html';
    document.querySelectorAll('.nav a:not(.logo)').forEach(a => {
      const target = (a.getAttribute('href') || '').split('/').pop();
      if (target === page) a.setAttribute('aria-current', 'page');
      else a.removeAttribute('aria-current');
    });
  }
  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', markActiveTab);
  } else {
    markActiveTab();
  }
})();