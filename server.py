import hashlib
import hmac
import json
import os
import re
import secrets
import smtplib
import ssl
import traceback
import urllib.error
import urllib.parse
import urllib.request
from datetime import datetime, timedelta
from email.message import EmailMessage
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path

import mysql.connector
from mysql.connector import Error as MySQLError

BASE_DIR = Path(__file__).resolve().parent
_USERS_HAS_USERNAME = None


def get_db_connection():
    host = os.environ.get("MYSQL_HOST", "localhost")
    port = int(os.environ.get("MYSQL_PORT", "3306"))
    user = os.environ.get("MYSQL_USER", "root")
    password = os.environ.get("MYSQL_PASSWORD", "")
    database = os.environ.get("MYSQL_DB", "defaultdb")

    ssl_disabled = os.environ.get("MYSQL_SSL_DISABLED", "").lower() in ("1", "true", "yes")
    conn_kwargs = {
        "host": host,
        "port": port,
        "user": user,
        "password": password,
        "database": database,
        "autocommit": False,
        "charset": "utf8mb4",
    }
    if not ssl_disabled and host not in ("localhost", "127.0.0.1"):
        conn_kwargs["ssl_verify_cert"] = False

    return mysql.connector.connect(**conn_kwargs)


def has_username_column(cursor) -> bool:
    global _USERS_HAS_USERNAME
    if _USERS_HAS_USERNAME is not None:
        return _USERS_HAS_USERNAME
    try:
        cursor.execute("SHOW COLUMNS FROM users LIKE 'username'")
        _USERS_HAS_USERNAME = cursor.fetchone() is not None
    except Exception:
        _USERS_HAS_USERNAME = False
    return _USERS_HAS_USERNAME


def hash_password(password: str, salt: str | None = None) -> str:
    if salt is None:
        salt = secrets.token_hex(16)
    dk = hashlib.scrypt(password.encode("utf-8"), salt=salt.encode("utf-8"), n=16384, r=8, p=1)
    return f"{salt}${dk.hex()}"


def verify_password(password: str, stored_hash: str) -> bool:
    if not stored_hash:
        return False
    stored_str = str(stored_hash)
    if "$" in stored_str:
        try:
            salt, hex_hash = stored_str.split("$", 1)
            dk = hashlib.scrypt(password.encode("utf-8"), salt=salt.encode("utf-8"), n=16384, r=8, p=1)
            return hmac.compare_digest(dk.hex(), hex_hash)
        except Exception:
            return False
    return hmac.compare_digest(stored_str, password)


def hash_token(token: str) -> str:
    return hashlib.sha256(token.encode("utf-8")).hexdigest()


def ensure_seed_admin():
    admin_email = os.environ.get("ADMIN_EMAIL", "").strip().lower()
    admin_password = os.environ.get("ADMIN_PASSWORD", "").strip()
    if not admin_email or not admin_password:
        return
    conn = None
    try:
        conn = get_db_connection()
        cur = conn.cursor(dictionary=True)
        cur.execute("SELECT id FROM users WHERE role = 'admin' OR LOWER(email) = %s LIMIT 1", (admin_email,))
        if cur.fetchone():
            cur.close()
            return
        pw_hash = hash_password(admin_password)
        if has_username_column(cur):
            cur.execute(
                "INSERT INTO users (name, username, email, phone, password_hash, role) VALUES ('Admin', 'admin', %s, NULL, %s, 'admin')",
                (admin_email, pw_hash),
            )
        else:
            cur.execute(
                "INSERT INTO users (name, email, phone, password_hash, role) VALUES ('Admin', %s, NULL, %s, 'admin')",
                (admin_email, pw_hash),
            )
        conn.commit()
        cur.close()
        print(f"[SEED ADMIN] Created admin account for {admin_email}", flush=True)
    except Exception as exc:
        if conn:
            conn.rollback()
        print(f"[SEED ADMIN ERR] {exc}", flush=True)
    finally:
        if conn:
            conn.close()


def _post_json(url: str, payload: dict, headers: dict) -> tuple[bool, str]:
    req = urllib.request.Request(
        url,
        data=json.dumps(payload).encode("utf-8"),
        headers={"Content-Type": "application/json", "accept": "application/json", **headers},
        method="POST",
    )
    try:
        with urllib.request.urlopen(req, timeout=15) as resp:
            body = resp.read().decode("utf-8", errors="ignore")
            if 200 <= resp.status < 300:
                return True, body
            return False, f"HTTP {resp.status}"
    except urllib.error.HTTPError as exc:
        err_body = exc.read().decode("utf-8", errors="ignore")
        return False, f"HTTPError {exc.code}: {err_body}"
    except Exception as exc:
        return False, f"error: {exc}"


def send_email_smtp(to_email: str, subject: str, body_text: str, html_content: str | None = None) -> tuple[bool, str]:
    errors = []
    gas_url = os.environ.get("GAS_MAIL_URL", "").strip()
    gas_secret = os.environ.get("GAS_MAIL_SECRET", "").strip()
    if gas_url and gas_secret:
        ok, info = _post_json(gas_url, {"secret": gas_secret, "to": to_email, "subject": subject, "text": body_text, "html": html_content or ""}, {})
        if ok and '"ok":true' in info.replace(" ", ""):
            return True, "Sent via Gmail (Apps Script)"
        errors.append(f"AppsScript {info}")

    brevo_key = os.environ.get("BREVO_API_KEY", "").strip()
    brevo_sender = os.environ.get("BREVO_SENDER", os.environ.get("SMTP_SENDER", "")).strip()
    if brevo_key and brevo_sender:
        payload = {"sender": {"email": brevo_sender, "name": "Kick Ticket"}, "to": [{"email": to_email}], "subject": subject, "textContent": body_text}
        if html_content:
            payload["htmlContent"] = html_content
        ok, info = _post_json("https://api.brevo.com/v3/smtp/email", payload, {"api-key": brevo_key})
        if ok:
            return True, "Sent via Brevo API"
        errors.append(f"Brevo {info}")
    elif brevo_key or brevo_sender:
        errors.append("Brevo skipped: needs both BREVO_API_KEY and BREVO_SENDER")

    resend_key = os.environ.get("RESEND_API_KEY", "").strip()
    resend_sender = os.environ.get("RESEND_SENDER", "Kick Ticket <onboarding@resend.dev>").strip()
    if resend_key:
        payload = {"from": resend_sender, "to": [to_email], "subject": subject, "text": body_text}
        if html_content:
            payload["html"] = html_content
        ok, info = _post_json("https://api.resend.com/emails", payload, {"Authorization": f"Bearer {resend_key}"})
        if ok:
            return True, "Sent via Resend API"
        errors.append(f"Resend {info}")

    smtp_host = os.environ.get("SMTP_HOST", "").strip()
    smtp_port = int(os.environ.get("SMTP_PORT", "587"))
    smtp_login = os.environ.get("SMTP_LOGIN", "").strip()
    smtp_password = os.environ.get("SMTP_APP_PASSWORD", "").strip()
    smtp_sender = os.environ.get("SMTP_SENDER", smtp_login).strip()
    if smtp_host and smtp_sender:
        msg = EmailMessage()
        msg["Subject"] = subject
        msg["From"] = smtp_sender
        msg["To"] = to_email
        msg.set_content(body_text)
        if html_content:
            msg.add_alternative(html_content, subtype="html")
        try:
            if smtp_port == 465:
                context = ssl.create_default_context()
                with smtplib.SMTP_SSL(smtp_host, smtp_port, context=context, timeout=15) as server:
                    if smtp_login and smtp_password:
                        server.login(smtp_login, smtp_password)
                    server.send_message(msg)
            else:
                with smtplib.SMTP(smtp_host, smtp_port, timeout=15) as server:
                    server.ehlo()
                    try:
                        server.starttls(context=ssl.create_default_context())
                        server.ehlo()
                    except Exception:
                        pass
                    if smtp_login and smtp_password:
                        server.login(smtp_login, smtp_password)
                    server.send_message(msg)
            return True, "Sent via SMTP"
        except Exception as exc:
            errors.append(f"SMTP error: {exc}")

    if not errors:
        return False, "Email provider not configured"
    return False, " | ".join(errors)


