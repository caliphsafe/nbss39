import catalog from './catalog.js';

const base='https://nbshipsupply.com';
const photos=[2260,1932,2249,2252,2259,1001,1008,1011,1926,1930].map(n=>`/images/2021_03_nbss_${n}.jpg`);
const cats=['All','T-Shirts & Long Sleeves','Hoodies & Sweatshirts','Pants','Hats & Beanies','Youth'];

const esc=s=>String(s).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const photoLabels = [
  'Fishing vessels docked in New Bedford Harbor, seen from above',
  'Fishing gear and vessels along the New Bedford waterfront',
  'A worn New Bedford Ship Supply sack',
  'Shackles hanging inside the chandlery',
  'Aerial view of the New Bedford waterfront',
  'New Bedford Ship Supply storefront on Front Street',
  'The ring-for-service sign at 108 Front Street',
  'A gloved hand holding steel shackles',
  'Commercial fishing vessels tied up at the pier',
  'Heavy fishing chain and gear piled on a boat'
];
const picture = (src, alt, cls = '', eager = false) =>
  `<div class="photo ${cls}"><img src="${src}" alt="${esc(alt)}" loading="${eager ? 'eager' : 'lazy'}"><span class="image-fallback" aria-hidden="true">NBSS<span> / 1939</span></span></div>`;
