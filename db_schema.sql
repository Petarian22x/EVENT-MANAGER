--db_schema.sql

PRAGMA foreign_keys=ON;

BEGIN TRANSACTION;

--one row holding the site name and description
CREATE TABLE IF NOT EXISTS site_settings (
    setting_id INTEGER PRIMARY KEY AUTOINCREMENT,
    site_name TEXT NOT NULL,
    site_description TEXT NOT NULL
);

--every event the organiser creates, draft or published
CREATE TABLE IF NOT EXISTS events (
    event_id INTEGER PRIMARY KEY AUTOINCREMENT,
    title TEXT NOT NULL,
    description TEXT NOT NULL,
    event_date TEXT,
    status TEXT NOT NULL DEFAULT 'draft',
    created_at TEXT NOT NULL DEFAULT (datetime('now')),
    published_at TEXT,
    last_modified TEXT,
    full_price_tickets INTEGER NOT NULL DEFAULT 0,
    full_price REAL NOT NULL DEFAULT 0,
    concession_tickets INTEGER NOT NULL DEFAULT 0,
    concession_price REAL NOT NULL DEFAULT 0
);

--one row per booking, tied to its event
CREATE TABLE IF NOT EXISTS bookings (
    booking_id INTEGER PRIMARY KEY AUTOINCREMENT,
    booking_reference TEXT NOT NULL UNIQUE,
    event_id INTEGER NOT NULL,
    attendee_name TEXT NOT NULL,
    full_tickets INTEGER NOT NULL DEFAULT 0,
    concession_tickets INTEGER NOT NULL DEFAULT 0,
    booked_at TEXT NOT NULL DEFAULT (datetime('now')),
    FOREIGN KEY (event_id) REFERENCES events(event_id) ON DELETE CASCADE
);

--organiser login accounts
CREATE TABLE IF NOT EXISTS users (
    user_id INTEGER PRIMARY KEY AUTOINCREMENT,
    username TEXT NOT NULL UNIQUE,
    password_hash TEXT NOT NULL
);

--starting data so the site isn't empty on first run
INSERT INTO site_settings (site_name, site_description) VALUES
    ('Stretch Yoga', 'Yoga classes for all ages and abilities');

INSERT INTO users (username, password_hash) VALUES
    ('organiser', 'ef92b778bafe771e89245b89ecbc08a44a4e166c06659911881f383d4473e94f');

COMMIT;