def send_ticket_qr_email(to_email: str, holder_name: str, match_info: dict, tickets: list[dict]):
    match_title = f"{match_info.get('home_team', '')} vs {match_info.get('away_team', '')}".strip()
    venue = match_info.get("venue", "")
    date_label = match_info.get("date_label", "")
    text_lines = [
        f"مرحباً {holder_name}،",
        "",
        "تم تأكيد حجز تذاكر المباراة بنجاح:",
        f"المباراة: {match_title}",
        f"الملعب: {venue}",
        f"الموعد: {date_label}",
        "",
        "تفاصيل التذاكر وأكواد الدخول:",
    ]
    html_cards = []
    for t in tickets:
        code = t["code"]
        qr_url = f"https://api.qrserver.com/v1/create-qr-code/?size=220x220&margin=10&data={urllib.parse.quote(code)}"
        text_lines.append(f"- الكود: {code} | الدرجة: {t['section']} | الصف: {t['row_no']} | المقعد: {t['seat_no']} | السعر: {t['price']} EGP")
        html_cards.append(
            f"""
            <div style="border:1px solid #334155;border-radius:14px;padding:16px;margin:14px 0;background:#0f172a;color:#f8fafc;text-align:center;">
              <div style="font-size:16px;font-weight:700;margin-bottom:6px;">{match_title}</div>
              <div style="font-size:13px;color:#94a3b8;margin-bottom:12px;">{venue} · {date_label}</div>
              <div style="background:#ffffff;display:inline-block;padding:10px;border-radius:12px;margin-bottom:10px;">
                <img src="{qr_url}" alt="QR {code}" width="180" height="180" style="display:block;" />
              </div>
              <div style="font-size:18px;font-weight:800;letter-spacing:2px;color:#22c55e;">{code}</div>
              <div style="font-size:13px;color:#cbd5e1;margin-top:6px;">
                Section: <b>{t['section']}</b> · Row: <b>{t['row_no']}</b> · Seat: <b>{t['seat_no']}</b> · <b>{t['price']} EGP</b>
              </div>
            </div>
            """
        )
    html_body = f"""
    <div dir="rtl" style="font-family:Arial,sans-serif;max-width:520px;margin:0 auto;padding:20px;background:#020617;color:#f8fafc;border-radius:16px;">
      <h2 style="margin:0 0 8px;color:#22c55e;">Kick Ticket - تذكرتك جاهزة</h2>
      <p style="margin:0 0 14px;color:#cbd5e1;">مرحباً <b>{holder_name}</b>، أعرض رمز الـ QR التالي عند بوابة الدخول:</p>
      {''.join(html_cards)}
    </div>
    """
    sent, info = send_email_smtp(to_email, f"Kick Ticket - تذكرة {match_title} (QR)", "\n".join(text_lines), html_content=html_body)
    print(f"[TICKET QR EMAIL] to={to_email} sent={sent} info={info}", flush=True)
    return sent, info


def get_auth_user(cursor, auth_header: str | None) -> dict | None:
    if not auth_header or not auth_header.startswith("Bearer "):
        return None
    token = auth_header[7:].strip()
    if not token:
        return None
    t_hash = hash_token(token)
    has_un = has_username_column(cursor)
    cols = "u.id, u.name, u.username, u.email, u.phone, u.role" if has_un else "u.id, u.name, u.email, u.phone, u.role"
    cursor.execute(
        f"""
        SELECT {cols}
        FROM sessions s
        JOIN users u ON u.id = s.user_id
        WHERE s.token_hash = %s AND s.expires_at > NOW()
        """,
        (t_hash,),
    )
    row = cursor.fetchone()
    if not row:
        return None
    if isinstance(row, dict):
        return {
            "id": row.get("id"),
            "name": row.get("name"),
            "username": row.get("username") if has_un else None,
            "email": row.get("email"),
            "phone": row.get("phone"),
            "role": row.get("role"),
        }
    if has_un:
        return {"id": row[0], "name": row[1], "username": row[2], "email": row[3], "phone": row[4], "role": row[5]}
    return {"id": row[0], "name": row[1], "username": None, "email": row[2], "phone": row[3], "role": row[4]}


HOLD_MINUTES = 10
MAX_TICKETS_PER_MATCH = 5
SERVER_ERROR = "حصلت مشكلة في السيرفر، حاول تاني"


def over_ticket_limit(cur, user_id, match_id, wanted):
    """Error text when this account would pass the per-match limit, else None."""
    cur.execute("SELECT id FROM users WHERE id = %s FOR UPDATE", (user_id,))  # one request at a time per account
    cur.fetchall()
    cur.execute("SELECT code FROM tickets WHERE user_id = %s AND match_id = %s AND status != 'Cancelled' FOR UPDATE", (user_id, match_id))
    owned = len(cur.fetchall())
    if owned + wanted <= MAX_TICKETS_PER_MATCH:
        return None
    return f"الحد الأقصى {MAX_TICKETS_PER_MATCH} تذاكر لكل أكونت في الماتش، وإنت عندك {owned} بالفعل"


class SeatUnavailable(Exception):
    pass


def claim_seats(cur, user_id, match_id, seats):
    """Hold (section, row_no, seat_no) seats for one user, or raise SeatUnavailable.

    Needs a UNIQUE key on seat_reservations (match_id, section, row_no, seat_no).
    An existing hold of the same user keeps its original expiry time.
    """
    for section, row_no, seat_no in sorted(seats):
        key = (match_id, section, row_no, seat_no)
        where = "match_id = %s AND section = %s AND row_no = %s AND seat_no = %s"
        cur.execute(f"DELETE FROM seat_reservations WHERE {where} AND status = 'held' AND held_until < NOW()", key)
        cur.execute(f"SELECT 1 FROM tickets WHERE {where} AND status != 'Cancelled' LIMIT 1", key)
        if cur.fetchall():
            raise SeatUnavailable()
        cur.execute(
            "INSERT IGNORE INTO seat_reservations (match_id, section, row_no, seat_no, status, user_id, held_until) "
            f"VALUES (%s, %s, %s, %s, 'held', %s, NOW() + INTERVAL {HOLD_MINUTES} MINUTE)",
            key + (user_id,),
        )
        cur.execute(f"SELECT status, user_id FROM seat_reservations WHERE {where} FOR UPDATE", key)
        row = cur.fetchone()
        if not row or row["status"] != "held" or row["user_id"] != user_id:
            raise SeatUnavailable()


def parse_kickoff(date_label: str):
    """'Fri, 1/1 · 8:00 PM' -> datetime of the next such date, or None when the time is TBA."""
    d = re.search(r"(\d{1,2})/(\d{1,2})", date_label)
    t = re.search(r"(\d{1,2}):(\d{2})\s*(AM|PM)", date_label, re.I)
    if not d or not t:
        return None
    now = datetime.utcnow()
    hour = int(t[1]) % 12 + (12 if t[3].upper() == "PM" else 0)
    try:
        when = datetime(now.year, int(d[2]), int(d[1]), hour, int(t[2]))
        if (now - when).days > 180:
            when = when.replace(year=now.year + 1)
    except ValueError:
        return None
    return when


def get_or_create_id(cur, table: str, name: str):
    """table is one of our own constants: teams, venues, tournaments."""
    cur.execute(f"SELECT id FROM {table} WHERE name = %s LIMIT 1", (name,))
    rows = cur.fetchall()
    if rows:
        return rows[0]["id"]
    cur.execute(f"INSERT INTO {table} (name) VALUES (%s)", (name,))
    return cur.lastrowid


PHONE_ERROR = "رقم الموبايل لازم يكون 11 رقم ويبدأ بـ 010 أو 011 أو 012 أو 015"
PHONE_TAKEN = "رقم الموبايل ده مستخدم في أكونت تاني"


def normalize_phone(value) -> str:
    """Latin digits without spaces or dashes; +20 1x... becomes 01x..."""
    phone = str(value or "").translate(str.maketrans("٠١٢٣٤٥٦٧٨٩", "0123456789"))
    phone = re.sub(r"[\s\-()]", "", phone)
    return re.sub(r"^(\+20|0020)(?=1)", "0", phone)


def valid_phone(phone: str) -> bool:
    return bool(re.fullmatch(r"01[0125][0-9]{8}", phone))


def phone_taken(cur, phone: str, own_id=0) -> bool:
    cur.execute("SELECT GET_LOCK(%s, 5)", (f"phone:{phone}",))  # released when the connection closes
    cur.fetchall()
    cur.execute("SELECT id FROM users WHERE phone = %s AND id != %s LIMIT 1", (phone, own_id))
    return bool(cur.fetchall())


ADMIN_OTP_EMAIL = os.environ.get("ADMIN_OTP_EMAIL", "kickticket25@gmail.com")


def ensure_unlock_tables(cur):
    cur.execute("CREATE TABLE IF NOT EXISTS otp_codes (email VARCHAR(190) PRIMARY KEY, code_hash VARCHAR(64) NOT NULL, expires_at DATETIME NOT NULL)")
    cur.execute("CREATE TABLE IF NOT EXISTS otp_attempts (email VARCHAR(190) PRIMARY KEY, failed INT NOT NULL)")
    cur.execute("CREATE TABLE IF NOT EXISTS gate_unlocks (token_hash VARCHAR(64) PRIMARY KEY, expires_at DATETIME NOT NULL)")


def session_hash(header) -> str:
    return hash_token((header or "").split()[-1] if header else "")


def section_price_multiplier(section: str) -> float:
    s = (section or "").strip().lower()
    if "first" in s or "1" in s or "أولى" in s or "اولى" in s:
        return 200 / 75
    if "second" in s or "2" in s or "ثانية" in s or "تانيه" in s:
        return 100 / 75
    return 1.0


def section_column_prefix(section: str) -> str:
    s = (section or "").strip().lower()
    if "first" in s or "1" in s or "أولى" in s or "اولى" in s:
        return "first"
    if "second" in s or "2" in s or "ثانية" in s or "تانيه" in s:
        return "second"
    return "third"


