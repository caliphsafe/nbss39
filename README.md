# NBSS / Made of the Ocean

Run `npm run dev` for the local storefront or `npm run build` for the production output in `dist/`. The site builds static pages for Home, Shop, About, Contact, and each product. Vercel serves their extensionless URLs. The default canonical host is `https://nbss39.vercel.app`. Override it with `NBSS_SITE_URL` when building for a different production domain.

`public/catalog.json` is the storefront catalog snapshot. Update each product record and its local Shopify image together. Shopify handles current inventory, final pricing and purchasing through the variant-specific links. Bag opens the existing Shopify cart. The contact form opens the visitor's email application.

See [SOURCE-NOTES.md](SOURCE-NOTES.md) for the official source URLs and [IMAGE-MAP.md](IMAGE-MAP.md) for photography assignments.

Include each product’s Shopify `publishedAt` value in the catalog snapshot. The New Products section appears when a listed item was published in the last 30 days. Featured handles are selected in `pages.js`.

## Harbor tide

The sitewide background waterline reads NOAA CO-OPS New Bedford Harbor station 8447636 directly. Gauge observations refresh every six minutes while the page is visible. The background glides toward each new observation over that interval and resumes the same motion when moving between pages in the same tab. Readings older than 24 minutes are replaced by an explicitly labeled estimate interpolated between NOAA's predicted highs and lows. Without current data or valid predictions, the effect stays hidden. The crest height is a visual scale, not a representation of flood depth. Level values are shown in feet relative to MLLW, and times use America/New_York.
