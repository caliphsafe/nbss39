import {test} from 'node:test';
import assert from 'node:assert/strict';
import handler from '../api/admin.js';
import {authenticated} from '../server/admin-auth.js';
import {tokenError} from '../server/shopify-admin.js';
import {photoLabel,parsePhotoLabel,labeledPhotos,defaultVariant} from '../photo-labels.js';
import {syncCatalog} from '../shopify.js';
process.env.ADMIN_USERNAME='nbss';
process.env.ADMIN_PASSWORD='test-only-strong-secret';
process.env.ADMIN_SESSION_SECRET='test-only-session-key-with-more-than-32-characters';
process.env.SHOPIFY_STORE_DOMAIN='new-bedford.myshopify.com';
process.env.SHOPIFY_CLIENT_ID='test-client';
process.env.SHOPIFY_CLIENT_SECRET='test-secret';
let cookie='';
const requests=[],deploys=[];
const productId='gid://shopify/Product/1',navyId='gid://shopify/MediaImage/11',redId='gid://shopify/MediaImage/12';
let hookFailure=false,mediaNodes=[];
const fakeProduct=()=>({title:'Test',tags:['legacy'],options:[{name:'Color',optionValues:[{name:'Navy'},{name:'Red'}]}],media:{nodes:mediaNodes}});
process.env.NBSS_DEPLOY_HOOK_URL='https://api.vercel.com/v1/integrations/deploy/prj_test/fake-hook';

