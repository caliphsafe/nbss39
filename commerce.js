import shopify from './shopify-config.js';
import {checkoutUrl} from './shopify.js';
import catalog from './catalog.js';
import {currency, esc, productPath, purchaseControls, sizeIndex, colorGallery, galleryMarkup, galleryThumbs} from './pages.js';
import {colorOption,defaultVariant} from './photo-labels.js';

const products = new Map(catalog.map(product => [product.handle, product]));
const variants = new Map(catalog.flatMap(product => product.variants.map(variant => [variant.id, {product, variant}])));
const bagKey = 'nbss-shopping-bag';
let bag;
try { bag = JSON.parse(localStorage.getItem(bagKey) || '{}'); } catch { bag = {}; }
if (!bag || typeof bag !== 'object' || Array.isArray(bag)) bag = {};
bag = Object.fromEntries(
  Object.entries(bag).filter(([id, quantity]) =>
    variants.has(id) &&
    Number.isInteger(quantity) &&
    quantity > 0 &&
    quantity <= 99
  )
);

function maximumQuantity(variant) {
  if (!variant?.available) {
    return 0;
  }

  if (variant.quantityAvailable == null) {
    return 99;
  }

  const quantity = Number(
    variant.quantityAvailable
  );

  if (!Number.isFinite(quantity)) {
    return 99;
  }

  return Math.max(
    0,
    Math.min(99, Math.floor(quantity))
  );
}

function canPurchaseQuantity(variant, quantity) {
  return (
    Number.isInteger(quantity) &&
    quantity > 0 &&
    quantity <= maximumQuantity(variant)
  );
}

let opener;
function open(id, trigger) {
  for (const panel of document.querySelectorAll('dialog[open]')) panel.close();
  const panel = document.getElementById(id);
  opener = trigger || opener;
  panel.showModal();
  const field = panel.querySelector('input[name="size-option"]:enabled, input[name="color-option"]:checked, select[data-option]') || panel.querySelector('.drawer-bar [data-close]');
  field?.focus();
}
for (const panel of document.querySelectorAll('dialog')) {
  panel.addEventListener('click', event => {
    if (event.target === panel || event.target.closest('[data-close]')) panel.close();
  });
  panel.addEventListener('close', () => {
    if (!document.querySelector('dialog[open]')) opener?.focus();
  });
}

