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
const marineMarks = {
  compass: 'M12 0l2.7 8.1L22 2l-5.9 7.5L24 12l-7.9 2.5L22 22l-7.3-6.1L12 24l-2.7-8.1L2 22l5.9-7.5L0 12l7.9-2.5L2 2l7.3 6.1zM12 9l-2.4 3L12 15l2.4-3z',
  anchor: 'M12 0a4 4 0 0 1 2 7.46V9h5v3h-5v7.3a7.6 7.6 0 0 0 4.2-2.9L16 15l8-2-1 8-2.1-1.6C18.8 22.2 15.3 24 12 24s-6.8-1.8-8.9-4.6L1 21l-1-8 8 2-2.2 1.4A7.6 7.6 0 0 0 10 19.3V12H5V9h5V7.46A4 4 0 0 1 12 0zm0 2.5a1.5 1.5 0 1 0 0 3 1.5 1.5 0 0 0 0-3z',
  pennant: 'M2 1h3v22H2zm5 1 16 6-16 6V9l7-1-7-1z',
  waves: 'M0 7c4 0 4-3 8-3s4 3 8 3 4-3 8-3v4c-4 0-4 3-8 3s-4-3-8-3-4 3-8 3zm0 9c4 0 4-3 8-3s4 3 8 3 4-3 8-3v4c-4 0-4 3-8 3s-4-3-8-3-4 3-8 3z'
};
const mark = name => `<svg class="marine-mark" viewBox="0 0 24 24" aria-hidden="true" focusable="false"><path fill="currentColor" fill-rule="evenodd" d="${marineMarks[name]}"/></svg>`;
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
export function shell(path, content){return `<div class="topline"><span>NEW BEDFORD, MASSACHUSETTS</span><span>FREE SHIPPING ON ALL ORDERS / EST. 1939</span></div><header><a href="/" aria-label="NBSS home">${logo}</a><button class="menu" aria-expanded="false">Menu <span>+</span></button><nav aria-label="Main navigation"><a href="/" ${path === '/' ? 'aria-current="page"' : ''}>Home</a><a href="/shop" ${path === '/shop' || path.startsWith('/products/') ? 'aria-current="page"' : ''}>Shop</a><a href="/about" ${path === '/about' ? 'aria-current="page"' : ''}>About</a><a href="/contact" ${path === '/contact' ? 'aria-current="page"' : ''}>Contact</a></nav><a class="store-link" href="${base}/cart">Bag <span>↗</span></a></header><main id="main" tabindex="-1">${content}</main><footer><div class="footer-main"><div><a href="/">${logo}</a><p>Serving New Bedford’s fishing fleet since 1939.</p></div><div><h3>Explore</h3><a href="/shop">Shop all</a><a href="/about">Our story</a><a href="/contact" ${path === '/contact' ? 'aria-current="page"' : ''}>Contact</a></div><div><h3>Find us</h3><p>108 Front Street<br>New Bedford, MA 02740</p><a href="mailto:help@nbshipsupply.com">help@nbshipsupply.com</a><a href="tel:+15089942961">(508) 994-2961</a></div><div><h3>Customer service</h3><a href="${base}/policies/refund-policy">Returns</a><a href="${base}/policies/privacy-policy">Privacy</a><a href="${base}/policies/terms-of-service">Terms</a><a href="${base}/policies/contact-information">Contact information</a></div></div><div class="footer-bottom"><span>© ${new Date().getFullYear()} NEW BEDFORD SHIP SUPPLY</span><span>41°38′ N / 70°55′ W</span></div></footer>`;}
const carouselControls = label => `<div class="hero-control" hidden>
  <button type="button" data-slide="-1" aria-label="Previous ${label}">←</button>
  <button type="button" data-slide="1" aria-label="Next ${label}">→</button>
  <button type="button" data-play aria-label="Pause slideshow">Ⅱ</button>
</div>`;
const featuredProducts = catalog.filter(p => featuredHandles.has(p.handle));

function hero({title, image, alt, label, description, action, carousel, product, feature}) {
  return `<section class="storefront-hero${product ? ' item-hero' : ''}${feature ? ' gear-hero' : ''}"
    ${carousel ? `data-carousel="${carousel}" aria-label="${feature ? 'Featured gear' : 'New Bedford waterfront photos'}"` : ''}>
    <div class="hero-photo">${picture(image, alt, 'hero-image', true)}</div>
    ${carousel === 'home' ? `<p class="hero-caption" data-photo-caption>${esc(alt)}</p>` : ''}
    <div class="hero-chart">${mark('compass')}<span>NEW BEDFORD HARBOR<br>41°38′ N / 70°55′ W</span></div>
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
  [1, 2249, 'An old New Bedford Ship Supply canvas sack'],
  [3, 1930, 'Heavy fishing chain and gear on a boat'],
  [2, 1016, 'A gloved hand working with a chain and hook'],
  [4, 1011, 'A work glove holding steel shackles'],
  [5, 2212, 'Coils of green rope']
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
    <div class="atlas-grid">${homeCollections.map(([category, id, alt], index) => `
      <a class="atlas-item atlas-${index}" href="${link(category)}#gear">
        ${photo(id, alt)}<div class="atlas-label">${mark(['pennant','anchor','waves','compass','pennant'][index])}<h3>${cats[category]}</h3><b aria-hidden="true">↗</b></div>
      </a>`).join('')}
    </div>
  </section>
  <section class="harbor-feature section">
    <div class="harbor-copy">
      <p class="eyebrow">${mark('waves')} The working waterfront</p>
      <h2>Every trip starts here.</h2>
      <p>From above, you can see how close Front Street is to the fleet. Down at the docks, it’s all lines, steel, and people getting a boat ready to leave. That’s the New Bedford waterfront our shop has served since 1939.</p>
    </div>
    ${captioned(2259, 'Panoramic view of the New Bedford waterfront', 'New Bedford Harbor', '41°38′ N / 70°55′ W', 'compass')}
  </section>
  <section class="section dock-notes">
    <div class="section-head"><div><p class="eyebrow">${mark('pennant')} Around the harbor</p><h2>At the docks.</h2></div></div>
    <div class="dock-grid">
      ${captioned(2048, 'Working boats and equipment at a New Bedford boatyard', 'In the boatyard', 'WORKBOATS AND EQUIPMENT ASHORE', 'anchor')}
      ${captioned(1642, 'Sunlight behind the rigging of docked fishing vessels', 'Sun through the rigging', 'FISHING VESSELS TIED UP IN PORT', 'waves')}
    </div>
  </section>
  <section class="visit-band">
    ${mark('anchor')}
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
      ${captioned(1305, 'New Bedford Ship Supply lettering on a truck door', 'The company truck', 'HAND-LETTERED DOOR', 'compass')}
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
