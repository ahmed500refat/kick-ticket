import hashlib
import io
import json
import os
import random
import re
import smtplib
import string
import time
import urllib.parse
import urllib.request
import uuid
from datetime import datetime
from email.mime.image import MIMEImage
from email.mime.multipart import MIMEMultipart
from email.mime.text import MIMEText
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from urllib.parse import unquote, urlparse

import mysql.connector

HOST = "0.0.0.0"
PORT = int(os.environ.get("PORT", 8000))
ROOT_DIR = os.path.dirname(os.path.abspath(__file__))

MYSQL_HOST = os.environ.get("MYSQL_HOST", "127.0.0.1").strip()
MYSQL_PORT = int(os.environ.get("MYSQL_PORT", "3306").strip() or "3306")
MYSQL_USER = os.environ.get("MYSQL_USER", "root").strip()
MYSQL_PASSWORD = os.environ.get("MYSQL_PASSWORD", "")
MYSQL_DB = os.environ.get("MYSQL_DB", "kick_ticket").strip()

SMTP_HOST = os.environ.get("SMTP_HOST", "smtp-relay.brevo.com").strip()
SMTP_PORT = int(os.environ.get("SMTP_PORT", "587").strip() or "587")
SMTP_LOGIN = os.environ.get("SMTP_LOGIN", "c6ff97001@smtp-brevo.com").strip()
SMTP_APP_PASSWORD = os.environ.get(
    "SMTP_APP_PASSWORD",
    "xsmtpsib-0a860a8e16734150dab4fa9839c359cafc88182dad2bfcb88913557e94dc1e0d-9kTPpjb39waQUcKA",
).replace(" ", "").strip()
SMTP_SENDER = os.environ.get("SMTP_SENDER", "kickticket25@gmail.com").strip()

OTP_TTL_SECONDS = 180
PENDING_OTPS = {}


def get_db_conn():
    return mysql.connector.connect(
        host=MYSQL_HOST,
        port=MYSQL_PORT,
        user=MYSQL_USER,
        password=MYSQL_PASSWORD,
        database=MYSQL_DB,
        autocommit=False,
    )


def hash_password(raw_password):
    return hashlib.sha256(str(raw_password or "").encode("utf-8")).hexdigest()


def generate_qr_png_bytes(code_text):
    qr_url = "https://api.qrserver.com/v1/create-qr-code/?size=240x240&margin=12&data=" + urllib.parse.quote(str(code_text))
    try:
        req = urllib.request.Request(qr_url, headers={"User-Agent": "KickTicket/1.0"})
        with urllib.request.urlopen(req, timeout=6) as resp:
            data = resp.read()
            if data and len(data) > 100:
                return data
    except Exception:
        pass
    try:
        import qrcode
        buf = io.BytesIO()
        qrcode.make(str(code_text)).save(buf, format="PNG")
        return buf.getvalue()
    except Exception:
        return None


def send_email_message(to_email, subject, html_body, plain_text, qr_png_bytes=None, qr_cid="ticketqr"):
    to_addr = str(to_email or "").strip().lower()
    if not to_addr or "@" not in to_addr:
        return False, "البريد الإلكتروني غير صالح"

    if not SMTP_LOGIN or not SMTP_APP_PASSWORD:
        print(f"[MAIL-DEV] To: {to_addr} | Subject: {subject}\n{plain_text}")
        return True, "تم تجهيز الإشعار محلياً"

    try:
        msg = MIMEMultipart("related")
        msg["Subject"] = subject
        msg["From"] = f"Kick Ticket <{SMTP_SENDER or SMTP_LOGIN}>"
        msg["To"] = to_addr

        alt = MIMEMultipart("alternative")
        alt.attach(MIMEText(plain_text, "plain", "utf-8"))
        alt.attach(MIMEText(html_body, "html", "utf-8"))
        msg.attach(alt)

        if qr_png_bytes:
            img = MIMEImage(qr_png_bytes, _subtype="png")
            img.add_header("Content-ID", f"<{qr_cid}>")
            img.add_header("Content-Disposition", "inline", filename="ticket-qr.png")
            msg.attach(img)

        with smtplib.SMTP(SMTP_HOST, SMTP_PORT, timeout=12) as server:
            server.ehlo()
            server.starttls()
            server.ehlo()
            server.login(SMTP_LOGIN, SMTP_APP_PASSWORD)
            server.sendmail(SMTP_SENDER or SMTP_LOGIN, [to_addr], msg.as_string())

        print(f"[MAIL-SENT] Delivered to {to_addr}: {subject}")
        return True, "تم الإرسال إلى الجيميل بنجاح"
    except Exception as exc:
        print(f"[MAIL-ERR] Failed to send to {to_addr}: {exc}")
        return False, f"تعذر إرسال الإيميل: {exc}"


