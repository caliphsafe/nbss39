import catalog from './catalog.js';

export const base = 'https://nbshipsupply.com';
const cats = ['All', 'Tops', 'Outerwear', 'Bottoms', 'Headwear', 'Youth'];
const categoryOrder = [0, 1, 3, 2, 4, 5];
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
const menuIcon = '<svg viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="1.35"><path d="M3 8h18M3 16h18"/></svg>';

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
  const shopLinks = categoryOrder.map(id => `<a href="${link(id)}#gear">${id ? cats[id] : 'Shop all'}</a>`).join('');
  return `<div class="masthead${path === '/' ? ' masthead-overlay' : ''}"><div class="topline">Free shipping on all orders</div>
  <header class="site-header">
    <div class="header-menu">
      <button class="icon-button" type="button" data-open="menu-panel" data-menu="shop" aria-label="Open menu">${menuIcon}</button>
    </div>
    <a class="brand" href="/" aria-label="New Bedford Ship Supply home">${logo}</a>
    <div class="header-tools">
      <a class="icon-button" href="/search" aria-label="Search">${searchIcon}</a>
      <a class="icon-button bag-trigger" href="${base}/cart" data-open="bag-panel" aria-label="Shopping bag">${bag}<span data-bag-count>0</span></a>
    </div>
  </header>
  <div class="masthead-local">New Bedford <span data-local-date></span><time data-local-time></time></div></div>
  ${drawer('menu-panel','Browse NBSS',`
    <div class="drawer-inner">
      <div class="menu-tabs" aria-label="Browse sections"><button type="button" data-menu="shop" aria-pressed="true">Shop</button><button type="button" data-menu="explore" aria-pressed="false">Explore</button></div>
      <nav class="menu-links" data-menu-content="shop" aria-label="Shop navigation">${shopLinks}</nav>
      <nav class="menu-links" data-menu-content="explore" aria-label="Explore navigation" hidden>
        <a href="/">Home</a><a href="/about">Our story</a><a href="/about#heritage">Maritime heritage</a><a href="/contact">Contact</a><a href="/contact#visit">Visit us</a><a href="${base}/policies/refund-policy">Returns</a>
      </nav>
    </div>`, 'left')}
  ${drawer('bag-panel','Shopping bag',`<div class="drawer-inner" id="bag-content"></div>`)}
  ${drawer('quick-panel','Choose your options',`<div class="drawer-inner" id="quick-content"></div>`)}
  <main id="main" tabindex="-1">${content}</main>
  <footer class="site-footer">
    <div class="footer-main">
      <div><a href="/" aria-label="NBSS home">${logo}</a><p>New Bedford, Massachusetts<br>On Front Street since 1939.</p></div>
      <div><h2>Explore</h2><a href="/shop">Shop all gear</a><a href="/about">Our story</a><a href="/contact">Visit or contact us</a></div>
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

export function home() {
  const first = homeSlides[0];
  return `<section class="campaign" data-carousel="home" aria-label="NBSS waterfront campaign">
    ${photo(first.src, first.alt, 'hero-image', true)}
    <div class="campaign-content">
      <h1>Made of the Ocean.</h1>
      <a class="text-link" href="/shop">Shop the collection</a>
    </div>
    <div class="campaign-meta"><div class="hero-control" hidden>
      <button type="button" data-slide="-1" aria-label="Previous photograph">${arrow}</button>
      <button type="button" data-play aria-label="Pause slideshow">Pause</button>
      <button type="button" data-slide="1" aria-label="Next photograph">${arrow}</button>
    </div></div>
  </section>
  ${merchandise('From the shop', catalog.filter(p => featuredHandles.has(p.handle)), '/shop')}
  <section class="campaign-break">${photo('/images/2021_03_nbss_2009.jpg', 'Fishing gear on a working deck')}<a href="${link(2)}#gear">Outerwear</a></section>
  ${merchandise('Outerwear', catalog.filter(p => p.cat === 2).slice(0, 4), link(2))}
  <section class="collection-section" aria-labelledby="categories">
    <div class="section-heading"><h2 id="categories">Shop by category</h2></div>
    <div class="collection-grid">${collections.map(([category, file, alt]) => `<a class="collection collection-${category}" href="${link(category)}#gear">
      ${photo('/images/' + file, alt)}<div><h3>${cats[category]}</h3>${arrow}</div>
    </a>`).join('')}</div>
  </section>
  <section class="editorial home-story">
    ${photo(imagePath(1629), 'Front Street and the New Bedford waterfront at dusk')}
    <div class="editorial-content"><p class="eyebrow">108 Front Street · Since 1939</p><h2>For the working waterfront.</h2>
      <p>For three generations, crews have stopped here before heading out. The shop is still on Front Street.</p>
      <a class="text-link" href="/about">Read our story ${arrow}</a>
    </div>
  </section>
  ${merchandise('Headwear', catalog.filter(p => p.cat === 4).slice(0, 4), link(4))}`;
}

export const gearBackdrop = imagePath(1932);

export function shop(state = {}) {
  const {category = 0, query = ''} = state;
  return `<section class="collection-hero">
    ${photo(gearBackdrop, 'New Bedford waterfront', '', true)}
    <a href="#gear">Shop all</a>
  </section><section class="section shop-catalog" id="gear">
    <div class="catalog-heading"><h1>Gear</h1><p>Apparel and accessories from New Bedford.</p></div>
    <div class="shop-toolbar">
      <nav class="categories" aria-label="Product categories">${categoryOrder.map(id =>
      `<a href="${shopLink({...state, category:id})}#gear" data-category="${id}" ${id === category ? 'class="active" aria-current="page"' : ''}>${cats[id]}</a>`).join('')}</nav>
      <div class="shop-controls">
        <label>Search<input id="search" type="search" placeholder="Search gear" value="${esc(query)}"></label>
        <label>Sort by<select id="sort"><option value="featured">Featured</option><option value="low">Price: low to high</option><option value="high">Price: high to low</option><option value="name">Name A–Z</option></select></label>
      </div>
    </div>
    <p class="result-count" role="status" id="result-count">${matchingProducts(state).length} products</p>
    <div id="results">${results(state)}</div>
  </section>`;
}

export function searchPage() {
  return `<section class="section search-page"><h1>Search</h1>
    <form action="/search" role="search"><label for="store-search">Search products</label>
      <div class="search-input"><input id="store-search" name="q" type="search" required><button class="button">Search</button></div>
    </form><div id="search-page-results"></div>
  </section>`;
}

export function matchingProducts({category = 0, query = '', sort = 'featured'} = {}) {
  const words = query.trim().toLowerCase().split(/\s+/);
  const list = catalog.filter(p => (!category || p.cat === category) &&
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
    category: Number.isInteger(category) && cats[category] ? category : 0,
    query: params.get('q') || '',
    sort: ['low','high','name'].includes(sort) ? sort : 'featured'
  };
}

export function shopLink({category, query, sort}) {
  const params = new URLSearchParams();
  if (category) params.set('category', category);
  if (query) params.set('q', query);
  if (sort && sort !== 'featured') params.set('sort', sort);
  return params.size ? `/shop?${params}` : '/shop';
}

function productSection(title, products) {
  if (!products.length) return '';
  return `<section class="shop-group">
    <h2>${title}</h2>
    <div class="product-grid">${products.map(card).join('')}</div>
  </section>`;
}

export function results(state, now = Date.now()) {
  const list = matchingProducts(state);
  if (!list.length) return '<p>No matching products. Try another search.</p>';
  if (state.category || state.query?.trim() || (state.sort && state.sort !== 'featured')) {
    return productSection(state.category ? cats[state.category] : 'Gear', list);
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
