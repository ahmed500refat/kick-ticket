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
  const shown = (typeof isAr === 'function' && isAr() && AR_TEAMS[full.toLowerCase()]) || code;
  const longCls = String(shown).length >= 8 ? ' team-code-long' : '';
  return `<span class="team-badge" title="${esc(full)}">${logo}<span class="team-code${longCls}" data-no-translate>${esc(shown)}</span></span>`;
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
    myTickets: Number(m.myTickets) || 0,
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
    .seat.held { background: #f59e0b !important; border-color: #f59e0b !important; cursor: not-allowed; }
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
    .kt-forgot-link { background: none; border: none; padding: 2px 0; cursor: pointer; font-family: 'Cairo', sans-serif; font-weight: 700; font-size: 14px; color: var(--accent, #22c55e); text-underline-offset: 4px; }
    .kt-forgot-link:hover, .kt-forgot-link:focus-visible { text-decoration: underline; }
    html[dir="rtl"] .kt-forgot-row { text-align: left !important; }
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

  const isAdmin = isAdminUser(user);
  const isGate = !isAdmin && isGateStaffUser(user);
  if (isGate) return;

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
          <div class="kt-field" id="kt-up-phone-wrap">
            <label for="kt-up-phone">Phone Number</label>
            <input type="tel" id="kt-up-phone" placeholder="01xxxxxxxxx" />
          </div>
          <div class="kt-field">
            <label for="kt-up-email">Email (Gmail)</label>
            <input type="email" id="kt-up-email" required />
          </div>
          <div class="kt-field">
            <label for="kt-up-new-pw">New Password (optional)</label>
            <input type="password" id="kt-up-new-pw" autocomplete="new-password" placeholder="Leave blank to keep current password" />
          </div>
          <div class="kt-field">
            <label for="kt-up-current-pw">Current Password (required to save)</label>
            <input type="password" id="kt-up-current-pw" required autocomplete="current-password" placeholder="Enter your password" />
            <button type="button" id="kt-up-forgot" class="kt-forgot-link" style="align-self:flex-start;margin-top:6px">${esc(L('Forgot password?', 'هل نسيت كلمة السر؟'))}</button>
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
  const newPwInput = modal.querySelector('#kt-up-new-pw');
  const currentPwInput = modal.querySelector('#kt-up-current-pw');
  const errBox = modal.querySelector('#kt-up-err');
  const form = modal.querySelector('#kt-up-form');

  attachPasswordEyeToggle(newPwInput);
  attachPasswordEyeToggle(currentPwInput);

  emailInput.readOnly = !isAdmin;
  emailInput.style.opacity = isAdmin ? '1' : '0.75';
  emailInput.style.cursor = isAdmin ? 'text' : 'not-allowed';

  nameInput.value = user.name || '';
  userInput.value = user.username || '';
  phoneInput.value = user.phone || '';
  emailInput.value = user.email || '';
  newPwInput.value = '';
  currentPwInput.value = '';
  errBox.textContent = '';
  modal.hidden = false;
  nameInput.focus();

  const closeModal = () => { modal.hidden = true; };
  modal.querySelector('#kt-up-close').onclick = closeModal;
  modal.querySelector('#kt-up-cancel').onclick = closeModal;
  modal.onclick = e => { if (e.target === modal) closeModal(); };
  modal.querySelector('#kt-up-forgot').onclick = () => {
    localStorage.setItem('returnTo', getCurrentPageName() || 'index.html');
    window.location.href = 'login.html?forgot=1';
  };

  form.onsubmit = async e => {
    e.preventDefault();
    errBox.textContent = '';
    const updatedName = nameInput.value.trim();
    const updatedUsername = userInput.value.trim().replace(/^@+/, '');
    const updatedPhone = phoneInput.value.trim();
    const updatedEmail = emailInput.value.trim().toLowerCase();
    const newPassword = newPwInput.value.trim();
    const currentPassword = currentPwInput.value;

    if (!updatedName || !updatedEmail || !currentPassword) {
      errBox.textContent = 'اكتب الاسم والإيميل وكلمة السر الحالية.';
      return;
    }
    if (newPassword && newPassword.length < 6) {
      errBox.textContent = 'كلمة السر الجديدة يجب ألا تقل عن 6 أحرف.';
      return;
    }

    const saveBtn = modal.querySelector('#kt-up-save');
    saveBtn.disabled = true;
    try {
      const payload = {
        email: updatedEmail,
        name: updatedName,
        username: updatedUsername || null,
        phone: updatedPhone || null,
        current_password: currentPassword
      };
      if (newPassword) payload.password = newPassword;

      const res = await apiRequest('/profile', { method: 'PUT', body: JSON.stringify(payload) });
      const nextUser = { ...user, ...(res?.user || {}), email: res?.user?.email || updatedEmail };
      localStorage.setItem('currentUser', JSON.stringify(nextUser));
      closeModal();
      if (res?.relogin_required) {
        alert('تم التحديث في قاعدة البيانات. سجّل دخول مرة أخرى بالبيانات الجديدة.');
        performLogout();
        return;
      }
      if (typeof onSaved === 'function') onSaved(nextUser);
    } catch (err) {
      saveBtn.disabled = false;
      if (err.status === 403) {
        errBox.textContent = L('Wrong password. Try again or tap "Forgot password?".', 'كلمة السر غير صحيحة. جرّب تاني أو اضغط "هل نسيت كلمة السر؟".');
        currentPwInput.select();
      } else if (err.status === 401) {
        errBox.textContent = 'انتهت الجلسة. سجّل دخول تاني.';
      } else {
        errBox.textContent = err.message || 'تعذر حفظ التعديلات على السيرفر.';
      }
    }
  };
}

function applyMatchAndSeatBindings() {
  const match = getSelectedMatch();
  if (match) {
    document.querySelectorAll('[data-match-title]').forEach(el => {
      el.innerHTML = renderMatchTitleInline(match.homeTeam, match.awayTeam);
    });
    document.querySelectorAll('[data-match-details]').forEach(el => {
      el.textContent = `${match.tournament} · ${match.dateLabel}`;
    });
    document.querySelectorAll('[data-match-venue]').forEach(el => {
      el.textContent = match.venue;
    });
  }
  const seat = parseSeat(localStorage.getItem('selectedSeat'));
  const tierName = TIER_CONFIG[seat.section]?.name || `Section ${seat.section}`;
  document.querySelectorAll('[data-match-seat]').forEach(el => {
    el.textContent = formatSeatDisplay(seat);
  });
  document.querySelectorAll('[data-seat-section]').forEach(el => (el.textContent = tierName));
  document.querySelectorAll('[data-seat-row]').forEach(el => (el.textContent = seat.row));
  document.querySelectorAll('[data-seat-number]').forEach(el => (el.textContent = seat.seat));
}

function initAccountPage() {
  const box = document.getElementById('account-page');
  if (!box) return;
  const user = getCurrentUser();
  if (!user) return;

  const isAdmin = isAdminUser(user);
  const isGate = !isAdmin && isGateStaffUser(user);
  const role = isAdmin ? 'Admin' : isGate ? 'Gate Staff' : 'Fan';
  const username = user.username ? '@' + String(user.username).replace(/^@/, '') : '';
  let ticketsCount = 0;
  try { ticketsCount = (getTickets() || []).length; } catch (_) {}

  if (!document.getElementById('kt-back-home')) {
    const back = document.createElement('div');
    back.className = 'kt-back-row';
    const homeHref = isAdmin ? 'admin.html' : 'index.html';
    back.innerHTML = `<a id="kt-back-home" class="kt-back-link" href="${homeHref}" aria-label="${esc(L('Back to home', 'الرجوع للرئيسية'))}">
      <svg viewBox="0 0 24 24" width="20" height="20" aria-hidden="true"><path d="M15 5l-7 7 7 7" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"/></svg>
      <span>${esc(L('Home', 'الرئيسية'))}</span></a>`;
    box.parentElement.insertBefore(back, box);
  }

  const headingText = isGate ? 'Gate' : (user.name || user.email || 'My Account');
  const roleText = isAdmin ? L('Admin', 'أدمن') : isGate ? L('Gate Staff', 'موظف بوابة') : L('Fan', 'مشجع');
  const icon = d => `<svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="${d}"/></svg>`;
  const infoRow = (path, label, value) => `
    <div class="kt-acc-row">${icon(path)}<div><small>${esc(label)}</small><b data-no-translate>${esc(value)}</b></div></div>`;

  if (!document.getElementById('kt-acc-style')) {
    const style = document.createElement('style');
    style.id = 'kt-acc-style';
    style.textContent = `
      .kt-acc-head { display: flex; align-items: center; gap: 14px; margin-bottom: 20px; flex-wrap: wrap; }
      .kt-acc-head h1 { margin: 0; font-size: 24px; }
      .kt-acc-head .btn { margin-inline-start: auto; }
      .kt-acc-card { border: 1px solid var(--line); border-radius: 14px; margin-bottom: 12px; }
      .kt-acc-row { display: flex; align-items: center; gap: 14px; padding: 14px 16px; color: var(--text); text-decoration: none; }
      .kt-acc-row + .kt-acc-row { border-top: 1px solid var(--line); }
      .kt-acc-row small { display: block; opacity: .65; }
      .kt-acc-row b { overflow-wrap: anywhere; }
      .kt-acc-end { margin-inline-start: auto; }
      .kt-acc-foot { text-align: center; margin-top: 18px; }
      .kt-acc-logout { background: #dc2626; border: 0; border-radius: 12px; color: #fff; font: inherit; font-weight: 700; cursor: pointer; padding: 12px 48px; min-width: 200px; }
      .kt-acc-logout:hover { background: #b91c1c; }
      .kt-acc-logout:focus-visible { outline: 3px solid #fca5a5; outline-offset: 2px; }
    `;
    document.head.append(style);
  }

  box.innerHTML = `
    <div class="kt-acc-head">
      <span class="kt-account-avatar">${esc(isGate ? 'G' : getUserInitials(user))}</span>
      <div>
        <h1>${esc(headingText)}</h1>
        <span class="muted">${esc(roleText)}${!isGate && !isAdmin && username ? ' · ' + esc(username) : ''}</span>
      </div>
      ${isGate ? '' : `<button class="btn sm" type="button" id="account-update">${esc(L('Edit', 'تعديل'))}</button>`}
    </div>

    <div class="kt-acc-card">
      ${infoRow('M3 6h18v12H3zM3 7l9 7 9-7', L('Email', 'الإيميل'), user.email || '—')}
      ${isGate || isAdmin ? '' : infoRow('M7 3h10v18H7zM11 18h2', L('Mobile', 'الموبايل'), user.phone || L('Not added yet', 'لسه متضافش'))}
    </div>

    ${isGate || isAdmin ? '' : `
    <div class="kt-acc-card">
      <a class="kt-acc-row" href="my-tickets.html">${icon('M3 7h18v3a2 2 0 0 0 0 4v3H3v-3a2 2 0 0 0 0-4z')}<b>${esc(L('My tickets', 'تذاكري'))}</b><span class="kt-acc-end">${ticketsCount}</span></a>
    </div>`}

    ${isAdmin ? `
    <div class="kt-acc-card">
      <div class="kt-acc-row">${icon('M6 11h12v9H6zM9 11V7a3 3 0 0 1 6 0v4')}<b>${esc(L('Gate staff access', 'دخول البوابة'))}</b>
        <button class="btn sm kt-acc-end" type="button" id="admin-open-gate-access">${esc(L('Open', 'فتح'))}</button></div>
    </div>` : ''}

    ${isGate ? `<p class="muted">${esc(L('Profile changes are managed by the Admin only.', 'التعديل من خلال الأدمن فقط.'))}</p>` : ''}
    <div class="kt-acc-foot"><button class="kt-acc-logout" type="button" id="account-logout">${esc(L('Logout', 'تسجيل الخروج'))}</button></div>
  `;

  const updateBtn = box.querySelector('#account-update');
  if (updateBtn) {
    updateBtn.addEventListener('click', () => {
      openUpdateProfileModal(() => {
        updateNavbarAuth();
        initAccountPage();
      });
    });
  }

  const openGateBtn = box.querySelector('#admin-open-gate-access');
  if (openGateBtn) {
    openGateBtn.addEventListener('click', () => {
      window.location.href = 'admin.html#gate-access';
    });
  }

  box.querySelector('#account-logout').addEventListener('click', performLogout);
}

// Put the support email here to show it in the policy window
const SUPPORT_EMAIL = 'kickticket25@gmail.com';

function addPolicyLink() {
  if (document.getElementById('kt-policy-link')) return;
  const link = document.createElement('button');
  link.type = 'button';
  link.id = 'kt-policy-link';
  link.textContent = L('Booking policy and contact', 'سياسة الحجز والتواصل');
  link.style.cssText = 'display:block;margin:24px auto;background:none;border:0;color:inherit;opacity:.7;text-decoration:underline;cursor:pointer;font:inherit';
  link.onclick = () => {
    const dialog = document.createElement('dialog');
    dialog.style.cssText = 'max-width:420px;border:1px solid var(--line);border-radius:14px;background:var(--card);color:var(--text);padding:20px';
    const items = [
      L('Up to 5 tickets per account for each match.', 'الحد الأقصى 5 تذاكر لكل أكونت في الماتش الواحد.'),
      L('A selected seat is held for you for 10 minutes.', 'الكرسي اللي تختاره بيتحجز باسمك 10 دقايق.'),
      L('Each QR code is checked at the gate.', 'كل تذكرة ليها QR بيتفحص على البوابة.'),
      L('Cancelling a ticket is not available on the website.', 'إلغاء التذكرة مش متاح من الموقع حالياً.')
    ];
    dialog.innerHTML = `<h3>${esc(link.textContent)}</h3><ul>${items.map(i => `<li>${esc(i)}</li>`).join('')}</ul>
      ${SUPPORT_EMAIL ? `<p>${esc(L('Contact us', 'للتواصل'))}: <a href="mailto:${esc(SUPPORT_EMAIL)}">${esc(SUPPORT_EMAIL)}</a></p>` : ''}
      <button type="button" class="btn sm">${esc(L('Close', 'إغلاق'))}</button>`;
    dialog.querySelector('button').onclick = () => dialog.remove();
    dialog.addEventListener('close', () => dialog.remove());
    document.body.append(dialog);
    dialog.showModal();
  };
  (document.querySelector('main') || document.body).append(link);
}

function updateNavbarAuth() {
  addPolicyLink();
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

function initAuthPage() {
  const authForm = document.querySelector('form.auth');
  if (!authForm) return;

  const tabsBar = document.querySelector('.tabs');
  const errEl = document.createElement('p');
  errEl.setAttribute('role', 'alert');
  errEl.style.cssText = 'color:#FCA5A5;margin:0;font-size:14px';
  document.getElementById('auth-go')?.before(errEl);

  const syncAuthTabState = tabName => {
    const isRegister = tabName === 'register';
    document.querySelectorAll('.tabs button').forEach(b => b.setAttribute('aria-selected', b.dataset.tab === tabName));
    document.querySelectorAll('[data-reg]').forEach(el => (el.hidden = !isRegister));
    const forgotRow = document.querySelector('.kt-forgot-row');
    if (forgotRow) forgotRow.hidden = isRegister;
    errEl.textContent = '';
    const emInput = document.getElementById('em');
    if (emInput) {
      emInput.type = isRegister ? 'email' : 'text';
      emInput.placeholder = isRegister ? 'example@gmail.com' : L('Email or mobile number', 'الإيميل أو رقم الموبايل');
      const label = document.querySelector('label[for="em"]');
      if (label) label.textContent = isRegister ? L('Email', 'الإيميل') : L('Email or mobile number', 'الإيميل أو رقم الموبايل');
    }
    const go = document.getElementById('auth-go');
    if (go) go.textContent = isRegister ? 'Create account' : 'Log in';
  };

  document.querySelectorAll('.tabs button').forEach(tab => {
    tab.addEventListener('click', () => syncAuthTabState(tab.dataset.tab));
  });
  syncAuthTabState(document.querySelector('.tabs button[aria-selected="true"]')?.dataset.tab || 'login');

  const pwInput = document.getElementById('pw');
  if (pwInput) attachPasswordEyeToggle(pwInput);

  if (pwInput && !document.getElementById('forgot-password-view')) {
    const forgotLinkWrap = document.createElement('div');
    forgotLinkWrap.className = 'kt-forgot-row';
    forgotLinkWrap.innerHTML = `<button type="button" id="forgot-password-link" class="kt-forgot-link">${L('Forgot password?', 'هل نسيت كلمة السر؟')}</button>`;
    const pwContainer = pwInput.closest('.kt-pw-wrap') || pwInput;
    pwContainer.insertAdjacentElement('afterend', forgotLinkWrap);

    const activeTab = document.querySelector('.tabs button[aria-selected="true"]')?.dataset.tab || 'login';
    forgotLinkWrap.hidden = activeTab === 'register';

    const recoveryView = document.createElement('div');
    recoveryView.id = 'forgot-password-view';
    recoveryView.hidden = true;
    recoveryView.style.cssText = 'display:flex;flex-direction:column;gap:14px;padding:6px 0';
    recoveryView.innerHTML = `
      <div style="display:flex;justify-content:space-between;align-items:center;gap:8px">
        <div>
          <h2 style="margin:0;font-size:20px">${L('Reset password', 'استعادة كلمة السر')}</h2>
          <div class="muted" style="font-size:13px;margin-top:2px">${L('Enter your Gmail to get a code valid for 3 minutes', 'أدخل الجيميل لإرسال رمز تحقق صالح لمدة 3 دقائق')}</div>
        </div>
        <button type="button" class="btn sm alt" id="fp-back-login">${L('Back to login', 'العودة للدخول')}</button>
      </div>

      <div style="display:flex;flex-direction:column;gap:6px">
        <label for="fp-contact" style="font-size:13px;font-weight:600">${L('Gmail', 'الجيميل')}</label>
        <input type="text" id="fp-contact" placeholder="example@gmail.com" style="width:100%;padding:10px 12px;border-radius:10px;border:1px solid var(--line);background:var(--card);color:var(--text)" />
      </div>

      <div style="display:flex;gap:8px;flex-wrap:wrap;align-items:center">
        <button type="button" class="btn" id="fp-send-otp">${L('Send code', 'إرسال الرمز')}</button>
        <span id="fp-timer" style="font-size:13px;font-weight:700;color:#38bdf8"></span>
      </div>

      <div id="fp-msg" style="font-size:13px;color:#93c5fd;min-height:18px"></div>

      <div id="fp-step2" hidden style="display:flex;flex-direction:column;gap:12px;padding-top:6px;border-top:1px solid var(--line)">
        <div style="display:flex;flex-direction:column;gap:6px">
          <label for="fp-otp" style="font-size:13px;font-weight:600">${L('Verification code (OTP)', 'رمز التحقق (OTP)')}</label>
          <input type="text" id="fp-otp" maxlength="6" placeholder="${L('Enter the 6-digit code', 'أدخل الكود المكون من 6 أرقام')}" style="width:100%;padding:10px 12px;border-radius:10px;border:1px solid var(--line);background:var(--card);color:var(--text);letter-spacing:3px" />
        </div>
        <div style="display:flex;flex-direction:column;gap:6px">
          <label for="fp-new-pw" style="font-size:13px;font-weight:600">${L('New password', 'كلمة المرور الجديدة')}</label>
          <input type="password" id="fp-new-pw" placeholder="${L('Enter a new password', 'أدخل كلمة المرور الجديدة')}" style="width:100%;padding:10px 12px;border-radius:10px;border:1px solid var(--line);background:var(--card);color:var(--text)" />
        </div>
        <button type="button" class="btn" id="fp-confirm-reset">${L('Save new password', 'حفظ كلمة المرور الجديدة')}</button>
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
      sendBtn.textContent = L('Resend code', 'إعادة إرسال الرمز');
      timerEl.style.color = '#38bdf8';
      timerEl.textContent = L(`Code valid for ${formatClock(left)}`, `الرمز صالح خلال ${formatClock(left)}`);

      countdownInterval = setInterval(() => {
        left -= 1;
        if (left > 0) {
          timerEl.textContent = L(`Code valid for ${formatClock(left)}`, `الرمز صالح خلال ${formatClock(left)}`);
        } else {
          clearInterval(countdownInterval);
          countdownInterval = null;
          timerEl.style.color = '#FCA5A5';
          timerEl.textContent = L('3 minutes are up. You can send a new code now.', 'انتهت مدة الـ 3 دقائق — يمكنك إعادة إرسال رمز جديد الآن');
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
      syncAuthTabState('login');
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
        msgEl.textContent = L('Enter your Gmail first', 'أدخل الجيميل أولاً');
        return;
      }
      sendBtn.disabled = true;
      try {
        const body = contact.includes('@') ? { email: contact } : { phone: contact };
        const res = await apiRequest('/auth/forgot-password', { method: 'POST', body: JSON.stringify(body) });
        resolvedEmail = res.email || contact;
        step2El.hidden = false;
        msgEl.style.color = '#4ade80';
        msgEl.textContent = L('Code sent to your Gmail. Enter it within 3 minutes.', res.message || 'تم إرسال الرمز إلى الجيميل، أدخله خلال 3 دقائق');
        startCountdown();
      } catch (err) {
        sendBtn.disabled = false;
        msgEl.style.color = '#FCA5A5';
        msgEl.textContent = L('Could not send the code', err.message || 'تعذر إرسال الرمز');
      }
    });

    recoveryView.querySelector('#fp-confirm-reset').addEventListener('click', async () => {
      const otp = recoveryView.querySelector('#fp-otp').value.trim();
      const newPassword = recoveryView.querySelector('#fp-new-pw').value;
      if (!otp || !newPassword) {
        msgEl.style.color = '#FCA5A5';
        msgEl.textContent = L('Enter the code and a new password', 'أدخل رمز OTP وكلمة المرور الجديدة');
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
        sendBtn.textContent = L('Send code', 'إرسال الرمز');
        msgEl.style.color = '#4ade80';
        msgEl.textContent = L('Password updated. You can now go back and log in.', `${res.message || 'تم تحديث كلمة المرور بنجاح'} — يمكنك الآن العودة وتسجيل الدخول.`);
        const emField = document.getElementById('em');
        const pwField = document.getElementById('pw');
        if (emField && resolvedEmail) emField.value = resolvedEmail;
        if (pwField && newPassword) pwField.value = newPassword;
      } catch (err) {
        msgEl.style.color = '#FCA5A5';
        msgEl.textContent = L('Could not change the password', err.message || 'تعذر تغيير كلمة المرور');
      }
    });
  }

  authForm.addEventListener('submit', async event => {
    event.preventDefault();
    errEl.textContent = '';
    const mode = document.querySelector('.tabs button[aria-selected="true"]')?.dataset.tab || 'login';
    const email = document.getElementById('em')?.value?.trim().toLowerCase() || '';
    const password = document.getElementById('pw')?.value || '';
    const name = document.getElementById('fn')?.value?.trim() || email.split('@')[0] || 'Fan';
    const username = document.getElementById('un')?.value?.trim().replace(/^@+/, '') || '';
    const phone = document.getElementById('ph')?.value?.trim() || '';

    if (!email || !password) {
      errEl.textContent = 'أدخل الإيميل أو رقم الموبايل وكلمة المرور';
      return;
    }

    if (mode === 'register' && !phone) {
      errEl.textContent = L('Mobile number is required', 'رقم الموبايل مطلوب');
      return;
    }

    try {
      const payload = mode === 'register'
        ? { name, username: username || null, email, phone, password }
        : { email, password };
      const res = await apiRequest(mode === 'register' ? '/auth/register' : '/auth/login', {
        method: 'POST',
        body: JSON.stringify(payload)
      });

      if (res.token) localStorage.setItem('authToken', res.token);
      const role = String(res.user?.role || 'fan').toLowerCase();
      const mergedUser = {
        ...(res.user || {}),
        name: res.user?.name || name,
        username: res.user?.username ?? (mode === 'register' ? (username || null) : null),
        email: res.user?.email || email,
        phone: res.user?.phone ?? phone,
        role,
        isAdmin: role === 'admin',
        isGateStaff: role === 'gate' || role === 'staff'
      };
      localStorage.setItem('currentUser', JSON.stringify(mergedUser));
      localStorage.removeItem('returnTo');

      if (role === 'admin') {
        localStorage.removeItem('gateSession');
        sessionStorage.setItem('adminToken', res.token || '');
        sessionStorage.setItem('adminAuthorized', 'true');
        window.location.href = 'admin.html';
      } else if (role === 'gate' || role === 'staff') {
        localStorage.setItem('gateSession', 'true');
        window.location.href = 'gate.html';
      } else {
        localStorage.removeItem('gateSession');
        const back = localStorage.getItem('returnTo');
        window.location.href = (back && back !== 'admin.html' && back !== 'gate.html') ? back : 'index.html';
      }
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

  grid.innerHTML = matches.map((m, idx) => {
    const hCode = getTeamCode(m.homeTeam);
    const aCode = getTeamCode(m.awayTeam);
    const actionBtn = gateMode
      ? `<a class="btn sm" data-gate-match="${esc(m.id)}" href="gate.html">Verify</a>`
      : `<a class="btn" data-match="${esc(m.id)}" href="seats.html">Book tickets</a>`;
    const free = Math.max(0, (Number(m.capacity) || 10000) - (Number(m.sold) || 0));
    const badge = gateMode ? '' : free === 0
      ? `<div style="color:#f87171;font-weight:800">${esc(L('Sold out', 'التذاكر خلصت'))}</div>`
      : free <= (Number(m.capacity) || 10000) * 0.1
        ? `<div style="color:#f59e0b;font-weight:800">${esc(L('Few tickets left', 'فاضل عدد قليل'))}</div>` : '';
    return `
    <article class="card"
      data-tournament="${esc(m.tournament)}"
      data-date="${esc(m.dateLabel)}"
      data-team="${esc(m.homeTeam)} ${esc(hCode)} vs ${esc(m.awayTeam)} ${esc(aCode)} ${esc(AR_TEAMS[String(m.homeTeam).toLowerCase()] || '')} ${esc(AR_TEAMS[String(m.awayTeam).toLowerCase()] || '')}"
      data-venue="${esc(m.venue)}"
      data-ts="${parseMatchTimestamp(m.dateLabel) ?? 9e15}"
      data-sold="${Number(m.sold) || 0}"
      data-order="${idx}">
      <div class="muted">${esc(m.tournament)} · ${esc(m.dateLabel)}</div>
      <div class="kt-countdown" data-countdown="${esc(m.dateLabel)}"></div>
      <div class="teams">${renderTeamLabel(m.homeTeam)} <span class="muted" style="font-size:15px">vs</span> ${renderTeamLabel(m.awayTeam)}</div>
      <div class="muted">${esc(m.venue)}</div>
      ${badge}
      ${gateMode ? '' : `<div class="muted" style="font-size:13px">1st: EGP ${m.tiers?.FIRST?.price ?? 200} · 2nd: EGP ${m.tiers?.SECOND?.price ?? 100} · 3rd: EGP ${m.tiers?.THIRD?.price ?? 75}</div>`}
      <div class="row">${gateMode ? `<span class="muted">Ticket verification</span>` : `<b>From EGP ${m.tiers?.THIRD?.price ?? 75}</b>`}${!gateMode && free === 0 ? '' : actionBtn}</div>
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
  if (filters && !document.getElementById('sort-select')) {
    const sortSel = document.createElement('select');
    sortSel.id = 'sort-select';
    sortSel.className = 'kt-sort';
    sortSel.setAttribute('aria-label', L('Sort matches', 'ترتيب الماتشات'));
    sortSel.innerHTML = `
      <option value="soonest">${esc(L('Soonest first', 'الأقرب موعدًا'))}</option>
      <option value="latest">${esc(L('Latest first', 'الأبعد موعدًا'))}</option>
      <option value="booked">${esc(L('Most booked', 'الأكثر حجزًا'))}</option>
      <option value="team">${esc(L('Team A–Z', 'اسم الفريق أ–ي'))}</option>`;
    const sortWrap = document.createElement('label');
    sortWrap.className = 'kt-sort-wrap';
    sortWrap.innerHTML = KT_ICONS.funnel;
    sortWrap.append(sortSel);
    const anchor = document.getElementById('tournament-select');
    if (anchor && anchor.parentElement === filters) anchor.insertAdjacentElement('afterend', sortWrap);
    else filters.append(sortWrap);
    try { sortSel.value = localStorage.getItem('kt_sort') || 'soonest'; } catch (_) {}
    const applySort = () => {
      const mode = sortSel.value;
      try { localStorage.setItem('kt_sort', mode); } catch (_) {}
      const cards = [...grid.querySelectorAll('.card')];
      const num = (c, k) => Number(c.dataset[k]) || 0;
      cards.sort((a, b) => {
        if (mode === 'latest') return num(b, 'ts') - num(a, 'ts') || num(a, 'order') - num(b, 'order');
        if (mode === 'booked') return num(b, 'sold') - num(a, 'sold') || num(a, 'ts') - num(b, 'ts');
        if (mode === 'team') return String(a.dataset.team).localeCompare(String(b.dataset.team), 'en') || num(a, 'ts') - num(b, 'ts');
        return num(a, 'ts') - num(b, 'ts') || num(a, 'order') - num(b, 'order');
      });
      cards.forEach(c => grid.append(c));
    };
    sortSel.addEventListener('change', applySort);
    applySort();
  }

  const fmtCountdown = label => {
    const ts = parseMatchTimestamp(label);
    if (ts === null) return '';
    const diff = ts - Date.now();
    if (diff <= 0) return '';
    const hasTime = /\d{1,2}:\d{2}/.test(label);
    if (hasTime) {
      const mins = Math.floor(diff / 60000);
      const d = Math.floor(mins / 1440), h = Math.floor((mins % 1440) / 60), m = mins % 60;
      const txt = d > 0 ? L(`${d}d ${h}h`, `${d} يوم ${h} ساعة`)
        : h > 0 ? L(`${h}h ${m}m`, `${h} ساعة ${m} دقيقة`)
        : L(`${m}m`, `${m} دقيقة`);
      return `⏳ ${L('Starts in', 'يبدأ بعد')} ${txt}`;
    }
    const today = new Date(); today.setHours(0, 0, 0, 0);
    const matchDay = new Date(ts); matchDay.setHours(0, 0, 0, 0);
    const days = Math.round((matchDay - today) / 86400000);
    if (days <= 0) return `⏳ ${L('Today', 'النهارده')}`;
    return `⏳ ${days === 1 ? L('Tomorrow', 'بكره') : L(`In ${days} days`, `بعد ${days} يوم`)}`;
  };
  const updateCountdowns = () => {
    grid.querySelectorAll('[data-countdown]').forEach(el => {
      const t = fmtCountdown(el.dataset.countdown);
      if (el.textContent !== t) el.textContent = t;
    });
  };
  updateCountdowns();
  if (!window.__ktCountdownTimer) window.__ktCountdownTimer = setInterval(updateCountdowns, 30000);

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

// Battery-style meter: solid cells are booked tickets, faded cells are the seats picked now
function renderTicketMeter(out, continueBtn, priceEl, owned, picking, max) {
  if (!out) return;
  let meter = document.getElementById('kt-ticket-meter');
  if (!meter) {
    meter = document.createElement('div');
    meter.id = 'kt-ticket-meter';
    meter.setAttribute('role', 'status');
    meter.style.cssText = 'margin:4px 0 16px';
    out.before(meter);
  }
  const booked = Math.min(owned, max);
  const left = Math.max(0, max - booked - picking);
  const full = booked >= max;
  const cells = Array.from({ length: max }, (_, i) => {
    const on = i < booked + picking;
    return `<span style="flex:1;border-radius:4px;background:${on ? 'var(--accent, #2ee59d)' : 'var(--line, #334155)'};opacity:${on && i >= booked ? '.5' : '1'};transition:background .3s,opacity .3s"></span>`;
  }).join('');
  const text = full
    ? L(`You've booked all ${max} tickets for this match`, `حجزت الـ ${max} تذاكر بتوع الماتش ده`)
    : L(`${left} of ${max} tickets left for this match`, `فاضلك ${left} من ${max} تذاكر في الماتش ده`);
  meter.innerHTML = `
    <div aria-hidden="true" style="display:flex;align-items:center;gap:3px;max-width:220px">
      <div style="flex:1;display:flex;gap:3px;height:30px;padding:4px;border:2px solid var(--muted, #94a3b8);border-radius:9px">${cells}</div>
      <span style="width:5px;height:12px;border-radius:0 3px 3px 0;background:var(--muted, #94a3b8);transform:scaleX(${isAr() ? -1 : 1})"></span>
    </div>
    <div style="margin-top:8px;font-size:14px;font-weight:600">${text}</div>`;

  // At the limit there is nothing to select, so offer the tickets page instead
  [out, priceEl?.parentElement, continueBtn, continueBtn?.nextElementSibling].forEach(el => {
    if (el && el.id !== 'kt-meter-tickets') el.style.display = full ? 'none' : '';
  });
  let link = document.getElementById('kt-meter-tickets');
  if (full && !link) {
    link = document.createElement('a');
    link.id = 'kt-meter-tickets';
    link.className = 'btn';
    link.href = 'my-tickets.html';
    link.style.cssText = 'display:block;text-align:center;text-decoration:none';
    link.textContent = L('My tickets', 'تذاكري');
    meter.after(link);
  } else if (!full) link?.remove();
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
  const heading = document.querySelector('main h1');
  if (heading && !document.getElementById('kt-seats-back')) {
    const back = document.createElement('a');
    back.id = 'kt-seats-back';
    back.href = 'index.html';
    back.setAttribute('aria-label', L('Back to home', 'الرجوع للرئيسية'));
    back.style.cssText = 'display:inline-flex;align-items:center;gap:10px;margin-bottom:16px;padding:10px 20px;border:1px solid var(--line);border-radius:999px;background:var(--card);color:var(--text);font-weight:600;text-decoration:none';
    back.innerHTML = `<svg viewBox="0 0 24 24" width="20" height="20" aria-hidden="true" style="transform:scaleX(${isAr() ? -1 : 1})"><path d="M15 5l-7 7 7 7" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"/></svg><span>${L('Home', 'الرئيسية')}</span>`;
    const row = document.createElement('div');
    row.append(back);
    heading.before(row);
  }

  const MAX_SEATS = 5;
  const owned = Number(match.myTickets) || 0;
  const seatsLeft = Math.max(0, MAX_SEATS - owned);
  let activeTier = 'FIRST';
  let activeRow = 1;
  if (window.__ktPickedMatchId !== String(match.id)) {
    window.__ktPicked = new Map();
    window.__ktPickedMatchId = String(match.id);
    localStorage.removeItem('selectedSeat');
    localStorage.removeItem('selectedSeats');
  }
  const picked = window.__ktPicked;

  const normSeatKey = s => normalizeSeatLabel(s).toLowerCase();
  const takenSet = new Set((match?.takenSeats || []).map(normSeatKey));
  const heldSet = new Set((match?.heldSeats || []).map(normSeatKey));

  // Refresh held/taken seats every 5 seconds
  const refreshSeats = async () => {
    try {
      const data = await apiRequest('/matches');
      const fresh = (data.matches || []).find(m => String(m.id) === String(match.id));
      if (!fresh) return;
      const signature = () => JSON.stringify([[...takenSet].sort(), [...heldSet].sort()]);
      const before = signature();
      takenSet.clear();
      heldSet.clear();
      (fresh.takenSeats || []).forEach(s => takenSet.add(normSeatKey(s)));
      (fresh.heldSeats || []).forEach(s => heldSet.add(normSeatKey(s)));
      if (signature() === before) return;
      [...picked.keys()].forEach(k => { if (takenSet.has(k) || heldSet.has(k)) picked.delete(k); });
      renderSeatsForRow();
    } catch (_) {}
  };
  clearInterval(window.__ktSeatPoll);
  window.__ktSeatPoll = setInterval(refreshSeats, 5000);

  // Hold on the server as soon as the selection changes (requests run one at a time)
  let holdQueue = Promise.resolve();
  const syncHold = addedKey => {
    holdQueue = holdQueue
      .then(() => holdSeats(match.id, [...picked.values()]))
      .catch(async e => {
        if (!e.status) return;
        alert(e.message);
        if (addedKey) picked.delete(addedKey);
        await refreshSeats();
        renderSeatsForRow();
      });
  };

  const getTierInfo = tierKey => {
    const base = TIER_CONFIG[tierKey];
    const srv = match?.tiers?.[tierKey];
    return { ...base, price: srv?.price ?? base.price, capacity: srv?.capacity ?? base.capacity, sold: srv?.sold ?? 0, rows: srv?.rows ?? base.rows, cols: srv?.cols ?? base.cols };
  };
  const seatPrice = seat => getTierInfo(seat.section).price;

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
          renderRowsDropdown();
          renderSeatsForRow();
        }
      });
    });
  }

  ['FIRST', 'SECOND', 'THIRD'].forEach(t => {
    const info = getTierInfo(t);
    const tab = tierTabs?.querySelector(`[data-tier="${t}"]`);
    if (tab) tab.textContent = `${info.name} · EGP ${info.price}`;
    const sub = stadiumCard?.querySelector(`[data-map-tier="${t}"] .kt-stand-sub`);
    if (sub) sub.textContent = `EGP ${info.price}`;
  });

  const syncStadiumHighlight = () => {
    if (!stadiumCard) return;
    stadiumCard.querySelectorAll('[data-map-tier]').forEach(box => {
      box.classList.toggle('is-active', box.dataset.mapTier === activeTier);
    });
  };

  const showLimitWarning = () => {
    const msg = L(
      `You can book ${seatsLeft} more tickets for this match (limit ${MAX_SEATS}).`,
      `فاضلك ${seatsLeft} تذاكر في الماتش ده (الحد ${MAX_SEATS}).`
    );
    let toast = document.getElementById('kt-toast');
    if (!toast) {
      toast = document.createElement('div');
      toast.id = 'kt-toast';
      toast.className = 'kt-toast';
      toast.setAttribute('role', 'alert');
      document.body.append(toast);
    }
    toast.textContent = msg;
    toast.classList.add('show');
    clearTimeout(toast._t);
    toast._t = setTimeout(() => toast.classList.remove('show'), 4500);
    document.getElementById('kt-ticket-meter')?.animate(
      [{ transform: 'scale(1)' }, { transform: 'scale(1.05)' }, { transform: 'scale(1)' }], { duration: 350, iterations: 2 });
  };

  const renderSelection = () => {
    const list = [...picked.values()];
    const total = list.reduce((sum, seat) => sum + seatPrice(seat), 0);
    localStorage.setItem('selectedSeats', JSON.stringify(list.map(x => x.label)));
    if (list.length) localStorage.setItem('selectedSeat', list[0].label); else localStorage.removeItem('selectedSeat');

    if (out) {
      if (!list.length) {
        out.textContent = L('No seat selected', 'لم يتم اختيار مقعد');
      } else {
        out.innerHTML = `<ul class="kt-picked">` + list.map(seat => `
          <li>
            <span>${esc(formatSeatDisplay(seat))} <b>· EGP ${seatPrice(seat)}</b></span>
            <button type="button" class="kt-picked-x" data-remove="${esc(seat.label)}" aria-label="${esc(L('Remove seat', 'إزالة المقعد'))}">✕</button>
          </li>`).join('') + `</ul>
          <div class="kt-picked-total"><span>${esc(L(`Total (${list.length} ${list.length === 1 ? 'seat' : 'seats'})`, `الإجمالي (${list.length} ${list.length === 1 ? 'مقعد' : 'مقاعد'})`))}</span><b>EGP ${total}</b></div>
          <div class="kt-picked-note">${esc(L(`${list.length} of ${MAX_SEATS} seats selected`, `تم اختيار ${list.length} من ${MAX_SEATS} مقاعد`))}</div>`;
        out.querySelectorAll('[data-remove]').forEach(btn => {
          btn.addEventListener('click', () => {
            picked.delete(normSeatKey(btn.dataset.remove));
            renderSeatsForRow();
            syncHold();
          });
        });
      }
    }
    if (priceEl) {
      priceEl.textContent = list.length ? `EGP ${total}` : `EGP ${getTierInfo(activeTier).price}`;
      const priceLabel = priceEl.previousElementSibling;
      if (priceLabel) priceLabel.textContent = list.length ? L('Total', 'الإجمالي') : L('Price', 'السعر');
    }
    if (continueBtn) {
      continueBtn.disabled = list.length === 0;
      continueBtn.textContent = list.length > 1
        ? L(`Hold ${list.length} seats and continue`, `احجز ${list.length} مقاعد وكمّل`)
        : L('Hold seat and continue', 'احجز المقعد وكمّل');
    }
    renderTicketMeter(out, continueBtn, priceEl, getCurrentUser() ? owned : 0, list.length, MAX_SEATS);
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
    syncStadiumHighlight();

    let html = '';
    for (let start = 1; start <= info.cols; start += 10) {
      html += '<div class="seat-row">';
      for (let s = start; s < start + 10 && s <= info.cols; s++) {
        const label = `Section ${activeTier}, Row ${activeRow}, Seat ${s}`;
        const key = normSeatKey(label);
        const isTaken = takenSet.has(key);
        const isHeld = heldSet.has(key);
        const isPicked = picked.has(key);
        const cls = isTaken ? 'seat taken' : isHeld ? 'seat held' : isPicked ? 'seat selected' : 'seat';
        const dis = (isTaken || isHeld) ? 'disabled' : '';
        html += `<button aria-label="${label}" aria-pressed="${isPicked}" class="${cls}" ${dis} type="button" title="${isTaken ? 'Taken seat' : `Seat ${s}`}" style="font-size:11px;font-weight:600;color:var(--seat-num,#ffffff)">${s}</button>`;
      }
      html += '</div>';
    }
    seatsContainer.innerHTML = html;

    seatsContainer.querySelectorAll('.seat:not(:disabled)').forEach(seat => {
      seat.addEventListener('click', () => {
        const label = seat.getAttribute('aria-label');
        const key = normSeatKey(label);
        if (picked.has(key)) {
          picked.delete(key);
          seat.classList.remove('selected');
          seat.setAttribute('aria-pressed', 'false');
        } else {
          if (picked.size >= seatsLeft) {
            showLimitWarning();
            return;
          }
          picked.set(key, parseSeat(label));
          seat.classList.add('selected');
          seat.setAttribute('aria-pressed', 'true');
        }
        renderSelection();
        syncHold(picked.has(key) ? key : undefined);
      });
    });
    renderSelection();
  };

  if (tierTabs) {
    tierTabs.querySelectorAll('[data-tier]').forEach(btn => {
      btn.onclick = () => {
        activeTier = btn.dataset.tier;
        activeRow = 1;
        tierTabs.querySelectorAll('[data-tier]').forEach(b => b.setAttribute('aria-pressed', b === btn));
        renderRowsDropdown();
        renderSeatsForRow();
      };
    });
  }

  if (rowSelect) {
    rowSelect.onchange = () => {
      activeRow = Number(rowSelect.value) || 1;
      renderSeatsForRow();
    };
  }

  if (continueBtn) {
    continueBtn.disabled = picked.size === 0;
    continueBtn.onclick = async () => {
      if (!picked.size) return;
      continueBtn.disabled = true;
      await holdQueue;
      try {
        await holdSeats(match.id, [...picked.values()]);
      } catch (e) {
        if (e.status) {
          alert(e.message);
          continueBtn.disabled = false;
          await refreshSeats();
          return;
        }
      }
      window.location.href = 'checkout.html';
    };
  }

  renderRowsDropdown();
  renderSeatsForRow();
}

