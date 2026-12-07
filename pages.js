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
export const homeSlides = [
  [2260, 'Fishing vessels docked in New Bedford Harbor, seen from above'],
  [1642, 'Sunlight behind the rigging of docked fishing vessels'],
  [1926, 'Commercial fishing vessels tied up at the pier'],
  [1639, 'A view of the coastline and harbor from above'],
  [2044, 'A metal fishing dredge suspended over the wharf'],
  [1934, 'Fishing vessel and rigging seen from the dock'],
  [1629, 'The Front Street waterfront at dusk'],
  [1932, 'Working vessels and fishing gear along the dock'],
  [1632, 'New Bedford and its fishing fleet from above'],
  [1305, 'New Bedford Ship Supply lettering on a truck door'],
  [2009, 'Lines and equipment on a fishing boat deck'],
  [1634, 'The New Bedford Ship Supply storefront sign from above'],
  [2053, 'Wood-paneled office inside the ship supply building'],
  [2184, 'Old timber and a window inside the ship supply building'],
  [1036, 'A steel shackle held up inside the chandlery'],
  [2259, 'Panoramic view of the New Bedford waterfront']
].map(([id, alt]) => ({src: imagePath(id), alt}));

const link = category => category ? `/shop?category=${category}` : '/shop';
const productPath = p => `/products/${p.handle}`;
const currency = new Intl.NumberFormat('en-US', {style:'currency', currency:'USD'});
const price = p => `${p.from ? 'From ' : ''}${currency.format(p.price)}`;
const logo=`<img class="logo" src="/images/nbss-logo.png" alt="New Bedford Ship Supply, established 1939">`;
export function shell(path, content){return `<div class="topline"><span>NEW BEDFORD, MASSACHUSETTS</span><span>FREE SHIPPING ON ALL ORDERS / EST. 1939</span></div><header><a href="/" aria-label="NBSS home">${logo}</a><button class="menu" aria-expanded="false">Menu <span>+</span></button><nav aria-label="Main navigation"><a href="/" ${path === '/' ? 'aria-current="page"' : ''}>Home</a><a href="/shop" ${path === '/shop' || path.startsWith('/products/') ? 'aria-current="page"' : ''}>Shop</a><a href="/about" ${path === '/about' ? 'aria-current="page"' : ''}>About</a><a href="/contact" ${path === '/contact' ? 'aria-current="page"' : ''}>Contact</a></nav><a class="store-link" href="${base}/cart">Bag <span>↗</span></a></header><main id="main" tabindex="-1">${content}</main><footer><div class="footer-main"><div><a href="/">${logo}</a><p>Serving New Bedford’s fishing fleet since 1939.</p></div><div><h3>Explore</h3><a href="/shop">Shop all</a><a href="/about">Our story</a><a href="/contact" ${path === '/contact' ? 'aria-current="page"' : ''}>Contact</a></div><div><h3>Find us</h3><p>108 Front Street<br>New Bedford, MA 02740</p><a href="mailto:help@nbshipsupply.com">help@nbshipsupply.com</a><a href="tel:+15089942961">(508) 994-2961</a></div><div><h3>Customer service</h3><a href="${base}/policies/refund-policy">Returns</a><a href="${base}/policies/privacy-policy">Privacy</a><a href="${base}/policies/terms-of-service">Terms</a><a href="${base}/policies/contact-information">Contact information</a></div></div><div class="footer-bottom"><span>© ${new Date().getFullYear()} NEW BEDFORD SHIP SUPPLY</span><span>41°38′ N / 70°55′ W</span></div></footer>`;}
function hero({title, image, alt, label, description, action, carousel = false, product = false}) {
  return `<section class="storefront-hero ${product ? 'item-hero' : ''}" ${carousel ? 'id="home-carousel" aria-label="New Bedford waterfront photos"' : ''}>
    <div class="hero-photo">${picture(image, alt, 'hero-image', true)}</div>
    <div class="hero-copy">
      ${label ? `<div class="eyebrow"><span class="signal"></span>${label}</div>` : ''}
      <h1>${title}</h1>
      ${description ? `<p>${description}</p>` : ''}
      ${action ? `<a class="button red" href="${action[0]}">${action[1]}</a>` : ''}
    </div>
    <aside class="hero-rail" aria-label="New Bedford, Massachusetts, established 1939">
      <span>NEW BEDFORD / MA</span>
      ${carousel ? `<div class="hero-control" hidden>
        <button type="button" data-slide="-1" aria-label="Previous photo">←</button>
        <button type="button" data-slide="1" aria-label="Next photo">→</button>
        <button type="button" data-play aria-label="Pause slideshow">Ⅱ</button>
      </div>` : ''}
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
    action:['/shop', 'Shop gear'],
    carousel:true
  })}
  <section class="section">
    <div class="section-head"><h2>Shop by category</h2><a class="text-link" href="/shop">Shop all gear</a></div>
    <div class="atlas-grid">${homeCollections.map(([category, id, alt], index) => `
      <a class="atlas-item atlas-${index}" href="${link(category)}#gear">
        ${photo(id, alt)}<div class="atlas-label"><h3>${cats[category]}</h3><b aria-hidden="true">↗</b></div>
      </a>`).join('')}
    </div>
  </section>
  <section class="dispatch">
    <div class="dispatch-copy">
      <h2>108 FRONT<br>STREET.</h2>
      <p>We’ve outfitted New Bedford’s fishing fleet since 1939. Three generations in, you can still come down to Front Street and ring the bell.</p>
      <a class="button outline" href="/about">Our story</a>
    </div>
    <div class="dispatch-pictures">
      ${photo(2201, 'An archival photograph on the wall at New Bedford Ship Supply')}
      ${photo(1024, 'A gloved hand holding a steel shackle above fishing rope')}
    </div>
  </section>`;
}