const photo = (i, cls = '', eager = false) => picture(photos[i], photoLabels[i], cls, eager);
const link = category => category ? `/shop?category=${category}` : '/shop';
const productPath = p => `/products/${p.handle}`;
const currency = new Intl.NumberFormat('en-US', {style:'currency', currency:'USD'});
const price = p => `${p.from ? 'From ' : ''}${currency.format(p.price)}`;
const logo=`<img class="logo" src="/images/nbss-logo.png" alt="New Bedford Ship Supply, established 1939">`;
export function shell(path, content){return `<div class="topline"><span>NEW BEDFORD, MASSACHUSETTS</span><span>FREE SHIPPING ON ALL ORDERS / EST. 1939</span></div><header><a href="/" aria-label="NBSS home">${logo}</a><button class="menu" aria-expanded="false">Menu <span>+</span></button><nav aria-label="Main navigation"><a href="/" ${path === '/' ? 'aria-current="page"' : ''}>Home</a><a href="/shop" ${path === '/shop' || path.startsWith('/products/') ? 'aria-current="page"' : ''}>Shop</a><a href="/about" ${path === '/about' ? 'aria-current="page"' : ''}>About</a><a href="/contact" ${path === '/contact' ? 'aria-current="page"' : ''}>Contact</a></nav><a class="store-link" href="${base}/cart">Bag <span>↗</span></a></header><main id="main" tabindex="-1">${content}</main><footer><div class="footer-main"><div><a href="/">${logo}</a><p>Born on the waterfront.<br>Made part of everyday life.</p></div><div><h3>Explore</h3><a href="/shop">Shop all</a><a href="/about">Our story</a><a href="/contact" ${path === '/contact' ? 'aria-current="page"' : ''}>Contact</a></div><div><h3>Find us</h3><p>108 Front Street<br>New Bedford, MA 02740</p><a href="mailto:help@nbshipsupply.com">help@nbshipsupply.com</a><a href="tel:+15089942961">(508) 994-2961</a></div><div><h3>Customer service</h3><a href="${base}/policies/refund-policy">Returns</a><a href="${base}/policies/privacy-policy">Privacy</a><a href="${base}/policies/terms-of-service">Terms</a><a href="${base}/policies/contact-information">Contact information</a></div></div><div class="footer-bottom"><span>© ${new Date().getFullYear()} NEW BEDFORD SHIP SUPPLY</span><span>41°38′ N / 70°55′ W</span></div></footer>`;}
const campaigns=[['MADE OF<br>THE ATLANTIC.','01 / THE ATLANTIC EDIT','The waterfront is in our DNA.',0],['THE PORT.<br>THE PEOPLE.','02 / FRONT STREET','New Bedford is more than a place.',4],['BUILT FOR<br>THE EVERYDAY.','03 / THE UNIFORM','Maritime roots. Everyday wear.',2]];
export function hero(slide = 0){let [h,k,p,i]=campaigns[slide];return `<section class="hero atlantic" data-campaign="${slide}"><div class="hero-photo">${photo(i,'hero-image',true)}<div class="photo-caption"><span>NBSS / FIELD NOTES</span><span>0${slide+1} / 03</span></div></div><div class="hero-copy"><div class="eyebrow"><span class="signal"></span> ${k}</div><h1>${h}</h1><p>${p}</p><a class="button red" href="/shop">Shop the collection <span>↗</span></a></div><aside class="hero-rail"><span>NEW BEDFORD / MA</span><div class="hero-control"><button data-slide="-1" aria-label="Previous campaign">←</button><button data-slide="1" aria-label="Next campaign">→</button></div><span>EST. 1939</span></aside></section>`}
function card(p) {
  return `<a class="product" href="${productPath(p)}">
    <div class="product-image"><img src="${p.image}" alt="${esc(p.name)}" loading="lazy"></div>
    <div class="product-info"><span>${esc(cats[p.cat])}</span><h3>${esc(p.name)}</h3>
    <p>${price(p)} <span aria-hidden="true">↗</span></p></div>
  </a>`;
}
export function home(){return `<div class="masthead"><span>THE ATLANTIC EDIT</span><span>41°38′ N / 70°55′ W</span><span>VOL. 01 / NBSS</span></div><div id="hero">${hero()}</div><section class="manifesto"><span class="eyebrow">01 / THE ORIGIN</span><h2>FROM A WORKING PORT.<br><em>NOT A BOARDROOM.</em></h2><div><p>Born on the New Bedford waterfront in 1939. Our roots are in the people who make their living at sea.</p><a class="text-link" href="/about">Read our story ↗</a></div></section><section class="section atlas"><div class="section-head"><div><div class="eyebrow">02 / THE UNIFORM</div><h2>Dress for the day.</h2></div><a class="text-link" href="/shop">Shop all ↗</a></div><div class="atlas-grid">${[1,2,4,3,5].map((c,i)=>`<a class="atlas-item atlas-${i}" href="${link(c)}">${photo([2,3,7,9,1][i])}<div class="atlas-label"><span>0${i+1} / COLLECTION</span><h3>${cats[c]}</h3><b>↗</b></div></a>`).join('')}</div></section><section class="featured section"><div class="section-head"><div><div class="eyebrow">03 / THE GOODS</div><h2>Port essentials.</h2></div><a class="text-link" href="/shop">All products ↗</a></div><div class="product-grid">${[9,3,10,6].map(i=>card(catalog[i])).join('')}</div></section><section class="dispatch"><div class="dispatch-copy"><div class="eyebrow">04 / FROM FRONT STREET</div><h2>THE SEA<br>IS IN US.</h2><p>Generations of maritime heritage. One unmistakable home.</p><a class="button outline" href="/about">Meet NBSS ↗</a></div><div class="dispatch-pictures">${photo(8)}${photo(6)}<span>NEW BEDFORD, MASSACHUSETTS / EST. 1939</span></div></section>`}
export function shop(state = {}){const {category = 0, query = ''} = state;return `<section class="shop-title"><div class="eyebrow">NBSS / THE COLLECTION</div><h1>THE UNIFORM.</h1><p>Maritime heritage. Everyday essentials. Free shipping on all orders.</p></section><section class="section shop"><div class="shop-controls"><label>Search products<input id="search" type="search" placeholder="Search the collection" value="${esc(query)}"></label><label>Sort by<select id="sort"><option value="featured">Featured</option><option value="low">Price: low to high</option><option value="high">Price: high to low</option><option value="name">Name A–Z</option></select></label></div><div class="categories" aria-label="Product categories">${cats.map((c,i)=>`<a href="${shopLink({...state, category:i})}" data-category="${i}" class="${category===i?'active':''}" ${category===i?'aria-current="page"':''}>${c}</a>`).join('')}</div><p class="result-count" role="status" id="result-count">${matchingProducts(state).length} products</p><div id="results">${results(state)}</div></section>`}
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

