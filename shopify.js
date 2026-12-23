import {descriptionFromHtml} from './description-text.js';
import {
  colorOption,
  colorKey,
  chosenColor,
  labeledPhotos,
  parsePhotoLabel,
  disabledColors,
  isColorEnabled,
  variantInStock
} from './photo-labels.js';

export async function shopifyRequest(config, query, variables) {
  const response = await fetch(
    `https://${config.domain}/api/2026-10/graphql.json`,
    {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'X-Shopify-Storefront-Access-Token': config.token
      },
      body: JSON.stringify({ query, variables }),
      signal: AbortSignal.timeout(15000)
    }
  );

  if (!response.ok) {
    throw new Error(`Shopify returned HTTP ${response.status}.`);
  }

  const result = await response.json();

  if (result.errors?.length || !result.data) {
    throw new Error(
      result.errors?.map(error => error.message).join(' ') ||
      'Shopify returned no data.'
    );
  }

  return result.data;
}

const variantFields = `
  id
  title
  availableForSale
  quantityAvailable
  price {
    amount
    currencyCode
  }
  selectedOptions {
    name
    value
  }
  image {
    url
  }
`;

const productFields = `
  handle
  title
  description
  descriptionHtml
  productType
  tags
  createdAt
  options {
    name
  }
  featuredImage {
    url
  }
  images(first: 100) {
    nodes {
      url
      altText
    }
    pageInfo {
      hasNextPage
      endCursor
    }
  }
  variants(first: 100) {
    nodes {
      ${variantFields}
    }
    pageInfo {
      hasNextPage
      endCursor
    }
  }
`;

function category(product) {
  const text = [
    product.productType,
    product.title,
    ...product.tags
  ].join(' ').toLowerCase();

  if (/\b(youth|toddler|kids?|children|boys|girls|infant)\b/.test(text)) {
    return 5;
  }

  const assigned = product.tags.find(
    tag => /^NBSS_CATEGORY:/i.test(tag)
  );

  const assignedCategory = {
    'tops': 1,
    'outerwear': 2,
    'bottoms': 3,
    'headwear': 4,
    'youth': 5,
    'shop goods': 6
  }[
    assigned?.split(':').slice(1).join(':').toLowerCase()
  ];

  if (assignedCategory) return assignedCategory;

  if (/\b(hats?|headwear|caps?|beanies?|snapbacks?|trucker|watch cap|bucket hat|balaclava|visors?)\b/.test(text)) {
    return 4;
  }

  if (/\b(pants|bottoms|joggers?|shorts?|sweatpants|trousers|jeans|leggings)\b/.test(text)) {
    return 3;
  }

  if (/\b(outerwear|jackets?|hooded|hoodies?|sweatshirts?|fleeces?|vests?|zip|pullovers?|windbreakers?)\b/.test(text)) {
    return 2;
  }

  if (/\b(tops?|t-shirts?|tees?|shirts?|henleys?|polos?|tank top|long sleeve)\b/.test(text)) {
    return 1;
  }

  if (/\b(shop goods|accessories|stickers?|patches?|decals?|mugs?|drinkware|keychains?|totes?)\b/.test(text)) {
    return 6;
  }

  return null;
}