function holdSeats(matchId, seats) {
  return apiRequest('/holds', {
    method: 'POST',
    body: JSON.stringify({
      matchId,
      seats: seats.map(s => ({ section: s.section, row_no: Number(s.row) || 1, seat_no: Number(s.seat) || 1 }))
    })
  });
}

function getPickedSeats() {
  try {
    const arr = JSON.parse(localStorage.getItem('selectedSeats') || 'null');
    if (Array.isArray(arr) && arr.length) return arr.map(parseSeat);
  } catch (_) {}
  return [parseSeat(localStorage.getItem('selectedSeat') || 'Section FIRST, Row 1, Seat 1')];
}

function initCheckoutPage() {
  const form = document.querySelector('form[action="ticket.html"]');
  if (!form) return;

  const match = getSelectedMatch();
  if (!match || isMatchExpired(match)) {
    window.location.href = 'index.html';
    return;
  }
  const seatList = getPickedSeats();
  let tiers = match.tiers;
  const priceOf = seat => tiers?.[seat.section]?.price ?? getSeatPrice(seat.label, match.basePrice);
  let totalPrice = seatList.reduce((sum, seat) => sum + priceOf(seat), 0);
  let priceText = `EGP ${totalPrice}`;
  const payBtn = form.querySelector('button[type="submit"]');
  const totalEl = document.querySelector('.card .row b');
  if (payBtn) payBtn.textContent = `Pay ${priceText}`;
  if (totalEl) totalEl.textContent = priceText;

  if (payBtn && !document.getElementById('kt-order-summary')) {
    const box = document.createElement('div');
    box.id = 'kt-order-summary';
    box.className = 'kt-order-summary';
    box.innerHTML = seatList.map(seat => `
      <div class="kt-order-line"><span>${esc(formatSeatDisplay(seat))}</span><b>EGP ${priceOf(seat)}</b></div>`).join('') +
      (seatList.length > 1 ? `<div class="kt-order-line kt-order-total"><span>${esc(L(`Total (${seatList.length} seats)`, `الإجمالي (${seatList.length} مقاعد)`))}</span><b>${esc(priceText)}</b></div>` : '');
    payBtn.parentElement.insertBefore(box, payBtn);
  }

  // The cached prices may be old, so ask the server again
  apiRequest('/matches').then(data => {
    const fresh = (data.matches || []).find(m => String(m.id) === String(match.id));
    if (!fresh?.tiers) return;
    tiers = fresh.tiers;
    totalPrice = seatList.reduce((sum, seat) => sum + priceOf(seat), 0);
    priceText = `EGP ${totalPrice}`;
    if (payBtn) payBtn.textContent = `Pay ${priceText}`;
    if (totalEl) totalEl.textContent = priceText;
    document.querySelectorAll('#kt-order-summary .kt-order-line b').forEach((el, i) => {
      el.textContent = i < seatList.length ? `EGP ${priceOf(seatList[i])}` : priceText;
    });
  }).catch(() => {});

  const warnBox = document.querySelector('.warn');
  let seconds = 10 * 60;
  if (warnBox) {
    const tick = () => {
      const m = String(Math.floor(seconds / 60)).padStart(2, '0');
      const s = String(seconds % 60).padStart(2, '0');
      warnBox.textContent = `Seat held for ${m}:${s} minutes`;
      if (seconds > 0) seconds--;
      else {
        if (payBtn) payBtn.disabled = true;
        window.location.href = 'seats.html';
      }
    };
    // The remaining time comes from the server, so reloading does not reset it
    holdSeats(match.id, seatList)
      .then(res => { seconds = res.secondsLeft; })
      .catch(e => {
        if (e.status) { alert(e.message); window.location.href = 'seats.html'; }
      })
      .finally(() => { tick(); setInterval(tick, 1000); });
  }

  const markTaken = () => {
    const matches = getMatches();
    const idx = matches.findIndex(m => String(m.id) === String(match.id));
    if (idx !== -1) {
      matches[idx].takenSeats = [...new Set([...(matches[idx].takenSeats || []).map(normalizeSeatLabel), ...seatList.map(x => normalizeSeatLabel(x.label))])];
      saveMatches(matches);
    }
  };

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
            seats: seatList.map(seat => ({
              section: seat.section,
              row_no: Number(seat.row) || 1,
              seat_no: Number(seat.seat) || 1,
              holder_name: cardHolder || user?.name || 'Fan'
            })),
            cardHolder: cardHolder || user?.name || 'Fan',
            cardLast4: digits.slice(-4),
            userEmail: user?.email || ''
          })
        });
        const srvTickets = Array.isArray(res?.tickets) ? res.tickets : (res?.ticket ? [res.ticket] : (res?.code ? [res] : []));
        if (!srvTickets.length || !srvTickets[0]?.code) {
          throw new Error('لم يتم استلام كود التذكرة من السيرفر');
        }
        const savedTickets = srvTickets.map(t => normalizeServerTicket(t, match, user, cardHolder));
        const codes = new Set(savedTickets.map(t => t.code));
        saveTickets([...savedTickets, ...getTickets().filter(t => !codes.has(t.code))]);
        localStorage.setItem('activeTicketCode', savedTickets[0].code);
        localStorage.setItem('activeOrderCodes', JSON.stringify(savedTickets.map(t => t.code)));
        localStorage.removeItem('selectedSeats');
        markTaken();
        window.location.href = 'ticket.html';
        return;
      } catch (e) {
        payBtn.disabled = false;
        alert(e.message || 'تعذر إتمام الحجز على السيرفر');
        if (e.status === 409) window.location.href = 'seats.html';
        return;
      }
    }

    const newTickets = seatList.map(seat => ({
      code: `KT-${Math.random().toString(36).substring(2, 8).toUpperCase()}`,
      matchId: match.id, matchTitle: `${match.homeTeam} vs ${match.awayTeam}`,
      details: `${match.tournament} · ${match.dateLabel}`, venue: match.venue,
      seat: seat.label, seatDisplay: formatSeatDisplay(seat),
      holderName: cardHolder || user?.name || 'Fan', price: priceOf(seat), status: 'Valid'
    }));
    saveTickets([...newTickets, ...getTickets()]);
    localStorage.setItem('activeTicketCode', newTickets[0].code);
    localStorage.setItem('activeOrderCodes', JSON.stringify(newTickets.map(t => t.code)));
    localStorage.removeItem('selectedSeats');

    const matches = getMatches();
    const idx = matches.findIndex(m => String(m.id) === String(match.id));
    if (idx !== -1) {
      matches[idx].sold = (Number(matches[idx].sold) || 0) + seatList.length;
      seatList.forEach(seat => {
        if (matches[idx].tiers?.[seat.section]) matches[idx].tiers[seat.section].sold = (Number(matches[idx].tiers[seat.section].sold) || 0) + 1;
      });
      matches[idx].takenSeats = [...new Set([...(matches[idx].takenSeats || []).map(normalizeSeatLabel), ...seatList.map(x => normalizeSeatLabel(x.label))])];
      saveMatches(matches);
    }
    window.location.href = 'ticket.html';
  });
}