const bagContent = document.querySelector('#bag-content');
function updateBag() {
  try {
    localStorage.setItem(
      bagKey,
      JSON.stringify(bag)
    );
  } catch {
    // Keep the in-page bag usable.
  }

  const lines = Object.entries(bag);

  const count = lines.reduce(
    (total, [, quantity]) => total + quantity,
    0
  );

  const badge = document.querySelector(
    '[data-bag-count]'
  );

  badge.textContent = count;

  badge.closest('a').setAttribute(
    'aria-label',
    count
      ? `Shopping bag, ${count} items`
      : 'Shopping bag'
  );

  if (!lines.length) {
    bagContent.innerHTML = `
      <p>Your bag is empty.</p>
      <a class="button" href="/shop">
        Explore gear
      </a>
    `;

    return;
  }

  let subtotal = 0;

  let available = true;

  const items = lines.map(([id, quantity]) => {

    const { product, variant } = variants.get(id);

    const max = maximumQuantity(variant);

    const valid = canPurchaseQuantity(
      variant,
      quantity
    );

    subtotal += variant.price * quantity;

    available &&= valid;

    const color = variant.values[
      product.options.findIndex(colorOption)
    ];

    const image =
      colorGallery(
        product,
        color,
        variant.image
      )[0]?.src ||
      variant.image ||
      product.image;

    const stockMessage = max === 0
      ? 'Unavailable'
      : quantity > max
        ? `Only ${max} available`
        : '';

    return `<article
      class="bag-line${valid ? '' : ' is-unavailable'}"
    >

      <a href="${productPath(product)}">

        <img
          src="${esc(image)}"
          alt="${esc(product.name)}"
        >

      </a>

      <div>

        <a href="${productPath(product)}">
          ${esc(product.name)}
        </a>

        <small>
          ${variant.name === 'Default Title'
            ? ''
            : esc(variant.name)
          }
        </small>

        ${stockMessage
          ? `<small class="bag-stock-message">
              ${esc(stockMessage)}
            </small>`
          : ''
        }

        <div class="bag-actions">

          <label>
            Quantity

            <input
              type="number"
              min="1"
              max="${Math.max(1, max)}"
              data-quantity="${esc(id)}"
              value="${quantity}"
              ${max === 0 ? 'disabled' : ''}
            >

          </label>

          <button
            type="button"
            data-remove="${esc(id)}"
          >
            Remove
          </button>

        </div>

      </div>

      <span>
        ${currency.format(
          variant.price * quantity
        )}
      </span>

    </article>`;

  }).join('');

  bagContent.innerHTML = `

    ${items}

    <div class="bag-summary">

      <p>

        <strong>Subtotal</strong>

        <span>
          ${currency.format(subtotal)}
        </span>

      </p>

      ${available
        ? `<button
            class="button"
            type="button"
            data-checkout
          >
            Checkout
          </button>

          <p
            role="status"
            data-checkout-status
          ></p>`
        : `<p class="bag-stock-message">
            Update quantities or remove unavailable
            items to continue.
          </p>`
      }

      <small>
        Shipping and taxes are confirmed at checkout.
      </small>

    </div>`;

}
updateBag();
bagContent.addEventListener('click', async event => {
  const button = event.target.closest('[data-checkout]');
  if (!button || button.disabled) return;
  const entries = Object.entries(bag);
  const status = bagContent.querySelector('[data-checkout-status]');
  button.disabled = true;
  status.textContent = 'Opening Shopify checkout…';
  try {
    const url = await checkoutUrl(shopify, entries);
    if (button.isConnected) location.assign(url);
  } catch (error) {
    status.textContent = `Unable to open checkout. ${error.message}`;
  } finally {
    button.disabled = false;
  }
});
bagContent.addEventListener('change', event => {
  const input = event.target.closest(
    '[data-quantity]'
  );

  if (!input) return;

  const id = input.dataset.quantity;

  const entry = variants.get(id);

  if (!entry) return;

  const max = maximumQuantity(
    entry.variant
  );

  if (max === 0) {
    updateBag();
    return;
  }

  const requested =
    Number.parseInt(input.value, 10) || 1;

  bag[id] = Math.min(
    max,
    Math.max(1, requested)
  );

  updateBag();

  bagContent.querySelector(
    `[data-quantity="${id}"]`
  )?.focus();
});

function setImage(container, src) {
  if (!container || !src) return;
  const photos = [...container.querySelectorAll('.product-detail-image')];
  const selected = photos.find(photo => photo.getAttribute('href').split('?')[0] === src.split('?')[0]);
  if (!selected) return;
  const stage = container.querySelector('.gallery-images');
  if (stage.scrollWidth > stage.clientWidth) {
    stage.scrollTo({left:selected.offsetLeft, behavior:matchMedia('(prefers-reduced-motion: reduce)').matches ? 'instant' : 'smooth'});
  } else {
    for (const photo of photos) photo.style.order = photo === selected ? '-1' : '';
  }
  for (const thumb of container.querySelectorAll('[data-image]')) {
    thumb.setAttribute('aria-pressed', String(thumb.dataset.image === selected.getAttribute('href')));
  }
}

function selectedOptions(form) {
  const values = [];

  for (const field of form.querySelectorAll(
    'select[data-option]:enabled, input[data-option]:checked:enabled'
  )) {
    values[Number(field.dataset.option)] =
      field.value;
  }

  return values;
}

function currentVariant(form, product) {
  if (!product) return null;

  const values = selectedOptions(form);

  return product.variants.find(variant =>
    variant.values.every(
      (value, index) =>
        value === values[index]
    )
  );
}