export function results(state) {
  const list = matchingProducts(state);
  return list.length
    ? `<div class="product-grid">${list.map(card).join('')}</div>`
    : '<p>No matching products. Try another search.</p>';
}

export function about() {
  return `<section class="about-hero">
    ${picture('/images/history-hero.jpg', 'Shackles and rigging inside the New Bedford Ship Supply chandlery', '', true)}
    <div><div class="eyebrow">OUR STORY / EST. 1939</div><h1>THE PORT<br>WE CALL HOME.</h1>
    <p>Provisioning the Bold for Three Generations</p></div>
  </section>
  <section class="section about-body">
    <div class="eyebrow">108 FRONT STREET / MASSACHUSETTS</div>
    <div class="about-pair">
      <section><h2>The Chandlery</h2>
        <p><strong>Chandlery</strong> (noun): A shop that outfits ships with all they need—gear, ropes, tools, food, and more. From its candle-making roots, it's now a one-stop store for sailors.<br><br>For 85 years, New Bedford Ship Supply has proudly equipped New Bedford’s fishing community with the essentials they need to thrive.  Our commitment to quality, reliability, and authenticity is the cornerstone of our brand, then and now.</p>
        ${photo(5)}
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
  return `<section class="section product-detail">
    <a class="text-link" href="${link(p.cat)}">Back to ${cats[p.cat]}</a>
    <div class="product-detail-layout">
      <div class="product-image"><img src="${p.image}" alt="${esc(p.name)}"></div>
      <div>
        <div class="eyebrow">${esc(cats[p.cat])}</div>
        <h1>${esc(p.name)}</h1>
        <p id="variant-price" role="status">${currency.format(first.price)}</p>
        <div class="product-description">${p.description.map(line => `<p>${esc(line)}</p>`).join('')}</div>
        ${p.variants.length > 1 ? `<label for="variant">Options</label>
          <select id="variant">${p.variants.map(v => `<option value="${v.id}" data-price="${currency.format(v.price)}"
            ${v.id === first.id ? 'selected' : ''}>${esc(v.name)}${v.available ? '' : ' (Sold out)'}</option>`).join('')}</select>` : ''}
        <a class="button red" id="purchase" href="${p.url}?variant=${first.id}" data-url="${p.url}">View on NBSS Shopify ↗</a>
      </div>
    </div>
  </section>`;
}

export function contact(){return `<section class="shop-title"><div class="eyebrow">NBSS / FRONT STREET</div><h1>FRONT STREET.</h1><p>We are here to help.</p></section><section class="section contact"><div><h2>Visit the shop.</h2><p>108 Front Street<br>New Bedford, MA 02740</p><a class="text-link" href="https://www.google.com/maps/search/?api=1&query=108+Front+Street+New+Bedford+MA">Get directions ↗</a><p>Find us near Pier 3. Visitors are welcome to ring the bell for assistance.</p><h2>Call or email us.</h2><p><a href="tel:+15089942961">(508) 994-2961</a></p><a href="mailto:help@nbshipsupply.com">help@nbshipsupply.com</a></div><form id="contact-form"><label>Your name<input name="name" required autocomplete="name"></label><label>Email address<input name="email" type="email" required autocomplete="email"></label><label>Phone number (optional)<input name="phone" type="tel" autocomplete="tel"></label><label>Message<textarea name="message" required rows="6"></textarea></label><button class="button red" type="submit">Open email draft ↗</button><p>This opens your email application. You can review your message before sending.</p></form></section>`}