export async function syncCatalog(config) {
  const catalog = [];
  let after = null;

  while (true) {
    const { products } = await shopifyRequest(
      config,
      `query Catalog($after: String) {
        products(
          first: 12,
          after: $after,
          sortKey: BEST_SELLING
        ) {
          nodes {
            ${productFields}
          }
          pageInfo {
            endCursor
            hasNextPage
          }
        }
      }`,
      { after }
    );

    for (const product of products.nodes) {
      const cat = category(product);

      if (!cat) continue;

      const tags = product.tags || [];

      const options = product.options
        .map(option => option.name)
        .filter(name => name !== 'Title');

      const ci = options.findIndex(colorOption);

      const allVariants = [];

      let page = product.variants;

      while (true) {
        for (const variant of page.nodes) {
          if (variant.price.currencyCode !== 'USD') {
            throw new Error(
              'NBSS requires USD catalog prices.'
            );
          }

          const values = options.map(name =>
            variant.selectedOptions.find(
              option => option.name === name
            )?.value
          );

          const color = ci >= 0 ? values[ci] : '';

          const quantityAvailable =
            variant.quantityAvailable == null
              ? null
              : Number(variant.quantityAvailable);

          const colorEnabled =
            ci < 0 || isColorEnabled(color, tags);

          const inStock =
            variant.availableForSale === true &&
            (
              quantityAvailable === null ||
              quantityAvailable > 0
            );

          allVariants.push({
            id: variant.id.split('/').at(-1),
            name: variant.title,
            available: colorEnabled && inStock,
            quantityAvailable,
            colorEnabled,
            price: Number(variant.price.amount),
            image: variant.image?.url,
            values
          });
        }

        if (!page.pageInfo.hasNextPage) break;

        const next = await shopifyRequest(
          config,
          `query Variants(
            $handle: String!,
            $after: String!
          ) {
            product(handle: $handle) {
              variants(first: 100, after: $after) {
                nodes {
                  ${variantFields}
                }
                pageInfo {
                  hasNextPage
                  endCursor
                }
              }
            }
          }`,
          {
            handle: product.handle,
            after: page.pageInfo.endCursor
          }
        );

        page = next.product.variants;
      }

      if (!allVariants.length) continue;

      const visibleColorKeys = new Set();

      if (ci >= 0) {
        for (const variant of allVariants) {
          if (
            variant.colorEnabled &&
            variantInStock(variant)
          ) {
            visibleColorKeys.add(
              colorKey(variant.values[ci])
            );
          }
        }
      }

      const visibleVariants =
        ci >= 0
          ? allVariants.filter(variant =>
              visibleColorKeys.has(
                colorKey(variant.values[ci])
              )
            )
          : allVariants;

      const soldOut = !visibleVariants.some(
        variant => variant.available
      );

      // Retain unavailable variants as a fallback
      // when the entire product is sold out.
      const variants = visibleVariants.length
        ? visibleVariants
        : allVariants.map(variant => ({
            ...variant,
            available: false
          }));

      const visibleColors = ci >= 0
        ? [
            ...new Map(
              visibleVariants.map(variant => [
                colorKey(variant.values[ci]),
                variant.values[ci]
              ])
            ).values()
          ]
        : [];

      const priceVariants = variants.filter(
        variant => variant.available
      );

      const priceSource = priceVariants.length
        ? priceVariants
        : variants;

      const price = Math.min(
        ...priceSource.map(variant => variant.price)
      );

      const photoDetails = [];

      let imagePage = product.images;

      while (true) {
        photoDetails.push(
          ...imagePage.nodes
            .filter(image => image?.url)
            .map(image => {

              const alt = image.altText || '';

              const label = parsePhotoLabel(alt);

              return {
                src: image.url,
                alt,
                color: label.color,
                view: label.view
              };

            })
        );


        if (!imagePage.pageInfo?.hasNextPage) break;

        const next = await shopifyRequest(
          config,
          `query ProductPhotos(
            $handle: String!,
            $after: String!
          ) {
            product(handle: $handle) {
              images(first: 100, after: $after) {
                nodes {
                  url
                  altText
                }
                pageInfo {
                  endCursor
                  hasNextPage
                }
              }
            }
          }`,
          {
            handle: product.handle,
            after: imagePage.pageInfo.endCursor
          }
        );

        imagePage = next.product.images;
      }

      const wanted = chosenColor(tags);

      const preferredColor = visibleColors.find(
        color => colorKey(color) === colorKey(wanted)
      );

      const defaultColor = ci >= 0
        ? preferredColor || visibleColors[0] || ''
        : '';

      const matching = defaultColor
        ? variants.filter(variant =>
            colorKey(variant.values[ci]) ===
            colorKey(defaultColor)
          )
        : [];

      const variantCover =
        matching.find(
          variant => variant.available && variant.image
        )?.image ||
        matching.find(
          variant => variant.image
        )?.image;

      const cover =
        labeledPhotos(
          photoDetails,
          defaultColor,
          variantCover
        )[0]?.src ||
        variantCover ||
        product.featuredImage?.url;

      const descriptionText = descriptionFromHtml(product.descriptionHtml, product.description);
      catalog.push({
        handle: product.handle,

        cat,

        merchandising: [
          product.title,
          product.productType,
          ...tags
        ].join(' '),

        name: product.title,

        tags,

        options,

        variants,

        price,

        soldOut,

        visibleColors,

        disabledColors: disabledColors(tags),

        image: cover || '/images/nbss-logo.png',

        defaultColor,

        photoDetails,

        url:
          'https://nbshipsupply.com/products/' +
          product.handle,

        publishedAt: product.createdAt,

        from: priceSource.some(
          variant => variant.price !== price
        ),

        descriptionText,
        description: descriptionText
          .split(/\n+/)
          .map(line => line.trim())
          .filter(Boolean),


        sourceImage: cover,

        images: [
          ...new Set([
            ...photoDetails.map(image => image.src),
            ...variants
              .map(variant => variant.image)
              .filter(Boolean)
          ])
        ]
      });
    }

    if (!products.pageInfo.hasNextPage) break;

    after = products.pageInfo.endCursor;
  }

  if (!catalog.length) {
    throw new Error(
      'Shopify returned no apparel for Headless. Verify product publication and categories.'
    );
  }

  return catalog;
}