function refreshPurchaseForm(form, changedField = null) {
  if (!form) return;

  const product = products.get(
    form.dataset.purchase
  );

  if (!product) return;

  const action = form.querySelector(
    '.purchase-button'
  );

  const availableVariants =
    product.variants.filter(
      variant => maximumQuantity(variant) > 0
    );

  if (
    form.dataset.soldOut === 'true' ||
    !availableVariants.length
  ) {
    if (action) {
      action.disabled = true;
      action.textContent = 'Sold out';
    }

    return;
  }

  const si = sizeIndex(product);

  const ci = product.options.findIndex(
    colorOption
  );

  let values = selectedOptions(form);

  const changedIndex = changedField
    ? Number(changedField.dataset.option)
    : -1;

  // When a customer changes colors,
  // choose a compatible combination
  // of any additional product options.

  if (
    ci >= 0 &&
    changedIndex === ci
  ) {
    const matching = availableVariants.filter(
      variant =>
        variant.values[ci] === values[ci]
    );

    const preferred =
      matching.find(variant =>
        variant.values.every(
          (value, index) =>
            index === si ||
            index === ci ||
            value === values[index]
        )
      ) || matching[0];

    if (preferred) {
      for (const select of form.querySelectorAll(
        'select[data-option]'
      )) {
        const index = Number(
          select.dataset.option
        );

        select.value =
          preferred.values[index];
      }
    }

    values = selectedOptions(form);
  }

  // Update additional product option selectors.

  for (const select of form.querySelectorAll(
    'select[data-option]'
  )) {
    const index = Number(
      select.dataset.option
    );

    for (const option of select.options) {
      option.disabled =
        !availableVariants.some(variant =>
          variant.values[index] ===
            option.value &&
          (
            ci < 0 ||
            variant.values[ci] === values[ci]
          )
        );
    }

    if (
      select.selectedIndex < 0 ||
      select.selectedOptions[0]?.disabled
    ) {
      const firstAvailable =
        [...select.options].find(
          option => !option.disabled
        );

      if (firstAvailable) {
        select.value = firstAvailable.value;
      }
    }
  }

  values = selectedOptions(form);

  // Update the sizes for the selected color.

  for (const size of form.querySelectorAll(
    'input[name="size-option"]'
  )) {
    const available =
      availableVariants.some(variant =>
        variant.values[si] === size.value &&
        variant.values.every(
          (value, index) =>
            index === si ||
            value === values[index]
        )
      );

    size.disabled = !available;

    if (!available) {
      size.checked = false;
    }

    size.closest('label')?.classList.toggle(
      'is-unavailable',
      !available
    );

    size.setAttribute(
      'aria-label',
      available
        ? size.value
        : `${size.value} - Sold out`
    );
  }

  values = selectedOptions(form);

  const variant = currentVariant(
    form,
    product
  );

  const needsSize =
    si >= 0 && !values[si];

  const hasSize = Boolean(
    form.querySelector(
      'input[name="size-option"]:enabled'
    )
  );

  const preview =
    variant?.available
      ? variant
      : availableVariants.find(v =>
          v.values.every(
            (value, index) =>
              index === si ||
              value === values[index]
          )
        );

  const quantity = form.querySelector(
    'input[name="quantity"]'
  );

  const remaining = variant?.available
    ? Math.max(
        0,
        maximumQuantity(variant) -
        (bag[variant.id] || 0)
      )
    : 0;

  if (quantity) {
    quantity.disabled =
      !needsSize && remaining === 0;

    quantity.max = needsSize
      ? 99
      : Math.max(1, remaining);

    quantity.value = Math.max(
      1,
      Math.min(
        Number(quantity.max),
        Number.parseInt(quantity.value, 10) || 1
      )
    );
  }

  if (action) {
    action.disabled = needsSize
      ? !hasSize
      : !variant?.available ||
        remaining === 0;

    action.textContent = needsSize
      ? hasSize
        ? 'Choose a size'
        : 'Sold out'
      : !variant?.available
        ? 'Sold out'
        : remaining === 0
          ? 'Maximum in bag'
          : 'Add to bag';
  }

  const status = form.querySelector(
    '.purchase-status'
  );

  if (status) {
    status.textContent =
      !needsSize &&
      variant?.available &&
      remaining === 0
        ? 'All available stock is already in your bag.'
        : '';
  }

  const variantPrice = form.querySelector(
    '.variant-price'
  );

  if (variantPrice) {
    variantPrice.textContent = preview
      ? currency.format(preview.price)
      : '';

    variantPrice.hidden =
      !preview ||
      Boolean(
        form.closest('.product-order') &&
        preview.price === product.price
      );
  }

  // Update the mobile purchase button.

  const stickyButton =
    form.parentElement.querySelector(
      '[data-mobile-purchase]'
    );

  if (stickyButton && action) {
    stickyButton.textContent =
      action.textContent;

    stickyButton.disabled =
      action.disabled;

    stickyButton.previousElementSibling.textContent =
      preview
        ? currency.format(preview.price)
        : (product.from ? 'From ' : '') +
          currency.format(product.price);
  }

  // Update the selected color name.

  const color = ci >= 0
    ? values[ci] || ''
    : '';

  const colorName = form.querySelector(
    '[data-selected-color]'
  );

  if (colorName) {
    colorName.textContent = color;
  }

  // Update the product gallery.

  const gallery = form.closest(
    '.product-detail-layout'
  )?.querySelector('[data-gallery]');

  if (
    gallery &&
    gallery.dataset.galleryColor !== color
  ) {
    const photos = colorGallery(
      product,
      color,
      preview?.image
    );

    gallery.dataset.galleryColor = color;

    const stage = gallery.querySelector(
      '.gallery-images'
    );

    stage.innerHTML =
      galleryMarkup(photos);

    stage.scrollLeft = 0;

    gallery.querySelector(
      '.gallery-thumbs'
    ).innerHTML = galleryThumbs(photos);

    gallery.querySelector(
      '.gallery-counter'
    ).hidden = photos.length <= 1;

    gallery.querySelector(
      '[data-gallery-count]'
    ).textContent = `1 / ${photos.length}`;

  } else if (!color && preview?.image) {
    setImage(gallery, preview.image);
  }

  // Update the quick-shop product image.

  const quickImage = form.closest(
    '#quick-panel'
  )?.querySelector('.quick-product img');

  if (quickImage) {
    quickImage.src =
      colorGallery(
        product,
        color,
        preview?.image
      )[0]?.src ||
      product.image;
  }
}