def send_otp_email(to_email, otp_code):
    subject = "Kick Ticket - رمز التحقق لتغيير كلمة المرور (OTP)"
    plain = f"رمز التحقق الخاص بك هو: {otp_code}\nصالح لمدة 3 دقائق."
    html = f"""
    <div dir="rtl" style="font-family:Arial,sans-serif;background:#0f172a;color:#f8fafc;padding:24px;border-radius:12px;max-width:480px;margin:auto">
      <h2 style="margin-top:0;color:#38bdf8">Kick Ticket · استعادة كلمة المرور</h2>
      <p>تم طلب إعادة تعيين كلمة المرور لحسابك المسجل بهذا البريد.</p>
      <div style="background:#1e293b;border:1px solid #334155;padding:16px;border-radius:10px;text-align:center;margin:18px 0">
        <div style="font-size:13px;color:#94a3b8;margin-bottom:6px">رمز التحقق (OTP)</div>
        <div style="font-size:28px;font-weight:bold;letter-spacing:6px;color:#4ade80">{otp_code}</div>
      </div>
      <p style="font-size:13px;color:#94a3b8">الرمز صالح لمدة 3 دقائق. إذا لم تطلب هذا الإجراء فتجاهل الرسالة.</p>
    </div>
    """
    return send_email_message(to_email, subject, html, plain)


def send_booking_confirmation_email(to_email, ticket):
    code = ticket.get("code", "")
    match_title = ticket.get("matchTitle", "")
    details = ticket.get("details", "")
    venue = ticket.get("venue", "")
    seat_disp_str = ticket.get("seatDisplay", ticket.get("seat", ""))
    holder = ticket.get("holderName", "Fan")
    price = ticket.get("price", "")

    qr_bytes = generate_qr_png_bytes(code)
    qr_fallback_url = "https://api.qrserver.com/v1/create-qr-code/?size=240x240&margin=12&data=" + urllib.parse.quote(code)
    img_src = "cid:ticketqr" if qr_bytes else qr_fallback_url

    subject = f"تأكيد حجز تذكرة المباراة - {match_title} ({code})"
    plain = (
        f"تم تأكيد حجز تذكرتك بنجاح!\n"
        f"المباراة: {match_title}\n"
        f"التفاصيل: {details}\n"
        f"الملعب: {venue}\n"
        f"المقعد: {seat_disp_str}\n"
        f"اسم المشجع: {holder}\n"
        f"السعر: EGP {price}\n"
        f"كود التذكرة والـ QR: {code}\n"
    )
    html = f"""
    <div dir="rtl" style="font-family:Arial,sans-serif;background:#0f172a;color:#f8fafc;padding:24px;border-radius:14px;max-width:520px;margin:auto">
      <div style="display:flex;justify-content:space-between;align-items:center;border-bottom:1px solid #1e293b;padding-bottom:12px;margin-bottom:16px">
        <h2 style="margin:0;color:#4ade80">تأكيد حجز التذكرة</h2>
        <span style="background:#1e293b;color:#38bdf8;padding:6px 12px;border-radius:8px;font-weight:bold">{code}</span>
      </div>
      <p style="margin-top:0">مرحباً <b>{holder}</b>، تم تأكيد حجز مقعدك بنجاح. احتفظ برمز الـ QR التالي لإبرازه عند البوابة:</p>
      <div style="background:#1e293b;padding:16px;border-radius:12px;line-height:1.8;margin:14px 0">
        <div><b>المباراة:</b> {match_title}</div>
        <div><b>البطولة والموعد:</b> {details}</div>
        <div><b>الملعب:</b> {venue}</div>
        <div><b>المقعد:</b> {seat_disp_str}</div>
        <div><b>المبلغ المدفوع:</b> EGP {price}</div>
      </div>
      <div style="background:#ffffff;padding:16px;border-radius:12px;text-align:center;margin:18px 0">
        <img src="{img_src}" alt="Ticket QR {code}" width="210" height="210" style="display:block;margin:0 auto" />
        <div style="color:#0f172a;font-weight:bold;margin-top:8px;letter-spacing:2px">{code}</div>
      </div>
      <p style="font-size:12px;color:#94a3b8;margin-bottom:0">يرجى عدم مشاركة رمز الـ QR مع أي شخص آخر لأن التذكرة تُستخدم مرة واحدة عند الدخول.</p>
    </div>
    """
    return send_email_message(to_email, subject, html, plain, qr_png_bytes=qr_bytes, qr_cid="ticketqr")


