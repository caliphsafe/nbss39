import {cp, mkdir, readFile, rm, writeFile} from 'node:fs/promises';
import {join} from 'node:path';
import {createHash} from 'node:crypto';
import {syncCatalog} from './shopify.js';

const dist = 'dist';
const site = process.env.NBSS_SITE_URL || 'https://nbss39.vercel.app';
const config = {
  domain: process.env.SHOPIFY_STORE_DOMAIN?.trim().toLowerCase(),
  token: process.env.SHOPIFY_STOREFRONT_ACCESS_TOKEN?.trim()
};
if ((config.domain || config.token || process.env.VERCEL_ENV === 'production') &&
    (!/^[a-z0-9-]+\.myshopify\.com$/.test(config.domain || '') ||
      !config.token || /^shp/i.test(config.token))) {
  throw new Error('Set the Shopify store hostname and public Storefront API access token.');
}
const preview = process.env.VERCEL_ENV === 'preview';
const catalog = config.token ? await syncCatalog(config) : preview ? JSON.parse(await readFile('preview-catalog.json','utf8')) : [];
if (config.token) console.log(`Synced ${catalog.length} NBSS products from Shopify.`);
// Read-only admin connection check. An Admin API failure must not take the
// public storefront offline; record only a safe diagnostic in the build log.
if (process.env.VERCEL_ENV === 'production' && process.env.SHOPIFY_CLIENT_ID && process.env.SHOPIFY_CLIENT_SECRET) {
  try {
    // Compare the configured client identifier to the installed app shown by the owner.
    // Only the match result is logged. No credential values are logged.
    const idHash=createHash('sha256').update(process.env.SHOPIFY_CLIENT_ID.trim()).digest('hex');
    console.log('NBSS Staff Admin client ID matches installed app: '+(idHash==='429e8184abc1cf73ee0ff658d8af071a1504af9e967ba92a5e53b9227f31c2ed'?'yes':'NO'));
    const clientSecret=process.env.SHOPIFY_CLIENT_SECRET.trim();
    if(clientSecret===process.env.SHOPIFY_STOREFRONT_ACCESS_TOKEN?.trim()||clientSecret===process.env.SHOPIFY_CLIENT_ID.trim()||clientSecret===process.env.ADMIN_PASSWORD||clientSecret===process.env.ADMIN_SESSION_SECRET||/^[*•●.]{5,}$/.test(clientSecret))console.warn('NBSS Admin client secret is a repeated or masked value, not an independent app credential.');
    const {gql}=await import('./server/shopify-admin.js');
    await gql('{ shop { myshopifyDomain } }');
    console.log('NBSS Shopify Admin connection verified.');
    await gql('{active:productsCount(query:"status:active"){count precision} drafts:productsCount(query:"status:draft"){count precision} archived:productsCount(query:"status:archived"){count precision}}');
    console.log('NBSS staff overview query verified.');
  } catch (error) {
    console.warn('NBSS Shopify Admin connection unavailable: '+error.message);
  }
}

await rm(dist, {recursive: true, force: true});
await cp('public', dist, {recursive: true});
for (const file of ['tops.jpg', 'bottoms.jpg', 'headwear.jpg', 'outerwear.jpg', 'youth.jpg']) {
  await cp(file, join(dist, 'images', file));
}
for (const file of ['src.js', 'style.css', 'pages.js', 'commerce.js', 'shopify.js', 'photo-labels.js']) await cp(file, join(dist, file));
await writeFile(join(dist, 'catalog.js'), `export default ${JSON.stringify(catalog)};\n`);

