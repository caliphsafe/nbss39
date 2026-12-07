import catalog from './catalog.js';

const base='https://nbshipsupply.com';
// Keep the original numeric category URLs working while displaying categories in retail order.
const cats = ['All', 'Tops', 'Outerwear', 'Bottoms', 'Headwear', 'Youth'];
const categoryOrder = [0, 1, 3, 2, 4, 5];
const featuredHandles = new Set([
  'nbss-classic-crewneck-t-shirt',
  'nbss-shackle-jogger-sweatpants',
  'nbss-x-carhartt-rain-defender-hoodie',
  'nbss-shackle-trucker-hat-in-navy'
]);
const esc=s=>String(s).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const imagePath = id => `/images/2021_03_nbss_${id}.jpg`;
const picture = (src, alt, cls = '', eager = false) =>
  `<div class="photo ${cls}"><img src="${src}" alt="${esc(alt)}" loading="${eager ? 'eager' : 'lazy'}"></div>`;
const photo = (id, alt) => picture(imagePath(id), alt);
const helmSpokes = Array.from({length: 12}, (_, index) =>
  `<path transform="rotate(${index * 30} 24 24)" d="M22.3 22 22 7l-.7-4.4A2.7 2.7 0 0 1 24 0a2.7 2.7 0 0 1 2.7 2.6L26 7l-.3 15z"/>`
).join('');
const marineMarks = {
  helm: `<g>${helmSpokes}</g>
    <path fill-rule="evenodd" d="M24 5a19 19 0 1 1 0 38 19 19 0 0 1 0-38zm0 5a14 14 0 1 0 0 28 14 14 0 0 0 0-28z"/>
    <path class="marine-inset" fill-rule="evenodd" d="M24 11a13 13 0 1 1 0 26 13 13 0 0 1 0-26zm0 1.4a11.6 11.6 0 1 0 0 23.2 11.6 11.6 0 0 0 0-23.2z"/>
    <circle cx="24" cy="24" r="7"/><circle class="marine-inset" cx="24" cy="24" r="3"/> `,
  shackle: `<path fill-rule="evenodd" d="M9 2a5 5 0 1 0 0 10A5 5 0 0 0 9 2zm0 3.2a1.8 1.8 0 1 1 0 3.6 1.8 1.8 0 0 1 0-3.6zM9 14h8c5.7 0 8.7-3 15-3a16 16 0 1 1 0 32c-6.3 0-9.3-3-15-3h-3v5a3 3 0 0 1-6 0v-5H5a2 2 0 0 1 0-4h12c6 0 9.6 3 15 3a12 12 0 1 0 0-24c-5.4 0-9 3-15 3H5a2 2 0 0 1 0-4zm5 6v14H8V20z"/>
    <path class="marine-inset" d="M16 20h1c6.1 0 9.2-3 15-3a10 10 0 1 1 0 20c-5.8 0-8.9-3-15-3h-1z"/>`,
  anchor: `<path fill-rule="evenodd" d="M24 0a8 8 0 0 1 4 15v3h10v6H28v14.6a15 15 0 0 0 8.4-5.8L32 30l16-4-2 16-4.2-3.2C37.6 44.4 30.6 48 24 48S10.4 44.4 6.2 38.8L2 42 0 26l16 4-4.4 2.8a15 15 0 0 0 8.4 5.8V24H10v-6h10v-3A8 8 0 0 1 24 0zm0 5a3 3 0 1 0 0 6 3 3 0 0 0 0-6z"/>
    <path class="marine-inset" d="M22.8 19h2.4v19h-2.4z"/>`,
  pennant: `<path d="M4 2h5v44H4zM12 4l34 12-34 12z"/><path class="marine-inset" d="M14 11l17 5-17 5z"/>`,
  waves: `<path d="M0 13c8 0 8-6 16-6s8 6 16 6 8-6 16-6v8c-8 0-8 6-16 6s-8-6-16-6-8 6-16 6zm0 18c8 0 8-6 16-6s8 6 16 6 8-6 16-6v8c-8 0-8 6-16 6s-8-6-16-6-8 6-16 6z"/>
    <path class="marine-inset" d="M0 24c8 0 8-6 16-6s8 6 16 6 8-6 16-6v2c-8 0-8 6-16 6s-8-6-16-6-8 6-16 6z"/>`
};
const mark = name => `<svg class="marine-mark" viewBox="0 0 48 48" fill="currentColor" aria-hidden="true" focusable="false">${marineMarks[name]}</svg>`;
const captioned = (id, alt, title, detail, symbol = 'pennant') =>
  `<figure class="chart-photo">${photo(id, alt)}
    <figcaption>${mark(symbol)}<span><strong>${title}</strong><small>${detail}</small></span></figcaption>
  </figure>`;

