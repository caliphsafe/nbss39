import {test} from 'node:test';
import assert from 'node:assert/strict';
import handler from '../api/admin.js';
import {authenticated} from '../server/admin-auth.js';
import {tokenError} from '../server/shopify-admin.js';
process.env.ADMIN_USERNAME='nbss';
process.env.ADMIN_PASSWORD='test-only-strong-secret';
process.env.ADMIN_SESSION_SECRET='test-only-session-key-with-more-than-32-characters';
process.env.SHOPIFY_STORE_DOMAIN='new-bedford.myshopify.com';
process.env.SHOPIFY_CLIENT_ID='test-client';
process.env.SHOPIFY_CLIENT_SECRET='test-secret';
let cookie='';
const requests=[];
globalThis.fetch=async (url,opts)=>{
  if(url.includes('/oauth/access_token'))return Response.json({access_token:'test-token',expires_in:86400});
  const {query,variables}=JSON.parse(opts.body);requests.push({query,variables});
  if(query.includes('productSet'))return Response.json({data:{productSet:{product:{id:'gid://shopify/Product/1',status:'DRAFT'},userErrors:[]}}});
  if(query.includes('productUpdate'))return Response.json({data:{productUpdate:{product:{id:'gid://shopify/Product/1',title:'Test'},userErrors:[]}}});
  if(query.includes('productVariantsBulkUpdate'))return Response.json({data:{productVariantsBulkUpdate:{productVariants:[],userErrors:[]}}});
  if(query.includes('inventorySetQuantities'))return Response.json({data:{inventorySetQuantities:{inventoryAdjustmentGroup:{createdAt:'2026-12-22'},userErrors:[]}}});
  throw new Error('Unexpected query '+query);
};
async function call(action,data={},headers={},method='POST'){
  let result; const res={code:200,headers:{},setHeader(k,v){this.headers[k]=v},status(n){this.code=n;return this},json(body){result={code:this.code,body,headers:this.headers};return this}};
  await handler({method,headers:{host:'nbss39.vercel.app',origin:'https://nbss39.vercel.app',cookie,...headers},body:{action,...data}},res);
  return result;
}
test('Shopify token errors distinguish app ownership, install and credential problems without leaking the response',()=>{
  assert.match(tokenError(400,'Oauth error shop_not_permitted').message,/same Shopify organization/);
  assert.match(tokenError(400,JSON.stringify({error:'app_not_installed'})).message,/Install the released/);
  const error=tokenError(400,'invalid_client_secret: test-sensitive-value','request-123456');
  assert.match(error.message,/invalid_client/);
  assert.doesNotMatch(error.message,/test-sensitive-value/);
  assert.match(error.message,/request-123456/);
  const ambiguous=tokenError(400,JSON.stringify({error:'invalid_request',error_description:'The request is invalid. '+process.env.SHOPIFY_CLIENT_SECRET}));
  assert.match(ambiguous.message,/The request is invalid/);
  assert.doesNotMatch(ambiguous.message,/test-secret/);
  assert.match(tokenError(400,JSON.stringify({errors:'Oauth error invalid_request: Not available for this app.'})).message,/Not available for this app/);
});
test('configuration errors identify the relevant variable without revealing secrets',async()=>{
  const saved=process.env.ADMIN_PASSWORD, secret=process.env.ADMIN_SESSION_SECRET;
  try {
    process.env.ADMIN_PASSWORD='short';
    let r=await call('login');
    assert.equal(r.code,503);
    assert.match(r.body.error,/ADMIN_PASSWORD must contain at least 8 characters/);
    assert.doesNotMatch(r.body.error,/password is short/i);
    process.env.ADMIN_PASSWORD='test-8ch';
    assert.equal((await call('login',{username:'nbss',password:'test-8ch'})).code,200);
    process.env.ADMIN_PASSWORD=saved;
    process.env.ADMIN_SESSION_SECRET='short';
    r=await call('login');
    assert.equal(r.code,503);
    assert.match(r.body.error,/ADMIN_SESSION_SECRET must contain at least 32 characters/);
    process.env.ADMIN_SESSION_SECRET=saved;
    r=await call('login');
    assert.equal(r.code,503);
    assert.match(r.body.error,/must be different/);
  } finally {process.env.ADMIN_PASSWORD=saved;process.env.ADMIN_SESSION_SECRET=secret}
});
test('anonymous and cross-origin requests are rejected',async()=>{
  assert.equal((await call('products')).code,401);
  assert.equal((await call('login',{username:'nbss',password:process.env.ADMIN_PASSWORD},{origin:'https://not-nbss.example'})).code,403);
  assert.equal((await call('login',{}, {},'GET')).code,405);
});
test('incorrect credentials rejected; signed session cookie required',async()=>{
  assert.equal((await call('login',{username:'nbss',password:'incorrect'})).code,401);
  const r=await call('login',{username:'nbss',password:process.env.ADMIN_PASSWORD});
  assert.equal(r.code,200);
  assert.match(r.headers['Set-Cookie'],/HttpOnly; Secure; SameSite=Strict/);
  cookie=r.headers['Set-Cookie'].split(';')[0];
  assert.equal((await call('session')).code,200);
  assert.equal(authenticated({headers:{cookie:cookie+'broken'}}),false);
});
test('new product starts draft and builds size/color combinations',async()=>{
  const r=await call('create',{title:'Test',productType:'Tops',price:'30',sizes:['S','M'],colors:['Navy','Red'],quantity:4,locationId:'gid://shopify/Location/1'});
  assert.equal(r.code,200);
  const input=requests.at(-1).variables.input;
  assert.equal(input.status,'DRAFT');assert.equal(input.variants.length,4);assert.equal(input.variants[0].inventoryQuantities[0].quantity,4);
  assert.ok(input.tags.includes('NBSS_CATEGORY:Tops'));
});
test('existing product edit never replaces variants, media, or collections',async()=>{
  const r=await call('save',{id:'gid://shopify/Product/1',title:'Revised',productType:'Outerwear',tags:['legacy']});
  assert.equal(r.code,200);const p=requests.at(-1).variables.product;
  assert.deepEqual(p.tags,['legacy','NBSS_CATEGORY:Outerwear']);assert.ok(!('variants' in p)&&!('collections' in p)&&!('files' in p)&&!('productType' in p));
});
test('variant edits only affect identified variants and inventory compare-and-swap',async()=>{
  assert.equal((await call('variants',{id:'gid://shopify/Product/1',variants:[{id:'gid://shopify/ProductVariant/1',price:15,sku:'NBSS'}]})).code,200);
  assert.equal(requests.at(-1).variables.variants[0].inventoryItem.sku,'NBSS');
  assert.equal((await call('setInventory',{locationId:'gid://shopify/Location/1',quantities:[{inventoryItemId:'gid://shopify/InventoryItem/1',quantity:3,previous:6}]})).code,200);
  assert.equal(requests.at(-1).variables.input.quantities[0].changeFromQuantity,6);
});
test('invalid product type or variant price fails prior to Shopify write',async()=>{
  const n=requests.length;
  assert.equal((await call('create',{title:'Test',productType:'Invalid',price:'15'})).code,400);
  assert.equal((await call('variants',{id:'gid://shopify/Product/1',variants:[{id:'gid://shopify/ProductVariant/1',price:-5}]})).code,400);
  assert.equal(requests.length,n);
});
