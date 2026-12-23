import catalog from './catalog.js';
import {
  colorOption,
  colorKey,
  defaultVariant,
  labeledPhotos,
  parsePhotoLabel
} from './photo-labels.js';


export const base = 'https://nbshipsupply.com';
const cats = ['All', 'Tops', 'Outerwear', 'Bottoms', 'Headwear', 'Youth', 'Shop Goods'];
const sections = [
  ['best-sellers', 'Best Sellers', () => true],
  ['hats', 'Headwear', p => p.cat === 4],
  ['outerwear', 'Outerwear', p => p.cat === 2],
  ['shirts', 'Tops', p => p.cat === 1],
  ['bottoms', 'Bottoms', p => p.cat === 3],
  ['shop-goods', 'Shop Goods', p => p.cat === 6]
];
const sectionLink = slug => slug === 'shop-goods' ? '/supplies' : `/shop?collection=${slug}#gear`;
const apparelCollections = sections.filter(([slug]) => slug !== 'best-sellers' && slug !== 'shop-goods');
const categoryCollections = {1:'shirts', 2:'outerwear', 3:'bottoms', 4:'hats', 6:'shop-goods'};
const featuredHandles = new Set([
  'nbss-classic-crewneck-t-shirt', 'nbss-shackle-jogger-sweatpants',
  'nbss-x-carhartt-rain-defender-hoodie', 'nbss-shackle-trucker-hat-in-navy'
]);
export const esc = value => String(value).replace(/[&<>"']/g, char =>
  ({'&':'&amp;', '<':'&lt;', '>':'&gt;', '"':'&quot;', "'":'&#39;'})[char]);
const imagePath = id => `/images/2021_03_nbss_${id}.jpg`;
const outerwearImage = {src:'/images/outerwear.jpg', alt:'New Bedford Ship Supply outerwear'};
const topsImage = {src:'/images/tops.jpg', alt:'New Bedford Ship Supply tops'};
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
      <div class="predictive-search" data-predictive-search>
        <a class="icon-button" href="/search" aria-label="Search" aria-expanded="false" aria-controls="predictive-search-panel" data-search-trigger>${searchIcon}</a>
        <section class="predictive-search-panel" id="predictive-search-panel" aria-label="Product search" hidden>
          <form class="predictive-search-form" role="search" action="/search">
            <label class="visually-hidden" for="predictive-search-input">Search products</label>
            ${searchIcon}
            <input id="predictive-search-input" name="q" type="search" placeholder="Search products" autocomplete="off" enterkeyhint="search">
            <button type="button" class="icon-button" data-search-close aria-label="Close search">${closeIcon}</button>
          </form>
          <p class="predictive-search-status" role="status" aria-live="polite">Start typing to find products.</p>
          <ul class="predictive-search-results" aria-label="Matching products"></ul>
        </section>
      </div>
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
        <a href="/">Home</a>
        <a href="/shop">Shop</a>
        <div class="menu-subgroup">${sections.map(([slug, label]) => `<a href="${sectionLink(slug)}">${label}</a>`).join('')}</div>
        <a href="/about">About</a>
        <div class="menu-subgroup"><a href="/about">Our Story</a><a href="/supplies">Supplies &amp; Chandlery</a></div>
        <a href="/contact">Contact</a>
      </nav>
    </div>
  </dialog>
  ${drawer('bag-panel','Shopping bag',`<div class="drawer-inner" id="bag-content"></div>`)}
  ${drawer('quick-panel','Choose your options',`<div class="drawer-inner" id="quick-content"></div>`)}
  <main id="main" tabindex="-1">${content}</main>
  <footer class="site-footer">
    <div class="footer-main">
      <div><a href="/" aria-label="NBSS home">${logo}</a><p>New Bedford, Massachusetts<br>On Front Street since 1939.</p></div>
      <div><h2>Explore</h2><a href="/shop">Shop all gear</a><a href="/about">Our Story Since 1939</a><a href="/contact">Contact</a></div>
      <div><h2>Customer care</h2><a href="/policies/refund-policy">Returns</a><a href="/policies/privacy-policy">Privacy</a><a href="/policies/terms-of-service">Terms</a></div>
      <div><h2>Find us</h2><p>108 Front Street<br>New Bedford, MA 02740</p></div>
    </div>
    <div class="footer-bottom"><span>© ${new Date().getFullYear()} New Bedford Ship Supply</span><span>41°38′ N / 70°55′ W</span></div>
  </footer>`;
}

const mediaSrc = url => url ? url + (url.includes('?') ? '&' : '?') + 'width=1000' : '';
export function gallery(p) {
  const unique = new Map([p.sourceImage, ...(p.images || [])].filter(Boolean).map(url => [url.split('?')[0], url]));
  const images = [...unique.values()];
  return [p.image, ...images.filter(src=>src.split('?')[0]!==p.image.split('?')[0]).map(mediaSrc)];
}
export function colorGallery(
  p,
  color,
  preferredImage,
  strict = false
) {

  const index = p.options.findIndex(colorOption);

  const selectedColor = colorKey(color);

  const imageKey = src =>
    String(src || '').split('?')[0];

  const details = (p.photoDetails || [])
    .filter(photo => photo?.src)
    .map(photo => {

      const label = parsePhotoLabel(photo.alt);

      return {
        ...photo,
        color: label.color,
        view: label.view
      };

    });

  const matching = index >= 0 && selectedColor
    ? p.variants.filter(
        variant =>
          colorKey(variant.values[index]) ===
          selectedColor
      )
    : [];

  const matchingImages = new Set(
    matching
      .map(variant => imageKey(variant.image))
      .filter(Boolean)
  );

  const otherColorImages = new Set(
    index >= 0 && selectedColor
      ? p.variants
          .filter(variant =>
            colorKey(variant.values[index]) !==
            selectedColor
          )
          .map(variant => imageKey(variant.image))
          .filter(Boolean)
      : []
  );

  const findPhoto = src =>
    details.find(
      photo =>
        imageKey(photo.src) === imageKey(src)
    );

  const belongsToColor = src => {

    const photo = findPhoto(src);

    if (photo?.color) {
      return colorKey(photo.color) ===
        selectedColor;
    }

    return (
      matchingImages.has(imageKey(src)) &&
      !otherColorImages.has(imageKey(src))
    );

  };

  const selectedImage =
    preferredImage &&
    belongsToColor(preferredImage)
      ? preferredImage
      : matching.find(
          variant =>
            variant.image &&
            belongsToColor(variant.image)
        )?.image;

  const viewOrder = {
    Front: 0,
    Back: 1,
    Detail: 2,
    Photo: 3
  };

  const normalize = photo => ({
    src: mediaSrc(photo.src),
    alt: photo.alt || p.name,
    view: photo.view || 'Photo'
  });

  const organize = photos => {

    const seen = new Set();

    return photos
      .filter(photo => {

        if (!photo?.src) return false;

        const key = imageKey(photo.src);

        if (seen.has(key)) return false;

        seen.add(key);

        return true;

      })
      .map(normalize)
      .sort((a, b) =>
        (viewOrder[a.view] ?? 3) -
        (viewOrder[b.view] ?? 3)
      );

  };

  // Use the exact photographs assigned
  // to the selected color.

  if (selectedColor) {

    const assigned = labeledPhotos(
      details,
      color,
      selectedImage
    );

    if (assigned.length) {
      return organize(assigned);
    }

    // Fall back only to Shopify variant images
    // confirmed to belong to this color.

    const mapped = [
      selectedImage,
      ...matching.map(variant => variant.image)
    ]
      .filter(Boolean)
      .filter(belongsToColor)
      .map(src => {

        const photo = findPhoto(src);

        return {
          src,
          alt: photo?.alt || p.name,
          view: photo?.view || 'Photo'
        };

      });

    if (mapped.length) {
      return organize(mapped);
    }

    // Color selector thumbnails must never
    // use photographs from other colors.

    if (strict) {
      return [];
    }

    // General photographs are allowed only
    // when explicitly labeled as General.

    const general = details.filter(
      photo => !photo.color && photo.view
    ).filter(
      photo =>
        !otherColorImages.has(imageKey(photo.src))
    );

    if (general.length) {
      return organize(general);
    }

    // No confirmed photograph is available
    // for the selected color.

    return [{
      src: '/images/nbss-logo.png',
      alt: `Product photograph unavailable for ${color}`,
      view: 'Photo unavailable'
    }];

  }

  // Products without a selected color
  // retain their general product gallery.

  const general = labeledPhotos(
    details,
    '',
    preferredImage
  );

  if (general.length) {
    return organize(general);
  }

  if (strict) {
    return [];
  }

  const fallback = gallery(p).map(src => {

    const photo = findPhoto(src);

    return {
      src,
      alt: photo?.alt || p.name,
      view: photo?.view || 'Photo'
    };

  });

  return organize(fallback);

}

export function galleryMarkup(photos) {
  return photos.map(({src, alt, view}, i) => `
    <a
      class="photo product-detail-image${i === 0 ? ' is-active' : ''}"
      href="${esc(src)}"
      target="_blank"
      rel="noopener"
      data-gallery-slide="${i}"
      data-photo-view="${esc(view || 'Photo')}"
      aria-label="Enlarge ${esc(view || 'product')} image"
    >
      <img
        src="${esc(src)}"
        alt="${esc(alt)}"
        ${i === 0
          ? 'fetchpriority="high"'
          : 'loading="lazy" decoding="async"'
        }
      >

      <span class="product-photo-view">
        ${esc(view || 'Photo')}
      </span>

      <span class="product-photo-zoom" aria-hidden="true">
        <svg
          width="20"
          height="20"
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          stroke-width="1.5"
          stroke-linecap="round"
          stroke-linejoin="round"
        >
          <circle cx="10.5" cy="10.5" r="6.5"/>
          <path d="m16 16 5 5"/>
          <path d="M7.5 10.5h6M10.5 7.5v6"/>
        </svg>
      </span>
    </a>
  `).join('');
}

export function galleryThumbs(photos) {
  const totals = {};
  const counts = {};

  photos.forEach(photo => {
    const view = photo.view || 'Photo';
    totals[view] = (totals[view] || 0) + 1;
  });

  return photos.map(({src, alt, view}, i) => {
    const name = view || 'Photo';

    counts[name] = (counts[name] || 0) + 1;

    const label = name !== 'Detail' && totals[name] > 1
      ? name + ' ' + counts[name]
      : name;

    return `
      <button
        type="button"
        class="product-gallery-thumbnail${i === 0 ? ' is-active' : ''}"
        data-image="${esc(src)}"
        data-gallery-index="${i}"
        data-photo-view="${esc(name)}"
        aria-label="View ${esc(label)}"
        aria-pressed="${i === 0}"
      >
        <span class="product-thumbnail-image">
          <img
            src="${esc(src)}"
            alt="${esc(alt || label)}"
            loading="lazy"
            decoding="async"
          >
        </span>

        <span class="product-thumbnail-label">
          ${esc(label)}
        </span>
      </button>
    `;
  }).join('');
}

export function card(p) {
  const ci = p.options.findIndex(colorOption);

  const availableVariants = p.variants.filter(
    variant => variant.available
  );

  const soldOut = availableVariants.length === 0;

  const visibleColors = ci >= 0
    ? [
        ...new Set(
          availableVariants
            .map(variant => variant.values[ci])
            .filter(Boolean)
        )
      ]
    : [];

  const colors = visibleColors.length;

  const secondary = p.defaultColor
    ? colorGallery(p, p.defaultColor)[1]?.src
    : gallery(p)[1];

  const note = soldOut
    ? 'Sold out'
    : colors > 1
      ? colors + ' colors'
      : '';

  return `<article class="product-card${soldOut ? ' is-sold-out' : ''}">
    <div class="card-media">

      <a
        class="photo product-image"
        href="${productPath(p)}"
        aria-label="${esc(p.name)}"
      >
        <img
          src="${esc(p.image)}"
          alt="${esc(p.name)}"
          loading="lazy"
        >

        ${secondary
          ? `<img
              class="secondary-photo"
              src="${esc(secondary)}"
              alt=""
              loading="lazy"
            >`
          : ''
        }
      </a>

      <button
        class="quick-trigger icon-button"
        type="button"
        data-quick="${esc(p.handle)}"
        aria-label="${soldOut
          ? 'Sold out'
          : 'Choose options for ' + esc(p.name)
        }"
        ${soldOut ? 'disabled' : ''}
      >
        ${soldOut ? 'Sold out' : 'Choose options'}
      </button>

    </div>

    <a
      class="product-label"
      href="${productPath(p)}"
    >
      <h3>${esc(p.name)}</h3>
      <span>${price(p)}</span>
    </a>

    ${note
      ? `<p class="product-note${soldOut ? ' sold-out-note' : ''}">
          ${note}
        </p>`
      : ''
    }

  </article>`;
}

function merchandise(title, group, href) {
  if (!group.length) return '';
  return `<section class="section merchandise"><div class="section-heading"><h2>${title}</h2><a class="text-link" href="${href}">View all ${arrow}</a></div>
    <div class="product-grid">${group.map(card).join('')}</div></section>`;
}

function campaign(title, image, href, heading = 'h2') {
  return `<section class="campaign">
    <a class="campaign-media" href="${href}" tabindex="-1" aria-hidden="true">${photo(image.src, image.alt, '', heading === 'h1')}</a>
    <div class="campaign-content"><${heading}>${title}</${heading}>
      <a class="text-link" href="${href}">${heading === 'h1' ? 'Shop apparel' : 'Shop the collection'}</a>
    </div>
  </section>`;
}

const merchandisingRank = p => {
  const tag=(p.tags||[]).find(t=>/^NBSS_MERCH_RANK:/i.test(t));
  return tag ? Number(tag.split(':')[1]) || Infinity : Infinity;
};
const displayPriority = list => [...list].sort((a,b)=>merchandisingRank(a)-merchandisingRank(b)||0);
const categoryProducts = category => displayPriority(catalog.filter(p => p.cat === category));
const featuredProducts = () => displayPriority(catalog.filter(p=>p.cat!==5&&(p.tags||[]).includes('NBSS_FEATURED')));
export const collectionLabel = slug => sections.find(([key]) => key === slug)?.[1];

function rail(title, products, href = '/shop#gear') {
  return `<section class="campaign-rail" aria-label="${title}"><div class="product-grid">${products.map(card).join('')}</div>
    <div class="rail-footer"><a class="text-link" href="${href}">View all</a></div></section>`;
}

function shopCategories(interactive = false) {
  const images = {
    hats: {src:'/images/headwear.jpg', alt:'An NBSS cap'},
    outerwear: outerwearImage,
    shirts: topsImage,
    bottoms: {src:'/images/bottoms.jpg', alt:'NBSS deck boots'},
    'shop-goods': {src:imagePath(2252), alt:'Tools and hardware inside the chandlery'}
  };
  const tiles = sections.filter(([slug]) => slug in images).map(([slug, label]) => {
    const {src, alt} = images[slug];
    return `<a class="category-tile" href="${interactive ? shopLink({collection:slug}) + '#gear' : sectionLink(slug)}"${interactive ? ` data-collection="${slug}"` : ''}>${photo(src, alt)}<span>${label}</span></a>`;
  }).join('');
  return `<section class="shop-explore">
    <h2>Shop by category</h2>
    <div class="category-tiles">${tiles}</div>
  </section>`;
}

function waterfrontRail() {
  const images = [
    [1932, 'Fishing gear and vessels along the working waterfront'],
    [1011, 'A steel shackle held in work gloves'],
    [2048, 'A boatyard on the New Bedford waterfront'],
    [1930, 'Fishing gear stacked on the deck'],
    [2044, 'A fishing vessel on New Bedford’s working waterfront']
  ];
  return `<section class="waterfront-rail" aria-label="For the working waterfront"><h2>For the working waterfront.</h2>
    <div class="waterfront-images">${images.map(([id, alt]) => photo(imagePath(id), alt)).join('')}</div></section>`;
}

export function home() {
  return `${campaign('Made of the Ocean.', homeSlides[0], '/shop#gear', 'h1')}
  ${featuredProducts().length ? rail('Featured Gear', featuredProducts().slice(0,4), '/shop#gear') : rail('Best Sellers', matchingProducts().slice(0, 4), sectionLink('best-sellers'))}
  ${campaign('Headwear', {src:'/images/headwear.jpg', alt:'Olive NBSS cap with an embroidered helm'}, sectionLink('hats'))}
  ${rail('Headwear', categoryProducts(4).slice(0, 4), sectionLink('hats'))}
  ${campaign('Outerwear', outerwearImage, sectionLink('outerwear'))}
  ${rail('Outerwear', categoryProducts(2).slice(0, 4), sectionLink('outerwear'))}
  ${shopCategories()}
  <section class="home-story" aria-labelledby="home-story-title">
    <figure class="home-story-image">
      ${photo(imagePath(1629), 'Front Street and the New Bedford waterfront at dusk')}
      <figcaption>Front Street, New Bedford</figcaption>
    </figure>
    <div class="editorial-content">
      <p class="eyebrow">New Bedford, Massachusetts · Since 1939</p>
      <h2 id="home-story-title">For the working waterfront.</h2>
      <p>Norwegian-born fisherman Rasmus Tonnessen founded New Bedford Ship Supply as the city’s scallop fleet was growing. At the Front Street chandlery, crews could outfit their boats before heading back out to sea.</p>
      <p>Three generations later, the shop still serves the fleet beside Pier 3 at 108 Front Street, with rope, rigging, safety gear and clothing for the deck.</p>
      <a class="text-link" href="/about">Read our story ${arrow}</a>
    </div>
  </section>
  <section class="section newsletter">
    <h2>Join the mailing list</h2><p>New gear and news from Front Street.</p>
    <form method="post" action="${base}/contact#contact_form">
      <input type="hidden" name="form_type" value="customer">
      <input type="hidden" name="utf8" value="✓">
      <input type="hidden" name="contact[tags]" value="newsletter">
      <label for="newsletter-email">Email address</label>
      <div class="search-input"><input id="newsletter-email" name="contact[email]" type="email" autocomplete="email" required><button class="button">Sign up</button></div>
    </form>
  </section>`;
}

export const gearBackdrop = imagePath(1934);

export function shop(state = {}) {
  const {query = ''} = state;
  return `<section class="section shop-best-sellers">
    <h1>Best Sellers</h1>
    <div class="product-grid">${matchingProducts().slice(0, 4).map(card).join('')}</div>
  </section>
  <section class="shop-catalog" id="gear" aria-label="Apparel and accessories from New Bedford.">
    <nav class="shop-category-bar" aria-label="Shop clothing categories">${[['', 'All Gear'], ...apparelCollections].map(([slug, label]) =>
      `<a href="${shopLink({collection:slug})}#gear" data-collection="${slug}">${label}</a>`).join('')}</nav>
    <h2 class="shop-grid-title" id="active-category">All Gear</h2>
    <div class="shop-toolbar">
      <p class="result-count" role="status" id="result-count">${matchingProducts(state).length} products</p>
      <div class="shop-controls">
        <label>Sort:<select id="sort"><option value="featured">Featured</option><option value="low">Price: low to high</option><option value="high">Price: high to low</option><option value="name">Name A–Z</option></select></label>
        <button type="button" class="refine-toggle" data-open="filters-panel">Refine <svg viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor"><path d="M3 6h18M3 12h18M3 18h18M8 3v6m8 0v6m-5 0v6"/></svg></button>
      </div>
    </div>
    ${drawer('filters-panel','Refine',`<div class="drawer-inner shop-filters">
      <details open><summary>Shop by category</summary><nav class="categories" aria-label="Product categories">${[['', 'All Gear'], ...sections.slice(1)].map(([slug, label]) =>
      `<a href="${shopLink({collection:slug})}#gear" data-collection="${slug}">${label}</a>`).join('')}</nav></details>
      <label for="size-filter">In-stock size</label>
      <select id="size-filter"><option value="">Any size</option>${availableSizes().map(size => `<option value="${esc(size)}">${esc(size)}</option>`).join('')}</select>
      <details open><summary>Search</summary><label class="shop-search">Search gear<input id="search" type="search" value="${esc(query)}"></label></details>
      <button type="button" class="button" data-close>View products</button><a class="text-link" href="/shop#gear">Clear</a>
    </div>`, 'left')}
    <div id="results">${results(state)}</div>
  </section>
  ${shopCategories(true)}
  ${waterfrontRail()}`;
}

export function searchPage() {
  return `<section class="section search-page"><h1>Search</h1>
    <form action="/search" role="search"><label for="store-search">Search products</label>
      <div class="search-input"><input id="store-search" name="q" type="search" required><button class="button">Search</button></div>
    </form><div id="search-page-results"></div>
  </section>`;
}

export const sizeIndex = p => p.options.findIndex(option => option.toLowerCase() === 'size');
const availableSizes = () => [...new Set(catalog.filter(p => p.cat !== 5).flatMap(p =>
  p.variants.filter(v => v.available).map(v => v.values[sizeIndex(p)]).filter(Boolean)))];
const searchTerms = value => value.toLowerCase()
  .replace(/\b(?:t[\s-]?shirts?|tees?)\b/g, 'tee')
  .replace(/\b(?:hats?|caps?|headwear)\b/g, 'headwear')
  .replace(/\bhoodies\b/g, 'hoodie')
  .replace(/\b(?:sweatpants|joggers?)\b/g, 'jogger')
  .replace(/\bsize\b/g, ' ')
  .replace(/[^a-z0-9]+/g, ' ').trim();

export function matchingProducts({category = 0, collection = '', query = '', sort = 'featured', size = ''} = {}) {
  const words = searchTerms(query).split(/\s+/).filter(Boolean);
  const section = sections.find(([slug]) => slug === collection);
  const list = catalog.filter(p => p.cat !== 5 && (!category || p.cat === category) && (!section || section[2](p)) &&
    (!size || p.variants.some(v => v.available && v.values[sizeIndex(p)] === size)) &&
    words.every(word => searchTerms([p.name, cats[p.cat], ...p.variants.map(v => v.name)].join(' ')).includes(word)));
  if (sort === 'featured' && (category || (collection && collection !== 'best-sellers'))) return displayPriority(list);
  if (sort === 'low') list.sort((a,b) => a.price - b.price);
  if (sort === 'high') list.sort((a,b) => b.price - a.price);
  if (sort === 'name') list.sort((a,b) => a.name.localeCompare(b.name));
  return list;
}

// Preserve the shop's exclusions and synonyms, including partial words during typing.
export function predictiveProducts(query) {
  const raw = value => String(value).toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim();
  const words = raw(query).split(/\s+/).filter(Boolean);
  if (!words.length) return [];
  const normalized = searchTerms(query).split(/\s+/).filter(Boolean);
  const matches = new Set(matchingProducts({query}));
  return matchingProducts().filter(p => {
    const haystack = [p.name, cats[p.cat], ...p.variants.map(v => v.name)].join(' ');
    const searchable = raw(haystack) + ' ' + searchTerms(haystack);
    return (normalized.length && matches.has(p)) || words.every(word => searchable.includes(word));
  }).sort((a, b) => {
    const term = raw(query);
    const rank = p => {
      const name = raw(p.name);
      return name === term ? 0 : name.startsWith(term) ? 1 :
        (' ' + name).includes(' ' + term) ? 2 : name.includes(term) ? 3 : 4;
    };
    return rank(a) - rank(b);
  });
}

export function shopState(search) {
  const params = new URLSearchParams(search);
  const category = Number(params.get('category'));
  const sort = params.get('sort');
  return {
    collection: sections.find(([slug]) => slug === params.get('collection'))?.[0] || categoryCollections[category] || '',
    category: 0,
    query: params.get('q') || '',
    size: availableSizes().find(size => size === params.get('size')) || '',
    sort: ['low','high','name'].includes(sort) ? sort : 'featured'
  };
}

export function shopLink({category, collection, query, sort, size}) {
  const params = new URLSearchParams();
  if (collection) params.set('collection', collection);
  if (category) params.set('category', category);
  if (query) params.set('q', query);
  if (size) params.set('size', size);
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
  if (!list.length) return state.collection === 'shop-goods' && !state.query?.trim()
    ? '<p>Shop Goods are available through the <a class="text-link" href="/supplies">Front Street chandlery</a>.</p>'
    : '<p>No matching products. Try another search.</p>';
  if (state.collection || state.category || state.size || state.query?.trim() || (state.sort && state.sort !== 'featured')) {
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
  return `<article class="section story-article about-story">
    <header class="about-story-header">
      <p class="eyebrow">Our Story</p><h1>Before the boats go out.</h1>
      <p>On a stretch of Front Street beside Pier 3, a New Bedford chandlery has spent generations helping the fishing fleet get ready for sea.</p>
    </header>
    <figure>${photo(imagePath(1001), 'The New Bedford Ship Supply chandlery on Front Street', '', true)}<figcaption>New Bedford Ship Supply on Front Street.</figcaption></figure>
    <p>A fishing trip begins with a list. There is gear to replace, a deck to outfit and a crew that needs to stay dry. On New Bedford’s waterfront, many of those errands lead to one address, 108 Front Street. It is the home of New Bedford Ship Supply, a chandlery that traces its roots to the 1930s and remains in its third generation of ownership.</p>
    <h2>A fisherman comes ashore</h2>
    <p>Rasmus Tonnessen knew the waterfront from the deck of a boat. Born in Åkrehamn, Norway, he came to the United States in 1929 and settled first in Brooklyn. He had visited New Bedford as a fisherman before moving to the area in the early 1930s. He married Sarah Ellis, a local woman, and went on to establish New Bedford Ship Supply.</p>
    <figure>${photo(imagePath(2201), 'Framed archival photograph inside New Bedford Ship Supply')}<figcaption>An archival photograph displayed inside the shop.</figcaption></figure>
    <p>New Bedford was becoming a different kind of port. The whaling era was winding down, and commercial fishing was gathering strength. By the late 1930s, the city was a center of the growing sea scallop fishery. Boats that worked Georges Bank were landing more of their catch at home, where buyers and processors could receive it. Ice, trucking and refrigeration extended the reach of the catch once it came ashore.</p>
    <figure>${photo(imagePath(2260), 'Fishing boats moored along the New Bedford waterfront')}<figcaption>Fishing boats tied up along the working waterfront.</figcaption></figure>
    <h2 id="heritage">The work behind a working port</h2>
    <p>A chandlery once supplied candles. Over time, the word came to mean a shop that outfits a vessel for the voyage. At New Bedford Ship Supply, that means the things crews need before they cast off, from rope and rigging to safety equipment, deck clothing and cleaning supplies. At the counter, a customer can describe a job and talk through what belongs on the boat.</p>
    <figure>${photo(imagePath(2009), 'Fishing gear on a working deck')}<figcaption>Fishing gear on the deck of a working vessel.</figcaption></figure>
    <p>Tonnessen became known for helping fishermen get their start, according to a 1994 <cite>Standard-Times</cite> account. That year, the city began work on a waterfront park named in his honor. The park recorded one part of his place in the city. The shop carried on the day-to-day work that put him there.</p>
    <h2>The next trip</h2>
    <p>New Bedford Ship Supply says some of its staff have spent more than 40 years serving the fleet. Their experience links the store’s beginnings to what happens at the counter today. A customer can come in for a pair of deck boots, ask about an unfamiliar piece of rigging or bring in an order for an entire crew.</p>
    <p>You can still find the chandlery beside Pier 3. What people carry out the door might look different from what the first customers bought, but the errand is familiar. There is a boat in the harbor, and it has another trip to make.</p>
    <figure>${photo(imagePath(1008), 'The entrance to New Bedford Ship Supply')}<figcaption>The entrance at 108 Front Street.</figcaption></figure>
    <a class="text-link" href="/supplies">Explore the chandlery ${arrow}</a>
  </article>`;
}

export function supplies() {
  return `<section class="editorial chandlery-hero">
    ${photo('/images/history-hero.jpg', 'Rigging and hardware inside the NBSS chandlery', '', true)}
    <div class="editorial-content">
      <p class="eyebrow">Shop Goods · 108 Front Street</p>
      <h1>Supplies &amp; Chandlery</h1>
      <p>Outfit your boat, crew, or shop from the working waterfront in New Bedford.</p>
      <a class="text-link" href="#chandlery-inquiry">Work with NBSS ${arrow}</a>
    </div>
  </section>
  <section class="section contact-body chandlery-contact" id="chandlery-inquiry">
    <div class="contact-direct">
      <h2>For the boat and crew</h2>
      <p>From rope and rigging to safety gear, deckwear, boat parts, and cleaning supplies, tell us what you need and when you need it.</p>
      <h3>Visit by Pier 3</h3>
      <address>108 Front Street<br>New Bedford, MA 02740</address>
      <a href="tel:+15089942961">(508) 994-2961</a>
      <a href="mailto:help@nbshipsupply.com">help@nbshipsupply.com</a>
    </div>
    <form id="chandlery-form" class="chandlery-form">
      <h2>Chandlery inquiry</h2>
      <div class="contact-fields">
        <label>Your name<input name="name" autocomplete="name" required></label>
        <label>Email address<input name="email" type="email" autocomplete="email" required></label>
      </div>
      <label>Boat, crew, or business name (optional)<input name="organization" autocomplete="organization"></label>
      <label>How can we help?<textarea name="message" rows="5" required placeholder="Include the items, quantities, and date you need them by."></textarea></label>
      <button class="button" type="submit">Open email draft ${arrow}</button>
      <p>Review and send your inquiry in your email app.</p>
    </form>
  </section>`;
}

export function purchaseControls(p, first, showPrice = true) {
  const availableVariants = p.variants.filter(
    variant => variant.available
  );

  const soldOut = availableVariants.length === 0;

  const ci = p.options.findIndex(colorOption);

  const si = sizeIndex(p);

  const selectedColor = ci >= 0
    ? first.values[ci]
    : '';

  const visibleColors = ci >= 0
    ? [
        ...new Set(
          availableVariants
            .map(variant => variant.values[ci])
            .filter(Boolean)
        )
      ]
    : [];

  if (soldOut) {
    return `<form
      class="purchase-form is-sold-out"
      data-purchase="${esc(p.handle)}"
      data-sold-out="true"
    >

      <p class="variant-price"
        ${!showPrice && first.price === p.price
          ? 'hidden'
          : ''
        }
      >
        ${currency.format(first.price)}
      </p>

      <div class="product-stock-message">
        <p class="stock-status sold-out">
          Sold out
        </p>
        <p>This product is currently unavailable.</p>
      </div>

      <button
        class="button purchase-button"
        type="submit"
        disabled
      >
        Sold out
      </button>

      <p class="purchase-status" role="status"></p>

    </form>`;
  }

  return `<form
    class="purchase-form"
    data-purchase="${esc(p.handle)}"
    data-sold-out="false"
  >

    <p class="variant-price"
      ${!showPrice && first.price === p.price
        ? 'hidden'
        : ''
      }
    >
      ${currency.format(first.price)}
    </p>

    <div class="product-options">

      ${p.options.map((name, i) => {

        const values = [
          ...new Set(
            p.variants
              .map(variant => variant.values[i])
              .filter(Boolean)
          )
        ];

        if (i === si) {

          return `<fieldset class="size-picker">

            <legend>Size</legend>

            <div class="size-choices">

              ${values.map(value => {

                const available =
                  availableVariants.some(variant =>
                    variant.values[i] === value &&
                    variant.values.every(
                      (option, n) =>
                        n === i ||
                        option === first.values[n]
                    )
                  );

                return `<label
                  class="size-choice${available
                    ? ''
                    : ' is-unavailable'
                  }"
                  data-size-choice="${esc(value)}"
                >

                  <input
                    type="radio"
                    name="size-option"
                    data-option="${i}"
                    value="${esc(value)}"
                    aria-label="${esc(value)}${available
                      ? ''
                      : ' - Sold out'
                    }"
                    required
                    ${available ? '' : 'disabled'}
                  >

                  <span>${esc(value)}</span>

                </label>`;

              }).join('')}

            </div>

            <p class="size-availability-note">
              Unavailable sizes are crossed out.
            </p>

            <details class="size-fit">

              <summary>Size &amp; Fit</summary>

              <p>
                Check Product details for garment-specific
                fit notes. If you’re between sizes,
                <a href="/contact">ask us about fit</a>
                before ordering.
              </p>

            </details>

          </fieldset>`;
        }

        if (colorOption(name)) {

          if (!visibleColors.length) {
            return '';
          }

          return `<fieldset class="size-picker color-picker">

            <legend>
              Color
              <span
                class="selected-color-name"
                data-selected-color
              >
                ${esc(selectedColor)}
              </span>
            </legend>

            <div class="size-choices color-choices">

              ${visibleColors.map(value => {

                const checked =
                  colorKey(value) ===
                  colorKey(selectedColor);

                const colorVariant =
                  availableVariants.find(
                    variant =>
                      colorKey(variant.values[i]) ===
                      colorKey(value)
                  );

                const colorPhotos = colorGallery(
                  p,
                  value,
                  colorVariant?.image,
                  true
                );

                const thumbnail =
                  colorPhotos.find(
                    photo => photo.view === 'Front'
                  ) ||
                  colorPhotos[0];

                const thumbnailSource = thumbnail?.src
                  ? thumbnail.src.split('?')[0] +
                    '?width=240'
                  : '';

                const displayName = String(value)
                  .toLowerCase()
                  .replace(
                    /(^|[\s-])\S/g,
                    letter => letter.toUpperCase()
                  );

                return `<label
                  class="color-choice${thumbnailSource
                    ? ' has-color-photo'
                    : ' is-text-color'
                  }"
                  title="${esc(displayName)}"
                >

                  <input
                    type="radio"
                    name="color-option"
                    data-option="${i}"
                    value="${esc(value)}"
                    aria-label="${esc(displayName)}"
                    required
                    ${checked ? 'checked' : ''}
                  >

                  <span class="color-choice-content">

                    ${thumbnailSource
                      ? `
                        <img
                          class="color-choice-photo"
                          src="${esc(thumbnailSource)}"
                          alt=""
                          loading="lazy"
                          decoding="async"
                        >
                      `
                      : ''
                    }

                    <span class="color-choice-name">
                      ${esc(displayName)}
                    </span>

                  </span>

                </label>`;

              }).join('')}


            </div>

          </fieldset>`;
        }

        return `<label>

          ${esc(
            name === 'Sleeve length type'
              ? 'Length'
              : name
          )}

          <select data-option="${i}">

            ${values.map(value => {

              const available =
                availableVariants.some(
                  variant =>
                    variant.values[i] === value
                );

              return `<option
                value="${esc(value)}"
                ${value === first.values[i]
                  ? 'selected'
                  : ''
                }
                ${available ? '' : 'disabled'}
              >
                ${esc(value)}
              </option>`;

            }).join('')}

          </select>

        </label>`;

      }).join('')}

      <label>
        Quantity

        <input
          name="quantity"
          type="number"
          min="1"
          max="${si < 0 && first.quantityAvailable != null
            ? Math.max(
                1,
                Math.min(99, first.quantityAvailable)
              )
            : 99
          }"
          value="1"
          required
        >

      </label>

    </div>

    <button
      class="button purchase-button"
      type="submit"
      ${first.available ? '' : 'disabled'}
    >
      ${!first.available
        ? 'Sold out'
        : si >= 0
          ? 'Choose a size'
          : 'Add to bag'
      }
    </button>

    <p class="purchase-status" role="status"></p>

  </form>`;
}

export function product(p) {
  const first = defaultVariant(p);

  const soldOut = !p.variants.some(
    variant => variant.available
  );

  const ci = p.options.findIndex(colorOption);

  const initialColor =
    !soldOut && ci >= 0
      ? first.values[ci] || ''
      : '';

  const photos = colorGallery(
    p,
    initialColor,
    first.image
  );

  const related = catalog.filter(
    q =>
      q.handle !== p.handle &&
      q.cat === p.cat
  );

  const recommendations = related.length
    ? related
    : catalog.filter(
        q =>
          q.handle !== p.handle &&
          featuredHandles.has(q.handle)
      );

  const description = p.descriptionText ?? (p.description || []).join('\n\n');

  return `
    <section
      class="section product-detail product-detail-v2${soldOut ? ' is-sold-out' : ''}"
      data-product-sold-out="${soldOut}"
    >

      <nav
        class="product-breadcrumb"
        aria-label="Breadcrumb"
      >
        <a href="/">Home</a>
        <span aria-hidden="true">/</span>
        <a href="/shop">Shop</a>
        <span aria-hidden="true">/</span>
        <a href="${esc(link(p.cat))}">
          ${esc(cats[p.cat] || 'Shop')}
        </a>
        <span aria-hidden="true">/</span>
        <span aria-current="page">
          ${esc(p.name)}
        </span>
      </nav>

      <div class="product-detail-layout">

        <div
          class="product-gallery"
          data-gallery
          data-gallery-color="${esc(initialColor)}"
        >

          <div class="product-gallery-stage">

            <div class="gallery-images">
              ${galleryMarkup(photos)}
            </div>

            <button
              type="button"
              class="product-gallery-arrow gallery-previous"
              data-gallery-prev
              aria-label="Previous product image"
              ${photos.length <= 1 ? 'hidden' : ''}
            >
              <svg
                width="22"
                height="22"
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                stroke-width="1.5"
              >
                <path d="m15 5-7 7 7 7"/>
              </svg>
            </button>

            <button
              type="button"
              class="product-gallery-arrow gallery-next"
              data-gallery-next
              aria-label="Next product image"
              ${photos.length <= 1 ? 'hidden' : ''}
            >
              <svg
                width="22"
                height="22"
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                stroke-width="1.5"
              >
                <path d="m9 5 7 7-7 7"/>
              </svg>
            </button>

            <p
              class="gallery-counter"
              ${photos.length <= 1 ? 'hidden' : ''}
            >
              <span data-gallery-count>
                1 / ${photos.length}
              </span>
            </p>

          </div>

          <div
            class="gallery-thumbs"
            aria-label="Product photographs"
          >
            ${galleryThumbs(photos)}
          </div>

          <div class="product-gallery-caption">
            <span data-gallery-view>
              ${esc(photos[0]?.view || 'Product view')}
            </span>

            <span>Tap image to enlarge</span>
          </div>

        </div>

        <div class="product-info">

          <div class="product-title">

            <p class="product-brand">
              New Bedford Ship Supply
            </p>

            <h1>${esc(p.name)}</h1>

            <p
              class="product-display-price"
              data-product-display-price
            >
              ${price(p)}
            </p>

            ${soldOut
              ? '<span class="product-sold-out-label">Sold out</span>'
              : ''
            }

          </div>

        </div>

        <div class="product-order">

          <div class="product-purchase-section">

            ${purchaseControls(p, first, false)}

          </div>

          <div class="product-service-info">

            <div class="product-service-item">

              <svg
                width="24"
                height="24"
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                stroke-width="1.4"
                aria-hidden="true"
              >
                <path d="M2 5h13v12H2z"/>
                <path d="M15 9h4l3 4v4h-7"/>
                <circle cx="6" cy="18" r="2"/>
                <circle cx="18" cy="18" r="2"/>
              </svg>

              <span>Shipping calculated at checkout</span>

            </div>

            <a
              class="product-service-item"
              href="/policies/refund-policy"
            >

              <svg
                width="24"
                height="24"
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                stroke-width="1.4"
                aria-hidden="true"
              >
                <path d="M3 10h12a6 6 0 0 1 0 12"/>
                <path d="m8 5-5 5 5 5"/>
              </svg>

              <span>30-day return policy</span>

            </a>

          </div>

          <div class="product-details">

            ${description.trim().length
              ? `
                <details
                  class="product-description product-accordion"
                  open
                >
                  <summary>
                    Product details
                    <span
                      class="product-accordion-icon"
                      aria-hidden="true"
                    ></span>
                  </summary>

                  <div class="product-accordion-content product-description-text">${esc(description)}</div>
                </details>
              `
              : ''
            }

            <details class="product-accordion">

              <summary>
                Shipping &amp; returns
                <span
                  class="product-accordion-icon"
                  aria-hidden="true"
                ></span>
              </summary>

              <div class="product-accordion-content">

                <p>Shipping costs are calculated at checkout.</p>

                <p>
                  For return eligibility and instructions,
                  please review our
                  <a href="/policies/refund-policy">
                    return policy
                  </a>.
                </p>

              </div>

            </details>

            <details class="product-accordion">

              <summary>
                Need assistance?
                <span
                  class="product-accordion-icon"
                  aria-hidden="true"
                ></span>
              </summary>

              <div class="product-accordion-content">

                <p>
                  Have a question about this product,
                  sizing or availability?
                  Our team is here to help.
                </p>

                <p>
                  <a href="tel:+15089942961">
                    (508) 994-2961
                  </a>
                </p>

                <p>
                  <a href="mailto:help@nbshipsupply.com">
                    help@nbshipsupply.com
                  </a>
                </p>

              </div>

            </details>

          </div>

          <div class="product-heritage-note">

            <span class="product-heritage-year">
              EST. 1939
            </span>

            <span>
              New Bedford, Massachusetts
            </span>

          </div>

          ${!soldOut
            ? `
              <div class="mobile-purchase" hidden>

                <div class="mobile-purchase-info">

                  <span class="mobile-purchase-name">
                    ${esc(p.name)}
                  </span>

                  <span data-mobile-product-price>
                    ${price(p)}
                  </span>

                </div>

                <button
                  type="button"
                  class="button"
                  data-mobile-purchase
                >
                  ${sizeIndex(p) >= 0
                    ? 'Choose a size'
                    : 'Add to bag'
                  }
                </button>

              </div>
            `
            : ''
          }

        </div>

      </div>

    </section>

    ${merchandise(
      'Related gear',
      recommendations.slice(0, 4),
      link(p.cat)
    )}
  `;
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
      <h2>Send an inquiry</h2>
      <div class="contact-fields"><label>Your name<input name="name" required autocomplete="name"></label>
      <label>Email address<input name="email" type="email" required autocomplete="email"></label></div>
      <label>Message<textarea name="message" required rows="5"></textarea></label>
      <button class="button" type="submit">Open email draft ${arrow}</button>
      <p>Review and send your message in your email app.</p>
    </form>
  </section>`;
}