document.addEventListener('change', event => {
  const field = event.target.closest(
    '[data-option]'
  );

  if (!field) return;

  const form = field.closest(
    '[data-purchase]'
  );

  refreshPurchaseForm(form, field);
});

for (const form of document.querySelectorAll(
  '[data-purchase]'
)) {
  refreshPurchaseForm(form);
}

const productAction = document.querySelector('.product-order .purchase-button');
const mobilePurchase = document.querySelector('.mobile-purchase');
if (productAction && mobilePurchase) {
  function updateMobilePurchase() {
    mobilePurchase.hidden = productAction.getBoundingClientRect().top <= innerHeight ||
      Boolean(document.querySelector('dialog[open]'));
  }
  window.addEventListener('scroll', updateMobilePurchase, {passive:true});
  window.addEventListener('resize', updateMobilePurchase);
  for (const dialog of document.querySelectorAll('dialog')) {
    dialog.addEventListener('close', updateMobilePurchase);
  }
  updateMobilePurchase();
  mobilePurchase.querySelector('button').addEventListener('click', () => {
    const form = productAction.form;
    const size = form.querySelector('input[name="size-option"]:enabled');
    if (size && !form.querySelector('input[name="size-option"]:checked')) {
      form.scrollIntoView({block:'center'});
      size.focus({preventScroll:true});
      return;
    }
    form.requestSubmit(productAction);
  });
}