class KickTicketHandler(BaseHTTPRequestHandler):
    protocol_version = "HTTP/1.1"

    def log_message(self, format: str, *args):
        print(f"[HTTP] {self.address_string()} - {format % args}", flush=True)

    def _set_cors_headers(self):
        self.send_header("Access-Control-Allow-Origin", "*")
        self.send_header("Access-Control-Allow-Methods", "GET, POST, PUT, PATCH, DELETE, OPTIONS")
        self.send_header("Access-Control-Allow-Headers", "Content-Type, Authorization")

    def _send_json(self, status_code: int, payload: dict):
        raw = json.dumps(payload, ensure_ascii=False, default=str).encode("utf-8")
        try:
            self.send_response(status_code)
            self._set_cors_headers()
            self.send_header("Content-Type", "application/json; charset=utf-8")
            self.send_header("Content-Length", str(len(raw)))
            self.end_headers()
            self.wfile.write(raw)
        except (BrokenPipeError, ConnectionResetError):
            pass

    def _read_json_body(self) -> dict:
        length = int(self.headers.get("Content-Length", "0") or "0")
        if length <= 0:
            return {}
        raw = self.rfile.read(length)
        return json.loads(raw.decode("utf-8"))

    def do_OPTIONS(self):
        try:
            self.send_response(204)
            self._set_cors_headers()
            self.send_header("Content-Length", "0")
            self.end_headers()
        except (BrokenPipeError, ConnectionResetError):
            pass

    def do_GET(self):
        parsed = urllib.parse.urlparse(self.path)
        path = parsed.path

        if path == "/api/health":
            try:
                conn = get_db_connection()
                cur = conn.cursor()
                cur.execute("SELECT 1")
                cur.fetchone()
                cur.close()
                conn.close()
                self._send_json(200, {"ok": True, "status": "healthy", "db": "connected"})
            except Exception as exc:
                tb = traceback.format_exc()
                print(f"[HEALTH TRACEBACK]\n{tb}", flush=True)
                print(f"[SERVER ERROR]\n{traceback.format_exc()}", flush=True)
                self._send_json(500, {"ok": False, "error": SERVER_ERROR, "message": SERVER_ERROR})
            return
        if path == "/api/matches":
            self._handle_get_matches()
            return
        if path == "/api/admin/lists":
            self._handle_admin_lists()
            return
        if path == "/api/me":
            self._handle_get_me()
            return
        if path == "/api/tickets":
            self._handle_get_tickets()
            return
        if path.startswith("/api/tickets/"):
            code = urllib.parse.unquote(path[len("/api/tickets/"):]).strip()
            self._handle_get_single_ticket(code)
            return
        self._serve_static_file(path)

    def do_POST(self):
        parsed = urllib.parse.urlparse(self.path)
        path = parsed.path

        if path == "/api/auth/register":
            self._handle_register()
            return
        if path == "/api/auth/login":
            self._handle_login()
            return
        if path == "/api/auth/logout":
            self._handle_logout()
            return
        if path == "/api/auth/forgot-password":
            self._handle_forgot_password()
            return
        if path == "/api/auth/reset-password":
            self._handle_reset_password()
            return
        if path == "/api/admin/matches":
            self._handle_admin_match("POST")
            return
        if path in ("/api/admin/gate-unlock/request", "/api/admin/gate-unlock/verify"):
            self._handle_gate_unlock(path.rsplit("/", 1)[1])
            return
        if path == "/api/holds":
            self._handle_hold_seats()
            return
        if path == "/api/orders":
            self._handle_create_order()
            return
        if path == "/api/tickets/cancel":
            self._handle_cancel_ticket()
            return
        if path == "/api/gate/scan":
            self._handle_gate_scan(confirm=False)
            return
        if path == "/api/gate/confirm":
            self._handle_gate_scan(confirm=True)
            return
        self._send_json(404, {"ok": False, "error": "Endpoint not found"})

    def do_DELETE(self):
        path = urllib.parse.urlparse(self.path).path
        if path.startswith("/api/admin/matches/"):
            self._handle_admin_match("DELETE", urllib.parse.unquote(path[len("/api/admin/matches/"):]))
            return
        self._send_json(404, {"ok": False, "error": "Endpoint not found"})

    def do_PUT(self):
        parsed = urllib.parse.urlparse(self.path)
        if parsed.path.startswith("/api/admin/matches/"):
            self._handle_admin_match("PUT", urllib.parse.unquote(parsed.path[len("/api/admin/matches/"):]))
            return
        if parsed.path == "/api/profile":
            self._handle_update_profile()
            return
        if parsed.path == "/api/admin/gate-credentials":
            self._handle_admin_update_gate_credentials()
            return
        self._send_json(404, {"ok": False, "error": "Endpoint not found"})

    def do_PATCH(self):
        parsed = urllib.parse.urlparse(self.path)
        if parsed.path == "/api/profile":
            self._handle_update_profile()
            return
        if parsed.path == "/api/admin/gate-credentials":
            self._handle_admin_update_gate_credentials()
            return
        self._send_json(404, {"ok": False, "error": "Endpoint not found"})

    def _serve_static_file(self, url_path: str):
        rel_path = "index.html" if (url_path == "/" or url_path == "") else url_path.lstrip("/")
        if not Path(rel_path).suffix and (BASE_DIR / f"{rel_path}.html").is_file():
            rel_path = f"{rel_path}.html"
        target = (BASE_DIR / rel_path).resolve()
        if BASE_DIR not in target.parents and target != BASE_DIR:
            self._send_json(403, {"ok": False, "error": "Forbidden"})
            return
        if not target.is_file():
            fallback = BASE_DIR / "index.html"
            if fallback.is_file():
                target = fallback
            else:
                self._send_json(404, {"ok": False, "error": "File not found"})
                return
        mime_map = {
            ".html": "text/html; charset=utf-8", ".css": "text/css; charset=utf-8",
            ".js": "application/javascript; charset=utf-8", ".json": "application/json; charset=utf-8",
            ".svg": "image/svg+xml", ".png": "image/png", ".jpg": "image/jpeg",
            ".jpeg": "image/jpeg", ".webp": "image/webp", ".ico": "image/x-icon", ".woff2": "font/woff2",
        }
        data = target.read_bytes()
        try:
            self.send_response(200)
            self._set_cors_headers()
            self.send_header("Content-Type", mime_map.get(target.suffix.lower(), "application/octet-stream"))
            self.send_header("Content-Length", str(len(data)))
            self.end_headers()
            self.wfile.write(data)
        except (BrokenPipeError, ConnectionResetError):
            pass

    def _handle_get_matches(self):
        conn = None
        try:
            conn = get_db_connection()
            cur = conn.cursor(dictionary=True)
            try:
                cur.execute("SELECT * FROM v_matches")
                matches = cur.fetchall()
            except Exception:
                cur.execute("SELECT * FROM matches WHERE status = 'on_sale'")
                matches = cur.fetchall()

            taken_by_match = {}
            held_by_match = {}
            try:
                viewer = get_auth_user(cur, self.headers.get("Authorization"))
                cur.execute(
                    "SELECT match_id, section, row_no, seat_no, status FROM seat_reservations "
                    "WHERE status = 'taken' OR (status = 'held' AND held_until > NOW() AND user_id != %s)",
                    (viewer["id"] if viewer else 0,),
                )
                for r in cur.fetchall():
                    mid = str(r.get("match_id", ""))
                    sec = str(r.get("section") or "FIRST").strip().upper()
                    sec = "FIRST" if (sec.startswith("1") or "FIRST" in sec) else ("SECOND" if (sec.startswith("2") or "SECOND" in sec) else "THIRD")
                    label = f"Section {sec}, Row {r.get('row_no', 1)}, Seat {r.get('seat_no', 1)}"
                    if r.get("status") == "taken":
                        taken_by_match.setdefault(mid, []).append(label)
                    elif r.get("status") == "held":
                        held_by_match.setdefault(mid, []).append(label)
            except Exception:
                pass
            try:
                cur.execute("SELECT match_id, section, row_no, seat_no FROM tickets WHERE status != 'Cancelled'")
                for t in cur.fetchall():
                    mid = str(t.get("match_id", ""))
                    sec = str(t.get("section") or "FIRST").strip().upper()
                    sec = "FIRST" if (sec.startswith("1") or "FIRST" in sec) else ("SECOND" if (sec.startswith("2") or "SECOND" in sec) else "THIRD")
                    label = f"Section {sec}, Row {t.get('row_no', 1)}, Seat {t.get('seat_no', 1)}"
                    taken_by_match.setdefault(mid, [])
                    if label not in taken_by_match[mid]:
                        taken_by_match[mid].append(label)
            except Exception:
                pass
            cur.execute("SELECT id, base_price FROM matches")
            base_prices = {str(r["id"]): int(r["base_price"]) for r in cur.fetchall()}
            my_counts = {}
            me = get_auth_user(cur, self.headers.get("Authorization"))
            if me:
                cur.execute("SELECT match_id, COUNT(*) AS n FROM tickets WHERE user_id = %s AND status != 'Cancelled' GROUP BY match_id", (me["id"],))
                my_counts = {str(r["match_id"]): int(r["n"]) for r in cur.fetchall()}
            for m in matches:
                mid = str(m.get("id", ""))
                m["myTickets"] = my_counts.get(mid, 0)
                if mid in base_prices:
                    m["basePrice"] = base_prices[mid]
                    m["tiers"] = {t: {"price": int(round(base_prices[mid] * section_price_multiplier(t)))} for t in ("FIRST", "SECOND", "THIRD")}
                m["takenSeats"] = taken_by_match.get(mid, [])
                m["heldSeats"] = held_by_match.get(mid, [])
            cur.close()
            self._send_json(200, {"ok": True, "matches": matches})
        except Exception as exc:
            tb = traceback.format_exc()
            print(f"[MATCHES TRACEBACK]\n{tb}", flush=True)
            print(f"[SERVER ERROR]\n{traceback.format_exc()}", flush=True)
            self._send_json(500, {"ok": False, "error": SERVER_ERROR, "message": SERVER_ERROR})
        finally:
            if conn:
                conn.close()

    def _handle_get_me(self):
        conn = None
        try:
            conn = get_db_connection()
            cur = conn.cursor()
            user = get_auth_user(cur, self.headers.get("Authorization"))
            cur.close()
            if not user:
                self._send_json(401, {"ok": False, "error": "Unauthorized"})
                return
            self._send_json(200, {"ok": True, "user": user})
        except Exception as exc:
            tb = traceback.format_exc()
            print(f"[ME TRACEBACK]\n{tb}", flush=True)
            print(f"[SERVER ERROR]\n{traceback.format_exc()}", flush=True)
            self._send_json(500, {"ok": False, "error": SERVER_ERROR, "message": SERVER_ERROR})
        finally:
            if conn:
                conn.close()

    def _handle_register(self):
        try:
            data = self._read_json_body()
        except Exception:
            self._send_json(400, {"ok": False, "error": "Invalid JSON"})
            return

        name = (data.get("name") or "").strip()
        raw_un = (data.get("username") or "").strip().lstrip("@")
        username = raw_un[:60] if raw_un else None
        email = (data.get("email") or "").strip().lower()
        phone = normalize_phone(data.get("phone"))
        password = data.get("password") or ""

        if not valid_phone(phone):
            self._send_json(400, {"ok": False, "error": PHONE_ERROR})
            return
        if not name or "@" not in email or len(password) < 4:
            self._send_json(400, {"ok": False, "error": "Name, valid email, and password are required"})
            return

        conn = None
        try:
            conn = get_db_connection()
            cur = conn.cursor()
            has_un = has_username_column(cur)
            cur.execute("SELECT id FROM users WHERE email = %s", (email,))
            if cur.fetchone():
                cur.close()
                self._send_json(409, {"ok": False, "error": "Email already registered"})
                return
            if phone_taken(cur, phone):
                cur.close()
                self._send_json(409, {"ok": False, "error": PHONE_TAKEN})
                return
            if has_un and username:
                cur.execute("SELECT id FROM users WHERE LOWER(username) = LOWER(%s) LIMIT 1", (username,))
                if cur.fetchone():
                    cur.close()
                    self._send_json(409, {"ok": False, "error": "Username already taken"})
                    return

            pw_hash = hash_password(password)
            if has_un:
                cur.execute(
                    "INSERT INTO users (name, username, email, phone, password_hash, role) VALUES (%s, %s, %s, %s, %s, 'fan')",
                    (name, username, email, phone, pw_hash),
                )
            else:
                cur.execute(
                    "INSERT INTO users (name, email, phone, password_hash, role) VALUES (%s, %s, %s, %s, 'fan')",
                    (name, email, phone, pw_hash),
                )
            user_id = cur.lastrowid
            token = secrets.token_urlsafe(32)
            expires = datetime.utcnow() + timedelta(days=14)
            cur.execute(
                "INSERT INTO sessions (token_hash, user_id, expires_at) VALUES (%s, %s, %s)",
                (hash_token(token), user_id, expires.strftime("%Y-%m-%d %H:%M:%S")),
            )
            conn.commit()
            cur.close()
            self._send_json(
                201,
                {
                    "ok": True,
                    "token": token,
                    "user": {"id": user_id, "name": name, "username": username if has_un else None, "email": email, "phone": phone, "role": "fan"},
                },
            )
        except MySQLError as exc:
            if conn:
                conn.rollback()
            if getattr(exc, "errno", None) == 1062:
                self._send_json(409, {"ok": False, "error": "Username or email already registered"})
                return
            tb = traceback.format_exc()
            print(f"[REGISTER MYSQL TRACEBACK]\n{tb}", flush=True)
            print(f"[SERVER ERROR]\n{traceback.format_exc()}", flush=True)
            self._send_json(500, {"ok": False, "error": SERVER_ERROR, "message": SERVER_ERROR})
        except Exception as exc:
            if conn:
                conn.rollback()
            tb = traceback.format_exc()
            print(f"[REGISTER TRACEBACK]\n{tb}", flush=True)
            print(f"[SERVER ERROR]\n{traceback.format_exc()}", flush=True)
            self._send_json(500, {"ok": False, "error": SERVER_ERROR, "message": SERVER_ERROR})
        finally:
            if conn:
                conn.close()

    def _handle_login(self):
        try:
            data = self._read_json_body()
        except Exception:
            self._send_json(400, {"ok": False, "error": "Invalid JSON"})
            return

        email = (data.get("email") or "").strip().lower()
        password = data.get("password") or ""
        if not email or not password:
            self._send_json(400, {"ok": False, "error": "Email and password are required"})
            return

        conn = None
        try:
            conn = get_db_connection()
            cur = conn.cursor(dictionary=True)
            if "@" in email:
                cur.execute("SELECT * FROM users WHERE LOWER(email) = LOWER(%s) LIMIT 1", (email,))
                user_row = cur.fetchone()
            else:
                cur.execute("SELECT * FROM users WHERE phone = %s LIMIT 2", (normalize_phone(email),))
                rows = cur.fetchall()
                # A number shared by two old accounts cannot be used to log in
                user_row = rows[0] if len(rows) == 1 else None
            stored_pw = ""
            if user_row:
                stored_pw = user_row.get("password_hash") or user_row.get("password") or user_row.get("pass_hash") or ""
            if not user_row or not verify_password(password, stored_pw):
                cur.close()
                self._send_json(401, {"ok": False, "error": "الإيميل أو رقم الموبايل أو كلمة السر غلط"})
                return

            user_id = user_row["id"]
            name = user_row.get("name") or email.split("@")[0]
            username = user_row.get("username")
            u_email = user_row.get("email") or email
            phone = user_row.get("phone")
            role = user_row.get("role") or "fan"

            token = secrets.token_urlsafe(32)
            expires = datetime.utcnow() + timedelta(days=14)
            cur.execute(
                "INSERT INTO sessions (token_hash, user_id, expires_at) VALUES (%s, %s, %s)",
                (hash_token(token), user_id, expires.strftime("%Y-%m-%d %H:%M:%S")),
            )
            conn.commit()
            cur.close()
            self._send_json(
                200,
                {
                    "ok": True,
                    "token": token,
                    "user": {"id": user_id, "name": name, "username": username, "email": u_email, "phone": phone, "role": role},
                },
            )
        except Exception as exc:
            if conn:
                conn.rollback()
            tb = traceback.format_exc()
            print(f"[LOGIN TRACEBACK]\n{tb}", flush=True)
            print(f"[SERVER ERROR]\n{traceback.format_exc()}", flush=True)
            self._send_json(500, {"ok": False, "error": SERVER_ERROR, "message": SERVER_ERROR})
        finally:
            if conn:
                conn.close()

    def _handle_logout(self):
        auth_header = self.headers.get("Authorization") or ""
        if auth_header.startswith("Bearer "):
            token = auth_header[7:].strip()
            conn = None
            try:
                conn = get_db_connection()
                cur = conn.cursor()
                cur.execute("DELETE FROM sessions WHERE token_hash = %s", (hash_token(token),))
                conn.commit()
                cur.close()
            except Exception:
                pass
            finally:
                if conn:
                    conn.close()
        self._send_json(200, {"ok": True})

    def _handle_forgot_password(self):
        try:
            data = self._read_json_body()
        except Exception:
            self._send_json(400, {"ok": False, "error": "Invalid JSON", "message": "Invalid JSON"})
            return
        email = (data.get("email") or "").strip().lower()
        if not email:
            self._send_json(400, {"ok": False, "error": "Email is required", "message": "أدخل الجيميل أولاً"})
            return
        conn = None
        try:
            conn = get_db_connection()
            cur = conn.cursor()
            cur.execute("CREATE TABLE IF NOT EXISTS otp_codes (email VARCHAR(190) PRIMARY KEY, code_hash VARCHAR(64) NOT NULL, expires_at DATETIME NOT NULL)")
            cur.execute("CREATE TABLE IF NOT EXISTS otp_attempts (email VARCHAR(190) PRIMARY KEY, failed INT NOT NULL)")
            cur.execute("DELETE FROM otp_attempts WHERE email = %s", (email,))
            otp_code = f"{secrets.randbelow(900000) + 100000:06d}"
            expires = datetime.utcnow() + timedelta(minutes=3)
            cur.execute(
                "INSERT INTO otp_codes (email, code_hash, expires_at) VALUES (%s, %s, %s) ON DUPLICATE KEY UPDATE code_hash = VALUES(code_hash), expires_at = VALUES(expires_at)",
                (email, hash_token(otp_code), expires.strftime("%Y-%m-%d %H:%M:%S")),
            )
            conn.commit()
            cur.close()
            sent, info = send_email_smtp(email, "Kick Ticket - Verification Code (OTP)", f"رمز التحقق الخاص بك هو: {otp_code}\nصالح لمدة 3 دقائق فقط.")
            print(f"[OTP] to={email} sent={sent} info={info}", flush=True)
            if not sent:
                self._send_json(502, {"ok": False, "error": "تعذر إرسال الإيميل حالياً، حاول تاني بعد شوية", "message": "تعذر إرسال الإيميل حالياً، حاول تاني بعد شوية"})
                return
            self._send_json(200, {"ok": True, "email_sent": True, "email": email, "message": "تم إرسال رمز التحقق إلى الجيميل"})
        except Exception as exc:
            if conn:
                conn.rollback()
            tb = traceback.format_exc()
            print(f"[FORGOT TRACEBACK]\n{tb}", flush=True)
            err_detail = str(exc) or repr(exc)
            print(f"[SERVER ERROR]\n{traceback.format_exc()}", flush=True)
            self._send_json(500, {"ok": False, "error": SERVER_ERROR, "message": SERVER_ERROR})
        finally:
            if conn:
                conn.close()

    def _handle_reset_password(self):
        try:
            data = self._read_json_body()
        except Exception:
            self._send_json(400, {"ok": False, "error": "Invalid JSON", "message": "Invalid JSON"})
            return
        email = (data.get("email") or "").strip().lower()
        otp = (data.get("otp") or "").strip()
        new_password = data.get("newPassword") or ""
        if not email or not otp or len(new_password) < 4:
            self._send_json(400, {"ok": False, "error": "Missing fields", "message": "أدخل الإيميل والرمز وكلمة المرور الجديدة"})
            return
        conn = None
        try:
            conn = get_db_connection()
            cur = conn.cursor()
            cur.execute("CREATE TABLE IF NOT EXISTS otp_attempts (email VARCHAR(190) PRIMARY KEY, failed INT NOT NULL)")
            cur.execute("SELECT code_hash FROM otp_codes WHERE email = %s AND expires_at > NOW() FOR UPDATE", (email,))
            row = cur.fetchone()
            if not row or not hmac.compare_digest(row[0], hash_token(otp)):
                message = "رمز التحقق غير صحيح أو منتهي الصلاحية"
                if row:
                    # A code is cancelled after 5 wrong tries
                    cur.execute("INSERT INTO otp_attempts (email, failed) VALUES (%s, 1) ON DUPLICATE KEY UPDATE failed = failed + 1", (email,))
                    cur.execute("SELECT failed FROM otp_attempts WHERE email = %s", (email,))
                    if cur.fetchone()[0] >= 5:
                        cur.execute("DELETE FROM otp_codes WHERE email = %s", (email,))
                        message = "غلطت 5 مرات، الرمز اتلغى. اطلب رمز جديد"
                    conn.commit()
                cur.close()
                self._send_json(400, {"ok": False, "error": message, "message": message})
                return
            cur.execute("SELECT id FROM users WHERE LOWER(email) = LOWER(%s)", (email,))
            u_row = cur.fetchone()
            if u_row:
                cur.execute("UPDATE users SET password_hash = %s WHERE id = %s", (hash_password(new_password), u_row[0]))
                cur.execute("DELETE FROM sessions WHERE user_id = %s", (u_row[0],))
            cur.execute("DELETE FROM otp_codes WHERE email = %s", (email,))
            conn.commit()
            cur.close()
            self._send_json(200, {"ok": True, "message": "تم تحديث كلمة المرور بنجاح"})
        except Exception as exc:
            if conn:
                conn.rollback()
            tb = traceback.format_exc()
            print(f"[RESET TRACEBACK]\n{tb}", flush=True)
            err_detail = str(exc) or repr(exc)
            print(f"[SERVER ERROR]\n{traceback.format_exc()}", flush=True)
            self._send_json(500, {"ok": False, "error": SERVER_ERROR, "message": SERVER_ERROR})
        finally:
            if conn:
                conn.close()

    def _handle_update_profile(self):
        try:
            data = self._read_json_body()
        except Exception:
            self._send_json(400, {"ok": False, "error": "Invalid JSON"})
            return
        conn = None
        try:
            conn = get_db_connection()
            cur = conn.cursor()
            user = get_auth_user(cur, self.headers.get("Authorization"))
            if not user:
                cur.close()
                self._send_json(401, {"ok": False, "error": "Unauthorized"})
                return
            current_password = str(data.get("current_password") or data.get("currentPassword") or "")
            if not current_password:
                cur.close()
                self._send_json(400, {"ok": False, "error": "Current password is required", "message": "Current password is required"})
                return
            cur.execute("SELECT password_hash FROM users WHERE id = %s", (user["id"],))
            pw_row = cur.fetchone()
            stored_hash = (pw_row.get("password_hash") if isinstance(pw_row, dict) else pw_row[0]) if pw_row else ""
            if not stored_hash or not verify_password(current_password, stored_hash):
                cur.close()
                self._send_json(403, {"ok": False, "error": "Current password is incorrect", "message": "Current password is incorrect"})
                return

            new_email = (data.get("email") or user["email"]).strip().lower()
            email_changed = new_email != (user["email"] or "").strip().lower()
            if email_changed:
                if "@" not in new_email:
                    cur.close()
                    self._send_json(400, {"ok": False, "error": "Valid email is required"})
                    return
                cur.execute("SELECT id FROM users WHERE LOWER(email) = %s AND id != %s LIMIT 1", (new_email, user["id"]))
                if cur.fetchone():
                    cur.close()
                    self._send_json(409, {"ok": False, "error": "Email already in use"})
                    return

            has_un = has_username_column(cur)
            new_name = (data.get("name") or user["name"]).strip()
            new_username = user.get("username")
            if has_un and "username" in data:
                raw_un = str(data.get("username") or "").strip().lstrip("@")
                new_username = raw_un[:60] if raw_un else None
            new_phone = data.get("phone") if "phone" in data else user["phone"]
            new_phone = normalize_phone(new_phone) or None
            if (user["role"] or "fan") == "fan" or new_phone:
                if not valid_phone(new_phone or ""):
                    self._send_json(400, {"ok": False, "error": PHONE_ERROR})
                    return
                if phone_taken(cur, new_phone, user["id"]):
                    self._send_json(409, {"ok": False, "error": PHONE_TAKEN})
                    return
            new_password = (data.get("password") or "").strip()

            if has_un:
                if new_password:
                    cur.execute(
                        "UPDATE users SET name = %s, username = %s, email = %s, phone = %s, password_hash = %s WHERE id = %s",
                        (new_name, new_username, new_email, new_phone, hash_password(new_password), user["id"]),
                    )
                else:
                    cur.execute(
                        "UPDATE users SET name = %s, username = %s, email = %s, phone = %s WHERE id = %s",
                        (new_name, new_username, new_email, new_phone, user["id"]),
                    )
            else:
                if new_password:
                    cur.execute(
                        "UPDATE users SET name = %s, email = %s, phone = %s, password_hash = %s WHERE id = %s",
                        (new_name, new_email, new_phone, hash_password(new_password), user["id"]),
                    )
                else:
                    cur.execute(
                        "UPDATE users SET name = %s, email = %s, phone = %s WHERE id = %s",
                        (new_name, new_email, new_phone, user["id"]),
                    )

            if email_changed or new_password:
                cur.execute("DELETE FROM sessions WHERE user_id = %s", (user["id"],))

            conn.commit()
            cur.close()
            self._send_json(
                200,
                {
                    "ok": True,
                    "relogin_required": bool(email_changed or new_password),
                    "user": {
                        "id": user["id"],
                        "name": new_name,
                        "username": new_username if has_un else None,
                        "email": new_email,
                        "phone": new_phone,
                        "role": user["role"],
                    },
                },
            )
        except MySQLError as exc:
            if conn:
                conn.rollback()
            if getattr(exc, "errno", None) == 1062:
                self._send_json(409, {"ok": False, "error": "Username or email already taken"})
                return
            tb = traceback.format_exc()
            print(f"[PROFILE TRACEBACK]\n{tb}", flush=True)
            print(f"[SERVER ERROR]\n{traceback.format_exc()}", flush=True)
            self._send_json(500, {"ok": False, "error": SERVER_ERROR, "message": SERVER_ERROR})
        except Exception as exc:
            if conn:
                conn.rollback()
            tb = traceback.format_exc()
            print(f"[PROFILE TRACEBACK]\n{tb}", flush=True)
            print(f"[SERVER ERROR]\n{traceback.format_exc()}", flush=True)
            self._send_json(500, {"ok": False, "error": SERVER_ERROR, "message": SERVER_ERROR})
        finally:
            if conn:
                conn.close()

    def _handle_admin_update_gate_credentials(self):
        try:
            data = self._read_json_body()
        except Exception:
            self._send_json(400, {"ok": False, "error": "Invalid JSON"})
            return

        new_email = (data.get("email") or "").strip().lower()
        new_password = data.get("password") or ""
        if "@" not in new_email or len(new_password) < 6:
            self._send_json(400, {"ok": False, "error": "Valid email and password (min 6 chars) are required"})
            return

        conn = None
        try:
            conn = get_db_connection()
            cur = conn.cursor(dictionary=True)
            admin_user = get_auth_user(cur, self.headers.get("Authorization"))
            if not admin_user:
                cur.close()
                self._send_json(401, {"ok": False, "error": "Unauthorized"})
                return
            if (admin_user.get("role") or "").lower() != "admin":
                cur.close()
                self._send_json(403, {"ok": False, "error": "Admin access required"})
                return

            ensure_unlock_tables(cur)
            cur.execute("SELECT 1 FROM gate_unlocks WHERE token_hash = %s AND expires_at > NOW()", (session_hash(self.headers.get("Authorization")),))
            if not cur.fetchall():
                cur.close()
                self._send_json(403, {"ok": False, "error": "انتهت صلاحية الدخول، اقفل وافتح Gate Access تاني"})
                return

            cur.execute(
                "SELECT id FROM users WHERE LOWER(email) = %s AND role NOT IN ('gate', 'staff') LIMIT 1",
                (new_email,),
            )
            if cur.fetchone():
                cur.close()
                self._send_json(409, {"ok": False, "error": "Email is already used by another account"})
                return

            cur.execute("SELECT id FROM users WHERE role IN ('gate', 'staff') ORDER BY id ASC LIMIT 1")
            gate_row = cur.fetchone()
            pw_hash = hash_password(new_password)

            if gate_row:
                gate_id = gate_row["id"]
                has_un = has_username_column(cur)
                if has_un:
                    cur.execute(
                        "UPDATE users SET name = 'Gate', username = 'gate', email = %s, password_hash = %s WHERE id = %s",
                        (new_email, pw_hash, gate_id),
                    )
                else:
                    cur.execute(
                        "UPDATE users SET name = 'Gate', email = %s, password_hash = %s WHERE id = %s",
                        (new_email, pw_hash, gate_id),
                    )
                cur.execute("DELETE FROM sessions WHERE user_id = %s", (gate_id,))
            else:
                has_un = has_username_column(cur)
                if has_un:
                    cur.execute(
                        "INSERT INTO users (name, username, email, phone, password_hash, role) VALUES ('Gate', 'gate', %s, NULL, %s, 'gate')",
                        (new_email, pw_hash),
                    )
                else:
                    cur.execute(
                        "INSERT INTO users (name, email, phone, password_hash, role) VALUES ('Gate', %s, NULL, %s, 'gate')",
                        (new_email, pw_hash),
                    )
                gate_id = cur.lastrowid

            conn.commit()
            cur.close()
            self._send_json(200, {"ok": True, "gate": {"id": gate_id, "email": new_email, "role": "gate"}})
        except Exception as exc:
            if conn:
                conn.rollback()
            tb = traceback.format_exc()
            print(f"[ADMIN GATE CREDS TRACEBACK]\n{tb}", flush=True)
            print(f"[SERVER ERROR]\n{traceback.format_exc()}", flush=True)
            self._send_json(500, {"ok": False, "error": SERVER_ERROR, "message": SERVER_ERROR})
        finally:
            if conn:
                conn.close()

    def _handle_admin_match(self, method: str, match_id: str = ""):
        data = {}
        if method != "DELETE":
            try:
                data = self._read_json_body()
                names = [str(data[k]).strip() for k in ("homeTeam", "awayTeam", "tournament", "venue", "dateLabel")]
                price = int(data.get("basePrice") or 75)
                capacity = int(data.get("capacity") or 10000)
                if not all(names) or price <= 0 or capacity <= 0 or names[0].lower() == names[1].lower():
                    raise ValueError()
            except Exception:
                self._send_json(400, {"ok": False, "error": "Fill in all match fields with valid values"})
                return
        conn = None
        try:
            conn = get_db_connection()
            cur = conn.cursor(dictionary=True)
            user = get_auth_user(cur, self.headers.get("Authorization"))
            if not user:
                self._send_json(401, {"ok": False, "error": "Please log in again"})
                return
            if (user.get("role") or "").lower() != "admin":
                self._send_json(403, {"ok": False, "error": "Admins only"})
                return
            if match_id:
                cur.execute("SELECT id FROM matches WHERE id = %s", (match_id,))
                if not cur.fetchall():
                    self._send_json(404, {"ok": False, "error": "Match not found"})
                    return
            if method == "DELETE":
                cur.execute("SELECT 1 FROM tickets WHERE match_id = %s LIMIT 1", (match_id,))
                if cur.fetchall():
                    self._send_json(409, {"ok": False, "error": "مينفعش تمسح ماتش اتحجزت فيه تذاكر"})
                    return
                cur.execute("DELETE FROM seat_reservations WHERE match_id = %s", (match_id,))
                cur.execute("DELETE FROM matches WHERE id = %s", (match_id,))
            else:
                home, away, tournament, venue, date_label = names
                first, second = capacity * 2 // 10, capacity * 3 // 10
                values = (
                    get_or_create_id(cur, "teams", home),
                    get_or_create_id(cur, "teams", away),
                    get_or_create_id(cur, "tournaments", tournament),
                    get_or_create_id(cur, "venues", venue),
                    date_label, parse_kickoff(date_label), price, capacity,
                    first, second, capacity - first - second,
                )
                columns = ["home_team_id", "away_team_id", "tournament_id", "venue_id", "date_label",
                           "kickoff_at", "base_price", "capacity", "cap_first", "cap_second", "cap_third"]
                if method == "PUT":
                    sets = ", ".join(f"{c} = %s" for c in columns)
                    cur.execute(f"UPDATE matches SET {sets} WHERE id = %s", values + (match_id,))
                else:
                    slug = re.sub(r"[^a-z0-9]+", "-", f"{home}-{away}".lower()).strip("-")[:40]
                    match_id = f"{slug}-{secrets.token_hex(3)}"
                    cur.execute("SELECT COALESCE(MAX(sort_order), 0) + 1 AS n FROM matches")
                    order = cur.fetchone()["n"]
                    marks = ", ".join(["%s"] * (len(columns) + 2))
                    cur.execute(f"INSERT INTO matches (id, {', '.join(columns)}, sort_order) VALUES ({marks})", (match_id, *values, order))
            conn.commit()
            self._send_json(201 if method == "POST" else 200, {"ok": True, "id": match_id})
        except Exception as exc:
            if conn:
                conn.rollback()
            print(f"[ADMIN MATCH TRACEBACK]\n{traceback.format_exc()}", flush=True)
            print(f"[SERVER ERROR]\n{traceback.format_exc()}", flush=True)
            self._send_json(500, {"ok": False, "error": SERVER_ERROR, "message": SERVER_ERROR})
        finally:
            if conn:
                conn.close()

    def _handle_admin_lists(self):
        conn = None
        try:
            conn = get_db_connection()
            cur = conn.cursor(dictionary=True)
            user = get_auth_user(cur, self.headers.get("Authorization"))
            if not user or (user.get("role") or "").lower() != "admin":
                self._send_json(403, {"ok": False, "error": "Admins only"})
                return
            lists = {}
            for table in ("teams", "venues"):
                cur.execute(f"SELECT name FROM {table} ORDER BY name")
                lists[table] = [r["name"] for r in cur.fetchall()]
            self._send_json(200, {"ok": True, **lists})
        except Exception:
            print(f"[ADMIN LISTS]\n{traceback.format_exc()}", flush=True)
            self._send_json(500, {"ok": False, "error": SERVER_ERROR})
        finally:
            if conn:
                conn.close()

    def _handle_gate_unlock(self, step: str):
        """step 'request': admin password -> emailed code. step 'verify': code -> 5 minutes of gate access."""
        conn = None
        try:
            data = self._read_json_body()
            conn = get_db_connection()
            cur = conn.cursor(dictionary=True)
            auth = self.headers.get("Authorization")
            user = get_auth_user(cur, auth)
            if not user or (user.get("role") or "").lower() != "admin":
                self._send_json(403, {"ok": False, "error": "Admins only"})
                return
            ensure_unlock_tables(cur)
            key = f"gate-unlock:{user['id']}"
            if step == "request":
                cur.execute("SELECT password_hash FROM users WHERE id = %s", (user["id"],))
                if not verify_password(str(data.get("password") or ""), cur.fetchone()["password_hash"]):
                    self._send_json(400, {"ok": False, "error": "باسورد الأدمن غلط"})
                    return
                code = f"{secrets.randbelow(900000) + 100000:06d}"
                cur.execute("DELETE FROM otp_attempts WHERE email = %s", (key,))
                cur.execute("REPLACE INTO otp_codes (email, code_hash, expires_at) VALUES (%s, %s, NOW() + INTERVAL 3 MINUTE)", (key, hash_token(code)))
                conn.commit()
                sent, _ = send_email_smtp(ADMIN_OTP_EMAIL, "Kick Ticket - Gate Access code", f"Your Gate Access code is {code}. It expires in 3 minutes.")
                if not sent:
                    self._send_json(502, {"ok": False, "error": "تعذر إرسال الكود على الإيميل، حاول تاني"})
                    return
                self._send_json(200, {"ok": True})
                return
            cur.execute("SELECT code_hash FROM otp_codes WHERE email = %s AND expires_at > NOW() FOR UPDATE", (key,))
            row = cur.fetchone()
            if not row:
                self._send_json(400, {"ok": False, "error": "الكود انتهى، اطلب كود جديد"})
                return
            if not hmac.compare_digest(row["code_hash"], hash_token(str(data.get("otp") or "").strip())):
                cur.execute("INSERT INTO otp_attempts (email, failed) VALUES (%s, 1) ON DUPLICATE KEY UPDATE failed = failed + 1", (key,))
                cur.execute("SELECT failed FROM otp_attempts WHERE email = %s", (key,))
                if cur.fetchone()["failed"] >= 5:
                    cur.execute("DELETE FROM otp_codes WHERE email = %s", (key,))
                conn.commit()
                self._send_json(400, {"ok": False, "error": "الكود غلط (بعد 5 محاولات بيتلغي)"})
                return
            cur.execute("DELETE FROM otp_codes WHERE email = %s", (key,))
            cur.execute("REPLACE INTO gate_unlocks (token_hash, expires_at) VALUES (%s, NOW() + INTERVAL 5 MINUTE)", (session_hash(auth),))
            conn.commit()
            self._send_json(200, {"ok": True})
        except Exception:
            print(f"[GATE UNLOCK]\n{traceback.format_exc()}", flush=True)
            self._send_json(500, {"ok": False, "error": SERVER_ERROR})
        finally:
            if conn:
                conn.close()

    def _handle_hold_seats(self):
        conn = None
        try:
            data = self._read_json_body()
            match_id = str(data.get("matchId") or "").strip()
            seats = {(str(s["section"]).strip()[:10], int(s["row_no"]), int(s["seat_no"])) for s in data["seats"]}
            if not match_id or not 0 <= len(seats) <= 6:
                raise ValueError()
        except Exception:
            self._send_json(400, {"ok": False, "error": "Invalid request"})
            return
        try:
            conn = get_db_connection()
            cur = conn.cursor(dictionary=True)
            user = get_auth_user(cur, self.headers.get("Authorization"))
            if not user:
                self._send_json(401, {"ok": False, "error": "Please log in again to book tickets"})
                return
            conn.commit()
            limit_error = over_ticket_limit(cur, user["id"], match_id, len(seats))
            if limit_error:
                conn.rollback()
                self._send_json(409, {"ok": False, "error": limit_error})
                return
            # Release this user's earlier holds that are no longer selected
            cur.execute("SELECT section, row_no, seat_no FROM seat_reservations WHERE match_id = %s AND user_id = %s AND status = 'held'", (match_id, user["id"]))
            for r in cur.fetchall():
                if (r["section"], r["row_no"], r["seat_no"]) not in seats:
                    cur.execute("DELETE FROM seat_reservations WHERE match_id = %s AND section = %s AND row_no = %s AND seat_no = %s AND status = 'held'", (match_id, r["section"], r["row_no"], r["seat_no"]))
            if not seats:
                conn.commit()
                self._send_json(200, {"ok": True, "secondsLeft": 0})
                return
            claim_seats(cur, user["id"], match_id, seats)
            marks = " OR ".join(["(section = %s AND row_no = %s AND seat_no = %s)"] * len(seats))
            cur.execute(f"SELECT TIMESTAMPDIFF(SECOND, NOW(), MIN(held_until)) AS left_s FROM seat_reservations WHERE match_id = %s AND ({marks})", (match_id, *[v for s in seats for v in s]))
            left = int(cur.fetchone()["left_s"] or 0)
            conn.commit()
            self._send_json(200, {"ok": True, "secondsLeft": left})
        except SeatUnavailable:
            conn.rollback()
            self._send_json(409, {"ok": False, "error": "حد تاني حاجز أو اشترى الكرسي ده، اختار كرسي غيره"})
        except Exception as exc:
            if conn:
                conn.rollback()
            print(f"[HOLD TRACEBACK]\n{traceback.format_exc()}", flush=True)
            print(f"[SERVER ERROR]\n{traceback.format_exc()}", flush=True)
            self._send_json(500, {"ok": False, "error": SERVER_ERROR, "message": SERVER_ERROR})
        finally:
            if conn:
                conn.close()

    def _handle_create_order(self):
        try:
            data = self._read_json_body()
        except Exception:
            self._send_json(400, {"ok": False, "error": "Invalid JSON"})
            return
        match_id = (data.get("match_id") or data.get("matchId") or "").strip()
        seats = data.get("seats") or []
        if not seats and data.get("seat"):
            raw_seat = str(data.get("seat"))
            parts = [p.strip() for p in raw_seat.replace("·", ",").split(",")]
            sec = parts[0].replace("Section", "").strip() if len(parts) > 0 else "First"
            r_no = int("".join(ch for ch in (parts[1] if len(parts) > 1 else "1") if ch.isdigit()) or "1")
            s_no = int("".join(ch for ch in (parts[2] if len(parts) > 2 else "1") if ch.isdigit()) or "1")
            seats = [{"section": sec, "row_no": r_no, "seat_no": s_no, "holder_name": data.get("cardHolder")}]
        card_holder = (data.get("card_holder") or data.get("cardHolder") or "").strip() or None
        card_last4 = (data.get("card_last4") or data.get("cardLast4") or "").strip()[-4:] or None
        if not match_id or not isinstance(seats, list) or len(seats) == 0:
            self._send_json(400, {"ok": False, "error": "match_id and at least one seat are required"})
            return
        if len(seats) > 6:
            self._send_json(400, {"ok": False, "error": "You can book up to 6 seats in one order"})
            return
        _seen_seats = set()
        for _s in seats:
            _key = (str(_s.get("section") or "").upper(), str(_s.get("row_no") or 1), str(_s.get("seat_no") or 1))
            if _key in _seen_seats:
                self._send_json(400, {"ok": False, "error": "The same seat was selected twice"})
                return
            _seen_seats.add(_key)
        conn = None
        try:
            conn = get_db_connection()
            cur = conn.cursor(dictionary=True)
            user = get_auth_user(cur, self.headers.get("Authorization"))
            if not user:
                cur.close()
                self._send_json(401, {"ok": False, "error": "Please log in to book tickets"})
                return
            cur.execute("SELECT * FROM matches WHERE id = %s AND status = 'on_sale'", (match_id,))
            match = cur.fetchone()
            if not match:
                cur.close()
                self._send_json(404, {"ok": False, "error": "Match not found or not on sale"})
                return
            base_price = int(match["base_price"])
            total_amount = 0
            prepared_seats = []
            for s in seats:
                section = str(s.get("section") or "Third").strip()[:10]
                row_no = int(s.get("row_no") or 1)
                seat_no = int(s.get("seat_no") or 1)
                holder_name = str(s.get("holder_name") or user["name"]).strip()[:80] or user["name"]
                unit_price = int(round(base_price * section_price_multiplier(section)))
                total_amount += unit_price
                prepared_seats.append((section, row_no, seat_no, holder_name, unit_price))
            conn.commit()
            limit_error = over_ticket_limit(cur, user["id"], match_id, len(prepared_seats))
            if limit_error:
                conn.rollback()
                self._send_json(409, {"ok": False, "error": limit_error})
                return
            claim_seats(cur, user["id"], match_id, [p[:3] for p in prepared_seats])
            cur.execute("INSERT INTO orders (user_id, match_id, total_amount, status) VALUES (%s, %s, %s, 'paid')", (user["id"], match_id, total_amount))
            order_id = cur.lastrowid
            cur.execute(
                "INSERT INTO payments (order_id, amount, method, card_holder, card_last4, provider_ref, status) VALUES (%s, %s, 'card', %s, %s, %s, 'succeeded')",
                (order_id, total_amount, card_holder, card_last4, f"MOCK-{secrets.token_hex(6).upper()}"),
            )
            created_tickets = []
            for section, row_no, seat_no, holder_name, unit_price in prepared_seats:
                code = f"KT-{secrets.token_hex(3).upper()}"
                cur.execute(
                    "INSERT INTO tickets (code, order_id, match_id, user_id, section, row_no, seat_no, holder_name, price, status) VALUES (%s, %s, %s, %s, %s, %s, %s, %s, %s, 'Valid')",
                    (code, order_id, match_id, user["id"], section, row_no, seat_no, holder_name, unit_price),
                )
                cur.execute(
                    "INSERT INTO seat_reservations (match_id, section, row_no, seat_no, status, user_id) VALUES (%s, %s, %s, %s, 'taken', %s) ON DUPLICATE KEY UPDATE status = 'taken', user_id = VALUES(user_id), held_until = NULL",
                    (match_id, section, row_no, seat_no, user["id"]),
                )
                prefix = section_column_prefix(section)
                cur.execute(f"UPDATE matches SET sold = sold + 1, sold_{prefix} = sold_{prefix} + 1 WHERE id = %s", (match_id,))
                created_tickets.append({"code": code, "order_id": order_id, "match_id": match_id, "section": section, "row_no": row_no, "seat_no": seat_no, "holder_name": holder_name, "price": unit_price, "status": "Valid"})
            email_match = match
            try:
                cur.execute("SELECT home_team, away_team, venue, date_label FROM v_matches WHERE id = %s", (match_id,))
                email_match = cur.fetchone() or match
            except Exception:
                pass
            conn.commit()
            cur.close()
            email_sent = False
            if user.get("email"):
                email_sent, _ = send_ticket_qr_email(user["email"], user["name"], email_match, created_tickets)
            self._send_json(201, {"ok": True, "order_id": order_id, "total_amount": total_amount, "email_sent": email_sent, "tickets": created_tickets})
        except SeatUnavailable:
            conn.rollback()
            self._send_json(409, {"ok": False, "error": "One or more selected seats are already taken"})
        except MySQLError as exc:
            if conn:
                conn.rollback()
            tb = traceback.format_exc()
            print(f"[ORDER MYSQL TRACEBACK]\n{tb}", flush=True)
            if getattr(exc, "errno", None) == 1062:
                self._send_json(409, {"ok": False, "error": "One or more selected seats are already taken"})
            else:
                print(f"[SERVER ERROR]\n{traceback.format_exc()}", flush=True)
                self._send_json(500, {"ok": False, "error": SERVER_ERROR, "message": SERVER_ERROR})
        except Exception as exc:
            if conn:
                conn.rollback()
            tb = traceback.format_exc()
            print(f"[ORDER TRACEBACK]\n{tb}", flush=True)
            print(f"[SERVER ERROR]\n{traceback.format_exc()}", flush=True)
            self._send_json(500, {"ok": False, "error": SERVER_ERROR, "message": SERVER_ERROR})
        finally:
            if conn:
                conn.close()

    def _handle_get_tickets(self):
        conn = None
        try:
            conn = get_db_connection()
            cur = conn.cursor(dictionary=True)
            user = get_auth_user(cur, self.headers.get("Authorization"))
            if not user:
                cur.close()
                self._send_json(401, {"ok": False, "error": "Unauthorized"})
                return
            cur.execute(
                """
                SELECT t.code, t.order_id, t.match_id, t.section, t.row_no, t.seat_no,
                       t.holder_name, t.price, t.status, t.used_at, t.created_at,
                       v.home_team, v.away_team, v.venue, v.date_label, v.tournament
                FROM tickets t JOIN v_matches v ON v.id = t.match_id
                WHERE t.user_id = %s ORDER BY t.created_at DESC
                """,
                (user["id"],),
            )
            tickets = cur.fetchall()
            cur.close()
            self._send_json(200, {"ok": True, "tickets": tickets})
        except Exception as exc:
            tb = traceback.format_exc()
            print(f"[TICKETS TRACEBACK]\n{tb}", flush=True)
            print(f"[SERVER ERROR]\n{traceback.format_exc()}", flush=True)
            self._send_json(500, {"ok": False, "error": SERVER_ERROR, "message": SERVER_ERROR})
        finally:
            if conn:
                conn.close()

    def _handle_get_single_ticket(self, code: str):
        conn = None
        try:
            conn = get_db_connection()
            cur = conn.cursor(dictionary=True)
            cur.execute(
                """
                SELECT t.code, t.match_id, t.section, t.row_no, t.seat_no,
                       t.holder_name, t.price, t.status, t.used_at,
                       v.home_team, v.away_team, v.venue, v.date_label, v.tournament
                FROM tickets t JOIN v_matches v ON v.id = t.match_id WHERE t.code = %s
                """,
                (code,),
            )
            ticket = cur.fetchone()
            cur.close()
            if not ticket:
                self._send_json(404, {"ok": False, "error": "Ticket not found"})
                return
            self._send_json(200, {"ok": True, "ticket": ticket})
        except Exception as exc:
            tb = traceback.format_exc()
            print(f"[SINGLE TICKET TRACEBACK]\n{tb}", flush=True)
            print(f"[SERVER ERROR]\n{traceback.format_exc()}", flush=True)
            self._send_json(500, {"ok": False, "error": SERVER_ERROR, "message": SERVER_ERROR})
        finally:
            if conn:
                conn.close()

    def _handle_cancel_ticket(self):
        try:
            data = self._read_json_body()
        except Exception:
            self._send_json(400, {"ok": False, "error": "Invalid JSON"})
            return
        code = (data.get("code") or "").strip()
        if not code:
            self._send_json(400, {"ok": False, "error": "Ticket code is required"})
            return
        conn = None
        try:
            conn = get_db_connection()
            cur = conn.cursor(dictionary=True)
            user = get_auth_user(cur, self.headers.get("Authorization"))
            if not user:
                cur.close()
                self._send_json(401, {"ok": False, "error": "Unauthorized"})
                return
            cur.execute("SELECT * FROM tickets WHERE code = %s AND user_id = %s", (code, user["id"]))
            ticket = cur.fetchone()
            if not ticket:
                cur.close()
                self._send_json(404, {"ok": False, "error": "Ticket not found"})
                return
            if ticket["status"] != "Valid":
                cur.close()
                self._send_json(400, {"ok": False, "error": f"Cannot cancel ticket with status {ticket['status']}"})
                return
            cur.execute("UPDATE tickets SET status = 'Cancelled' WHERE code = %s", (code,))
            cur.execute("DELETE FROM seat_reservations WHERE match_id = %s AND section = %s AND row_no = %s AND seat_no = %s", (ticket["match_id"], ticket["section"], ticket["row_no"], ticket["seat_no"]))
            prefix = section_column_prefix(ticket["section"])
            cur.execute(f"UPDATE matches SET sold = GREATEST(0, sold - 1), sold_{prefix} = GREATEST(0, sold_{prefix} - 1) WHERE id = %s", (ticket["match_id"],))
            conn.commit()
            cur.close()
            self._send_json(200, {"ok": True, "code": code, "status": "Cancelled"})
        except Exception as exc:
            if conn:
                conn.rollback()
            tb = traceback.format_exc()
            print(f"[CANCEL TRACEBACK]\n{tb}", flush=True)
            print(f"[SERVER ERROR]\n{traceback.format_exc()}", flush=True)
            self._send_json(500, {"ok": False, "error": SERVER_ERROR, "message": SERVER_ERROR})
        finally:
            if conn:
                conn.close()

    def _handle_gate_scan(self, confirm: bool):
        try:
            data = self._read_json_body()
        except Exception:
            self._send_json(400, {"ok": False, "error": "Invalid JSON"})
            return
        code = (data.get("code") or data.get("ticket_code") or "").strip().upper()
        if not code:
            self._send_json(400, {"ok": False, "error": "Ticket code is required"})
            return
        conn = None
        try:
            conn = get_db_connection()
            cur = conn.cursor(dictionary=True)
            scanner = get_auth_user(cur, self.headers.get("Authorization"))
            scanner_id = scanner["id"] if scanner else None
            cur.execute("SELECT t.*, v.home_team, v.away_team, v.venue, v.date_label FROM tickets t JOIN v_matches v ON v.id = t.match_id WHERE t.code = %s", (code,))
            ticket = cur.fetchone()
            if not ticket:
                cur.execute("INSERT INTO scan_log (ticket_code, scanned_by, result) VALUES (%s, %s, 'invalid')", (code, scanner_id))
                conn.commit()
                cur.close()
                self._send_json(404, {"ok": False, "result": "invalid", "error": "Invalid ticket code"})
                return
            if ticket["status"] == "Used":
                cur.execute("INSERT INTO scan_log (ticket_code, scanned_by, result) VALUES (%s, %s, 'used')", (code, scanner_id))
                conn.commit()
                cur.close()
                self._send_json(200, {"ok": False, "result": "used", "error": "Ticket already used", "ticket": ticket})
                return
            if ticket["status"] == "Cancelled":
                cur.execute("INSERT INTO scan_log (ticket_code, scanned_by, result) VALUES (%s, %s, 'invalid')", (code, scanner_id))
                conn.commit()
                cur.close()
                self._send_json(200, {"ok": False, "result": "invalid", "error": "Ticket is cancelled", "ticket": ticket})
                return
            if confirm:
                cur.execute("UPDATE tickets SET status = 'Used', used_at = NOW(), used_by = %s WHERE code = %s", (scanner_id, code))
                cur.execute("INSERT INTO scan_log (ticket_code, scanned_by, result) VALUES (%s, %s, 'confirmed')", (code, scanner_id))
                conn.commit()
                ticket["status"] = "Used"
                cur.close()
                self._send_json(200, {"ok": True, "result": "confirmed", "ticket": ticket})
            else:
                cur.execute("INSERT INTO scan_log (ticket_code, scanned_by, result) VALUES (%s, %s, 'valid')", (code, scanner_id))
                conn.commit()
                cur.close()
                self._send_json(200, {"ok": True, "result": "valid", "ticket": ticket})
        except Exception as exc:
            if conn:
                conn.rollback()
            tb = traceback.format_exc()
            print(f"[GATE TRACEBACK]\n{tb}", flush=True)
            print(f"[SERVER ERROR]\n{traceback.format_exc()}", flush=True)
            self._send_json(500, {"ok": False, "error": SERVER_ERROR, "message": SERVER_ERROR})
        finally:
            if conn:
                conn.close()


def main():
    ensure_seed_admin()
    port = int(os.environ.get("PORT", "8080"))
    server = ThreadingHTTPServer(("0.0.0.0", port), KickTicketHandler)
    print(f"Kick Ticket server running on http://0.0.0.0:{port}", flush=True)
    try:
        server.serve_forever()
    except KeyboardInterrupt:
        pass
    finally:
        server.server_close()


if __name__ == "__main__":
    main()