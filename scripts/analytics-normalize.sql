-- 统计路径归一化：把历史 visits.page 统一成「无 /blog 前缀、无 .html 后缀」的形式。
-- 执行（远程库）：
--   pnpm exec wrangler d1 execute tangjie-analytics --remote --file scripts/analytics-normalize.sql
-- 建议先执行 SELECT 预览：
--   pnpm exec wrangler d1 execute tangjie-analytics --remote --command \
--     "SELECT page, COUNT(*) FROM visits WHERE page LIKE '/blog/%' OR page LIKE '%.html' GROUP BY page ORDER BY 2 DESC"

-- 1. 去掉 GitHub Pages 的 /blog 前缀
UPDATE visits SET page = substr(page, 6) WHERE page LIKE '/blog/%';
UPDATE visits SET page = '/' WHERE page = '/blog';

-- 2. index.html 收敛为目录形式
UPDATE visits SET page = replace(page, 'index.html', '') WHERE page LIKE '%/index.html';
UPDATE visits SET page = '/' WHERE page = 'index.html';

-- 3. 去掉剩余 .html 后缀（/go/ 外链点击不走这条规则）
UPDATE visits SET page = substr(page, 1, length(page) - 5) WHERE page LIKE '%.html';
