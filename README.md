# Kick Ticket — الداتابيز والسيرفر

## التشغيل (MySQL)
1. شغّل MySQL (من XAMPP مثلاً: Start عند MySQL). محتاج MySQL 8.0.16+ أو MariaDB 10.5+.
2. سطّب الـ driver مرة واحدة: `pip install pymysql cryptography`
3. شغّل السيرفر وافتح http://localhost:8000

```bash
python server.py            # بيعمل الداتابيز kick_ticket والجداول والبيانات الأولية أول مرة
python server.py --reset    # يمسح الداتابيز ويعملها من جديد
```

الإعدادات الافتراضية بتناسب XAMPP (المستخدم `root` من غير باسورد). لو عندك غير كده:
```bash
# Linux / Mac
MYSQL_USER=root MYSQL_PASSWORD=1234 python server.py
# Windows PowerShell
$env:MYSQL_PASSWORD="1234"; python server.py
```
المتغيرات المتاحة: `MYSQL_HOST` `MYSQL_PORT` `MYSQL_USER` `MYSQL_PASSWORD` `MYSQL_DATABASE`.

تقدر كمان تعمل الجداول بنفسك من phpMyAdmin: Import لملف `database/schema.mysql.sql`. السيرفر هيضيف البيانات الأولية (المباريات والحسابات) أول ما يشتغل.

للتجربة السريعة من غير MySQL: `DB_ENGINE=sqlite python server.py` (بيستخدم `database/schema.sql`).

لو فتحت الملفات مباشرة (`file://`) أو من غير السيرفر، الموقع بيشتغل في وضع تجريبي على `localStorage`.

## حسابات تجريبية
| الدور | الإيميل | الباسورد |
|---|---|---|
| أدمن (صفحة admin) | admin@kickticket.local | `Admin123` |
| موظف بوابة (صفحة gate) | gate@kickticket.local | `Gate1234` |
| مشجّع | demo@kickticket.local | `Demo1234` |

غيّر الباسوردات قبل أي نشر: `ADMIN_PASSWORD=... STAFF_PASSWORD=... SEED_DEMO=0 python server.py --reset`

## الجداول
```mermaid
erDiagram
  users ||--o{ sessions : has
  users ||--o{ orders : places
  teams ||--o{ matches : "home / away"
  tournaments ||--o{ matches : has
  venues ||--o{ matches : hosts
  matches ||--o{ seat_reservations : locks
  matches ||--o{ orders : for
  orders ||--|| payments : paid_by
  orders ||--o{ tickets : creates
  tickets ||--o{ scan_log : scanned
```

- **seat_reservations**: بتخزّن بس المقاعد غير المتاحة (`held` مؤقت 10 دقايق، أو `taken` اتباع). قيد `UNIQUE(match_id, section, row, seat)` بيمنع بيع نفس المقعد مرتين حتى لو اتنين دفعوا في نفس اللحظة.
- **payments**: بتخزّن آخر 4 أرقام من الكارت بس. رقم الكارت الكامل والـ CVV مبيتبعتوش للسيرفر ولا بيتخزنوا.
- **tickets**: `status` = `Valid` / `Used`. تأكيد الدخول في البوابة بيتم بأمر واحد ذرّي، فالتذكرة مينفعش تتأكد مرتين.
- **scan_log**: سجل لكل مسح في البوابة، حتى الأكواد الغلط.

## الـ API
`POST /api/auth/register|login` · `GET /api/matches` · `POST|DELETE /api/matches/:id/hold` · `POST /api/orders` · `GET /api/tickets/mine` · `POST /api/gate/validate|confirm` (موظف) · `POST|PUT /api/admin/matches` (أدمن)
