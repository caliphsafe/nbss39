import catalog from './catalog.js';

const base = 'https://nbshipsupply.com';
const cats = ['All', 'Tops', 'Outerwear', 'Bottoms', 'Headwear', 'Youth'];
const categoryOrder = [0, 1, 3, 2, 4, 5];
const featuredHandles = new Set([
  'nbss-classic-crewneck-t-shirt', 'nbss-shackle-jogger-sweatpants',
  'nbss-x-carhartt-rain-defender-hoodie', 'nbss-shackle-trucker-hat-in-navy'
]);
const esc = value => String(value).replace(/[&<>"']/g, char =>
  ({'&':'&amp;', '<':'&lt;', '>':'&gt;', '"':'&quot;', "'":'&#39;'})[char]);
const imagePath = id => `/images/2021_03_nbss_${id}.jpg`;
const photo = (src, alt, className = '', eager = false) =>
  `<div class="photo ${className}"><img src="${src}" alt="${esc(alt)}" loading="${eager ? 'eager' : 'lazy'}"${eager ? ' fetchpriority="high"' : ''}></div>`;
const link = category => category ? `/shop?category=${category}` : '/shop';
const productPath = product => `/products/${product.handle}`;
const currency = new Intl.NumberFormat('en-US', {style:'currency', currency:'USD'});
const price = p => `${p.from ? 'From ' : ''}${currency.format(p.price)}`;
const logo = '<img class="logo" src="/images/nbss-logo.png" width="1200" height="280" alt="New Bedford Ship Supply">';
const arrow = '<svg viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="1.35"><path d="M3 12h17m-6-6 6 6-6 6"/></svg>';
const bag = '<svg viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="1.35"><path d="M4 8h16l1 13H3L4 8zm5 0V6a3 3 0 0 1 6 0v2"/></svg>';
const menuIcon = '<svg viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="1.35"><path d="M3 8h18M3 16h18"/></svg>';

export const homeSlides = [
  [1926, 'Red-hulled fishing vessels tied up in New Bedford Harbor'],
  [1642, 'Sunlight silhouettes the fishing rigs at the dock'],
  [2260, 'Fishing boats and wharves seen from above']
].map(([id, alt]) => ({src:imagePath(id), alt}));

export function shell(path, content) {
  const nav = [['/', 'Home'], ['/shop', 'Shop'], ['/about', 'About'], ['/contact', 'Contact']];
  return `<div class="topline">Free shipping on all orders</div>
  <header class="site-header">
    <button class="menu" type="button" aria-expanded="false" aria-controls="site-nav" aria-label="Toggle navigation">${menuIcon}</button>
    <a class="brand" href="/" aria-label="New Bedford Ship Supply home">${logo}</a>
    <nav id="site-nav" aria-label="Main navigation">${nav.map(([url, name]) =>
      `<a href="${url}" ${url === path || (url === '/shop' && path.startsWith('/products/')) ? 'aria-current="page"' : ''}>${name}</a>`).join('')}</nav>
    <a class="store-link" aria-label="Shopping bag" href="${base}/cart">${bag}<span>Bag</span></a>
  </header>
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

function card(p) {
  return `<a class="product-card" href="${productPath(p)}">
    ${photo(p.image, p.name, 'product-image')}
    <div class="product-label"><h3>${esc(p.name)}</h3><span>${price(p)}</span></div>
  </a>`;
}

const collections = [
  [1, 'tops.jpg', 'Navy NBSS hoodie folded on wood'],
  [3, 'bottoms.jpg', 'Tall black deck boots with red bands'],
  [4, 'headwear.jpg', 'Olive NBSS cap with an embroidered helm'],
  [2, 'outerwear.jpg', 'Orange foul-weather outerwear'],
  [5, 'youth.jpg', 'Youth NBSS hoodie']
];

export function home() {
  const first = homeSlides[0];
  return `<section class="campaign" data-carousel="home" aria-label="Scenes from New Bedford Harbor">
    ${photo(first.src, first.alt, 'hero-image', true)}
    <div class="campaign-content">
      <p class="eyebrow">New Bedford Ship Supply · Est. 1939</p>
      <h1>Made of<br>the Ocean.</h1>
      <a class="button button-light" href="/shop">Explore the collection ${arrow}</a>
    </div>
    <div class="campaign-meta"><p data-photo-caption>${first.alt}</p>
      <div class="hero-control" hidden>
        <button type="button" data-slide="-1" aria-label="Previous photograph">${arrow}</button>
        <button type="button" data-play aria-label="Pause slideshow">Pause</button>
        <button type="button" data-slide="1" aria-label="Next photograph">${arrow}</button>
      </div>
    </div>
  </section>
  <section class="section" aria-labelledby="featured-title">
    <div class="section-heading"><div><p class="eyebrow">New Bedford Ship Supply</p><h2 id="featured-title">From the shop.</h2></div><a class="text-link" href="/shop">Explore all gear ${arrow}</a></div>
    <div class="product-grid">${catalog.filter(p => featuredHandles.has(p.handle)).map(card).join('')}</div>
  </section>
  <section class="collection-section" aria-labelledby="categories">
    <div class="section-heading"><h2 id="categories">Shop by category.</h2></div>
    <div class="collection-grid">${collections.map(([category, file, alt]) => `<a class="collection collection-${category}" href="${link(category)}#gear">
      ${photo('/images/' + file, alt)}
      <div><h3>${cats[category]}</h3>${arrow}</div>
    </a>`).join('')}</div>
  </section>
  <section class="editorial home-story">
    ${photo(imagePath(1629), 'Front Street and the New Bedford waterfront at dusk')}
    <div class="editorial-content"><p class="eyebrow">108 Front Street</p><h2>Three generations<br>on the waterfront.</h2>
      <p>We’ve outfitted New Bedford’s fishing fleet since 1939. Some of the people behind our counter have spent more than 40 years helping crews get ready to head out.</p>
      <a class="text-link" href="/about">Read our story ${arrow}</a>
    </div>
  </section>`;
}

export const gearBackdrop = imagePath(1932);

export function shop(state = {}) {
  const {category = 0, query = ''} = state;
  return `<section class="editorial shop-intro">
    <div class="editorial-content"><p class="eyebrow">New Bedford Ship Supply</p><h1>Gear.</h1><p>Apparel and accessories from Front Street.</p></div>
    ${photo(gearBackdrop, 'Fishing boats and rigging along the working waterfront', '', true)}
  </section>
  <div class="section shop-catalog" id="gear">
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
  return `<section class="editorial about-intro">
    ${photo(imagePath(1001), 'The New Bedford Ship Supply chandlery on Front Street', '', true)}
    <div class="editorial-content">
      <p class="eyebrow">New Bedford · Since 1939</p><h1>Before the boats<br>go out.</h1>
      <p>For three generations, crews have stopped at 108 Front Street to get ready for the water.</p>
    </div>
  </section>
  <section class="section history-story">
    <div><p class="eyebrow">The chandlery</p><h2>Everything for the trip.</h2>
      <p>A boat getting ready to head out needs enough rope, the right gear and tools, and food for the crew. A chandlery brings all of that together. Its name goes back to candle making, long before the job came to mean outfitting a ship.</p>
      <p>We’ve been doing that work on Front Street since 1939. Every trip starts at the dock, and what the crew takes with them matters once they’re out there.</p></div>
    <figure>${photo('/images/history-hero.jpg', 'Shackles and rigging in the chandlery')}<figcaption>Inside the chandlery</figcaption></figure>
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

export function product(p) {
  const first = p.variants.find(v => v.available) || p.variants[0];
  return `<section class="section product-detail">
    <a class="text-link breadcrumb" href="${link(p.cat)}#gear">Shop / ${cats[p.cat]}</a>
    <div class="product-detail-layout">
      ${photo(p.image, p.name, 'product-detail-image', true)}
      <div class="product-info">
        <p class="eyebrow">${cats[p.cat]}</p>
        <h1>${esc(p.name)}</h1>
        <p id="variant-price" role="status">${currency.format(first.price)}</p>
        ${p.variants.length > 1 ? `<label for="variant">Options</label>
          <select id="variant">${p.variants.map(v => `<option value="${v.id}" data-price="${currency.format(v.price)}"
            ${v.id === first.id ? 'selected' : ''}> ${esc(v.name)}${v.available ? '' : ' (Sold out)'}</option>`).join('')}</select>` : ''}
        <a class="button" id="purchase" href="${p.url}?variant=${first.id}" data-url="${p.url}">Shop on nbshipsupply.com ${arrow}</a>
        <details class="product-description" open><summary>Product details</summary>${p.description.map(line => `<p>${esc(line)}</p>`).join('')}</details>
      </div>
    </div>
  </section>`;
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