export const homeSlides = [
  [2260, 'Fishing vessels docked in New Bedford Harbor, seen from above'],
  [1926, 'Commercial fishing vessels tied up at the pier'],
  [1639, 'A view of the coastline and harbor from above'],
  [2044, 'A metal fishing dredge suspended over the wharf'],
  [1934, 'Fishing vessel and rigging seen from the dock'],
  [1632, 'New Bedford and its fishing fleet from above'],
  [2009, 'Lines and equipment on a fishing boat deck'],
  [1036, 'A steel shackle held up inside the chandlery'],
].map(([id, alt]) => ({src: imagePath(id), alt}));

const link = category => category ? `/shop?category=${category}` : '/shop';
const productPath = p => `/products/${p.handle}`;
const currency = new Intl.NumberFormat('en-US', {style:'currency', currency:'USD'});
const price = p => `${p.from ? 'From ' : ''}${currency.format(p.price)}`;
const logo=`<img class="logo" src="/images/nbss-logo.png" alt="New Bedford Ship Supply, established 1939">`;
export function shell(path, content){return `${waterline}<div class="topline"><span>NEW BEDFORD, MASSACHUSETTS</span><span>FREE SHIPPING ON ALL ORDERS / EST. 1939</span></div><header><a href="/" aria-label="NBSS home">${logo}</a><button class="menu" aria-expanded="false">Menu <span>+</span></button><nav aria-label="Main navigation"><a href="/" ${path === '/' ? 'aria-current="page"' : ''}>Home</a><a href="/shop" ${path === '/shop' || path.startsWith('/products/') ? 'aria-current="page"' : ''}>Shop</a><a href="/about" ${path === '/about' ? 'aria-current="page"' : ''}>About</a><a href="/contact" ${path === '/contact' ? 'aria-current="page"' : ''}>Contact</a></nav><a class="store-link" href="${base}/cart">Bag <span>↗</span></a></header><main id="main" tabindex="-1">${content}</main><footer><div class="footer-main"><div><a href="/">${logo}</a><p>Serving New Bedford’s fishing fleet since 1939.</p></div><div><h3>Explore</h3><a href="/shop">Shop all</a><a href="/about">Our story</a><a href="/contact" ${path === '/contact' ? 'aria-current="page"' : ''}>Contact</a></div><div><h3>Find us</h3><p>108 Front Street<br>New Bedford, MA 02740</p><a href="mailto:help@nbshipsupply.com">help@nbshipsupply.com</a><a href="tel:+15089942961">(508) 994-2961</a></div><div><h3>Customer service</h3><a href="${base}/policies/refund-policy">Returns</a><a href="${base}/policies/privacy-policy">Privacy</a><a href="${base}/policies/terms-of-service">Terms</a><a href="${base}/policies/contact-information">Contact information</a></div></div><div class="footer-bottom"><span>© ${new Date().getFullYear()} NEW BEDFORD SHIP SUPPLY</span><details class="footer-tide" data-tide-readout>
  <summary>Harbor tide<span data-tide-level></span></summary>
  <div class="footer-tide-detail">
    <span data-tide-detail>New Bedford Harbor</span>
    <span data-tide-next></span>
    <a href="https://tidesandcurrents.noaa.gov/waterlevels.html?id=8447636">NOAA station 8447636</a>
    <button type="button" data-tide-motion hidden>Pause waves</button>
  </div>
</details></div></footer>`;}
const carouselControls = label => `<div class="hero-control" hidden>
  <button type="button" data-slide="-1" aria-label="Previous ${label}">←</button>
  <button type="button" data-slide="1" aria-label="Next ${label}">→</button>
  <button type="button" data-play aria-label="Pause slideshow">Ⅱ</button>
</div>`;
const featuredProducts = catalog.filter(p => featuredHandles.has(p.handle));

