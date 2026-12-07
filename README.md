# NBSS / Made of the Atlantic
Fresh dependency-free storefront. Run `npm run dev` or `npm run build` with Node 18+. Vercel framework preset Other, output dist (configured in vercel.json). No environment variables required. Upload entire project contents to a fresh repository or replace old site deliberately; do not overwrite existing production before previewing.

## Photography
Copy the ten named JPG files into `public/images/` exactly as named in IMAGE-MAP.md. Logo is included. Missing images show a branded placeholder and never collapse the layout. Image content was not supplied, so placements are proposed, not verified. Change photo indices in src.js after reviewing real photographs. Campaign photographs are not assigned to specific SKUs without verification.

## Commerce
This is a front-end catalog with live Shopify handoff, not a replacement Shopify backend. All 17 products link directly to verified Shopify product pages, and Bag opens the existing cart. Product photography uses the original storefront CDN URLs; image downloads and rendering could not be verified in the build environment. Prices and names are a snapshot of the public storefront. `public/catalog.json` accepts an array of overrides such as `[{"id":0,"image":"/images/product-01.jpg","url":"https://nbshipsupply.com/products/actual-handle"}]`; IDs follow the order in src.js starting at zero. Review image rendering and prices before release. Prices were taken from the current homepage (December 7, 2026); the mock-neck sweatshirt is listed from $104 there, despite a cached collection listing from $70. Availability and variants are handled on the original product pages. No fake cart, checkout, inventory or email-submission success. Contact form opens the visitor's email client.

## Release checks
Review photography crops, product photos and URLs, all mobile and desktop pages, existing Shopify checkout, legal policies and proposed campaign copy. The hash routes work on static hosting but are not individual indexable SEO pages; migrate to server-rendered routes or Shopify theme for full production SEO/AEO. Homepage metadata is included. No dependency lockfile supplied.