globalThis.fetch=async (url,opts)=>{
  url=String(url);
  if(url.includes('/v1/integrations/deploy/')){deploys.push({after:requests.length,method:opts.method});return Response.json({}, {status:hookFailure?503:201})}
  if(url.includes('/oauth/access_token'))return Response.json({access_token:'test-token',expires_in:86400});
  const {query,variables}=JSON.parse(opts.body);requests.push({query,variables});
  if(query.includes('query ProductMedia'))return Response.json({data:{product:fakeProduct()}});
  if(query.includes('query VariantOptions'))return Response.json({data:{product:{options:fakeProduct().options}}});
  if(query.includes('productOptionsCreate'))return Response.json({data:{productOptionsCreate:{product:{id:productId},userErrors:[]}}});
  if(query.includes('productVariantsBulkCreate'))return Response.json({data:{productVariantsBulkCreate:{productVariants:[{id:'gid://shopify/ProductVariant/3'}],userErrors:[]}}});
  if(query.includes('inventoryActivate'))return Response.json({data:{inventoryActivate:{inventoryLevel:{id:'gid://shopify/InventoryLevel/1'},userErrors:[]}}});
  if(query.includes('query PhotoVariants'))return Response.json({data:{product:{variants:{nodes:[{id:'gid://shopify/ProductVariant/1',selectedOptions:[{name:'Color',value:'Navy'}]},{id:'gid://shopify/ProductVariant/2',selectedOptions:[{name:'Color',value:'Red'}]}],pageInfo:{hasNextPage:false}}}}});
  if(query.includes('mutation Attach')){mediaNodes.push(...variables.media.map((image,i)=>({id:i===0?navyId:redId,alt:image.alt,status:'READY',mediaContentType:'IMAGE'})));return Response.json({data:{productUpdate:{product:{id:productId},userErrors:[]}}})}
  if(query.includes('mutation PhotoLabels')){for(const f of variables.files)mediaNodes.find(m=>m.id===f.id).alt=f.alt;return Response.json({data:{fileUpdate:{files:variables.files,userErrors:[]}}})}
  if(query.includes('mutation Cover')){mediaNodes.sort((a,b)=>Number(b.id===variables.moves[0].id)-Number(a.id===variables.moves[0].id));return Response.json({data:{productReorderMedia:{job:{id:'job',done:true},mediaUserErrors:[]}}})}
  if(query.includes('mutation Detach')){mediaNodes=mediaNodes.filter(m=>m.id!==variables.files[0].id);return Response.json({data:{fileUpdate:{files:variables.files,userErrors:[]}}})}
  if(query.includes('productSet'))return Response.json({data:{productSet:{product:{id:'gid://shopify/Product/1',status:'DRAFT'},userErrors:[]}}});
  if(query.includes('discountCodeBasicCreate'))return Response.json({data:{discountCodeBasicCreate:{codeDiscountNode:{id:'gid://shopify/DiscountCodeNode/1'},userErrors:[]}}});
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
  const before=deploys.length;
  const r=await call('create',{title:'Test',productType:'Tops',price:'30',sizes:['S','M'],colors:['Navy','Red'],quantity:4,locationId:'gid://shopify/Location/1'});
  assert.equal(r.code,200);
  const input=requests.at(-1).variables.input;
  assert.equal(input.status,'DRAFT');assert.equal(input.variants.length,4);assert.equal(input.variants[0].inventoryQuantities[0].quantity,4);
  assert.ok(input.tags.includes('NBSS_CATEGORY:Tops'));
  assert.equal(deploys.length,before,'Draft creation must not rebuild the store.');
});
test('existing product edit never replaces variants, media, or collections',async()=>{
  const before=deploys.length;
  const r=await call('save',{id:'gid://shopify/Product/1',title:'Revised',productType:'Outerwear',tags:['legacy']});
  assert.equal(r.code,200);const p=requests.at(-1).variables.product;
  assert.equal(r.body.website.queued,true);assert.equal(deploys.length,before+1);assert.equal(deploys.at(-1).after,requests.length);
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

test('default color is saved as a Shopify tag, with invalid colors rejected',async()=>{
  const before=deploys.length;
  const r=await call('save',{id:productId,title:'Test',productType:'Tops',tags:['legacy','NBSS_DEFAULT_COLOR:Navy'],defaultColor:'Red'});
  assert.equal(r.code,200);assert.deepEqual(requests.at(-1).variables.product.tags,['legacy','NBSS_CATEGORY:Tops','NBSS_DEFAULT_COLOR:Red']);
  assert.equal(deploys.length,before+1);
  assert.equal((await call('save',{id:productId,title:'Test',productType:'Tops',defaultColor:'Imaginary'})).code,400);
  assert.equal(deploys.length,before+1);
});
test('a failed rebuild does not report the Shopify save as failed or repeat it',async()=>{
  hookFailure=true;
  try{
    const r=await call('save',{id:productId,title:'Test',productType:'Tops'});
    assert.equal(r.code,200);assert.equal(r.body.website.queued,false);
    assert.match(r.body.website.error,/changes are saved/);assert.doesNotMatch(r.body.website.error,/fake-hook/);
  }finally{hookFailure=false}
  const n=requests.length;
  assert.equal((await call('deploy')).body.data.queued,true);assert.equal(requests.length,n);
});
test('bulk writes can defer intermediate rebuilds and refresh once after the batch',async()=>{
  const n=deploys.length;
  const r=await call('variants',{id:productId,variants:[{id:'gid://shopify/ProductVariant/1',price:15}],deferWebsite:true});
  assert.equal(r.body.website.deferred,true);assert.equal(deploys.length,n);
  assert.equal((await call('deploy')).body.data.queued,true);assert.equal(deploys.length,n+1);
});
test('saving photos stores color and view labels, waits until ready, and associates fronts before deployment',async()=>{
  const n=deploys.length;mediaNodes=[];
  const r=await call('attach',{id:productId,media:[
    {originalSource:'https://storage.googleapis.com/upload/navy.jpg',color:'Navy',view:'Front'},
    {originalSource:'https://storage.googleapis.com/upload/red.jpg',color:'Red',view:'Back'}
  ]});
  assert.equal(r.code,200);assert.equal(r.body.website.queued,true);assert.equal(deploys.length,n+1);
  assert.deepEqual(mediaNodes.map(m=>parsePhotoLabel(m.alt)),[{color:'Navy',view:'Front'},{color:'Red',view:'Back'}]);
  assert.deepEqual(requests.at(-1).variables.variants,[{id:'gid://shopify/ProductVariant/1',mediaId:navyId}]);
  assert.equal(deploys.at(-1).after,requests.length);
});
test('existing photos can be relabeled, front linked, reordered and detached with automatic refresh',async()=>{
  const n=deploys.length;
  assert.equal((await call('labels',{id:productId,labels:[{id:redId,color:'Red',view:'Front'}]})).body.website.queued,true);
  assert.equal(requests.at(-1).variables.variants[0].mediaId,redId);
  assert.equal((await call('cover',{id:productId,mediaId:redId})).body.website.queued,true);
  assert.equal(mediaNodes[0].id,redId);
  assert.equal((await call('detach',{id:productId,mediaId:redId})).body.website.queued,true);
  assert.equal(deploys.length,n+3);
});
test('colors and labels select matching photographs in front/back/detail order',()=>{
  const photos=[{src:'back',alt:photoLabel('Tee','Navy','Back')},{src:'red',alt:photoLabel('Tee','Red','Front')},{src:'detail',alt:photoLabel('Tee','Navy','Detail')},{src:'front',alt:photoLabel('Tee','Navy','Front')}];
  assert.deepEqual(labeledPhotos(photos,'navy').map(p=>p.src),['front','back','detail']);
  assert.equal(defaultVariant({options:['Colour'],defaultColor:'Red',variants:[{available:true,values:['Navy']},{available:false,values:['Red']}]}).values[0],'Navy');
});
test('catalog snapshot uses the chosen color and actual Shopify image labels',async()=>{
  const saved=globalThis.fetch;
  globalThis.fetch=async()=>Response.json({data:{products:{nodes:[{title:'Test Tee',handle:'test-tee',description:'Test',productType:'Tops',tags:['NBSS_DEFAULT_COLOR:Red'],createdAt:'2026-01-01',options:[{name:'Color'}],featuredImage:{url:'https://example.com/navy.jpg'},images:{nodes:[{url:'https://example.com/navy.jpg',altText:photoLabel('Tee','Navy','Front')},{url:'https://example.com/red.jpg',altText:photoLabel('Tee','Red','Front')}],pageInfo:{hasNextPage:false}},variants:{nodes:[{id:'gid://shopify/ProductVariant/1',title:'Navy',availableForSale:true,price:{amount:'25',currencyCode:'USD'},selectedOptions:[{name:'Color',value:'Navy'}],image:{url:'https://example.com/navy.jpg'}},{id:'gid://shopify/ProductVariant/2',title:'Red',availableForSale:true,price:{amount:'25',currencyCode:'USD'},selectedOptions:[{name:'Color',value:'Red'}],image:{url:'https://example.com/red.jpg'}}],pageInfo:{hasNextPage:false}}}],pageInfo:{hasNextPage:false}}}});
  try{
    const [p]=await syncCatalog({domain:'test.myshopify.com',token:'test'});
    assert.equal(p.defaultColor,'Red');assert.equal(p.image,'https://example.com/red.jpg');assert.equal(p.photoDetails.length,2);
  }finally{globalThis.fetch=saved}
});

test('staff can set up a missing size option while preserving the existing variants',async()=>{
  const response=await call('addOptions',{id:productId,size:'Medium'});
  assert.equal(response.code,200);
  assert.match(requests.at(-1).query,/variantStrategy:LEAVE_AS_IS/);
  assert.deepEqual(requests.at(-1).variables.options,[{name:'Size',values:[{name:'Medium'}]}]);
});
test('variant edits keep the variant ID and canonicalize an existing color',async()=>{
  const variantId='gid://shopify/ProductVariant/1';
  const response=await call('variants',{id:productId,variants:[{id:variantId,price:'32',optionValues:[{optionName:'Color',name:' navy '}]}]});
  assert.equal(response.code,200);
  const [variant]=requests.at(-1).variables.variants;
  assert.equal(variant.id,variantId);
  assert.deepEqual(variant.optionValues,[{optionName:'Color',name:'Navy'}]);
});
test('staff can enter a new variant color and set starting stock at a location',async()=>{
  const locationId='gid://shopify/Location/1';
  const response=await call('addVariant',{id:productId,price:'32',optionValues:[{optionName:'Color',name:'Slate'}],locationId,quantity:'7'});
  assert.equal(response.code,200);
  const [variant]=requests.at(-1).variables.variants;
  assert.deepEqual(variant.optionValues,[{optionName:'Color',name:'Slate'}]);
  assert.deepEqual(variant.inventoryQuantities,[{locationId,availableQuantity:7}]);
});
test('staff can label a photo with a color before creating its sellable variant',async()=>{
  mediaNodes=[{id:navyId,alt:'Original',status:'READY',mediaContentType:'IMAGE'}];
  const response=await call('labels',{id:productId,labels:[{id:navyId,color:'Slate',view:'Front'}]});
  assert.equal(response.code,200);
  assert.equal(response.body.website.queued,true);
  assert.deepEqual(parsePhotoLabel(mediaNodes[0].alt),{color:'Slate',view:'Front'});
});
test('tracked inventory can be activated at a new location',async()=>{
  const response=await call('activateInventory',{inventoryItemId:'gid://shopify/InventoryItem/1',locationId:'gid://shopify/Location/2'});
  assert.equal(response.code,200);
  assert.equal(requests.at(-1).variables.location,'gid://shopify/Location/2');
  assert.match(requests.at(-1).query,/@idempotent/);
});


test('merchandising tags are saved and only explicit display settings are changed',async()=>{
 const r=await call('save',{id:productId,title:'Test',productType:'Tops',tags:['legacy'],featured:true,merchRank:'2'});
 assert.equal(r.code,200);
 const tags=requests.at(-1).variables.product.tags;
 assert.ok(tags.includes('NBSS_FEATURED'));assert.ok(tags.includes('NBSS_MERCH_RANK:2'));
 assert.equal((await call('save',{id:productId,title:'Test',productType:'Tops',merchRank:'1000'})).code,400);
});
test('fixed discounts target selected products with a minimum subtotal and schedule',async()=>{
 const start='2099-01-01T12:00:00.000Z',end='2099-01-02T12:00:00.000Z';
 const r=await call('discountCreate',{code:'TEST_ONLY',kind:'fixed',amount:'5.50',productIds:[productId],minimum:'20',startsAt:start,endsAt:end});
 assert.equal(r.code,200);
 const d=requests.at(-1).variables.basicCodeDiscount;
 assert.deepEqual(d.customerGets.value,{discountAmount:{amount:'5.50',appliesOnEachItem:false}});
 assert.deepEqual(d.customerGets.items,{products:{productsToAdd:[productId]}});
 assert.deepEqual(d.minimumRequirement,{subtotal:{greaterThanOrEqualToSubtotal:'20.00'}});
 assert.equal(d.startsAt,start);assert.equal(d.endsAt,end);
 assert.equal((await call('discountCreate',{code:'INVALID',kind:'percent',percent:101})).code,400);
});
test('preview admin API is isolated even when staff credentials exist',async()=>{
 const old=process.env.VERCEL_ENV;process.env.VERCEL_ENV='preview';const n=requests.length;
 try{const r=await call('save',{id:productId,title:'Never written',productType:'Tops'});assert.equal(r.code,403);assert.equal(requests.length,n);}
 finally{if(old===undefined)delete process.env.VERCEL_ENV;else process.env.VERCEL_ENV=old;}
});
