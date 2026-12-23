import {test} from 'node:test';
import assert from 'node:assert/strict';
import {descriptionFromHtml, descriptionToHtml, normalizeDescription} from '../description-text.js';

test('typed descriptions retain exact spacing, line breaks, and literal markup', () => {
  for (const text of [
    '', 'First paragraph\n\nSecond paragraph\nLast line', 'One\n\n\nFour',
    '\nLeading and trailing\n\n', '  two  spaces  ', '\tIndented',
    'A < B & C > D "quoted"', '&nbsp; literal', '<script>alert(1)</script>',
    'café — ©', 'Windows\r\nparagraph\r\n\r\nTwo'
  ]) assert.equal(descriptionFromHtml(descriptionToHtml(text)), normalizeDescription(text));
});

test('existing Shopify HTML displays readable paragraphs, list items and entities', () => {
  assert.equal(descriptionFromHtml('<p>First <strong>paragraph</strong>.</p>\n<p>Another &amp; more.<br>Next line.</p>'),
    'First paragraph.\n\nAnother & more.\nNext line.');
  assert.equal(descriptionFromHtml('<p>Features:</p><ul><li>Made in USA</li><li>Heavy fabric</li></ul><p>Care instructions.</p>'),
    'Features:\n\n• Made in USA\n• Heavy fabric\n\nCare instructions.');
  assert.equal(descriptionFromHtml('<p>OK &auml; &ntilde; &#x1F30A;</p><script>alert(1)</script>'),
    'OK ä ñ 🌊');
  assert.equal(descriptionFromHtml(undefined,'fallback\n\ntext'),'fallback\n\ntext');
});

test('Shopify catalog retains the same editable text, with a compact SEO summary', async () => {
  const {syncCatalog}=await import('../shopify.js');
  const originalFetch=globalThis.fetch;
  const text='First paragraph.\n\nSecond paragraph.\n\n\nLast line.';
  globalThis.fetch=async (_url, request) => {
    assert.match(JSON.parse(request.body).query,/descriptionHtml/);
    return Response.json({data:{products:{nodes:[{
      title:'Test Tee',handle:'test-tee',description:'Flattened Shopify summary',
      descriptionHtml:descriptionToHtml(text),productType:'Tops',tags:[],
      createdAt:'2026-01-01',options:[{name:'Title'}],
      featuredImage:{url:'https://example.com/tee.jpg'},
      images:{nodes:[],pageInfo:{hasNextPage:false}},
      variants:{nodes:[{id:'gid://shopify/ProductVariant/1',title:'Default Title',
        availableForSale:true,price:{amount:'25',currencyCode:'USD'},
        selectedOptions:[{name:'Title',value:'Default Title'}],image:{url:'https://example.com/tee.jpg'}}],
        pageInfo:{hasNextPage:false}}
    }],pageInfo:{hasNextPage:false}}}});
  };
  try {
    const [product] = await syncCatalog({domain:'test.myshopify.com',token:'test'});
    assert.equal(product.descriptionText,text);
    assert.deepEqual(product.description,['First paragraph.','Second paragraph.','Last line.']);
  } finally { globalThis.fetch=originalFetch; }
});