export function shop(state = {}) {
  const {category = 0, query = ''} = state;
  return `${hero({
    title:'GEAR.',
    image:imagePath(2048),
    alt:'Working boats and equipment at a New Bedford boatyard',
    description:'Hats, tees, sweatshirts and workwear from New Bedford Ship Supply.',
    action:['#gear', 'Browse gear']
  })}
  <section class="section shop" id="gear" aria-label="Shop gear">
    <div class="shop-bar">
      <div class="categories" aria-label="Product categories">${categoryOrder.map(id =>
        `<a href="${shopLink({...state, category:id})}#gear" data-category="${id}" class="${category === id ? 'active' : ''}" ${category === id ? 'aria-current="page"' : ''}>${cats[id]}</a>`
      ).join('')}</div>
      <div class="shop-controls">
        <label>Search<input id="search" type="search" placeholder="Search gear" value="${esc(query)}"></label>
        <label>Sort by<select id="sort"><option value="featured">Featured</option><option value="low">Price: low to high</option><option value="high">Price: high to low</option><option value="name">Name A–Z</option></select></label>
      </div>
    </div>
    <p class="result-count" role="status" id="result-count">${matchingProducts(state).length} products</p>
    <div id="results">${results(state)}</div>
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

function productSection(title, products, className = '') {
  if (!products.length) return '';
  return `<section class="shop-group ${className}">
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
  const featured = list.filter(p => featuredHandles.has(p.handle) && !newHandles.has(p.handle));
  const remainder = list.filter(p => !newHandles.has(p.handle) && !featuredHandles.has(p.handle));
  return productSection('Featured', featured, 'shop-featured') +
    productSection('New Products', arrivals) +
    productSection('More Gear', remainder);
}

export function about() {
  return `${hero({
    title:'OUR HISTORY.',
    image:'/images/history-hero.jpg',
    alt:'Shackles and rigging inside the New Bedford Ship Supply chandlery',
    description:'Provisioning the Bold for Three Generations',
    action:['#history', 'Read our history']
  })}
  <section class="section about-body" id="history">
    <div class="eyebrow">108 FRONT STREET / MASSACHUSETTS</div>
    <div class="about-pair">
      <section><h2>The Chandlery</h2>
        <p><strong>Chandlery</strong> (noun): A shop that outfits ships with all they need—gear, ropes, tools, food, and more. From its candle-making roots, it's now a one-stop store for sailors.<br><br>For 85 years, New Bedford Ship Supply has proudly equipped New Bedford’s fishing community with the essentials they need to thrive.  Our commitment to quality, reliability, and authenticity is the cornerstone of our brand, then and now.</p>
        ${photo(1001, 'New Bedford Ship Supply storefront on Front Street')}
      </section>
      <section><h2>Who We Are</h2>
        <p>For 85 years, New Bedford Ship Supply has proudly served the maritime community with a team of dedicated professionals who've made serving the fleet their life's work. Our veteran staff members, some with over 40 years of experience, represent the best in their fields. Now in its third generation of ownership, NBSS continues this tradition of excellence while adapting to serve today's commercial fishing industry, maintaining our promise that there's always someone here who knows exactly what you need.</p>
        ${picture('/images/history-crew.jpg', 'New Bedford Ship Supply cap hanging in a window')}
      </section>
    </div>
    <a class="button red" href="/shop">Shop the collection ↗</a>
  </section>`;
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

export function contact(){return `${hero({
  title:'CONTACT.',
  image:imagePath(1006),
  alt:'The New Bedford Ship Supply building and sign viewed from Front Street',
  description:'108 Front Street, New Bedford, MA',
  action:['#visit', 'Visit or get in touch']
})}<section class="section contact" id="visit"><div><h2>Visit the shop.</h2><p>108 Front Street<br>New Bedford, MA 02740</p><a class="text-link" href="https://www.google.com/maps/search/?api=1&query=108+Front+Street+New+Bedford+MA">Get directions ↗</a><p>Find us near Pier 3. Visitors are welcome to ring the bell for assistance.</p><h2>Call or email us.</h2><p><a href="tel:+15089942961">(508) 994-2961</a></p><a href="mailto:help@nbshipsupply.com">help@nbshipsupply.com</a><div class="visit-photo">${photo(1008, 'The ring-for-service sign at 108 Front Street')}</div></div><form id="contact-form"><label>Your name<input name="name" required autocomplete="name"></label><label>Email address<input name="email" type="email" required autocomplete="email"></label><label>Phone number (optional)<input name="phone" type="tel" autocomplete="tel"></label><label>Message<textarea name="message" required rows="6"></textarea></label><button class="button red" type="submit">Open email draft ↗</button><p>This opens your email application. You can review your message before sending.</p></form></section>`}
