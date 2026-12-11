-- 博客访问记录（Cloudflare D1 / SQLite）
-- 初始化：npx wrangler d1 execute tangjie-analytics --remote --file=scripts/analytics-schema.sql

CREATE TABLE IF NOT EXISTS visits (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    created_at INTEGER NOT NULL,
    day TEXT NOT NULL,
    page TEXT NOT NULL,
    url TEXT NOT NULL DEFAULT '',
    referrer TEXT NOT NULL DEFAULT '',
    ip TEXT NOT NULL DEFAULT '',
    country TEXT NOT NULL DEFAULT '',
    region TEXT NOT NULL DEFAULT '',
    city TEXT NOT NULL DEFAULT '',
    ua TEXT NOT NULL DEFAULT '',
    visitor TEXT NOT NULL DEFAULT '',
    is_bot INTEGER NOT NULL DEFAULT 0
);

CREATE INDEX IF NOT EXISTS visits_day_idx ON visits (day);
CREATE INDEX IF NOT EXISTS visits_page_idx ON visits (page);
CREATE INDEX IF NOT EXISTS visits_visitor_idx ON visits (visitor, day);
