import {hero, matchingProducts, results, shopLink, shopState} from './pages.js';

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

const campaign = document.querySelector('#hero');
if (campaign) {
  let slide = 0;
  campaign.addEventListener('click', event => {
    const control = event.target.closest('[data-slide]');
    if (!control) return;
    const direction = Number(control.dataset.slide);
    slide = (slide + direction + 3) % 3;
    campaign.innerHTML = hero(slide);
    campaign.querySelector(`[data-slide="${direction}"]`).focus();
  });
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
      category.href = shopLink({...state, category: id});
      category.classList.toggle('active', active);
      if (active) category.setAttribute('aria-current', 'page');
      else category.removeAttribute('aria-current');
    }
    document.querySelector('#result-count').textContent = `${matchingProducts(state).length} products`;
    document.querySelector('#results').innerHTML = results(state);
  };
  search.addEventListener('input', () => {
    history.replaceState(null, '', shopLink({...shopState(location.search), query: search.value}));
    update();
  });
  sort.addEventListener('change', () => {
    history.pushState(null, '', shopLink({...shopState(location.search), sort: sort.value}));
    update();
  });
  window.addEventListener('popstate', update);
  if (location.search) update();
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