// Perspective gives the foreground wider ripples and the horizon finer reflections.
const waterGlints = Array.from({length: 144}, (_, i) => {
  const row = Math.floor(i / 12);
  const x = (i * 73 + row * 41) % 720 - 30;
  const y = 3 + row ** 1.65 * 4.8 + (i * 7 % 13);
  const length = 14 + row * 7 + i * 17 % 46;
  const depth = 1 + (i % 7) * .6 + row * .22;
  const light = i % 4 !== 0;
  return `<path fill="${light ? 'var(--paper)' : 'var(--navy)'}"
    opacity="${(.13 + i % 6 * .078).toFixed(2)}"
    d="M${x} ${y}q${length * .23} -${depth} ${length * .48} 0t${length * .52} 0q-${length * .21} ${depth * 1.6} -${length * .5} ${depth * .55}t-${length * .5} -${depth * .55}z"/>`;
}).join('');
const waterCrest = 'M0 25 C32 25 43 21 68 22S107 30 144 28s42-12 79-10 47 13 88 11 51-13 90-9 42 11 70 10 51-13 88-11 45 12 83 10 48-4 78-4';

const waterline = `<div class="tide-window" data-tide-background aria-hidden="true"><div class="tide-water">
  <svg class="tide-swell" viewBox="0 0 1440 84" preserveAspectRatio="none">
    <defs><path id="tide-crest" d="${waterCrest}V84H0Z"/></defs>
    <use href="#tide-crest"/><use href="#tide-crest" x="720"/>
  </svg>
  <svg class="tide-swell tide-swell-front" viewBox="0 0 1440 84" preserveAspectRatio="none">
    <defs><path id="tide-surface" d="${waterCrest}"/></defs>
    <use href="#tide-crest"/><use href="#tide-crest" x="720"/>
    <g class="tide-crest-light"><use href="#tide-surface"/><use href="#tide-surface" x="720"/></g>
  </svg>
  <div class="tide-depth">
    <svg class="tide-reflections" viewBox="0 0 1440 265" preserveAspectRatio="none">
      <defs>
        <filter id="tide-refraction" x="-8%" y="-10%" width="116%" height="120%">
          <feTurbulence type="fractalNoise" baseFrequency=".012 .052" numOctaves="2" seed="9" result="current"/>
          <feDisplacementMap in="SourceGraphic" in2="current" scale="9" xChannelSelector="R" yChannelSelector="G"/>
        </filter>
        <g id="tide-glints">${waterGlints}</g>
      </defs>
      <g filter="url(#tide-refraction)"><use href="#tide-glints"/><use href="#tide-glints" x="720"/></g>
    </svg>
  </div>
</div></div>`;

function hero({title, image, alt, label, description, action, carousel, product, feature}) {
  return `<section class="storefront-hero${product ? ' item-hero' : ''}${feature ? ' gear-hero' : ''}"
    ${carousel ? `data-carousel="${carousel}" aria-label="${feature ? 'Featured gear' : 'New Bedford waterfront photos'}"` : ''}>
    <div class="hero-photo">${picture(image, alt, 'hero-image', true)}</div>
    ${carousel === 'home' ? `<p class="hero-caption" data-photo-caption>${esc(alt)}</p>` : ''}
    <div class="hero-chart">${mark('helm')}<span>NEW BEDFORD HARBOR<br>41°38′ N / 70°55′ W</span></div>
    ${feature ? `<a class="hero-product" data-product-image href="${feature.href}" aria-label="${esc(feature.alt)}">
      <img src="${feature.src}" alt="">
    </a>` : ''}
    <div class="hero-copy">
      ${label ? `<div class="eyebrow"><span class="signal"></span>${label}</div>` : ''}
      <h1>${title}</h1>
      ${description ? `<p>${description}</p>` : ''}
      ${feature ? `<h2><a href="${feature.href}" data-slide-name>${esc(feature.alt)}</a></h2>
        <p data-slide-price>${feature.price}</p>` : ''}
      ${action ? `<a class="button red" href="${action[0]}" ${feature ? 'data-product-action' : ''}>${action[1]}</a>` : ''}
    </div>
    <aside class="hero-rail" aria-label="New Bedford, Massachusetts, established 1939">
      <span>NEW BEDFORD / MA</span>
      ${carousel ? carouselControls(feature ? 'product' : 'photo') : ''}
      <span>EST. 1939</span>
    </aside>
  </section>`;
}

