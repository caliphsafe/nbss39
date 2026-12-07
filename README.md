# NBSS / Made of the Ocean

Run `npm run dev` for the local storefront or `npm run build` for the production output in `dist/`. The site builds static pages for Home, Shop, About, Contact, and each product. Vercel serves their extensionless URLs. The default canonical host is `https://nbss39.vercel.app`. Override it with `NBSS_SITE_URL` when building for a different production domain.

`public/catalog.json` is the storefront catalog snapshot. Update each product record and its local Shopify image together. Shopify handles current inventory, final pricing and purchasing through the variant-specific links. Bag opens the existing Shopify cart. The contact form opens the visitor's email application.

See [SOURCE-NOTES.md](SOURCE-NOTES.md) for the official source URLs and [IMAGE-MAP.md](IMAGE-MAP.md) for photography assignments.

Include each product’s Shopify `publishedAt` value in the catalog snapshot. The New Products section appears when a listed item was published in the last 30 days. Featured handles are selected in `pages.js`.