def parse_match_datetime(date_label, now=None):
    if now is None:
        now = datetime.now()
    s = str(date_label or "").strip()
    m_date = re.search(r"(\d{1,2})[/-](\d{1,2})(?:[/-](\d{2,4}))?", s)
    if not m_date:
        return None
    day = int(m_date.group(1))
    month = int(m_date.group(2))
    year_raw = m_date.group(3)
    if year_raw:
        year = int(year_raw) + (2000 if len(year_raw) == 2 else 0)
    else:
        year = now.year
        if now.month >= 11 and month <= 2:
            year += 1
        elif now.month <= 2 and month >= 11:
            year -= 1
    hour, minute = 23, 59
    m_time = re.search(r"(\d{1,2}):(\d{2})\s*(AM|PM)?", s, re.IGNORECASE)
    if m_time:
        hour = int(m_time.group(1))
        minute = int(m_time.group(2))
        ampm = (m_time.group(3) or "").upper()
        if ampm == "PM" and hour < 12:
            hour += 12
        elif ampm == "AM" and hour == 12:
            hour = 0
    try:
        return datetime(year, month, day, hour, minute)
    except ValueError:
        return None


def is_match_expired(date_label, kickoff_at=None, now=None):
    if now is None:
        now = datetime.now()
    if isinstance(kickoff_at, datetime):
        return now >= kickoff_at
    dt = parse_match_datetime(date_label, now)
    return bool(dt and now >= dt)


def purge_expired_matches_sql(cur):
    cur.execute("SELECT id, date_label, kickoff_at FROM matches")
    rows = cur.fetchall()
    now = datetime.now()
    for mid, dlabel, ko in rows:
        if is_match_expired(dlabel, ko, now):
            cur.execute("DELETE FROM tickets WHERE match_id = %s", (mid,))
            cur.execute("DELETE FROM matches WHERE id = %s", (mid,))


def get_or_create_lookup_id(cur, table, name_col, val):
    name = str(val or "").strip() or "Default"
    cur.execute(f"SELECT id FROM {table} WHERE LOWER({name_col}) = LOWER(%s) LIMIT 1", (name,))
    r = cur.fetchone()
    if r:
        return r[0]
    cur.execute(f"INSERT INTO {table} ({name_col}) VALUES (%s)", (name,))
    return cur.lastrowid


def fetch_all_matches_sql(cur):
    purge_expired_matches_sql(cur)
    cur.execute("""
        SELECT
            m.id,
            COALESCE(ht.name, 'Home') AS home_team,
            COALESCE(at.name, 'Away') AS away_team,
            COALESCE(tr.name, 'Egyptian Premier League') AS tournament,
            m.date_label,
            COALESCE(v.name, 'Stadium') AS venue,
            m.base_price,
            m.capacity,
            m.sold,
            m.cap_first, m.sold_first,
            m.cap_second, m.sold_second,
            m.cap_third, m.sold_third
        FROM matches m
        LEFT JOIN teams ht ON m.home_team_id = ht.id
        LEFT JOIN teams at ON m.away_team_id = at.id
        LEFT JOIN tournaments tr ON m.tournament_id = tr.id
        LEFT JOIN venues v ON m.venue_id = v.id
        ORDER BY m.sort_order ASC, m.created_at DESC
    """)
    cols = [c[0] for c in cur.description]
    out = []
    for row in cur.fetchall():
        d = dict(zip(cols, row))
        mid = d["id"]
        cur.execute("SELECT section, row_no, seat_no FROM tickets WHERE match_id = %s AND status != 'Cancelled'", (mid,))
        taken = []
        for sec, r_no, s_no in cur.fetchall():
            taken.append(f"Section {str(sec or 'FIRST').upper()}, Row {r_no}, Seat {s_no}")
        out.append({
            "id": mid,
            "homeTeam": d["home_team"],
            "awayTeam": d["away_team"],
            "tournament": d["tournament"],
            "dateLabel": d["date_label"],
            "venue": d["venue"],
            "basePrice": int(d["base_price"] or 75),
            "capacity": int(d["capacity"] or 10000),
            "sold": int(d["sold"] or 0),
            "tiers": {
                "FIRST":  {"label": "First Class",  "price": 200, "capacity": int(d["cap_first"] or 2000),  "sold": int(d["sold_first"] or 0),  "rows": 100, "cols": 20},
                "SECOND": {"label": "Second Class", "price": 100, "capacity": int(d["cap_second"] or 3000), "sold": int(d["sold_second"] or 0), "rows": 120, "cols": 25},
                "THIRD":  {"label": "Third Class",  "price": 75,  "capacity": int(d["cap_third"] or 5000),  "sold": int(d["sold_third"] or 0),  "rows": 200, "cols": 25},
            },
            "takenSeats": taken,
            "heldSeats": [],
        })
    return out


