import './commerce.js';
import {card, collectionLabel, currency, matchingProducts, predictiveProducts, productPath, results, shopLink, shopState} from './pages.js';

// Keep the links shared from the original storefront working.
if (/^#\/(?:shop(?:\?.*)?|about|contact)?$/.test(location.hash)) {
  location.replace(location.hash.slice(1));
}

const masthead = document.querySelector('.masthead');
function updateNavigation() {
  masthead.classList.toggle('pinned', window.scrollY > 0);
}
updateNavigation();
window.addEventListener('scroll', updateNavigation, {passive:true});
window.addEventListener('pageshow', updateNavigation);

// The header search stays on the current page until a product is selected.
const predictive = document.querySelector('[data-predictive-search]');
if (predictive) {
  const trigger = predictive.querySelector('[data-search-trigger]');
  const panel = predictive.querySelector('.predictive-search-panel');
  const form = panel.querySelector('form');
  const field = form.querySelector('input');
  const status = panel.querySelector('[role="status"]');
  const list = panel.querySelector('ul');
  const viewport = window.visualViewport;
  const links = () => [...list.querySelectorAll('a')];

  function fitPanel() {
    if (panel.hidden) return;
    const bottom = viewport ? viewport.offsetTop + viewport.height : window.innerHeight;
    panel.style.maxHeight = Math.max(0, bottom - panel.getBoundingClientRect().top - 8) + 'px';
  }

  function updatePredictions() {
    const query = field.value.trim();
    const matches = predictiveProducts(query);
    list.replaceChildren();
    status.textContent = !query ? 'Start typing to find products.' : matches.length
      ? matches.length + (matches.length === 1 ? ' product' : ' products')
      : 'No matching products. Try another search.';

    for (const product of matches) {
      const item = document.createElement('li');
      const link = document.createElement('a');
      link.href = productPath(product);
      if (product.image) {
        const img = document.createElement('img');
        img.src = product.image;
        img.alt = '';
        img.loading = 'lazy';
        img.width = 64;
        img.height = 72;
        link.append(img);
      }
      const copy = document.createElement('span');
      const title = document.createElement('strong');
      title.textContent = product.name;
      const price = document.createElement('span');
      price.className = 'predictive-search-price';
      price.textContent = (product.from ? 'From ' : '') + currency.format(product.price);
      copy.append(title, price);
      link.append(copy);
      item.append(link);
      list.append(item);
    }
    list.scrollTop = 0;
    fitPanel();
  }

  function closeSearch(restoreFocus = false) {
    if (panel.hidden) return;
    panel.hidden = true;
    trigger.setAttribute('aria-expanded', 'false');
    if (restoreFocus) trigger.focus();
  }

  trigger.addEventListener('click', event => {
    if (event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
    event.preventDefault();
    if (!panel.hidden) return closeSearch(true);
    panel.hidden = false;
    trigger.setAttribute('aria-expanded', 'true');
    updatePredictions();
    field.focus({preventScroll:true});
    fitPanel();
  });

  panel.querySelector('[data-search-close]').addEventListener('click', () => closeSearch(true));
  field.addEventListener('input', updatePredictions);
  form.addEventListener('submit', event => {
    event.preventDefault();
    const first = links()[0];
    if (first) first.focus();
  });
  predictive.addEventListener('keydown', event => {
    if (panel.hidden || event.isComposing) return;
    if (event.key === 'Escape') {
      event.preventDefault();
      closeSearch(true);
    } else if (event.key === 'ArrowDown' || event.key === 'ArrowUp') {
      const items = links();
      if (!items.length || (!items.includes(event.target) && event.target !== field)) return;
      event.preventDefault();
      const index = items.indexOf(event.target);
      const next = event.key === 'ArrowDown' ? index + 1 : index < 0 ? items.length - 1 : index - 1;
      if (next < 0 || next >= items.length) field.focus({preventScroll:true});
      else items[next].focus();
    }
  });
  document.addEventListener('pointerdown', event => {
    if (!predictive.contains(event.target)) closeSearch();
  });
  predictive.addEventListener('focusout', event => {
    if (event.relatedTarget && !predictive.contains(event.relatedTarget)) closeSearch();
  });
  window.addEventListener('resize', fitPanel);
  window.addEventListener('scroll', fitPanel, {passive:true});
  viewport?.addEventListener('resize', fitPanel);
  viewport?.addEventListener('scroll', fitPanel);
  window.addEventListener('pageshow', event => { if (event.persisted) closeSearch(); });
}

const search = document.querySelector('#search');
if (search) {
  const sort = document.querySelector('#sort');
  const size = document.querySelector('#size-filter');
  const categories = [...document.querySelectorAll('[data-collection]')];
  const update = () => {
    const state = shopState(location.search);
    search.value = state.query;
    sort.value = state.sort;
    size.value = state.size;
    for (const link of categories) {
      const collection = link.dataset.collection;
      const active = collection === state.collection;
      link.href = shopLink({...state, collection}) + '#gear';
      link.classList.toggle('active', active);
      if (active) link.setAttribute('aria-current', 'true');
      else link.removeAttribute('aria-current');
    }
    document.querySelector('#active-category').textContent = collectionLabel(state.collection) || 'All Gear';
    document.querySelector('#result-count').textContent = `${matchingProducts(state).length} products`;
    document.querySelector('#results').innerHTML = results(state);
  };
  for (const link of categories) {
    link.addEventListener('click', event => {
      if (event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
      event.preventDefault();
      const state = shopState(location.search);
      const collection = state.collection === link.dataset.collection ? '' : link.dataset.collection;
      history.pushState(null, '', shopLink({...state, collection}) + '#gear');
      update();
      if (link.classList.contains('category-tile')) document.querySelector('#gear').scrollIntoView();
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
  size.addEventListener('change', () => {
    history.pushState(null, '', shopLink({...shopState(location.search), size:size.value}) + '#gear');
    update();
  });
  window.addEventListener('popstate', update);
  update();
}

const contactForm = document.querySelector('#contact-form');
contactForm?.addEventListener('submit', event => {
  event.preventDefault();
  const fields = new FormData(contactForm);
  const subject = 'NBSS inquiry from ' + fields.get('name');
  const body = [fields.get('message'), '', fields.get('email')].join('\n');
  location.href = `mailto:help@nbshipsupply.com?subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(body)}`;
});

const chandleryForm = document.querySelector('#chandlery-form');
chandleryForm?.addEventListener('submit', event => {
  event.preventDefault();
  const fields = new FormData(chandleryForm);
  const subject = 'Chandlery inquiry from ' + fields.get('name');
  const body = [
    'Name: ' + fields.get('name'),
    'Email: ' + fields.get('email'),
    'Boat, crew, or business: ' + (fields.get('organization').trim() || 'Not provided'),
    '',
    fields.get('message')
  ].join('\n');
  location.href = `mailto:help@nbshipsupply.com?subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(body)}`;
});

const localDate = document.querySelector('[data-local-date]');
const localTime = document.querySelector('[data-local-time]');
const newBedfordDate = new Intl.DateTimeFormat('en-US', {dateStyle:'full', timeZone:'America/New_York'});
const newBedfordTime = new Intl.DateTimeFormat('en-US', {hour:'2-digit', minute:'2-digit', hour12:false, timeZone:'America/New_York'});
function updateClock() {
  const now = new Date();
  localDate.textContent = newBedfordDate.format(now);
  localTime.textContent = newBedfordTime.format(now);
}
updateClock();
setInterval(updateClock, 15000);

const searchPage = document.querySelector('#store-search');
if (searchPage) {
  const query = new URLSearchParams(location.search).get('q')?.trim() || '';
  searchPage.value = query;
  if (query) {
    const matches = matchingProducts({query});
    document.querySelector('#search-page-results').innerHTML = matches.length
      ? `<p class="result-count">${matches.length} products</p><div class="product-grid">${matches.map(card).join('')}</div>`
      : '<p class="result-count">No matching products. Try another search.</p>';
  }
}
