import catalog from './catalog.js';

export const base = 'https://nbshipsupply.com';
const cats = ['All', 'Tops', 'Outerwear', 'Bottoms', 'Headwear', 'Youth', 'Shop Goods'];
const sections = [
  ['best-sellers', 'Best Sellers', () => true],
  ['hats', 'Hats', p => p.cat === 4],
  ['thermals-and-layers', 'Thermals and Layers', p => p.cat !== 5 && /\b(thermals?|henley|long sleeve|base layer|quarter.zip|1\/4 zip|mock.neck|fleece)\b/i.test(p.merchandising)],
  ['vintage-tees', 'Vintage Tees', p => p.cat === 1 && /\b(vintage|heritage|retro)\b/i.test(p.merchandising)],
  ['hoodies', 'Hoodies', p => p.cat !== 5 && /\b(hoodies?|hooded)\b/i.test(p.merchandising)],
  ['shop-goods', 'Shop Goods', p => p.cat === 6]
];
const sectionLink = slug => `/shop?collection=${slug}#gear`;
const categoryOrder = [0, 1, 3, 2, 4, 5, 6];
const featuredHandles = new Set([
  'nbss-classic-crewneck-t-shirt', 'nbss-shackle-jogger-sweatpants',
  'nbss-x-carhartt-rain-defender-hoodie', 'nbss-shackle-trucker-hat-in-navy'
]);
export const esc = value => String(value).replace(/[&<>"']/g, char =>
  ({'&':'&amp;', '<':'&lt;', '>':'&gt;', '"':'&quot;', "'":'&#39;'})[char]);
const imagePath = id => `/images/2021_03_nbss_${id}.jpg`;
const photo = (src, alt, className = '', eager = false) =>
  `<div class="photo ${className}"><img src="${src}" alt="${esc(alt)}" loading="${eager ? 'eager' : 'lazy'}"${eager ? ' fetchpriority="high"' : ''}></div>`;
const link = category => category ? `/shop?category=${category}` : '/shop';
export const productPath = product => `/products/${product.handle}`;
export const currency = new Intl.NumberFormat('en-US', {style:'currency', currency:'USD'});
const price = p => `${p.from ? 'From ' : ''}${currency.format(p.price)}`;
const logo = '<img class="logo" src="/images/nbss-logo.png" width="1200" height="280" alt="New Bedford Ship Supply">';
const arrow = '<svg viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="1.35"><path d="M3 12h17m-6-6 6 6-6 6"/></svg>';
const bag = '<svg viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="1.35"><path d="M4 8h16l1 13H3L4 8zm5 0V6a3 3 0 0 1 6 0v2"/></svg>';
const accountIcon = '<svg viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="1.35"><circle cx="12" cy="8" r="3.5"/><path d="M5 20v-2a7 7 0 0 1 14 0v2"/></svg>';
const menuIcon = '<svg viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="1.35"><path d="M3 6h18M3 12h18M3 18h18"/></svg>';

export const homeSlides = [
  [1926, 'Fishing boats moored in New Bedford'],
  [2259, 'New Bedford Harbor seen from above'],
  [2044, 'A fishing vessel on New Bedford’s working waterfront']
].map(([id, alt]) => ({src:typeof id === 'number' ? imagePath(id) : '/images/' + id, alt}));

const searchIcon = '<svg viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="1.35"><circle cx="10.5" cy="10.5" r="5.7"/><path d="m15 15 5 5"/></svg>';
const closeIcon = '<svg viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="1.35"><path d="m5 5 14 14M19 5 5 19"/></svg>';
const close = `<button type="button" class="icon-button" data-close aria-label="Close">${closeIcon}</button>`;
const drawer = (id, title, body, side = 'right') => `<dialog class="drawer drawer-${side}" id="${id}" aria-labelledby="${id}-title"><div class="drawer-bar"><h2 id="${id}-title">${title}</h2>${close}</div>${body}</dialog>`;

export function shell(path, content) {
  return `<div class="masthead${path === '/' ? ' masthead-overlay' : ''}">
  <header class="site-header">
    <div class="header-menu">
      <button class="icon-button" type="button" data-open="menu-panel" aria-label="Open menu">${menuIcon}</button>
    </div>
    <a class="brand" href="/" aria-label="New Bedford Ship Supply home">${logo}</a>
    <div class="header-tools">
      <a class="icon-button" href="/search" aria-label="Search">${searchIcon}</a>
      <a class="icon-button account-trigger" href="${base}/account" aria-label="Account">${accountIcon}</a>
      <a class="icon-button bag-trigger" href="${base}/cart" data-open="bag-panel" aria-label="Shopping bag">${bag}<span data-bag-count>0</span></a>
    </div>
  </header>
  <div class="masthead-local">New Bedford <span data-local-date></span><time data-local-time></time></div></div>
  <dialog class="drawer drawer-left" id="menu-panel" aria-labelledby="menu-panel-title">
    <div class="drawer-bar">
      <h2 class="visually-hidden" id="menu-panel-title">Browse NBSS</h2>
      ${close}
    </div>
    <div class="drawer-inner">
      <nav class="menu-links" aria-label="Main navigation">
        ${sections.map(([slug, label]) => `<a href="${sectionLink(slug)}">${label}</a>`).join('')}
        <a href="/about">Our Story Since 1939</a>
        <a href="/crew-and-wholesale">Crew and Wholesale</a>
      </nav>
    </div>
  </dialog>
  ${drawer('bag-panel','Shopping bag',`<div class="drawer-inner" id="bag-content"></div>`)}
  ${drawer('quick-panel','Choose your options',`<div class="drawer-inner" id="quick-content"></div>`)}
  <main id="main" tabindex="-1">${content}</main>
  <footer class="site-footer">
    <div class="footer-main">
      <div><a href="/" aria-label="NBSS home">${logo}</a><p>New Bedford, Massachusetts<br>On Front Street since 1939.</p></div>
      <div><h2>Explore</h2><a href="/shop">Shop all gear</a><a href="/about">Our Story Since 1939</a><a href="/crew-and-wholesale">Crew and Wholesale</a><a href="/contact">Visit or contact us</a></div>
      <div><h2>Customer care</h2><a href="${base}/policies/refund-policy">Returns</a><a href="${base}/policies/privacy-policy">Privacy</a><a href="${base}/policies/terms-of-service">Terms</a><a href="${base}/policies/contact-information">Contact information</a></div>
      <div><h2>Find us</h2><p>108 Front Street<br>New Bedford, MA 02740</p><a href="mailto:help@nbshipsupply.com">help@nbshipsupply.com</a><a href="tel:+15089942961">(508) 994-2961</a></div>
    </div>
    <div class="footer-bottom"><span>© ${new Date().getFullYear()} New Bedford Ship Supply</span><span>41°38′ N / 70°55′ W</span></div>
  </footer>`;
}

const mediaSrc = url => url ? url + (url.includes('?') ? '&' : '?') + 'width=1000' : '';
export function gallery(p) {
  const unique = new Map([p.sourceImage, ...(p.images || [])].filter(Boolean).map(url => [url.split('?')[0], url]));
  const images = [...unique.values()];
  return [p.image, ...images.slice(1).map(mediaSrc)];
}
export function card(p) {
  const secondary = gallery(p)[1];
  const colors = p.options.includes('Color') ? new Set(p.variants.map(v => v.values[p.options.indexOf('Color')])).size : 0;
  return `<article class="product-card">
    <div class="card-media">
      <a class="photo product-image" href="${productPath(p)}" aria-label="${esc(p.name)}">
        <img src="${p.image}" alt="${esc(p.name)}" loading="lazy">
        ${secondary ? `<img class="secondary-photo" src="${esc(secondary)}" alt="" loading="lazy">` : ''}
      </a>
      <button class="quick-trigger icon-button" type="button" data-quick="${p.handle}" aria-label="Quick add ${esc(p.name)}"${p.variants.some(v => v.available) ? '' : ' disabled'}>+</button>
    </div>
    <a class="product-label" href="${productPath(p)}"><h3>${esc(p.name)}</h3><span>${price(p)}</span></a>
    ${colors > 1 || !p.variants.some(v => v.available) ? `<p class="product-note">${colors > 1 ? colors + ' colors' : 'Sold out'}</p>` : ''}
  </article>`;
}

const collections = [
  [1, 'tops.jpg', 'Navy NBSS hoodie folded on wood'],
  [3, 'bottoms.jpg', 'Tall black deck boots with red bands'],
  [4, 'headwear.jpg', 'Olive NBSS cap with an embroidered helm'],
  [2, 'outerwear.jpg', 'Orange foul-weather outerwear'],
  [5, 'youth.jpg', 'Youth NBSS hoodie']
];

function merchandise(title, group, href) {
  if (!group.length) return '';
  return `<section class="section merchandise"><div class="section-heading"><h2>${title}</h2><a class="text-link" href="${href}">View all ${arrow}</a></div>
    <div class="product-grid">${group.map(card).join('')}</div></section>`;
}

function campaign(title, image, href, heading = 'h2') {
  return `<section class="campaign">
    <a class="campaign-media" href="${href}" tabindex="-1" aria-hidden="true">${photo(image.src, image.alt, '', heading === 'h1')}</a>
    <div class="campaign-content"><${heading}>${title}</${heading}>
      <a class="text-link" href="${href}">Shop the collection</a>
    </div>
  </section>`;
}

const categoryProducts = category => catalog.filter(p => p.cat === category);
const featured = catalog.filter(p => featuredHandles.has(p.handle));
export const collectionLabel = slug => sections.find(([key]) => key === slug)?.[1];
const collectionLink = category => link(category) + '#gear';

function rail(title, products, href = '/shop#gear') {
  return `<section class="campaign-rail" aria-label="${title}"><h2 class="rail-title">${title}</h2>${products.length ? `<div class="product-grid">${products.map(card).join('')}</div>` : '<p class="rail-empty">Check back for new arrivals.</p>'}
    <div class="rail-footer"><a class="text-link" href="${href}">View all</a></div></section>`;
}

function categoryTiles(categories, className = '') {
  return `<div class="category-tiles ${className}">${categories.map(category => {
    const [, file, alt] = collections.find(entry => entry[0] === category);
    return `<a class="category-tile collection-${category}" href="${collectionLink(category)}">
      ${photo('/images/' + file, alt)}<span>${cats[category]}</span>
    </a>`;
  }).join('')}</div>`;
}

function waterfrontRail() {
  const images = [
    [1008, 'The entrance to New Bedford Ship Supply'],
    [1011, 'A steel shackle held in work gloves'],
    [2260, 'Fishing boats moored along the wharf'],
    [1930, 'Fishing gear stacked on the deck'],
    [2252, 'Rigging and hardware inside the chandlery']
  ];
  return `<section class="waterfront-rail" aria-label="For the working waterfront"><h2>For the working waterfront.</h2>
    <div class="waterfront-images">${images.map(([id, alt]) => photo(imagePath(id), alt)).join('')}</div></section>`;
}

export function home() {
  return `${campaign('Made of the Ocean.', homeSlides[0], '/shop', 'h1')}
  ${sections.filter(([slug]) => slug !== 'hoodies').map(([slug, title]) =>
    rail(title, matchingProducts({collection:slug}).slice(0, 8), sectionLink(slug))).join('')}
  <section class="home-story">
    ${photo(imagePath(1629), 'Front Street and the New Bedford waterfront at dusk')}
    <div class="editorial-content"><p class="eyebrow">108 Front Street · Since 1939</p><h2>For the working waterfront.</h2>
      <p>For three generations, crews have stopped here before heading out. The shop is still on Front Street.</p>
      <a class="text-link" href="/about">Read our story ${arrow}</a>
    </div>
  </section>
  <section class="section newsletter">
    <h2>Get NBSS updates</h2><p>New gear and news from Front Street.</p>
    <form method="post" action="${base}/contact#contact_form">
      <input type="hidden" name="form_type" value="customer">
      <input type="hidden" name="utf8" value="✓">
      <input type="hidden" name="contact[tags]" value="newsletter">
      <label for="newsletter-email">Email address</label>
      <div class="search-input"><input id="newsletter-email" name="contact[email]" type="email" autocomplete="email" required><button class="button">Sign up</button></div>
    </form>
  </section>`;
}

export function wholesale() {
  const subject = encodeURIComponent('NBSS Crew and Wholesale inquiry');
  const body = encodeURIComponent('Boat, crew, or shop name:\nContact name and phone:\nItems and quantities:\nSizes (if known):\nDate needed:\nPickup or shipping ZIP code:\n');
  return `<section class="editorial contact-intro">
    <div class="editorial-content"><h1>Crew and Wholesale</h1><p>Outfit your boat, crew, or shop with New Bedford Ship Supply.</p></div>
    ${photo(imagePath(1926), 'Fishing boats moored in New Bedford', '', true)}
  </section>
  <section class="section contact-body">
    <div><h2>Ordering for the whole team</h2>
      <ol><li>Send your boat, crew, or shop name and the gear you need.</li><li>Include quantities, sizes, and your target date. Let us know if you need shipping or plan to pick up in New Bedford.</li><li>We’ll follow up to confirm availability, pricing, and how to place the order.</li></ol>
    </div>
    <div class="contact-direct"><h2>Start an order</h2>
      <a class="button" href="mailto:help@nbshipsupply.com?subject=${subject}&amp;body=${body}">Email a crew or wholesale inquiry</a>
      <p>Prefer to call? <a href="tel:+15089942961">(508) 994-2961</a></p>
    </div>
  </section>`;
}

export const gearBackdrop = imagePath(1932);

export function shop(state = {}) {
  const {category = 0, query = ''} = state;
  return `<section class="collection-hero">
    ${photo(gearBackdrop, 'New Bedford waterfront', '', true)}
    <h1 id="shop-title">Shop all</h1>
  </section><section class="shop-catalog" id="gear" aria-label="Apparel and accessories from New Bedford.">
    <div class="shop-toolbar">
      <div class="shop-crumb"><a href="/shop#gear">Shop all</a><span aria-hidden="true">›</span><span id="active-category">Gear</span></div>
      <p class="result-count" role="status" id="result-count">${matchingProducts(state).length} products</p>
      <div class="shop-controls">
        <label>Sort:<select id="sort"><option value="featured">Featured</option><option value="low">Price: low to high</option><option value="high">Price: high to low</option><option value="name">Name A–Z</option></select></label>
        <button type="button" class="refine-toggle" data-open="filters-panel">Refine <svg viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor"><path d="M3 6h18M3 12h18M3 18h18M8 3v6m8 0v6m-5 0v6"/></svg></button>
      </div>
    </div>
    ${drawer('filters-panel','Refine',`<div class="drawer-inner shop-filters">
      <details open><summary>Shop by category</summary><nav class="categories" aria-label="Product categories">${categoryOrder.map(id =>
      `<a href="${shopLink({...state, category:id})}#gear" data-category="${id}" ${id === category ? 'class="active" aria-current="page"' : ''}>${cats[id]}</a>`).join('')}</nav></details>
      <details open><summary>Search</summary><label class="shop-search">Search gear<input id="search" type="search" value="${esc(query)}"></label></details>
      <button type="button" class="button" data-close>View products</button><a class="text-link" href="/shop#gear">Clear</a>
    </div>`, 'left')}
    <div id="results">${results(state)}</div>
  </section>
  ${merchandise('From the shop', featured, '/shop#gear')}
  ${merchandise('Outerwear', categoryProducts(2), collectionLink(2))}
  <section class="shop-explore"><h2>Shop by category</h2>${categoryTiles([1, 2, 3, 4, 5])}</section>
  ${waterfrontRail()}`;
}

export function searchPage() {
  return `<section class="section search-page"><h1>Search</h1>
    <form action="/search" role="search"><label for="store-search">Search products</label>
      <div class="search-input"><input id="store-search" name="q" type="search" required><button class="button">Search</button></div>
    </form><div id="search-page-results"></div>
  </section>`;
}

export function matchingProducts({category = 0, collection = '', query = '', sort = 'featured'} = {}) {
  const words = query.trim().toLowerCase().split(/\s+/);
  const section = sections.find(([slug]) => slug === collection);
  const list = catalog.filter(p => (!category || p.cat === category) && (!section || section[2](p)) &&
    words.every(word => [p.name, cats[p.cat], ...p.variants.map(v => v.name)].join(' ').toLowerCase().includes(word)));
  if (sort === 'low') list.sort((a,b) => a.price - b.price);
  if (sort === 'high') list.sort((a,b) => b.price - a.price);
  if (sort === 'name') list.sort((a,b) => a.name.localeCompare(b.name));
  return list;
}

export function shopState(search) {
  const params = new URLSearchParams(search);
  const category = Number(params.get('category'));
  const sort = params.get('sort');
  return {
    collection: sections.find(([slug]) => slug === params.get('collection'))?.[0] || '',
    category: Number.isInteger(category) && cats[category] ? category : 0,
    query: params.get('q') || '',
    sort: ['low','high','name'].includes(sort) ? sort : 'featured'
  };
}

export function shopLink({category, collection, query, sort}) {
  const params = new URLSearchParams();
  if (collection) params.set('collection', collection);
  if (category) params.set('category', category);
  if (query) params.set('q', query);
  if (sort && sort !== 'featured') params.set('sort', sort);
  return params.size ? `/shop?${params}` : '/shop';
}

function productSection(title, products) {
  if (!products.length) return '';
  return `<section class="shop-group">
    <h2 class="visually-hidden">${title}</h2>
    <div class="product-grid">${products.map(card).join('')}</div>
  </section>`;
}

export function results(state, now = Date.now()) {
  const list = matchingProducts(state);
  if (!list.length) return '<p>No matching products. Try another search.</p>';
  if (state.collection || state.category || state.query?.trim() || (state.sort && state.sort !== 'featured')) {
    return productSection(sections.find(([slug]) => slug === state.collection)?.[1] || (state.category ? cats[state.category] : 'Gear'), list);
  }
  const cutoff = now - 30 * 24 * 60 * 60 * 1000;
  const arrivals = list.filter(p => {
    const published = Date.parse(p.publishedAt);
    return published > cutoff && published <= now;
  }).sort((a, b) => Date.parse(b.publishedAt) - Date.parse(a.publishedAt));
  const newHandles = new Set(arrivals.map(p => p.handle));
  const remainder = list.filter(p => !newHandles.has(p.handle));
  return productSection('New Products', arrivals) + productSection('All Gear', remainder);
}

export function about() {
  return `<section class="editorial about-intro">
    ${photo(imagePath(1001), 'The New Bedford Ship Supply chandlery on Front Street', '', true)}
    <div class="editorial-content">
      <p class="eyebrow">New Bedford · Since 1939</p><h1>Before the boats<br>go out.</h1>
      <p>For three generations, crews have stopped at 108 Front Street to get ready for the water.</p>
    </div>
  </section>
  <section class="section history-story" id="heritage">
    <div><p class="eyebrow">The chandlery</p><h2>Everything for the trip.</h2>
      <p>A boat getting ready to head out needs enough rope, the right gear and tools, and food for the crew. A chandlery brings all of that together. Its name goes back to candle making, long before the job came to mean outfitting a ship.</p>
      <p>We’ve been doing that work on Front Street since 1939. Every trip starts at the dock, and what the crew takes with them matters once they’re out there.</p></div>
    <div class="history-figures">
      <figure>${photo('/images/history-hero.jpg', 'Shackles and rigging in the chandlery')}<figcaption>Inside the chandlery</figcaption></figure>
      <figure>${photo(imagePath(2201), 'Framed archival photograph inside New Bedford Ship Supply')}<figcaption>From the shop wall</figcaption></figure>
    </div>
  </section>
  <section class="editorial history-crew">
    ${photo(imagePath(2053), 'The wood-paneled office at New Bedford Ship Supply')}
    <div class="editorial-content">
      <p class="eyebrow">The people behind the counter</p><h2>Decades of experience.</h2>
      <p>Some of the people behind our counter have spent more than 40 years serving the fleet. When a customer comes in with a question about a piece of gear, that experience is what they’re coming for.</p>
      <a class="text-link" href="/contact">Come see us ${arrow}</a>
    </div>
  </section>`;
}

export function purchaseControls(p, first, showPrice = true) {
  return `<form class="purchase-form" data-purchase="${p.handle}">
    <p class="variant-price"${!showPrice && first.price === p.price ? ' hidden' : ''}>${currency.format(first.price)}</p>
    <div class="product-options">
      ${p.options.map((name, i) => `<label>${esc(name === 'Sleeve length type' ? 'Length' : name)}
        <select data-option="${i}">${[...new Set(p.variants.map(v => v.values[i]))].map(value =>
          `<option value="${esc(value)}"${value === first.values[i] ? ' selected' : ''}>${esc(value)}</option>`).join('')}</select>
      </label>`).join('')}
      <label>Quantity<input name="quantity" type="number" min="1" max="99" value="1" required></label>
    </div>
    <button class="button purchase-button" type="submit"${first.available ? '' : ' disabled'}>${first.available ? 'Add to bag' : 'Sold out'}</button>
    <p class="purchase-status" role="status"></p>
  </form>`;
}

export function product(p) {
  const first = p.variants.find(v => v.available) || p.variants[0];
  const related = catalog.filter(q => q.handle !== p.handle && q.cat === p.cat);
  const recommendations = related.length ? related : catalog.filter(q => q.handle !== p.handle && featuredHandles.has(q.handle));
  return `<section class="section product-detail">
    <div class="product-detail-layout">
      <div class="product-info">
        <div class="product-title"><h1>${esc(p.name)}</h1><p>${price(p)}</p></div><div class="product-details">
        <details class="product-description"><summary>Product details</summary>${p.description.map(line => `<p>${esc(line)}</p>`).join('')}</details>
        <details class="product-description"><summary>Shipping &amp; returns</summary><p>Free shipping on all orders. <a class="text-link" href="${base}/policies/refund-policy">Read the return policy</a>.</p></details></div>
      </div>
      <div class="product-gallery" data-gallery>
        <div class="gallery-images">${gallery(p).map((src,i) =>
          `<a class="photo product-detail-image" href="${esc(src)}" target="_blank" rel="noopener" aria-label="Open full-size product image ${i+1}"><img src="${esc(src)}" alt="${esc(p.name)} · image ${i+1}"${i === 0 ? ' fetchpriority="high"' : ' decoding="async"'}></a>`).join('')}</div>
        <div class="gallery-thumbs" aria-label="Product photographs">${gallery(p).map((src,i) =>
          `<button type="button" data-image="${esc(src)}" aria-label="View image ${i+1}" aria-pressed="${i===0}"></button>`).join('')}</div>
      </div>
      <div class="product-order">
        ${purchaseControls(p,first,false)}
        <a class="hosted-product-link" href="${p.url}?variant=${first.id}">View on the NBSS store</a>
      </div>
    </div>
  </section>
  ${merchandise('Related gear', recommendations.slice(0, 4), link(p.cat))}`;
}

export function contact() {
  return `<section class="editorial contact-intro">
    <div class="editorial-content"><p class="eyebrow">Contact</p><h1>Drop us a line.</h1><p>We’d love to hear from you.</p></div>
    ${photo(imagePath(1634), 'The New Bedford Ship Supply sign on Front Street', '', true)}
  </section>
  <section class="section contact-body" id="visit">
    <div class="contact-direct"><h2>Visit the shop.</h2><address>108 Front Street<br>New Bedford, MA 02740</address>
      <p>Find us near Pier 3. Ring the bell when you arrive.</p>
      <a class="text-link" href="https://www.google.com/maps/search/?api=1&query=108+Front+Street+New+Bedford+MA">Get directions ${arrow}</a>
      <h3>Call or email</h3><a href="tel:+15089942961">(508) 994-2961</a><a href="mailto:help@nbshipsupply.com">help@nbshipsupply.com</a>
    </div>
    <form id="contact-form">
      <h2>Write to us.</h2>
      <div class="contact-fields"><label>Your name<input name="name" required autocomplete="name"></label>
      <label>Email address<input name="email" type="email" required autocomplete="email"></label></div>
      <label>Phone number (optional)<input name="phone" type="tel" autocomplete="tel"></label>
      <label>Message<textarea name="message" required rows="5"></textarea></label>
      <button class="button" type="submit">Open email draft ${arrow}</button>
      <p>Review and send your message in your email app.</p>
    </form>
  </section>`;
}
