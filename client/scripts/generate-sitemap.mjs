// Generates public/sitemap.xml for public pages only.
// Usage: SITE_URL=https://workforce.example node scripts/generate-sitemap.mjs
import { writeFileSync } from 'fs';

const site = (process.env.SITE_URL || '').replace(/\/$/, '');
if (!site) {
  console.error('SITE_URL is required, e.g. SITE_URL=https://www.yourdomain.com');
  process.exit(1);
}
const paths = ['/', '/jobs', '/find-workers', '/about', '/how-it-works', '/for-workers', '/for-employers', '/business',
  '/ai-technology', '/universal-access', '/contact', '/help', '/faq', '/careers', '/blog', '/terms', '/privacy',
  '/cookies', '/accessibility', '/register', '/login', '/ivr'];
const today = new Date().toISOString().slice(0, 10);
const xml = `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">
${paths.map((p) => `  <url><loc>${site}${p}</loc><lastmod>${today}</lastmod></url>`).join('\n')}
</urlset>
`;
writeFileSync(new URL('../public/sitemap.xml', import.meta.url), xml);
console.log(`sitemap.xml written for ${site} (${paths.length} URLs)`);