function loadExternalScript(url) {
  return new Promise((resolve, reject) => {
    const existing = document.querySelector(`script[src="${url}"]`);
    if (existing && existing.dataset.loaded === '1') return resolve();
    const el = existing || document.createElement('script');
    el.onload = () => { el.dataset.loaded = '1'; resolve(); };
    el.onerror = () => reject(new Error('Could not load ' + url));
    if (!existing) { el.src = url; document.head.append(el); }
  });
}

async function captureElementToCanvas(el) {
  await loadExternalScript('https://cdnjs.cloudflare.com/ajax/libs/html2canvas/1.4.1/html2canvas.min.js');
  const bg = getComputedStyle(document.body).backgroundColor || '#0B1F3A';
  return window.html2canvas(el, { backgroundColor: bg, scale: 2, useCORS: true, logging: false });
}

function downloadBlob(blob, filename) {
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.append(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 2000);
}

function renderTicketInto(box, ticket) {
  const titleEl = box.querySelector('[data-match-title]');
  const detailsEl = box.querySelector('[data-match-details]');
  if (titleEl) titleEl.innerHTML = renderMatchTitleFromString(ticket.matchTitle);
  if (detailsEl) detailsEl.textContent = `${ticket.details} · Code: ${ticket.code}`;

  const qrEl = box.querySelector('#ticket-qr, .ticket-qr-slot');
  if (qrEl && window.renderQr) {
    try { qrEl.innerHTML = ''; renderQr(qrEl, ticket.code); } catch (_) { qrEl.textContent = ticket.code; }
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
  box.dataset.ticketCode = ticket.code;
}

function initTicketPage() {
  const firstBox = document.querySelector('.ticket-box');
  if (!firstBox) return;
  if (firstBox.dataset.ktReady === '1') return;

  const tickets = getTickets();
  const activeCode = localStorage.getItem('activeTicketCode');
  const active = tickets.find(t => t.code === activeCode) || tickets[0];
  if (!active) return;
  firstBox.dataset.ktReady = '1';

  let orderCodes = [];
  try { orderCodes = JSON.parse(localStorage.getItem('activeOrderCodes') || '[]'); } catch (_) {}
  let list = orderCodes.map(c => tickets.find(t => t.code === c)).filter(Boolean);
  if (!list.length || !list.some(t => t.code === active.code)) list = [active];

  const boxes = [firstBox];
  for (let i = 1; i < list.length; i++) {
    const clone = firstBox.cloneNode(true);
    clone.dataset.ktReady = '1';
    clone.querySelectorAll('#ticket-qr').forEach(el => { el.removeAttribute('id'); el.classList.add('ticket-qr-slot'); });
    boxes[boxes.length - 1].insertAdjacentElement('afterend', clone);
    boxes.push(clone);
  }
  boxes.forEach((box, i) => renderTicketInto(box, list[i]));
  localStorage.setItem('activeTicketCode', list[0].code);

  if (list.length > 1) {
    const head = document.createElement('div');
    head.className = 'kt-ticket-count';
    head.textContent = L(`🎟️ Your ${list.length} tickets — show each QR at the gate`, `🎟️ تذاكرك (${list.length}) — اعرض كل QR عند البوابة`);
    firstBox.parentElement.insertBefore(head, firstBox);
  }

  const run = async (btn, msg, fn) => {
    btn.disabled = true;
    msg.textContent = L('Preparing your ticket…', 'جاري تجهيز التذكرة…');
    try { await fn(); msg.textContent = ''; }
    catch (_) { msg.textContent = L('Could not save the ticket. Check your connection and try again.', 'تعذّر حفظ التذكرة. اتأكد من الإنترنت وجرّب تاني.'); }
    btn.disabled = false;
  };
  const makePdf = async (targets) => {
    await loadExternalScript('https://cdnjs.cloudflare.com/ajax/libs/jspdf/2.5.1/jspdf.umd.min.js');
    const { jsPDF } = window.jspdf;
    const rgb = (getComputedStyle(document.body).backgroundColor.match(/\d+/g) || [11, 31, 58]).slice(0, 3).map(Number);
    const margin = 40;
    let pdf = null;
    for (const target of targets) {
      const canvas = await captureElementToCanvas(target);
      const w = canvas.width, h = canvas.height;
      const pageW = w + margin * 2, pageH = h + margin * 2;
      if (!pdf) pdf = new jsPDF({ orientation: pageW > pageH ? 'l' : 'p', unit: 'px', format: [pageW, pageH] });
      else pdf.addPage([pageW, pageH], pageW > pageH ? 'l' : 'p');
      pdf.setFillColor(rgb[0], rgb[1], rgb[2]);
      pdf.rect(0, 0, pageW, pageH, 'F');
      pdf.addImage(canvas.toDataURL('image/png'), 'PNG', margin, margin, w, h);
    }
    return pdf;
  };

  boxes.forEach((box, i) => {
    const code = list[i].code;
    const actions = document.createElement('div');
    actions.className = 'kt-ticket-actions';
    actions.innerHTML = `
      <button type="button" class="btn" data-act="img">📷 ${esc(L('Save as image', 'حفظ كصورة'))}</button>
      <button type="button" class="btn alt" data-act="pdf">📄 ${esc(L('Save as PDF', 'حفظ كـ PDF'))}</button>
      ${list.length > 1 && i === boxes.length - 1 ? `<button type="button" class="btn alt" data-act="all">📚 ${esc(L('Save all tickets as PDF', 'حفظ كل التذاكر في PDF واحد'))}</button>` : ''}
      <div class="muted kt-ticket-msg" role="status"></div>`;
    box.insertAdjacentElement('afterend', actions);
    const msg = actions.querySelector('.kt-ticket-msg');

    actions.querySelector('[data-act="img"]').addEventListener('click', e => run(e.currentTarget, msg, async () => {
      const canvas = await captureElementToCanvas(box);
      const blob = await new Promise(res => canvas.toBlob(res, 'image/png'));
      downloadBlob(blob, `kick-ticket-${code}.png`);
    }));
    actions.querySelector('[data-act="pdf"]').addEventListener('click', e => run(e.currentTarget, msg, async () => {
      (await makePdf([box])).save(`kick-ticket-${code}.pdf`);
    }));
    const allBtn = actions.querySelector('[data-act="all"]');
    if (allBtn) allBtn.addEventListener('click', e => run(e.currentTarget, msg, async () => {
      (await makePdf(boxes)).save(`kick-tickets-${list.length}.pdf`);
    }));
  });
}

function ticketLinks(t) {
  const match = getMatches().find(m => String(m.id) === String(t.matchId));
  const label = match?.dateLabel || t.details;
  const venue = t.venue || match?.venue || '';
  const links = [];
  const ts = parseMatchTimestamp(label);
  if (ts) {
    const pad = n => String(n).padStart(2, '0');
    const day = d => `${d.getFullYear()}${pad(d.getMonth() + 1)}${pad(d.getDate())}`;
    const start = new Date(ts);
    // No kickoff time yet: add it as an all-day event
    const dates = /\d{1,2}:\d{2}/.test(label)
      ? [start, new Date(ts + 2 * 3600000)].map(d => d.toISOString().replace(/[-:]|\.\d{3}/g, '')).join('/')
      : `${day(start)}/${day(new Date(start.getFullYear(), start.getMonth(), start.getDate() + 1))}`;
    const url = 'https://calendar.google.com/calendar/render?' + new URLSearchParams({ action: 'TEMPLATE', text: t.matchTitle, dates, location: venue });
    links.push(`<a class="btn sm alt" target="_blank" rel="noopener" href="${esc(url)}">📅 ${esc(L('Add to calendar', 'ضيف للتقويم'))}</a>`);
  }
  if (venue) {
    const url = 'https://www.google.com/maps/search/?' + new URLSearchParams({ api: '1', query: `${venue}, Egypt` });
    links.push(`<a class="btn sm alt" target="_blank" rel="noopener" href="${esc(url)}">📍 ${esc(L('Stadium map', 'مكان الاستاد'))}</a>`);
  }
  return links.join('');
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
        ${ticketLinks(t)}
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

  let adminQuery = '';
  let adminPage = 1;

  // 8. Choose teams and stadium from a list
  const pickList = (inputId, names) => {
    const input = document.getElementById(inputId);
    if (!input) return;
    let select = document.getElementById(`${inputId}-list`);
    if (!select) {
      select = document.createElement('select');
      select.id = `${inputId}-list`;
      select.required = true;
      select.style.width = '100%';
      input.required = false;
      input.hidden = true;
      input.style.display = 'none';
      input.after(select);
      select.addEventListener('change', () => {
        if (select.value !== '__new') { input.value = select.value; return; }
        const name = (prompt(L('New name (in English)', 'الاسم الجديد (بالإنجليزي)')) || '').trim();
        if (name && ![...select.options].some(o => o.value === name)) select.add(new Option(name, name), 1);
        select.value = name;
        input.value = name;
      });
    }
    const all = [...new Set([...names, input.value].filter(Boolean))].sort();
    select.innerHTML = '';
    select.add(new Option(L('Choose…', 'اختار…'), ''));
    all.forEach(n => select.add(new Option(n, n)));
    select.add(new Option(L('+ Add new', '+ إضافة جديد'), '__new'));
    select.value = input.value;
  };

  const fillLists = async () => {
    const matches = getMatches();
    let teams = matches.flatMap(m => [m.homeTeam, m.awayTeam]);
    let venues = matches.map(m => m.venue);
    const apply = () => {
      pickList('m-home', teams);
      pickList('m-away', teams);
      pickList('m-venue', venues);
    };
    apply();
    try {
      const data = await apiRequest('/admin/lists');
      teams = data.teams;
      venues = data.venues;
      apply();
    } catch (_) {}
  };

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
      <input type="search" id="kt-admin-search" placeholder="${esc(L('Search team, stadium or date', 'دور باسم الفريق أو الاستاد أو التاريخ'))}" value="${esc(adminQuery)}" />
      <div class="table head"><span>Match</span><span>Date</span><span>Stadium</span><span>Tiers (1st/2nd/3rd)</span><span>Sold / Capacity</span><span></span></div>
      <div id="kt-admin-rows"></div>
      <div class="row" style="justify-content:center;gap:12px">
        <button class="btn sm alt" type="button" id="kt-prev">${esc(L('Previous', 'السابق'))}</button>
        <span class="muted" id="kt-page"></span>
        <button class="btn sm alt" type="button" id="kt-next">${esc(L('Next', 'التالي'))}</button>
      </div>`;
    const drawRows = () => {
      const q = adminQuery.trim().toLowerCase();
      const found = matches.filter(m => !q || [m.homeTeam, m.awayTeam, AR_TEAMS[String(m.homeTeam).toLowerCase()], AR_TEAMS[String(m.awayTeam).toLowerCase()], getTeamCode(m.homeTeam), getTeamCode(m.awayTeam), m.venue, m.dateLabel].join(' ').toLowerCase().includes(q));
      const pages = Math.max(1, Math.ceil(found.length / 15));
      adminPage = Math.min(Math.max(adminPage, 1), pages);
      tableSection.querySelector('#kt-admin-rows').innerHTML = found.slice((adminPage - 1) * 15, adminPage * 15).map(m => `<div class="table"><div>${renderMatchTitleInline(m.homeTeam, m.awayTeam)}</div><span>${esc(m.dateLabel)}</span><span>${esc(m.venue)}</span><span>${m.tiers?.FIRST?.price ?? 200} / ${m.tiers?.SECOND?.price ?? 100} / ${m.tiers?.THIRD?.price ?? 75} EGP</span><span>${Number(m.sold).toLocaleString('en-US')} / ${Number(m.capacity).toLocaleString('en-US')}</span><span style="display:flex;gap:6px"><button class="btn sm" data-edit-match="${esc(m.id)}" type="button">Edit</button><button class="btn sm alt" data-del-match="${esc(m.id)}" type="button">Delete</button></span></div>`).join('');
      tableSection.querySelector('#kt-page').textContent = `${adminPage} / ${pages}`;
      tableSection.querySelector('#kt-prev').disabled = adminPage === 1;
      tableSection.querySelector('#kt-next').disabled = adminPage === pages;
      bindRows();
    };
    tableSection.querySelector('#kt-admin-search').addEventListener('input', e => { adminQuery = e.target.value; adminPage = 1; drawRows(); });
    tableSection.querySelector('#kt-prev').addEventListener('click', () => { adminPage--; drawRows(); });
    tableSection.querySelector('#kt-next').addEventListener('click', () => { adminPage++; drawRows(); });
    function bindRows() {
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
          } catch (err) { alert(err.message); }
        } else {
          saveMatches(getMatches().filter(x => String(x.id) !== String(mid)));
        }
        renderAdmin();
      });
    });
    }
    drawRows();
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
    fillLists();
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

  const gateModal = document.getElementById('gate-access-modal');
  const closeGateModalBtn = document.getElementById('close-gate-modal');
  const gateForm = document.getElementById('gate-credentials-form');
  const gateEmailInput = document.getElementById('gate-email-input');
  const gatePwInput = document.getElementById('gate-password-input');
  const gateMsg = document.getElementById('gate-creds-msg');
  const genBtn = document.getElementById('gen-gate-pw-btn');

  if (gateModal && closeGateModalBtn) {
    closeGateModalBtn.addEventListener('click', () => {
      gateModal.hidden = true;
      delete gateModal.dataset.unlocked;
      if (window.location.hash === '#gate-access') history.replaceState(null, '', 'admin.html');
    });
    gateModal.addEventListener('click', e => {
      if (e.target === gateModal) {
        gateModal.hidden = true;
        delete gateModal.dataset.unlocked;
      if (window.location.hash === '#gate-access') history.replaceState(null, '', 'admin.html');
      }
    });
    if (window.location.hash === '#gate-access' && !gateModal.dataset.unlocked) {
      gateModal.hidden = true;
      askGateUnlock(() => {
        gateModal.dataset.unlocked = '1';
        gateModal.hidden = false;
        gateEmailInput?.focus();
      });
    }
  }

  if (gateForm && gateEmailInput && gatePwInput) {
    attachPasswordEyeToggle(gatePwInput);

    const savedGateEmail = localStorage.getItem('gateStaffEmail') || GATE_STAFF_EMAILS[0] || 'gate@kickticket.local';
    gateEmailInput.value = savedGateEmail;
    gatePwInput.value = '';

    if (genBtn) {
      genBtn.addEventListener('click', () => {
        const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnpqrstuvwxyz23456789@#';
        let pw = 'Gate';
        for (let i = 0; i < 6; i++) pw += chars[Math.floor(Math.random() * chars.length)];
        gatePwInput.value = pw;
        gatePwInput.type = 'text';
      });
    }

    gateForm.addEventListener('submit', async e => {
      e.preventDefault();
      if (gateMsg) gateMsg.textContent = '';
      const newEmail = gateEmailInput.value.trim().toLowerCase();
      const newPass = gatePwInput.value;

      if (!newEmail || !newPass || newPass.length < 6) {
        if (gateMsg) {
          gateMsg.style.color = '#FCA5A5';
          gateMsg.textContent = L('Please enter a valid email and a password of at least 6 characters.', 'أدخل إيميل صحيح وباسورد 6 حروف أو أكثر.');
        }
        return;
      }

      try {
        await apiRequest('/admin/gate-credentials', {
          method: 'PUT',
          body: JSON.stringify({ email: newEmail, password: newPass })
        });
        localStorage.setItem('gateStaffEmail', newEmail);
        gatePwInput.value = '';
        if (gateMsg) {
          gateMsg.style.color = '#4ade80';
          gateMsg.textContent = L('Gate credentials updated successfully.', 'تم تحديث بيانات دخول الـ Gate بنجاح.');
        }
      } catch (err) {
        if (gateMsg) {
          gateMsg.style.color = '#FCA5A5';
          gateMsg.textContent = err.message || L('Could not save on server.', 'تعذر الحفظ على السيرفر.');
        }
      }
    });
  }
  renderAdmin();
}

// Admin password, then an emailed code, before Gate Access opens
function askGateUnlock(onUnlocked) {
  if (document.getElementById('kt-gate-unlock')) return;
  const dialog = document.createElement('dialog');
  dialog.id = 'kt-gate-unlock';
  dialog.style.cssText = 'width:min(360px,90vw);border:1px solid var(--line);border-radius:14px;background:var(--card);color:var(--text);padding:20px';
  dialog.innerHTML = `
    <form style="display:flex;flex-direction:column;gap:12px">
      <h3 style="margin:0">Gate Access</h3>
      <label for="kt-gu-input">${esc(L('Admin password', 'باسورد الأدمن'))}</label>
      <input id="kt-gu-input" type="password" required autocomplete="current-password" />
      <div class="muted" role="status"></div>
      <button type="submit" class="btn">${esc(L('Continue', 'متابعة'))}</button>
      <button type="button" class="btn alt">${esc(L('Cancel', 'إلغاء'))}</button>
    </form>`;
  const input = dialog.querySelector('input');
  const msg = dialog.querySelector('[role="status"]');
  const submit = dialog.querySelector('[type="submit"]');
  const close = () => {
    dialog.remove();
    history.replaceState(null, '', 'admin.html');
  };
  dialog.querySelector('.alt').onclick = close;
  dialog.addEventListener('cancel', close);
  let step = 'request';
  dialog.querySelector('form').onsubmit = async e => {
    e.preventDefault();
    submit.disabled = true;
    msg.textContent = '';
    try {
      await apiRequest(`/admin/gate-unlock/${step}`, {
        method: 'POST',
        body: JSON.stringify(step === 'request' ? { password: input.value } : { otp: input.value })
      });
      if (step === 'request') {
        step = 'verify';
        input.value = '';
        input.type = 'text';
        input.inputMode = 'numeric';
        input.autocomplete = 'one-time-code';
        dialog.querySelector('label').textContent = L('Code sent to the admin email', 'الكود اللي اتبعت على إيميل الأدمن');
      } else {
        dialog.remove();
        onUnlocked();
      }
    } catch (err) {
      msg.textContent = err.message;
    }
    submit.disabled = false;
  };
  document.body.append(dialog);
  dialog.showModal();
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

    const main = document.querySelector('main');
    if (main) {
      main.style.zoom = '';
      main.style.transform = 'none';
    }

    requestAnimationFrame(() => {
      window.scrollTo(0, window.scrollY);
      const seats = document.getElementById('seats-container') || document.querySelector('.seats');
      if (seats && seats.scrollWidth > seats.clientWidth) {
        seats.scrollLeft = (seats.scrollWidth - seats.clientWidth) / 2;
      }
    });
  }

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
  if (page === 'account.html') {
    document.documentElement.classList.add('account-view');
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

/* =====================================================================
   Language (English / العربية) + Theme (dark / light)
   ===================================================================== */
const KT_LANG_KEY = 'kt_lang';
const KT_THEME_KEY = 'kt_theme';

function getLang() {
  try { return localStorage.getItem(KT_LANG_KEY) === 'ar' ? 'ar' : 'en'; } catch (_) { return 'en'; }
}
function isAr() { return getLang() === 'ar'; }
function L(en, ar) { return isAr() ? ar : en; }

function getTheme() {
  try {
    const saved = localStorage.getItem(KT_THEME_KEY);
    if (saved === 'light' || saved === 'dark') return saved;
  } catch (_) {}
  return window.matchMedia && window.matchMedia('(prefers-color-scheme: light)').matches ? 'light' : 'dark';
}
function applyTheme(theme) {
  document.documentElement.setAttribute('data-theme', theme);
  let meta = document.querySelector('meta[name="theme-color"]');
  if (!meta) { meta = document.createElement('meta'); meta.name = 'theme-color'; document.head.append(meta); }
  meta.content = theme === 'light' ? '#F4F7FB' : '#0B1F3A';
}
function applyLang() {
  const root = document.documentElement;
  root.lang = isAr() ? 'ar' : 'en';
  root.dir = isAr() ? 'rtl' : 'ltr';
  root.classList.toggle('lang-ar', isAr());
  if (!document.getElementById('kt-arabic-font')) {
    const link = document.createElement('link');
    link.id = 'kt-arabic-font';
    link.rel = 'stylesheet';
    link.href = 'https://fonts.googleapis.com/css2?family=Cairo:wght@400;600;800&display=swap';
    document.head.append(link);
  }
}
applyTheme(getTheme());
applyLang();

const AR_TEAMS = {
  'al ahly': 'الأهلي', 'zamalek': 'الزمالك', 'pyramids': 'بيراميدز', 'al masry': 'المصري', 'smouha': 'سموحة',
  'zed': 'زد', 'petrojet': 'بتروجيت', 'el gouna': 'الجونة', 'abu qir fertilizers': 'أبو قير للأسمدة',
  'asyut petroleum': 'بترول أسيوط', 'olympic el qanah': 'القناة', 'al ittihad': 'الاتحاد السكندري',
  'wadi degla': 'وادي دجلة', 'ceramica cleopatra': 'سيراميكا كليوباترا', 'al mokawloon al arab': 'المقاولون العرب',
  'modern sport': 'مودرن سبورت', 'enppi': 'إنبي', 'talaea el gaish': 'طلائع الجيش', 'ghazl el mahalla': 'غزل المحلة',
  'national bank of egypt': 'البنك الأهلي', 'raja casablanca': 'الرجاء البيضاوي', 'young africans': 'يانج أفريكانز',
  'al hilal omdurman': 'الهلال السوداني', 'horoya ac': 'هورويا', 'ismaily': 'الإسماعيلي', 'egypt': 'مصر',
  'senegal': 'السنغال', 'mc alger': 'مولودية الجزائر', 'asko kara': 'أسكو دي كارا', 'canal sc': 'القناة'
};
const AR_VENUES = {
  'Cairo International Stadium': 'استاد القاهرة الدولي', '30 June Stadium': 'استاد 30 يونيو',
  'Khaled Bishara Stadium': 'استاد خالد بشارة', 'Suez Canal Authority Stadium': 'استاد هيئة قناة السويس',
  'Arab Contractors Stadium': 'استاد المقاولون العرب', 'Asyut Cement Stadium': 'استاد أسمنت أسيوط',
  'Suez Stadium': 'استاد السويس', 'Sports Authority Stadium': 'استاد جهاز الرياضة',
  'Alexandria Stadium': 'استاد الإسكندرية', 'Borg El Arab Stadium': 'استاد برج العرب',
  'El Salam Stadium': 'استاد السلام', 'Ghazl El Mahalla Stadium': 'استاد غزل المحلة',
  'Air Defense Stadium': 'استاد الدفاع الجوي', 'Al Masry Club Stadium': 'استاد النادي المصري',
  'Suez Canal Stadium': 'استاد قناة السويس'
};
const AR_TOURNAMENTS = {
  'Egyptian Premier League': 'الدوري المصري الممتاز', 'CAF Champions League': 'دوري أبطال أفريقيا',
  'CAF Confederation Cup': 'كأس الكونفدرالية الأفريقية', 'CAF Africa Cup of Nations': 'كأس الأمم الأفريقية'
};
const AR_DAYS = { Mon: 'الإثنين', Tue: 'الثلاثاء', Wed: 'الأربعاء', Thu: 'الخميس', Fri: 'الجمعة', Sat: 'السبت', Sun: 'الأحد' };

const AR_EXACT = {
  'Matches': 'الماتشات', 'My Tickets': 'تذاكري', 'Login': 'تسجيل الدخول', 'Log in': 'تسجيل الدخول', 'Gate': 'البوابة',
  'Admin': 'الإدارة', 'Logout': 'تسجيل الخروج', 'Close': 'إغلاق', 'Cancel': 'إلغاء', 'Edit': 'تعديل', 'Delete': 'حذف',
  'Loading your account…': 'جاري تحميل حسابك…', 'vs': 'ضد',
  'Upcoming Matches': 'الماتشات القادمة', 'Search team': 'ابحث عن فريق',
  'Search team (e.g. AHLY, ZSC)': 'ابحث عن فريق (مثال: الأهلي، الزمالك)', 'Search tournament': 'ابحث عن بطولة',
  'Search date (e.g. 8/12 or Tue)': 'ابحث بالتاريخ (مثال: 8/12)', 'Search venue': 'ابحث عن ملعب',
  'Tournament': 'البطولة', 'Date': 'التاريخ', 'Team': 'الفريق', 'Venue': 'الملعب', 'All tournaments': 'كل البطولات',
  'All matches': 'كل الماتشات', 'Book tickets': 'احجز تذاكر', 'Browse matches': 'تصفّح الماتشات',
  '1st: EGP 200 · 2nd: EGP 100 · 3rd: EGP 75': 'الأولى: 200 جنيه · الثانية: 100 جنيه · الثالثة: 75 جنيه',
  'Choose your class & seat': 'اختار الدرجة والمقعد', 'Select Row': 'اختار الصف', 'PITCH': 'الملعب',
  'Available': 'متاح', 'Selected': 'مختار', 'Held': 'محجوز مؤقتًا', 'Taken': 'محجوز', 'Your selection': 'اختيارك',
  'No seat selected': 'لم يتم اختيار مقعد', 'Price': 'السعر', 'Hold seat and continue': 'احجز المقعد وكمّل',
  'The seat is locked for you during checkout': 'المقعد محجوز لك أثناء الدفع',
  'Stadium Stand Map': 'خريطة مدرجات الاستاد', 'Click any stand to select tier': 'اضغط على أي مدرج لاختيار الدرجة',
  '1st Class · Main VIP Side': 'الدرجة الأولى · الجانب الرئيسي VIP', '2nd Class · Opposite Stand': 'الدرجة الثانية · المدرج المقابل',
  '3rd Class · Left': 'الدرجة الثالثة · اليسار', '3rd Class · Right': 'الدرجة الثالثة · اليمين',
  'Taken seat': 'مقعد محجوز', 'Remove seat': 'إزالة المقعد',
  'First Class': 'الدرجة الأولى', 'Second Class': 'الدرجة الثانية', 'Third Class': 'الدرجة الثالثة',
  'Checkout': 'الدفع', 'Payment': 'الدفع', 'Total': 'الإجمالي', 'Card number': 'رقم الكارت', 'Card Number': 'رقم الكارت',
  'Cardholder name': 'اسم صاحب الكارت', 'Cardholder Name': 'اسم صاحب الكارت', 'Name on card': 'الاسم على الكارت',
  'Expiry': 'تاريخ الانتهاء', 'CVV': 'كود CVV', 'Your ticket': 'تذكرتك', 'Status': 'الحالة', 'Valid': 'صالحة', 'Used': 'مستخدمة',
  'Section': 'الدرجة', 'Row': 'الصف', 'Seat': 'المقعد', 'Ticket Code:': 'كود التذكرة:', 'View QR': 'عرض الـ QR',
  "You don't have any tickets yet.": 'لسه معندكش أي تذاكر.', 'Ticket verification': 'التحقق من التذاكر',
  'Create account': 'إنشاء حساب', 'Register': 'إنشاء حساب', 'Email': 'البريد الإلكتروني', 'Password': 'كلمة السر',
  'Full name': 'الاسم بالكامل', 'Phone': 'رقم التليفون', 'Your name': 'اسمك', 'Show / Hide password': 'إظهار / إخفاء كلمة السر',
  'Optional': 'اختياري', '(Optional)': '(اختياري)', '@username or username': '@username أو username',
  'Update Profile': 'تحديث الحساب', 'Full Name': 'الاسم بالكامل', 'Username (optional)': 'اسم المستخدم (اختياري)',
  'Email (Gmail)': 'الإيميل (Gmail)', 'Phone Number': 'رقم التليفون',
  'Current Password (required to save)': 'كلمة السر الحالية (مطلوبة للحفظ)', 'Enter your password': 'اكتب كلمة السر',
  'Save Changes': 'حفظ التعديلات', 'Please enter your name.': 'اكتب اسمك من فضلك.',
  '✏️ Update Profile': '✏️ تحديث الحساب', '🚪 Logout': '🚪 تسجيل الخروج', '👤 Full name': '👤 الاسم بالكامل',
  '🔖 Username': '🔖 اسم المستخدم', '📧 Email': '📧 الإيميل', '📱 Phone': '📱 التليفون',
  '🛡️ Account type': '🛡️ نوع الحساب', '🎟️ My tickets': '🎟️ تذاكري', 'Fan': 'مشجع', 'Gate Staff': 'موظف بوابة',
  'Enter or scan ticket code (e.g. KT-TALAEA-001)': 'اكتب أو امسح كود التذكرة (مثال: KT-TALAEA-001)',
  'Scan QR Camera': 'مسح QR بالكاميرا', 'Close Camera': 'إغلاق الكاميرا', 'Point camera at fan QR': 'وجّه الكاميرا على الـ QR بتاع المشجع',
  'Verify': 'تحقق', 'Used · Already scanned': 'مستخدمة · اتمسحت قبل كده', 'Used · Entry confirmed': 'مستخدمة · تم تأكيد الدخول',
  'Camera not available in this browser (use localhost or HTTPS).': 'الكاميرا مش متاحة في المتصفح ده (استخدم localhost أو HTTPS).',
  'Could not access camera. Enter code manually.': 'مقدرناش نفتح الكاميرا. اكتب الكود يدويًا.',
  'Manage matches and pricing': 'إدارة الماتشات والأسعار', 'Match': 'الماتش', 'Stadium': 'الاستاد',
  'Tiers (1st/2nd/3rd)': 'الدرجات (1/2/3)', 'Sold / Capacity': 'المباع / السعة',
  'Choose your seat – Kick Ticket': 'اختار مقعدك – Kick Ticket', 'My Account – Kick Ticket': 'حسابي – Kick Ticket'
};

const AR_PATTERNS = [
  [/^(\d+) upcoming matches?(?: in (.+))?$/, (m, n, t) => `${n} ماتش قادم${t ? ' في ' + trString(t) : ''}`],
  [/^(\d+) match(?:es)? found(?: in (.+))?$/, (m, n, t) => `تم العثور على ${n} ماتش${t ? ' في ' + trString(t) : ''}`],
  [/^([\d,]+) of ([\d,]+) tickets available$/, (m, a, b) => `المتاح ${a} من ${b} تذكرة`],
  [/^Seat held for (\d\d:\d\d) minutes$/, (m, t) => `المقعد محجوز لك لمدة ${t} دقيقة`],
  [/^Pay EGP ([\d,]+)$/, (m, n) => `ادفع ${n} جنيه`],
  [/^From EGP ([\d,]+)$/, (m, n) => `ابتداءً من ${n} جنيه`],
  [/^(First|Second|Third) Class \(EGP ([\d,]+)\)$/, (m, c, n) => `${trString(c + ' Class')} (${n} جنيه)`],
  [/^(First|Second|Third) Class · EGP ([\d,]+)$/, (m, c, n) => `${trString(c + ' Class')} · ${n} جنيه`],
  [/^Logout \((.*)\)$/, (m, n) => `تسجيل الخروج (${n})`],
  [/^(.+) – Kick Ticket$/, (m, t) => `${trString(t)} – Kick Ticket`]
];

const AR_TOKEN_MAP = Object.assign({}, AR_TOURNAMENTS, AR_VENUES);
Object.keys(AR_TEAMS).forEach(k => {
  const eng = k.replace(/\b\w/g, c => c.toUpperCase());
  AR_TOKEN_MAP[eng] = AR_TEAMS[k];
});
['Al Ahly', 'Zamalek', 'Pyramids', 'Al Masry', 'Smouha', 'ZED', 'Petrojet', 'El Gouna', 'Abu Qir Fertilizers', 'Asyut Petroleum',
 'Olympic El Qanah', 'Al Ittihad', 'Wadi Degla', 'Ceramica Cleopatra', 'Al Mokawloon Al Arab', 'Modern Sport', 'ENPPI',
 'Talaea El Gaish', 'Ghazl El Mahalla', 'National Bank of Egypt', 'Raja Casablanca', 'Young Africans', 'Al Hilal Omdurman',
 'Horoya AC', 'Ismaily'].forEach(n => { AR_TOKEN_MAP[n] = AR_TEAMS[n.toLowerCase()]; });
const AR_TOKEN_RE = new RegExp('\\b(' + Object.keys(AR_TOKEN_MAP)
  .sort((a, b) => b.length - a.length).map(k => k.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')).join('|') + ')\\b', 'g');

function trTokens(text) {
  let out = text.replace(AR_TOKEN_RE, m => AR_TOKEN_MAP[m] || m);
  out = out.replace(/\b(Mon|Tue|Wed|Thu|Fri|Sat|Sun),(\s*\d{1,2}\/\d{1,2})/g, (m, d, rest) => `${AR_DAYS[d]}،${rest}`);
  out = out.replace(/(\d{1,2}:\d{2})\s*(AM|PM)\b/g, (m, t, ap) => `${t} ${ap === 'AM' ? 'ص' : 'م'}`);
  out = out.replace(/\bvs\b/g, 'ضد');
  out = out.replace(/Time TBA/g, 'الميعاد لم يتحدد').replace(/Date TBA/g, 'التاريخ لم يتحدد');
  out = out.replace(/\b(First|Second|Third) Class\b/g, (m, c) => AR_EXACT[c + ' Class']);
  out = out.replace(/\bRow (\d+)/g, 'صف $1').replace(/\bSeat (\d+)/g, 'مقعد $1');
  out = out.replace(/EGP\s*([\d,]+)/g, '$1 جنيه');
  out = out.replace(/\bCode:/g, 'الكود:');
  return out;
}

function trString(raw) {
  if (!isAr() || typeof raw !== 'string' || !raw) return raw;
  const core = raw.trim();
  if (!core) return raw;
  const lead = raw.slice(0, raw.indexOf(core));
  const trail = raw.slice(raw.indexOf(core) + core.length);
  if (Object.prototype.hasOwnProperty.call(AR_EXACT, core)) return lead + AR_EXACT[core] + trail;
  for (const [re, fn] of AR_PATTERNS) {
    const m = core.match(re);
    if (m) return lead + fn(...m) + trail;
  }
  if (/[\u0600-\u06FF]/.test(core)) return raw;
  return lead + trTokens(core) + trail;
}

const TR_ATTRS = ['placeholder', 'title', 'aria-label', 'alt'];
function translateTree(root) {
  if (!isAr() || !root) return;
  const skip = el => el && el.closest && el.closest('script,style,noscript,textarea,[data-no-translate]');
  if (root.nodeType === 3) {
    if (!skip(root.parentElement)) {
      const t = trString(root.data);
      if (t !== root.data) root.data = t;
    }
    return;
  }
  if (root.nodeType !== 1 || skip(root)) return;
  const walker = document.createTreeWalker(root, NodeFilter.SHOW_TEXT);
  const nodes = [];
  while (walker.nextNode()) nodes.push(walker.currentNode);
  nodes.forEach(n => {
    if (skip(n.parentElement)) return;
    const t = trString(n.data);
    if (t !== n.data) n.data = t;
  });
  const els = [root, ...root.querySelectorAll('*')];
  els.forEach(el => {
    TR_ATTRS.forEach(a => {
      const v = el.getAttribute && el.getAttribute(a);
      if (v) { const t = trString(v); if (t !== v) el.setAttribute(a, t); }
    });
  });
}

function startTranslator() {
  if (!isAr()) return;
  translateTree(document.body);
  const t = trString(document.title);
  if (t !== document.title) document.title = t;
  const obs = new MutationObserver(mutations => {
    for (const mu of mutations) {
      if (mu.type === 'characterData') translateTree(mu.target);
      else if (mu.type === 'attributes') {
        const v = mu.target.getAttribute(mu.attributeName);
        const t = v ? trString(v) : v;
        if (t !== v) mu.target.setAttribute(mu.attributeName, t);
      } else mu.addedNodes.forEach(n => translateTree(n));
    }
  });
  obs.observe(document.body, { childList: true, subtree: true, characterData: true, attributes: true, attributeFilter: TR_ATTRS });
}

const KT_ICONS = {
  moon: '<svg viewBox="0 0 24 24" width="20" height="20" aria-hidden="true"><path fill="currentColor" d="M20.2 14.6A8.6 8.6 0 0 1 9.4 3.8a.7.7 0 0 0-.9-.9 9.6 9.6 0 1 0 12.6 12.6.7.7 0 0 0-.9-.9z"/></svg>',
  sun: '<svg viewBox="0 0 24 24" width="20" height="20" aria-hidden="true"><circle cx="12" cy="12" r="4.4" fill="currentColor"/><g stroke="currentColor" stroke-width="2" stroke-linecap="round"><path d="M12 2.5v2.6M12 18.9v2.6M2.5 12h2.6M18.9 12h2.6M5.3 5.3l1.9 1.9M16.8 16.8l1.9 1.9M18.7 5.3l-1.9 1.9M7.2 16.8l-1.9 1.9"/></g></svg>',
  globe: '<svg viewBox="0 0 24 24" width="22" height="22" aria-hidden="true"><g fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"><circle cx="12" cy="12" r="9.5"/><ellipse cx="12" cy="12" rx="4.2" ry="9.5"/><path d="M2.5 12h19M4.2 7h15.6M4.2 17h15.6"/></g></svg>',
  tickets: '<svg class="kt-nav-icon" viewBox="0 0 32 32" width="26" height="26" aria-hidden="true"><g transform="rotate(-45 16 15)" fill="none" stroke="currentColor" stroke-width="2" stroke-linejoin="round"><path d="M6 9.5h20a1.5 1.5 0 0 1 1.5 1.5v3a2.5 2.5 0 0 0 0 5v3a1.5 1.5 0 0 1-1.5 1.5H6A1.5 1.5 0 0 1 4.5 22v-3a2.5 2.5 0 0 0 0-5v-3A1.5 1.5 0 0 1 6 9.5z"/></g><g stroke="currentColor" stroke-width="2" stroke-linejoin="round" stroke-linecap="round" style="fill:var(--bg)"><path d="M5.5 14.5h21a1.5 1.5 0 0 1 1.5 1.5v3a2.5 2.5 0 0 0 0 5v3a1.5 1.5 0 0 1-1.5 1.5h-21A1.5 1.5 0 0 1 4 27v-3a2.5 2.5 0 0 0 0-5v-3a1.5 1.5 0 0 1 1.5-1.5z"/><path d="M12 17v8" fill="none" stroke-dasharray="1.2 2.6"/></g></svg>',
  funnel: '<svg viewBox="0 0 24 24" width="18" height="18" aria-hidden="true"><path fill="currentColor" d="M3.6 4.5A1 1 0 0 1 4.4 3h15.2a1 1 0 0 1 .8 1.6L14.5 12v6.2a1 1 0 0 1-.5.9l-3 1.7a1 1 0 0 1-1.5-.9V12L3.6 4.5z"/></svg>'
};

function injectNavTools() {
  const nav = document.querySelector('.nav');
  if (!nav || nav.querySelector('.kt-nav-tools')) return;
  const tools = document.createElement('div');
  tools.className = 'kt-nav-tools';
  const theme = getTheme();
  const themeIcon = t => (t === 'dark' ? KT_ICONS.sun : KT_ICONS.moon);
  const themeTitle = t => L(t === 'dark' ? 'Light mode' : 'Dark mode', t === 'dark' ? 'الوضع الفاتح' : 'الوضع الداكن');
  tools.innerHTML = `
    <button type="button" class="kt-tool-btn" id="kt-lang-btn" data-no-translate title="${isAr() ? 'English' : 'العربية'}" aria-label="${isAr() ? 'Switch to English' : 'التبديل إلى العربية'}">${KT_ICONS.globe}</button>
    <button type="button" class="kt-tool-btn" id="kt-theme-btn" data-no-translate title="${themeTitle(theme)}" aria-label="${L('Toggle dark / light mode', 'تبديل الوضع الداكن / الفاتح')}">${themeIcon(theme)}</button>`;
  const logo = nav.querySelector('.logo');
  if (logo) logo.insertAdjacentElement('afterend', tools); else nav.prepend(tools);

  const ticketsLink = nav.querySelector('a[href="my-tickets.html"]');
  if (ticketsLink && !ticketsLink.querySelector('.kt-nav-icon')) ticketsLink.insertAdjacentHTML('afterbegin', KT_ICONS.tickets);

  tools.querySelector('#kt-lang-btn').addEventListener('click', () => {
    try { localStorage.setItem(KT_LANG_KEY, isAr() ? 'en' : 'ar'); } catch (_) {}
    window.location.reload();
  });
  tools.querySelector('#kt-theme-btn').addEventListener('click', e => {
    const next = getTheme() === 'dark' ? 'light' : 'dark';
    try { localStorage.setItem(KT_THEME_KEY, next); } catch (_) {}
    applyTheme(next);
    e.currentTarget.innerHTML = themeIcon(next);
    e.currentTarget.title = themeTitle(next);
  });
}

(function bootLangTheme() {
  const go = () => { injectNavTools(); startTranslator(); };
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', go);
  else go();
})();