def fetch_all_tickets_sql(cur):
    cur.execute("""
        SELECT
            t.code,
            t.match_id,
            t.section,
            t.row_no,
            t.seat_no,
            t.holder_name,
            t.price,
            t.status,
            t.seat_key,
            COALESCE(ht.name, 'Home') AS home_team,
            COALESCE(at.name, 'Away') AS away_team,
            COALESCE(tr.name, 'Egyptian Premier League') AS tournament,
            m.date_label,
            COALESCE(v.name, 'Stadium') AS venue,
            u.email AS owner_email
        FROM tickets t
        LEFT JOIN matches m ON t.match_id = m.id
        LEFT JOIN teams ht ON m.home_team_id = ht.id
        LEFT JOIN teams at ON m.away_team_id = at.id
        LEFT JOIN tournaments tr ON m.tournament_id = tr.id
        LEFT JOIN venues v ON m.venue_id = v.id
        LEFT JOIN users u ON t.user_id = u.id
        ORDER BY t.created_at DESC
    """)
    cols = [c[0] for c in cur.description]
    out = []
    for row in cur.fetchall():
        d = dict(zip(cols, row))
        sec = (d["section"] or "FIRST").upper()
        tier_names = {"FIRST": "First Class", "SECOND": "Second Class", "THIRD": "Third Class"}
        tname = tier_names.get(sec, f"Section {sec}")
        out.append({
            "code": d["code"],
            "matchId": d["match_id"],
            "matchTitle": f"{d['home_team']} vs {d['away_team']}",
            "details": f"{d['tournament']} · {d['date_label'] or ''}".strip(" ·"),
            "venue": d["venue"],
            "seat": f"Section {sec}, Row {d['row_no']}, Seat {d['seat_no']}",
            "seatDisplay": f"{tname} · Row {d['row_no']} · Seat {d['seat_no']}",
            "holderName": d["holder_name"],
            "ownerEmail": d["owner_email"] or "",
            "price": int(d["price"] or 200),
            "status": d["status"],
        })
    return out


def parse_seat_parts(seat_str):
    s = str(seat_str or "Section FIRST, Row 1, Seat 1").replace("·", ",")
    sec, r_no, s_no = "FIRST", 1, 1
    up = s.upper()
    if "SECTION SECOND" in up:
        sec = "SECOND"
    elif "SECTION THIRD" in up:
        sec = "THIRD"
    m_r = re.search(r"row\s+(\d+)", s, re.IGNORECASE)
    m_s = re.search(r"seat\s+(\d+)", s, re.IGNORECASE)
    if m_r:
        r_no = int(m_r.group(1))
    if m_s:
        s_no = int(m_s.group(1))
    prices = {"FIRST": 200, "SECOND": 100, "THIRD": 75}
    return sec, r_no, s_no, prices.get(sec, 200)