function card(p) {
  return `<a class="product" href="${productPath(p)}">
    <div class="product-image"><img src="${p.image}" alt="${esc(p.name)}" loading="lazy"></div>
    <div class="product-info"><span>${esc(cats[p.cat])}</span><h3>${esc(p.name)}</h3>
    <p>${price(p)} <span aria-hidden="true">↗</span></p></div>
  </a>`;
}
const homeCollections = [
  [1, '/images/tops.jpg', 'Navy New Bedford Ship Supply zip hoodie', 'helm'],
  [3, '/images/bottoms.jpg', 'Tall black work boots with red bands', 'shackle'],
  [2, '/images/outerwear.jpg', 'Orange hooded foul-weather jacket', 'waves'],
  [4, '/images/headwear.jpg', 'Olive NBSS cap with an embroidered helm', 'helm'],
  [5, imagePath(2212), 'Coils of green rope', 'pennant']
];

export function home() {
  return `${hero({
    title:'MADE OF<br>THE OCEAN.',
    image:homeSlides[0].src,
    alt:homeSlides[0].alt,
    label:'New Bedford Ship Supply · Est. 1939',
    action:['/about', 'Read our story'],
    carousel:'home'
  })}
  <section class="harbor-tide-panel" data-tide-readout aria-label="New Bedford Harbor tide">
    <div class="harbor-tide-station">${mark('waves')}<span>NEW BEDFORD HARBOR</span></div>
    <div class="harbor-tide-data">
      <strong data-tide-level></strong>
      <span data-tide-detail>Harbor tide</span>
    </div>
    <div class="harbor-tide-source">
      <span data-tide-next></span>
      <a href="https://tidesandcurrents.noaa.gov/waterlevels.html?id=8447636">NOAA tide station</a>
    </div>
  </section>
  <section class="section home-story">
    <div><p class="eyebrow">New Bedford, Massachusetts</p>
      <h2>Three generations on Front Street.</h2>
      <p>Since 1939, the crews who fish out of New Bedford have counted on the shop at 108 Front Street. Some of the people behind the counter have spent more than 40 years outfitting the fleet.</p>
      <a class="text-link" href="/about">Read the New Bedford Ship Supply story</a>
    </div>
    ${captioned(1629, 'New Bedford’s Front Street waterfront at dusk', 'Front Street at dusk', 'NEW BEDFORD, MASSACHUSETTS', 'anchor')}
  </section>
  <section class="section">
    <div class="section-head"><h2>Shop by category</h2><a class="text-link" href="/shop">Shop all gear</a></div>
    <div class="atlas-grid">${homeCollections.map(([category, src, alt, icon], index) => `
      <a class="atlas-item atlas-${index} ${category === 4 ? 'atlas-headwear' : ''}" href="${link(category)}#gear">
        ${picture(src, alt)}<div class="atlas-label">${mark(icon)}<h3>${cats[category]}</h3><svg class="atlas-arrow" viewBox="0 0 16 16" fill="currentColor" aria-hidden="true" focusable="false"><path d="M3 2h11v11h-2.5V6.3l-8.1 8.1-1.8-1.8 8.1-8.1H3z"/></svg></div>
      </a>`).join('')}
    </div>
  </section>
  <section class="harbor-feature section">
    <div class="harbor-copy">
      <p class="eyebrow">${mark('waves')} The working waterfront</p>
      <h2>Every trip starts here.</h2>
      <p>From above, you can see how close Front Street is to the fleet. Down at the docks, it’s all lines, steel, and people getting a boat ready to leave. That’s the New Bedford waterfront our shop has served since 1939.</p>
    </div>
    ${captioned(2259, 'Panoramic view of the New Bedford waterfront', 'New Bedford Harbor', '41°38′ N / 70°55′ W', 'helm')}
  </section>
  <section class="section dock-notes">
    <div class="section-head"><div><p class="eyebrow">${mark('pennant')} Around the harbor</p><h2>At the docks.</h2></div></div>
    <div class="dock-grid">
      ${captioned(2048, 'Working boats and equipment at a New Bedford boatyard', 'In the boatyard', 'WORKBOATS AND EQUIPMENT ASHORE', 'anchor')}
      ${captioned(1642, 'Sunlight behind the rigging of docked fishing vessels', 'Sun through the rigging', 'FISHING VESSELS TIED UP IN PORT', 'waves')}
    </div>
  </section>
  <section class="visit-band">
    ${mark('shackle')}
    <div><h2>Come down to Front Street.</h2><p>Find us near Pier 3 in New Bedford. Ring the bell when you get to 108 Front Street.</p></div>
    <a class="button red" href="/contact">Plan your visit</a>
  </section>`;
}

