export const views = ['Front', 'Back', 'Detail'];

export const colorOption = name =>
  /^colou?r$/i.test(name || '');

export const photoLabel = (title, color, view) =>
  color || view
    ? `${title} | Color: ${color || 'General'} | View: ${view || 'Detail'}`
    : title;

export function parsePhotoLabel(alt = '') {
  const match =
    / \| Color: (.*?) \| View: (Front|Back|Detail)$/.exec(alt || '');

  return match
    ? {
        color: match[1] === 'General' ? '' : match[1],
        view: match[2]
      }
    : {
        color: '',
        view: ''
      };
}

export const colorKey = color =>
  String(color || '').trim().toLowerCase();

export const defaultColorTag = 'NBSS_DEFAULT_COLOR:';

export const disabledColorTag = 'NBSS_DISABLED_COLOR:';

export function chosenColor(tags = []) {
  return tags
    .find(t => t.toUpperCase().startsWith(defaultColorTag))
    ?.slice(defaultColorTag.length) || '';
}

export function disabledColors(tags = []) {
  return [
    ...new Set(
      tags
        .filter(tag =>
          tag.toUpperCase().startsWith(disabledColorTag)
        )
        .map(tag =>
          colorKey(tag.slice(disabledColorTag.length))
        )
        .filter(Boolean)
    )
  ];
}

export function isColorEnabled(color, tags = []) {
  return !disabledColors(tags).includes(colorKey(color));
}

export function variantInStock(variant) {
  if (!variant || variant.available === false) {
    return false;
  }

  const quantity =
    variant.quantityAvailable ??
    variant.inventoryQuantity;

  if (quantity !== undefined && quantity !== null) {
    const stock = Number(quantity);

    if (Number.isFinite(stock)) {
      return stock > 0;
    }
  }

  return variant.available === true;
}

export function availableColors(product) {
  const index = product.options.findIndex(colorOption);

  if (index < 0) return [];

  const colors = new Map();

  for (const variant of product.variants) {
    const color = variant.values[index];
    const key = colorKey(color);

    if (
      key &&
      variantInStock(variant) &&
      isColorEnabled(color, product.tags || [])
    ) {
      colors.set(key, color);
    }
  }

  return [...colors.values()];
}

export function defaultVariant(product) {
  const index = product.options.findIndex(colorOption);

  const available = product.variants.filter(variant =>
    variantInStock(variant) &&
    (
      index < 0 ||
      isColorEnabled(
        variant.values[index],
        product.tags || []
      )
    )
  );

  if (index >= 0 && product.defaultColor) {
    const matching = available.find(variant =>
      colorKey(variant.values[index]) ===
      colorKey(product.defaultColor)
    );

    if (matching) return matching;
  }

  return available[0] || product.variants[0];
}

export function labeledPhotos(photos, color, preferred) {
  if (!color) return [];

  return photos
    .filter(photo =>
      colorKey(parsePhotoLabel(photo.alt).color) ===
      colorKey(color)
    )
    .sort((a, b) =>
      views.indexOf(parsePhotoLabel(a.alt).view) -
      views.indexOf(parsePhotoLabel(b.alt).view) ||
      (b.src === preferred) - (a.src === preferred)
    );
}
