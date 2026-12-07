import {gearSlides, homeSlides, matchingProducts, results, shopLink, shopState} from './pages.js';

// Keep the links shared from the original storefront working.
if (/^#\/(?:shop(?:\?.*)?|about|contact)?$/.test(location.hash)) {
  location.replace(location.hash.slice(1));
}

const menu = document.querySelector('.menu');
menu.addEventListener('click', () => {
  const open = menu.getAttribute('aria-expanded') === 'true';
  menu.setAttribute('aria-expanded', String(!open));
  document.querySelector('header nav').classList.toggle('open', !open);
});
document.querySelector('header').addEventListener('keydown', event => {
  if (event.key === 'Escape' && menu.getAttribute('aria-expanded') === 'true') {
    menu.click();
    menu.focus();
  }
});

for (const carousel of document.querySelectorAll('[data-carousel]')) {
  const isGear = carousel.dataset.carousel === 'gear';
  const slides = isGear ? gearSlides : homeSlides;
  const feature = carousel.querySelector('.gear-feature-link');
  const frame = carousel.querySelector('.hero-image');
  const controls = carousel.querySelector('.hero-control');
  const playback = controls.querySelector('[data-play]');
  const motion = matchMedia('(prefers-reduced-motion: reduce)');
  let playing = !motion.matches;
  let onscreen = true;
  let hovered = false;
  let focused = false;
  let index = 0;
  let pending = 0;
  let timer;
  let nextImage;

  const load = index => {
    const image = new Image();
    image.src = slides[index].src;
    image.alt = isGear ? '' : slides[index].alt;
    return image;
  };

  function schedule() {
    clearTimeout(timer);
    if (playing && onscreen && !hovered && !focused && !document.hidden) {
      timer = setTimeout(() => move(1), 4000);
    }
  }

  async function move(direction) {
    clearTimeout(timer);
    const destination = (index + direction + slides.length) % slides.length;
    const request = ++pending;
    const incoming = direction === 1 && nextImage ? nextImage : load(destination);
    try {
      await incoming.decode();
      if (request !== pending) return;
      frame.replaceChildren(incoming);
      if (feature) {
        feature.href = slides[destination].href;
        feature.querySelector('[data-slide-name]').textContent = slides[destination].alt;
        feature.querySelector('[data-slide-price]').textContent = slides[destination].price;
      }
      incoming.animate([{opacity:.35}, {opacity:1}], motion.matches ? 0 : 380);
      index = destination;
      carousel.dataset.slideIndex = String(index);
      nextImage = load((index + 1) % slides.length);
    } catch {
      nextImage = null;
    }
    if (request === pending) schedule();
  }

  function setPlayback(enabled) {
    playing = enabled;
    playback.textContent = enabled ? 'Ⅱ' : '▶';
    playback.setAttribute('aria-label', enabled ? 'Pause slideshow' : 'Play slideshow');
    schedule();
  }

  controls.hidden = false;
  controls.addEventListener('click', event => {
    const step = event.target.closest('[data-slide]');
    if (step) move(Number(step.dataset.slide));
    if (event.target === playback) setPlayback(!playing);
  });
  carousel.addEventListener('mouseenter', () => { hovered = true; schedule(); });
  carousel.addEventListener('mouseleave', () => { hovered = false; schedule(); });
  carousel.addEventListener('focusin', () => { focused = true; schedule(); });
  carousel.addEventListener('focusout', event => { focused = carousel.contains(event.relatedTarget); schedule(); });
  motion.addEventListener('change', () => setPlayback(!motion.matches));
  document.addEventListener('visibilitychange', schedule);
  new IntersectionObserver(([entry]) => {
    onscreen = entry.isIntersecting;
    schedule();
  }).observe(carousel);
  nextImage = load(1);
  setPlayback(playing);
}

const search = document.querySelector('#search');
if (search) {
  const sort = document.querySelector('#sort');
  const categories = [...document.querySelectorAll('[data-category]')];
  const update = () => {
    const state = shopState(location.search);
    search.value = state.query;
    sort.value = state.sort;
    for (const category of categories) {
      const id = Number(category.dataset.category);
      const active = id === state.category;
      category.href = shopLink({...state, category: id}) + "#gear";
      category.classList.toggle('active', active);
      if (active) category.setAttribute('aria-current', 'page');
      else category.removeAttribute('aria-current');
    }
    document.querySelector('#result-count').textContent = `${matchingProducts(state).length} products`;
    document.querySelector('#results').innerHTML = results(state);
  };
  for (const category of categories) {
    category.addEventListener('click', event => {
      if (event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
      event.preventDefault();
      const state = shopState(location.search);
      const next = Number(category.dataset.category);
      if (state.category === next) return;
      history.pushState(null, '', shopLink({...state, category: next}) + location.hash);
      update();
    });
  }
  search.addEventListener('input', () => {
    history.replaceState(null, '', shopLink({...shopState(location.search), query: search.value}) + location.hash);
    update();
  });
  sort.addEventListener('change', () => {
    history.pushState(null, '', shopLink({...shopState(location.search), sort: sort.value}) + location.hash);
    update();
  });
  window.addEventListener('popstate', update);
  update();
}

const variant = document.querySelector('#variant');
if (variant) {
  const purchase = document.querySelector('#purchase');
  const update = () => {
    purchase.href = `${purchase.dataset.url}?variant=${variant.value}`;
    document.querySelector('#variant-price').textContent = variant.selectedOptions[0].dataset.price;
  };
  variant.addEventListener('change', update);
  window.addEventListener('pageshow', update);
}

const contactForm = document.querySelector('#contact-form');
contactForm?.addEventListener('submit', event => {
  event.preventDefault();
  const fields = new FormData(contactForm);
  const subject = 'NBSS inquiry from ' + fields.get('name');
  const body = [fields.get('message'), '', fields.get('email'), fields.get('phone')].join('\n');
  location.href = `mailto:help@nbshipsupply.com?subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(body)}`;
});
