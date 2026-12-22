# NBSS / Made of the Ocean

Run `npm run dev` for the local storefront or `npm run build` for the production output in `dist/`. The site builds static pages for Home, Shop, About, Contact, and each product. Vercel serves their extensionless URLs. The default canonical host is `https://nbss39.vercel.app`. Override it with `NBSS_SITE_URL` when building for a different production domain.

`public/catalog.json` is the storefront catalog snapshot. Update each product record and its local Shopify image together. Shopify handles current inventory, final pricing and purchasing through the variant-specific links. Bag opens the existing Shopify cart. The contact form opens the visitor's email application.

See [SOURCE-NOTES.md](SOURCE-NOTES.md) for the official source URLs and [IMAGE-MAP.md](IMAGE-MAP.md) for photography assignments.

Include each product’s Shopify `publishedAt` value in the catalog snapshot. The New Products section appears when a listed item was published in the last 30 days. Featured handles are selected in `pages.js`.


## NBSS staff management

Open `/admin`. This private staff interface uses the Shopify Admin GraphQL API, not the public Storefront API. The existing Headless integration and checkout are unchanged. Configure a custom app **inside the Shopify organization that owns the NBSS store**, release its version and install it on NBSS. For the Admin app request these scopes:

`read_products,write_products,read_inventory,write_inventory,read_locations,read_publications,write_publications,read_files,write_files,read_orders,read_discounts,write_discounts`

In Vercel's nbss39 project, set these server-only Production variables:

- `SHOPIFY_CLIENT_ID` and `SHOPIFY_CLIENT_SECRET`: Dev Dashboard app credentials. Tokens are obtained server-side using Shopify's client credentials grant.
- `ADMIN_USERNAME`: defaults to nbss.
- `ADMIN_PASSWORD`: unique staff password, at least 8 characters (16 or more recommended).
- `ADMIN_SESSION_SECRET`: separate random value of at least 32 characters.
- `NBSS_DEPLOY_HOOK_URL`: create a Vercel Deploy Hook for main under Settings → Git and enter its URL as a secret.
- `SHOPIFY_HEADLESS_PUBLICATION_ID`: optional explicit Publication GID. Otherwise choose the correct Headless channel in Settings if it cannot be detected uniquely.

Keep `SHOPIFY_STORE_DOMAIN` and `SHOPIFY_STOREFRONT_ACCESS_TOKEN` unchanged. Redeploy after updating variables. Use Vercel application firewall login rate limiting as a further layer of protection; the function includes a best-effort per-instance limit, not a distributed limit.

New and bulk products are created as drafts. Review sizes/colors, photos and quantity by location, then publish to Headless. Existing products retain variants, files, collections and original product types when editing details; explicit NBSS category tags govern website categories. Inventory changes use compare-and-swap quantities to avoid clobbering concurrent updates. The site excludes Youth from the shop and retains its original design. Orders and non-basic discount management, customer data, payments, fulfillment, option restructuring and inventory location activation remain in Shopify Admin.

Select **Update website** after completing changes. Vercel queues a production rebuild from Shopify; publication to the public website occurs when the build succeeds. Wait for photo processing before triggering the rebuild. Inventory is Shopify's source of truth, but the rendered catalog snapshot changes on deployment. No private credentials are included in static assets.

Tests: `node --test tests/admin.test.mjs` (mocked Shopify requests; no production catalog mutations).