for (const gallery of document.querySelectorAll('[data-gallery]')) {
  const stage = gallery.querySelector('.gallery-images');
  const count = gallery.querySelector('[data-gallery-count]');
  if (!count) continue;
  stage.addEventListener('scroll', () => {
    if (!stage.clientWidth) return;
    const thumbs=[...gallery.querySelectorAll('[data-image]')];
    const index = Math.min(thumbs.length - 1, Math.round(stage.scrollLeft / stage.clientWidth));
    count.textContent = `${index + 1} / ${thumbs.length}`;
    for (const [n, thumb] of thumbs.entries()) thumb.setAttribute('aria-pressed', String(n === index));
  }, {passive:true});
}

document.addEventListener('submit', event => {
  const form = event.target.closest(
    '[data-purchase]'
  );

  if (!form) return;

  event.preventDefault();

  if (form.dataset.soldOut === 'true') {
    return;
  }

  const product = products.get(
    form.dataset.purchase
  );

  if (!product) return;

  const status = form.querySelector(
    '.purchase-status'
  );

  const variant = currentVariant(
    form,
    product
  );

  const quantity = Number(
    form.elements.quantity?.value
  );

  if (!variant?.available) {
    if (status) {
      status.textContent =
        'Please choose an available option.';
    }

    return;
  }

  if (
    !Number.isInteger(quantity) ||
    quantity < 1 ||
    quantity > 99
  ) {
    if (status) {
      status.textContent =
        'Please enter a valid quantity.';
    }

    return;
  }

  const existing = bag[variant.id] || 0;

  const total = existing + quantity;

  const max = maximumQuantity(variant);

  if (!canPurchaseQuantity(variant, total)) {
    const remaining = Math.max(
      0,
      max - existing
    );

    if (status) {
      status.textContent = remaining > 0
        ? `Only ${remaining} more available.`
        : 'All available stock is already in your bag.';
    }

    return;
  }

  bag[variant.id] = total;

  updateBag();

  const trigger = form.closest('#quick-panel')
    ? opener
    : form.querySelector('.purchase-button');

  open('bag-panel', trigger);

  refreshPurchaseForm(form);
});

document.addEventListener('click', event => {

  const button = event.target.closest(
    '[data-open]'
  );

  if (
    button &&
    !event.metaKey &&
    !event.ctrlKey &&
    !event.altKey &&
    !event.shiftKey
  ) {
    event.preventDefault();

    open(
      button.dataset.open,
      button
    );
  }

  const quick = event.target.closest(
    '[data-quick]'
  );

  if (quick && !quick.disabled) {
    const product = products.get(
      quick.dataset.quick
    );

    if (!product) return;

    const variant = defaultVariant(product);

    if (
      !variant ||
      !product.variants.some(
        v => maximumQuantity(v) > 0
      )
    ) {
      return;
    }

    const content = document.querySelector(
      '#quick-content'
    );

    content.innerHTML = `
      <div class="quick-product">

        <img
          src="${esc(product.image)}"
          alt="${esc(product.name)}"
        >

        <h3>${esc(product.name)}</h3>

      </div>
    ` + purchaseControls(
      product,
      variant
    );

    refreshPurchaseForm(
      content.querySelector(
        '[data-purchase]'
      )
    );

    open('quick-panel', quick);
  }

  const thumb = event.target.closest(
    '[data-image]'
  );

  if (thumb) {
    setImage(
      thumb.closest('[data-gallery]'),
      thumb.dataset.image
    );
  }

  const remove = event.target.closest(
    '[data-remove]'
  );

  if (remove) {
    delete bag[remove.dataset.remove];

    updateBag();

    document.querySelector(
      '#bag-panel [data-close]'
    )?.focus();
  }

  for (const form of document.querySelectorAll(
    '[data-purchase]'
  )) {
    if (remove) {
      refreshPurchaseForm(form);
    }
  }

});

bagContent.addEventListener('change', () => {
  for (const form of document.querySelectorAll(
    '[data-purchase]'
  )) {
    refreshPurchaseForm(form);
  }
});
