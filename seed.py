"""Initial data, taken from the original front-end (script.js / seats.html)."""
import os

MATCHES = [
    # id, home, away, tournament, date_label, venue, price, capacity, sold
    ('ahly-zamalek',    'Al Ahly',  'Zamalek',          'Egyptian Premier League',    'Sat, 20/8 · 8:00 PM',  'Cairo International Stadium', 350, 2000, 1240),
    ('ismaily-mahalla', 'Ismaily',  'Ghazl El Mahalla', 'Egyptian Premier League',    'Sun, 14/8 · 5:00 PM',  'Ghazl El Mahalla Stadium',    180, 1500, 860),
    ('pyramids-zamalek','Pyramids', 'Zamalek',          'Egyptian Premier League',    'Mon, 25/10 · 9:00 PM', 'Borg El Arab Stadium',        250, 1800, 1105),
    ('masry-zamalek',   'Al Masry', 'Zamalek',          'Egyptian Premier League',    'Sat, 5/1 · 7:00 PM',   'Al Masry Club Stadium',       200, 1600, 720),
    ('ahly-pyramids',   'Al Ahly',  'Pyramids',         'Egyptian Premier League',    'Wed, 13/3 · 10:00 PM', 'Suez Canal Stadium',          300, 1700, 980),
    ('egypt-senegal',   'Egypt',    'Senegal',          'CAF Africa Cup of Nations',  'Sat, 28/1 · 7:30 PM',  'Cairo International Stadium', 500, 3000, 2350),
]

# Section B seat states shown on the seat map of Al Ahly vs Zamalek: (row, seat)
AHLY_TAKEN = [(2,1),(2,5),(2,6),(4,1),(4,5),(4,12),(5,4),(5,7),(5,11),(7,1),(7,2)]
AHLY_BLOCKED = [(1,4),(3,2),(3,9),(3,10),(4,3),(5,5),(6,11),(7,3),(7,5),(7,8)]

DEMO_TICKETS = [  # code, match, section, row, seat, price
    ('KT-AHLY-001', 'ahly-zamalek', 'A', 3, 6, 350),
    ('KT-EGY-002',  'egypt-senegal', 'B', 1, 6, 500),
]


def _ref(db, table, name):
    db.execute(f'INSERT OR IGNORE INTO {table}(name) VALUES (?)', (name,))
    return db.scalar(f'SELECT id FROM {table} WHERE name = ?', (name,))


def seed(db, hash_pw):
    for i, (mid, home, away, tour, date, venue, price, cap, sold) in enumerate(MATCHES, 1):
        db.execute(
            'INSERT INTO matches(id,home_team_id,away_team_id,tournament_id,venue_id,date_label,'
            'base_price,capacity,sold,sort_order) VALUES (?,?,?,?,?,?,?,?,?,?)',
            (mid, _ref(db, 'teams', home), _ref(db, 'teams', away), _ref(db, 'tournaments', tour),
             _ref(db, 'venues', venue), date, price, cap, sold, i))

    for r, s in AHLY_TAKEN:
        db.execute("INSERT INTO seat_reservations(match_id,section,row_no,seat_no,status) VALUES ('ahly-zamalek','B',?,?,'taken')", (r, s))
    for r, s in AHLY_BLOCKED:  # held with no expiry = blocked by the club/admin
        db.execute("INSERT INTO seat_reservations(match_id,section,row_no,seat_no,status) VALUES ('ahly-zamalek','B',?,?,'held')", (r, s))

    # Staff accounts. Change these passwords (env vars) before going public.
    admin_pw = os.environ.get('ADMIN_PASSWORD', 'Admin123')
    staff_pw = os.environ.get('STAFF_PASSWORD', 'Gate1234')
    db.execute("INSERT INTO users(name,email,password_hash,role) VALUES ('Admin','admin@kickticket.local',?,'admin')", (hash_pw(admin_pw),))
    db.execute("INSERT INTO users(name,email,password_hash,role) VALUES ('Gate Staff','gate@kickticket.local',?,'staff')", (hash_pw(staff_pw),))

    if os.environ.get('SEED_DEMO', '1') != '0':
        demo = db.execute("INSERT INTO users(name,email,password_hash) VALUES ('Demo Fan','demo@kickticket.local',?)", (hash_pw('Demo1234'),)).lastrowid
        for code, mid, sec, row, seat, price in DEMO_TICKETS:
            oid = db.execute("INSERT INTO orders(user_id,match_id,total_amount) VALUES (?,?,?)", (demo, mid, price)).lastrowid
            db.execute("INSERT INTO payments(order_id,amount,card_holder,card_last4,provider_ref) VALUES (?,?, 'Demo Fan','4242','DEMO')", (oid, price))
            db.execute("INSERT INTO tickets(code,order_id,match_id,user_id,section,row_no,seat_no,holder_name,price) VALUES (?,?,?,?,?,?,?,'Demo Fan',?)",
                       (code, oid, mid, demo, sec, row, seat, price))
            db.execute("INSERT OR IGNORE INTO seat_reservations(match_id,section,row_no,seat_no,status,user_id) VALUES (?,?,?,?,'taken',?)",
                       (mid, sec, row, seat, demo))