export async function checkoutUrl(config, entries) {
  const lines = entries.map(([id, quantity]) => ({
    merchandiseId:
      `gid://shopify/ProductVariant/${id}`,
    quantity: Number(quantity)
  }));

  if (
    !lines.length ||
    lines.some(line =>
      !Number.isSafeInteger(line.quantity) ||
      line.quantity <= 0
    )
  ) {
    throw new Error('Invalid shopping bag quantities.');
  }

  // Validate current availability before creating
  // a Shopify checkout session.

  const requestedQuantities = new Map();

  for (const line of lines) {
    requestedQuantities.set(
      line.merchandiseId,
      (
        requestedQuantities.get(
          line.merchandiseId
        ) || 0
      ) + line.quantity
    );
  }

  const ids = [...requestedQuantities.keys()];

  const { nodes } = await shopifyRequest(
    config,
    `query CheckAvailability($ids: [ID!]!) {
      nodes(ids: $ids) {
        ... on ProductVariant {
          id
          availableForSale
          quantityAvailable
          selectedOptions {
            name
            value
          }
          product {
            title
            tags
          }
        }
      }
    }`,
    { ids }
  );

  for (let index = 0; index < ids.length; index++) {
    const variant = nodes[index];

    if (
      !variant ||
      !variant.availableForSale
    ) {
      throw new Error(
        'An item in your bag is no longer available.'
      );
    }

    const color = variant.selectedOptions.find(
      option => colorOption(option.name)
    )?.value;

    if (
      color &&
      !isColorEnabled(
        color,
        variant.product.tags
      )
    ) {
      throw new Error(
        `${variant.product.title}: ${color} is no longer available.`
      );
    }

    const requested =
      requestedQuantities.get(ids[index]);

    if (
      variant.quantityAvailable != null &&
      Number(variant.quantityAvailable) < requested
    ) {
      throw new Error(
        `There is insufficient inventory for ${variant.product.title}. Please update your bag.`
      );
    }
  }

  const { cartCreate } = await shopifyRequest(
    config,
    `mutation Checkout($lines: [CartLineInput!]!) {
      cartCreate(input: { lines: $lines }) {
        cart {
          checkoutUrl
          totalQuantity
        }
        userErrors {
          message
        }
      }
    }`,
    { lines }
  );

  const message =
    cartCreate.userErrors[0]?.message;

  if (message) throw new Error(message);

  if (
    !cartCreate.cart?.checkoutUrl ||
    cartCreate.cart.totalQuantity !==
      lines.reduce(
        (total, line) => total + line.quantity,
        0
      )
  ) {
    throw new Error(
      'Some items are no longer available in the requested quantities.'
    );
  }

  return cartCreate.cart.checkoutUrl;
}