await writeFile(join(dist, 'shopify-config.js'), `export default ${JSON.stringify(config.token && !preview ? config : null)};\n`);
const {shell, home, shop, searchPage, about, contact, supplies, product, gearBackdrop, homeSlides} = await import('./dist/pages.js');
const template = await readFile('index.html', 'utf8');
const encode = value => String(value).replace(/[&<>"']/g, char =>
  ({'&':'&amp;', '<':'&lt;', '>':'&gt;', '"':'&quot;', "'":'&#39;'})[char]);
const organization = {
  '@context': 'https://schema.org',
  '@type': 'Organization',
  '@id': site + '/#nbss',
  name: 'New Bedford Ship Supply',
  url: site,
  sameAs: ['https://nbshipsupply.com/'],
  logo: site + '/images/nbss-logo.png',
  foundingDate: '1939',
  email: 'help@nbshipsupply.com',
  telephone: '+1-508-994-2961',
  address: {
    '@type': 'PostalAddress',
    streetAddress: '108 Front Street',
    addressLocality: 'New Bedford',
    addressRegion: 'MA',
    postalCode: '02740',
    addressCountry: 'US'
  }
};
const policies = JSON.parse(await readFile('policies.json', 'utf8'));
const pages = [
  ...policies.map(({path, title, body}) => ({
    path,
    title: title + ' | New Bedford Ship Supply',
    description: title + ' for New Bedford Ship Supply.',
    content: `<article class="section story-article"><h1>${encode(title)}</h1><div class="policy-content">${body}</div></article>`
  })),
  {path:'/', title:'NBSS | Made of the Ocean', description:'New Bedford Ship Supply. Maritime heritage apparel, hats and workwear from New Bedford, Massachusetts, since 1939.', content:home(), image:homeSlides[0].src, schema:organization},
  {path:'/shop', title:'Gear | New Bedford Ship Supply', description:'Shop New Bedford Ship Supply T-shirts, long sleeves, hoodies, sweatshirts, pants, hats, beanies and youth apparel.', content:shop(), image:gearBackdrop, homeSlides},
  {path:'/search', title:'Search | New Bedford Ship Supply', description:'Find New Bedford Ship Supply apparel and accessories.', content:searchPage(), image:gearBackdrop},
  {path:'/about', title:'Our History | New Bedford Ship Supply', description:'The story of the Front Street chandlery and three generations of serving the commercial fishing fleet in New Bedford, Massachusetts.', content:about(), image:'/images/2021_03_nbss_1001.jpg', schema:organization},
  {path:'/supplies', title:'Supplies & Chandlery | New Bedford Ship Supply', description:'Call or visit the New Bedford Ship Supply chandlery for commercial marine equipment and supplies by Pier 3.', content:supplies(), image:'/images/history-hero.jpg'},
  {path:'/contact', title:'Visit & Contact | New Bedford Ship Supply', description:'Visit New Bedford Ship Supply at 108 Front Street in New Bedford, MA, or call (508) 994-2961.', content:contact(), image:'/images/2021_03_nbss_1634.jpg', schema:organization},
  ...catalog.map(p => ({
    path: '/products/' + p.handle,
    title: p.name + ' | New Bedford Ship Supply',
    description: p.description[0],
    content: product(p),
    image: p.image,
    schema: {
      '@context': 'https://schema.org',
      '@type': 'Product',
      name: p.name,
      description: p.description.join(' '),
      image: new URL(p.image, site).href,
      brand: {'@type':'Brand', name:'New Bedford Ship Supply'},
      offers: p.variants.map(v => ({
        '@type':'Offer',
        url: p.url + '?variant=' + v.id,
        price: v.price,
        priceCurrency:'USD',
        availability: 'https://schema.org/' + (v.available ? 'InStock' : 'OutOfStock')
      }))
    }
  }))
];

for (const page of pages) {
  const url = site + page.path;
  const metadata = [
    `<title>${encode(page.title)}</title>`,
    `<meta name="description" content="${encode(page.description)}">`,
    `<link rel="canonical" href="${url}">`,
    `<meta property="og:title" content="${encode(page.title)}">`,
    `<meta property="og:description" content="${encode(page.description)}">`,
    `<meta property="og:url" content="${url}">`,
    `<meta property="og:image" content="${encode(new URL(page.image || '/images/2021_03_nbss_2260.jpg', site).href)}">`
  ];
  if(preview)metadata.push('<meta name="robots" content="noindex,nofollow">');
  if (page.schema) metadata.push(`<script type="application/ld+json">${JSON.stringify(page.schema).replace(/</g, '\\u003c')}</script>`);
  const output = join(dist, page.path === '/' ? 'index.html' : page.path.slice(1) + '.html');
  await mkdir(join(output, '..'), {recursive:true});
  await writeFile(output, template.replace('<!-- metadata -->', () => metadata.join('\n'))
    .replace('<!-- page -->', () => shell(page.path, page.content)));
}

await writeFile(join(dist, 'sitemap.xml'), '<?xml version="1.0" encoding="UTF-8"?>\n' +
  '<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n' +
  pages.map(page => `  <url><loc>${site + page.path}</loc></url>`).join('\n') + '\n</urlset>\n');
await writeFile(join(dist, 'robots.txt'), preview ? 'User-agent: *\nDisallow: /\n' : `User-agent: *\nAllow: /\nDisallow: /admin\nDisallow: /api/admin\nSitemap: ${site}/sitemap.xml\n`);
console.log(`Built ${pages.length} pages in dist/`);