class Handler(SimpleHTTPRequestHandler):
    def __init__(self, *args, **kwargs):
        super().__init__(*args, directory=ROOT_DIR, **kwargs)

    def log_message(self, fmt, *args):
        print(f"[REQ] {self.address_string()} - {fmt % args}")

    def send_json(self, code, data):
        b = json.dumps(data, ensure_ascii=False).encode("utf-8")
        self.send_response(code)
        self.send_header("Content-Type", "application/json; charset=utf-8")
        self.send_header("Content-Length", str(len(b)))
        self.send_header("Cache-Control", "no-store")
        self.end_headers()
        self.wfile.write(b)

    def read_body(self):
        n = int(self.headers.get("Content-Length", "0") or "0")
        return json.loads(self.rfile.read(n).decode("utf-8")) if n > 0 else {}

    def translate_path(self, p):
        cp = unquote(urlparse(p).path)
        if cp in ("/db.json", "/server.py", "/server.js"):
            return os.path.join(ROOT_DIR, "__forbidden__")
        return super().translate_path(p)

    def do_GET(self):
        p = unquote(urlparse(self.path).path)
        if p == "/api/matches":
            conn = get_db_conn()
            try:
                cur = conn.cursor()
                data = fetch_all_matches_sql(cur)
                conn.commit()
                return self.send_json(200, data)
            finally:
                conn.close()
        if p == "/api/tickets/mine":
            conn = get_db_conn()
            try:
                cur = conn.cursor()
                data = fetch_all_tickets_sql(cur)
                return self.send_json(200, data)
            finally:
                conn.close()
        super().do_GET()

    def do_POST(self):
        p = unquote(urlparse(self.path).path)
        body = self.read_body()
        conn = get_db_conn()
        try:
            cur = conn.cursor()

            if p == "/api/auth/register":
                em = str(body.get("email", "")).strip().lower()
                pw = str(body.get("password", ""))
                nm = str(body.get("name") or (em.split("@")[0] if em else "Fan")).strip()
                ph = str(body.get("phone", "")).strip() or None
                if not em or not pw:
                    return self.send_json(400, {"message": "البريد الإلكتروني وكلمة المرور مطلوبان"})
                cur.execute("SELECT id FROM users WHERE LOWER(email) = %s LIMIT 1", (em,))
                if cur.fetchone():
                    return self.send_json(409, {"message": "هذا البريد الإلكتروني مسجل بالفعل"})
                pw_hash = hash_password(pw)
                cur.execute(
                    "INSERT INTO users (name, email, phone, password_hash, role) VALUES (%s, %s, %s, %s, 'fan')",
                    (nm, em, ph, pw_hash),
                )
                uid = cur.lastrowid
                conn.commit()
                return self.send_json(201, {
                    "token": "mysql-session-token",
                    "user": {"id": uid, "name": nm, "email": em, "phone": ph or "", "role": "fan"},
                })

            if p == "/api/auth/login":
                em = str(body.get("email", "")).strip().lower()
                pw = str(body.get("password", ""))
                if not em or not pw:
                    return self.send_json(400, {"message": "أدخل البريد الإلكتروني وكلمة المرور"})
                cur.execute("SELECT id, name, email, phone, password_hash, role FROM users WHERE LOWER(email) = %s LIMIT 1", (em,))
                row = cur.fetchone()
                if not row:
                    return self.send_json(401, {"message": "الحساب غير مسجل، أنشئ حساباً أولاً"})
                uid, nm, u_em, u_ph, u_hash, u_role = row
                if u_hash != hash_password(pw):
                    return self.send_json(401, {"message": "كلمة المرور غير صحيحة"})
                return self.send_json(200, {
                    "token": "mysql-session-token",
                    "user": {"id": uid, "name": nm, "email": u_em, "phone": u_ph or "", "role": u_role},
                })

            if p == "/api/auth/forgot-password":
                em = str(body.get("email", "")).strip().lower()
                ph = str(body.get("phone", "")).strip()
                row = None
                if em:
                    cur.execute("SELECT email FROM users WHERE LOWER(email) = %s LIMIT 1", (em,))
                    row = cur.fetchone()
                elif ph:
                    cur.execute("SELECT email FROM users WHERE phone = %s LIMIT 1", (ph,))
                    row = cur.fetchone()
                if not row:
                    return self.send_json(404, {"message": "لا يوجد حساب مسجل بهذه البيانات"})
                target_email = str(row[0] or "").strip().lower()
                otp_code = "".join(random.choices(string.digits, k=6))
                PENDING_OTPS[target_email] = {
                    "code": otp_code,
                    "expires_at": time.time() + OTP_TTL_SECONDS,
                }
                ok, msg = send_otp_email(target_email, otp_code)
                if not ok:
                    return self.send_json(500, {"message": msg})
                payload = {"ok": True, "email": target_email, "expiresIn": OTP_TTL_SECONDS, "message": msg}
                if not SMTP_LOGIN or not SMTP_APP_PASSWORD:
                    payload["devOtp"] = otp_code
                return self.send_json(200, payload)

            if p == "/api/auth/reset-password":
                em = str(body.get("email", "")).strip().lower()
                otp = str(body.get("otp", "")).strip()
                new_pw = str(body.get("newPassword", ""))
                if not em or not otp or not new_pw:
                    return self.send_json(400, {"message": "أدخل البريد الإلكتروني ورمز OTP وكلمة المرور الجديدة"})
                rec = PENDING_OTPS.get(em)
                if not rec or time.time() > rec["expires_at"]:
                    PENDING_OTPS.pop(em, None)
                    return self.send_json(400, {"message": "انتهت مدة صلاحية الرمز (3 دقائق)، اضغط إعادة إرسال الرمز"})
                if rec["code"] != otp:
                    return self.send_json(400, {"message": "رمز OTP غير صحيح"})
                cur.execute("UPDATE users SET password_hash = %s WHERE LOWER(email) = %s", (hash_password(new_pw), em))
                if cur.rowcount == 0:
                    return self.send_json(404, {"message": "الحساب غير موجود"})
                conn.commit()
                PENDING_OTPS.pop(em, None)
                return self.send_json(200, {"ok": True, "message": "تم تحديث كلمة المرور بنجاح"})

            if p.startswith("/api/matches/") and p.endswith("/hold"):
                mid = p[len("/api/matches/"):-len("/hold")]
                cur.execute("SELECT id FROM matches WHERE id = %s LIMIT 1", (mid,))
                if not cur.fetchone():
                    return self.send_json(404, {"message": "Match not found or already started"})
                seat = str(body.get("seat") or "")
                sec, r_no, s_no, _ = parse_seat_parts(seat)
                cur.execute(
                    "SELECT 1 FROM tickets WHERE match_id = %s AND section = %s AND row_no = %s AND seat_no = %s AND status != 'Cancelled' LIMIT 1",
                    (mid, sec, r_no, s_no),
                )
                if cur.fetchone():
                    return self.send_json(409, {"message": "هذا المقعد محجوز بالفعل"})
                return self.send_json(200, {"ok": True})

            if p == "/api/orders":
                mid = str(body.get("matchId") or "")
                cur.execute("""
                    SELECT m.id, m.date_label, m.kickoff_at,
                           COALESCE(ht.name, 'Home'), COALESCE(at.name, 'Away'),
                           COALESCE(tr.name, 'Egyptian Premier League'), COALESCE(v.name, 'Stadium')
                    FROM matches m
                    LEFT JOIN teams ht ON m.home_team_id = ht.id
                    LEFT JOIN teams at ON m.away_team_id = at.id
                    LEFT JOIN tournaments tr ON m.tournament_id = tr.id
                    LEFT JOIN venues v ON m.venue_id = v.id
                    WHERE m.id = %s LIMIT 1
                """, (mid,))
                mrow = cur.fetchone()
                if not mrow or is_match_expired(mrow[1], mrow[2]):
                    return self.send_json(404, {"message": "Match not found or already started"})

                _, _, _, h_name, a_name, tour_name, venue_name = mrow
                seat = str(body.get("seat") or "Section FIRST, Row 1, Seat 1")
                sec, r_no, s_no, price = parse_seat_parts(seat)
                seat_key = f"Section {sec}, Row {r_no}, Seat {s_no}"

                cur.execute(
                    "SELECT 1 FROM tickets WHERE match_id = %s AND section = %s AND row_no = %s AND seat_no = %s AND status != 'Cancelled' LIMIT 1",
                    (mid, sec, r_no, s_no),
                )
                if cur.fetchone():
                    return self.send_json(409, {"message": "هذا المقعد محجوز بالفعل لهذه المباراة"})

                user_email = str(body.get("userEmail") or "").strip().lower()
                uid = None
                if user_email:
                    cur.execute("SELECT id, name FROM users WHERE LOWER(email) = %s LIMIT 1", (user_email,))
                    urow = cur.fetchone()
                    if urow:
                        uid = urow[0]
                if not uid:
                    cur.execute("SELECT id FROM users ORDER BY id ASC LIMIT 1")
                    f_u = cur.fetchone()
                    uid = f_u[0] if f_u else None
                if not uid:
                    conn.rollback()
                    return self.send_json(400, {"message": "سجل حساباً أولاً قبل إتمام الحجز"})

                holder_name = str(body.get("cardHolder") or body.get("holderName") or (user_email.split("@")[0] if user_email else "Fan")).strip()
                code = "KT-" + "".join(random.choices(string.ascii_uppercase + string.digits, k=6))

                cur.execute(
                    "INSERT INTO orders (user_id, match_id, total_amount, status) VALUES (%s, %s, %s, 'Paid')",
                    (uid, mid, price),
                )
                order_id = cur.lastrowid

                cur.execute("""
                    INSERT INTO tickets (code, order_id, match_id, user_id, section, row_no, seat_no, holder_name, price, status)
                    VALUES (%s, %s, %s, %s, %s, %s, %s, %s, %s, 'Valid')
                """, (code, order_id, mid, uid, sec, r_no, s_no, holder_name, price))

                sold_col = {"FIRST": "sold_first", "SECOND": "sold_second", "THIRD": "sold_third"}.get(sec, "sold_first")
                cur.execute(f"UPDATE matches SET sold = sold + 1, {sold_col} = {sold_col} + 1 WHERE id = %s", (mid,))
                conn.commit()

                tier_names = {"FIRST": "First Class", "SECOND": "Second Class", "THIRD": "Third Class"}
                t = {
                    "code": code,
                    "matchId": mid,
                    "matchTitle": f"{h_name} vs {a_name}",
                    "details": f"{tour_name} · {mrow[1] or ''}".strip(" ·"),
                    "venue": venue_name,
                    "seat": seat_key,
                    "seatDisplay": f"{tier_names.get(sec, sec)} · Row {r_no} · Seat {s_no}",
                    "holderName": holder_name,
                    "ownerEmail": user_email,
                    "price": price,
                    "status": "Valid",
                }

                email_sent = False
                email_status = ""
                if user_email:
                    email_sent, email_status = send_booking_confirmation_email(user_email, t)

                return self.send_json(201, {**t, "emailSent": email_sent, "emailStatus": email_status})

            if p == "/api/gate/validate":
                code = str(body.get("code", "")).strip().upper()
                cur.execute("SELECT code FROM tickets WHERE UPPER(code) = %s LIMIT 1", (code,))
                found = cur.fetchone() is not None
                if not found:
                    return self.send_json(200, {"found": False})
                all_t = fetch_all_tickets_sql(cur)
                t = next((x for x in all_t if x["code"].upper() == code), None)
                return self.send_json(200, {"found": bool(t), "ticket": t})

            if p == "/api/gate/confirm":
                code = str(body.get("code", "")).strip().upper()
                cur.execute("UPDATE tickets SET status = 'Used', used_at = NOW() WHERE UPPER(code) = %s", (code,))
                if cur.rowcount == 0:
                    return self.send_json(404, {"message": "Ticket not found"})
                conn.commit()
                all_t = fetch_all_tickets_sql(cur)
                t = next((x for x in all_t if x["code"].upper() == code), None)
                return self.send_json(200, {"ok": True, "ticket": t})

            if p == "/api/admin/matches":
                h_name = str(body.get("homeTeam") or "Team A").strip()
                a_name = str(body.get("awayTeam") or "Team B").strip()
                tour_name = str(body.get("tournament") or "Egyptian Premier League").strip()
                d_label = str(body.get("dateLabel") or "").strip()
                venue_name = str(body.get("venue") or "Stadium").strip()
                base_p = int(body.get("basePrice") or 75)
                cap = int(body.get("capacity") or 10000)

                if is_match_expired(d_label):
                    return self.send_json(400, {"message": "Match date/time has already passed"})

                nid = f"{h_name}-{a_name}-{uuid.uuid4().hex[:6]}".lower().replace(" ", "-")
                ht_id = get_or_create_lookup_id(cur, "teams", "name", h_name)
                at_id = get_or_create_lookup_id(cur, "teams", "name", a_name)
                tr_id = get_or_create_lookup_id(cur, "tournaments", "name", tour_name)
                v_id = get_or_create_lookup_id(cur, "venues", "name", venue_name)

                cur.execute("""
                    INSERT INTO matches (id, home_team_id, away_team_id, tournament_id, venue_id, date_label, base_price, capacity, sold, status)
                    VALUES (%s, %s, %s, %s, %s, %s, %s, %s, 0, 'on_sale')
                """, (nid, ht_id, at_id, tr_id, v_id, d_label, base_p, cap))
                conn.commit()
                all_m = fetch_all_matches_sql(cur)
                created = next((x for x in all_m if x["id"] == nid), {"id": nid})
                return self.send_json(201, created)

            return self.send_json(404, {"message": "Endpoint not found"})
        except Exception as exc:
            conn.rollback()
            print(f"[SQL-ERR] {exc}")
            return self.send_json(500, {"message": f"خطأ في قاعدة البيانات: {exc}"})
        finally:
            conn.close()

    def do_PUT(self):
        p = unquote(urlparse(self.path).path)
        if p == "/api/auth/profile":
            body = self.read_body()
            em = str(body.get("email", "")).strip().lower()
            nm = str(body.get("name", "")).strip()
            ph = str(body.get("phone", "")).strip() or None
            uname = str(body.get("username", "")).strip()
            if not em or not nm:
                return self.send_json(400, {"message": "الاسم والبريد الإلكتروني مطلوبان"})
            conn = get_db_conn()
            try:
                cur = conn.cursor()
                cur.execute("UPDATE users SET name = %s, phone = %s WHERE LOWER(email) = %s", (nm, ph, em))
                conn.commit()
                return self.send_json(200, {
                    "ok": True,
                    "user": {"name": nm, "email": em, "phone": ph or "", "username": uname},
                })
            except Exception as exc:
                conn.rollback()
                return self.send_json(500, {"message": f"خطأ في تحديث البروفايل: {exc}"})
            finally:
                conn.close()

        if p.startswith("/api/admin/matches/"):
            mid = p[len("/api/admin/matches/"):]
            body = self.read_body()
            conn = get_db_conn()
            try:
                cur = conn.cursor()
                cur.execute("SELECT id FROM matches WHERE id = %s LIMIT 1", (mid,))
                if not cur.fetchone():
                    return self.send_json(404, {"message": "Match not found"})
                sets = []
                params = []
                if "homeTeam" in body:
                    sets.append("home_team_id = %s")
                    params.append(get_or_create_lookup_id(cur, "teams", "name", body["homeTeam"]))
                if "awayTeam" in body:
                    sets.append("away_team_id = %s")
                    params.append(get_or_create_lookup_id(cur, "teams", "name", body["awayTeam"]))
                if "tournament" in body:
                    sets.append("tournament_id = %s")
                    params.append(get_or_create_lookup_id(cur, "tournaments", "name", body["tournament"]))
                if "venue" in body:
                    sets.append("venue_id = %s")
                    params.append(get_or_create_lookup_id(cur, "venues", "name", body["venue"]))
                if "dateLabel" in body:
                    sets.append("date_label = %s")
                    params.append(body["dateLabel"])
                if "basePrice" in body:
                    sets.append("base_price = %s")
                    params.append(int(body["basePrice"] or 75))
                if "capacity" in body:
                    sets.append("capacity = %s")
                    params.append(int(body["capacity"] or 10000))
                if sets:
                    params.append(mid)
                    cur.execute(f"UPDATE matches SET {', '.join(sets)} WHERE id = %s", params)
                purge_expired_matches_sql(cur)
                conn.commit()
                return self.send_json(200, {"ok": True})
            except Exception as exc:
                conn.rollback()
                return self.send_json(500, {"message": f"خطأ في التعديل: {exc}"})
            finally:
                conn.close()
        return self.send_json(404, {"message": "Not found"})

    def do_DELETE(self):
        p = unquote(urlparse(self.path).path)
        if p.startswith("/api/admin/matches/"):
            mid = p[len("/api/admin/matches/"):]
            conn = get_db_conn()
            try:
                cur = conn.cursor()
                cur.execute("DELETE FROM tickets WHERE match_id = %s", (mid,))
                cur.execute("DELETE FROM matches WHERE id = %s", (mid,))
                conn.commit()
                return self.send_json(200, {"ok": True})
            except Exception as exc:
                conn.rollback()
                return self.send_json(500, {"message": f"خطأ في الحذف: {exc}"})
            finally:
                conn.close()
        return self.send_json(404, {"message": "Not found"})


if __name__ == "__main__":
    s = ThreadingHTTPServer((HOST, PORT), Handler)
    print(f"Kick Ticket (MySQL: {MYSQL_DB}) running on http://{HOST}:{PORT}")
    s.serve_forever()