export const gearSlides = featuredProducts.map(p => ({
  src: p.image,
  alt: p.name,
  price: price(p),
  href: productPath(p)
}));

export const gearBackdrop = imagePath(1932);

export function shop(state = {}) {
  const {category = 0, query = ''} = state;
  const first = gearSlides[0];
  return `${hero({
    title:'GEAR.',
    image:gearBackdrop,
    alt:'Working vessels and fishing gear along the New Bedford dock',
    label:'Featured gear', carousel:'gear', feature:first,
    action:[first.href, 'View product']
  })}
  <div class="gear-layout" id="gear">
    <aside class="gear-sidebar" aria-label="Browse gear">
      <h2>Categories</h2>
      <div class="categories" aria-label="Product categories">${categoryOrder.map(id =>
        `<a href="${shopLink({...state, category:id})}#gear" data-category="${id}" class="${category === id ? 'active' : ''}" ${category === id ? 'aria-current="page"' : ''}>${cats[id]}</a>`
      ).join('')}</div>
      <div class="shop-controls">
        <label>Search<input id="search" type="search" placeholder="Search gear" value="${esc(query)}"></label>
        <label>Sort by<select id="sort"><option value="featured">Featured</option><option value="low">Price: low to high</option><option value="high">Price: high to low</option><option value="name">Name A–Z</option></select></label>
      </div>
    </aside>
    <div class="gear-main">
      <section class="shop" aria-label="Gear catalog">
        <p class="result-count" role="status" id="result-count">${matchingProducts(state).length} products</p>
        <div id="results">${results(state)}</div>
      </section>
    </div>
  </div>`;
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
  return `${hero({
    title:'OUR HISTORY.',
    image:'/images/history-hero.jpg',
    alt:'Shackles and rigging inside the New Bedford Ship Supply chandlery',
    description:'Provisioning the Bold for Three Generations',
    action:['#history', 'Read our history']
  })}
  <div class="section history-story" id="history">
    <section class="history-chapter">
      <div class="history-text">
        <p class="eyebrow">108 Front Street</p>
        <h2>The Chandlery</h2>
        <p>A boat getting ready to head out needs more than fuel. It needs enough rope, the right tools and gear, and food for the crew. A chandlery is the shop that helps bring all of that together. The name goes back to candle making, long before the job came to mean outfitting a ship.</p>
        <p>New Bedford Ship Supply has been doing that work on Front Street since 1939. Every trip starts at the dock, and what the crew takes with them matters once they’re out there.</p>
      </div>
      ${captioned(1001, 'New Bedford Ship Supply storefront on Front Street', 'The chandlery', '108 FRONT STREET', 'anchor')}
    </section>
    <div class="history-gallery">
      ${captioned(2201, 'A framed archival photograph inside New Bedford Ship Supply', 'A look back', 'FROM THE SHOP WALL', 'pennant')}
      ${captioned(2053, 'The wood-paneled office at New Bedford Ship Supply', 'Inside Ship Supply', 'FRONT STREET OFFICE', 'anchor')}
      ${captioned(1305, 'New Bedford Ship Supply lettering on a truck door', 'The company truck', 'HAND-LETTERED DOOR', 'shackle')}
    </div>
    <section class="history-chapter history-chapter-reverse">
      ${picture('/images/history-crew.jpg', 'A New Bedford Ship Supply cap hanging in a window')}
      <div class="history-text">
        <h2>Who We Are</h2>
        <p>Some of the people behind the counter have spent over 40 years serving the fleet. When a customer comes in with a question about a piece of gear, that experience is what they’re coming for.</p>
        <p>The company is now in its third generation of ownership. The gear and the fleet have changed, but the promise is the same: there’s always someone here who knows what you need.</p>
        <a class="text-link" href="/contact">Come see us on Front Street</a>
      </div>
    </section>
    <div class="history-detail">
      ${photo(2184, 'Old timber and a window inside the ship supply building')}
      ${photo(1024, 'A gloved hand holding a steel shackle above fishing rope')}
    </div>
  </div>`;
}

export function product(p) {
  const first = p.variants.find(v => v.available) || p.variants[0];
  return `${hero({
    title:esc(p.name),
    image:p.image,
    alt:p.name,
    label:cats[p.cat],
    action:['#product-details', 'Product details'],
    product:true
  })}
  <section class="section product-detail" id="product-details">
    <a class="text-link" href="${link(p.cat)}#gear">Back to ${cats[p.cat]}</a>
    <div class="product-detail-layout">
      <div>
        <h2>Product details</h2>
        <p id="variant-price" role="status">${currency.format(first.price)}</p>
        <div class="product-description">${p.description.map(line => `<p>${esc(line)}</p>`).join('')}</div>
        ${p.variants.length > 1 ? `<label for="variant">Options</label>
          <select id="variant">${p.variants.map(v => `<option value="${v.id}" data-price="${currency.format(v.price)}"
            ${v.id === first.id ? 'selected' : ''}>${esc(v.name)}${v.available ? '' : ' (Sold out)'}</option>`).join('')}</select>` : ''}
        <a class="button red" id="purchase" href="${p.url}?variant=${first.id}" data-url="${p.url}">Shop on nbshipsupply.com</a>
      </div>
    </div>
  </section>`;
}

export function contact() {
  return `${hero({
    title:'CONTACT.',
    image:imagePath(1634),
    alt:'The New Bedford Ship Supply storefront and sign on Front Street',
    label:'New Bedford, Massachusetts',
    description:'108 Front Street, New Bedford, MA 02740',
    action:['#visit', 'Visit or get in touch']
  })}
  <div class="contact-page">
    <section class="contact-body" id="visit">
      <div class="contact-direct">
        <h2>Visit the shop</h2>
        <address>108 Front Street<br>New Bedford, MA 02740</address>
        <p>Find us near Pier 3. Ring the bell when you arrive.</p>
        <a class="text-link" href="https://www.google.com/maps/search/?api=1&query=108+Front+Street+New+Bedford+MA">Get directions</a>
        <h3>Call or email</h3>
        <a href="tel:+15089942961">(508) 994-2961</a>
        <a href="mailto:help@nbshipsupply.com">help@nbshipsupply.com</a>
        ${captioned(1006, 'The New Bedford Ship Supply storefront sign seen from street level', 'Look for the Ship Supply sign', '108 FRONT STREET', 'pennant')}
      </div>
      <form id="contact-form">
        <h2>Write to us</h2>
        <div class="contact-fields">
          <label>Your name<input name="name" required autocomplete="name"></label>
          <label>Email address<input name="email" type="email" required autocomplete="email"></label>
        </div>
        <label>Phone number (optional)<input name="phone" type="tel" autocomplete="tel"></label>
        <label>Message<textarea name="message" required rows="5"></textarea></label>
        <button class="button red" type="submit">Open email draft</button>
        <p>Review and send your message in your email app.</p>
      </form>
    </section>
  </div>`;
}
