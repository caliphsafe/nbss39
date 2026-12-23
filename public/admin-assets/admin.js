import storeCatalog from '../catalog.js';
import {descriptionFromHtml, descriptionToHtml, normalizeDescription} from '../description-text.js';
import {
  views,
  colorOption,
  colorKey,
  photoLabel,
  parsePhotoLabel,
  chosenColor,
  disabledColors,
  isColorEnabled
} from '../photo-labels.js';
const $=s=>document.querySelector(s);
const esc=v=>String(v??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'})[c]);
const money=(v,c='USD')=>new Intl.NumberFormat('en-US',{style:'currency',currency:c}).format(Number(v||0));
const categories=['Headwear','Outerwear','Tops','Bottoms','Shop Goods','Youth'];
const titles={dashboard:'Overview',products:'Products',new:'Add product',bulk:'Bulk upload',inventory:'Inventory',orders:'Orders',discounts:'Discounts',archive:'Archive',settings:'Settings',edit:'Edit product',merchandising:'Merchandising',reports:'Reports'};
let current='dashboard', generation=0, locations=[], products=[], selected=new Set(), cursor=null, query='', statusFilter='', editor=null, bulkGroups=[];
let publication='';try{publication=localStorage.getItem('nbss_admin_publication')||''}catch{}
const view=$('#view');
const navIcons={products:'M5 5h14v14H5z M5 9h14 M9 5v4',new:'M12 4v16 M4 12h16',bulk:'M12 16V3 M7 8l5-5 5 5 M4 15v6h16v-6',inventory:'M3 7l9-4 9 4v10l-9 4-9-4z M3 7l9 4 9-4 M12 11v10',archive:'M4 6h16v4H4z M6 10v10h12V10 M10 14h4',merchandising:'M3 4h18v16H3z M3 9h18 M8 9v11',orders:'M5 7h14l1 14H4z M9 7V5a3 3 0 016 0v2',discounts:'M3 3h9l9 9-9 9-9-9z M7 7h.01',reports:'M4 20V4 M4 20h16 M8 16v-4 M13 16V8 M18 16V5',settings:'M12 3v3 M12 18v3 M3 12h3 M18 12h3 M5.6 5.6l2 2 M16.4 16.4l2 2 M5.6 18.4l2-2 M16.4 7.6l2-2 M12 8a4 4 0 100 8 4 4 0 000-8'};
for(const b of document.querySelectorAll('aside [data-view]'))if(navIcons[b.dataset.view])b.insertAdjacentHTML('afterbegin','<span class="nav-glyph"><svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round"><path d="'+navIcons[b.dataset.view]+'"/></svg></span>');
let editorTab='details', editorBaseline={}, savingEditor=false, editorBusy=false;
let listCategory='', listSort='updated', listStock='', listMode='list', listColor='', listTimer;
let orderFinancial='',orderFulfillment='',discountStatus='',listRequest=0;
const trackedForms=['details-form','variant-form','photo-labels-form','photos-form'];
function formSignature(form){return JSON.stringify([...form.querySelectorAll('input,select,textarea')].filter(e=>!e.disabled&&e.type!=='file'&&!e.hasAttribute('data-replacement-file')&&!e.hasAttribute('data-slot-view')&&!e.closest('[data-replacement-panel]')).map(e=>[e.name,e.dataset.photoColor!==undefined?'color':e.dataset.photoView!==undefined?'view':'',e.type==='checkbox'||e.type==='radio'?e.checked:e.value]));}
function formChanged(id){const f=document.getElementById(id);return f&&editorBaseline[id]!==undefined&&formSignature(f)!==editorBaseline[id]}
function changedStocks(){return [...view.querySelectorAll('[data-stock]')].filter(e=>e.value!==''&&Number(e.value)!==Number(e.dataset.previous))}
function hasEditorChanges(){return current==='edit'&&(trackedForms.some(formChanged)||changedStocks().length>0||!!$('#photos-form [name=photos]')?.files.length)}
function updateSaveBar(){const button=$('#editor-save');if(!button)return;const dirty=hasEditorChanges();button.disabled=savingEditor||editorBusy||!dirty;$('#editor-save-state').textContent=savingEditor?'Saving changes…':dirty?'Unsaved changes':'All changes saved';}
function setEditorTab(tab){editorTab=tab;view.querySelectorAll('[data-editor-panel]').forEach(p=>p.hidden=p.dataset.editorPanel!==tab);view.querySelectorAll('[data-editor-tab]').forEach(b=>b.setAttribute('aria-selected',String(b.dataset.editorTab===tab))); }
function confirmLeave(){return !hasEditorChanges()||savingEditor||confirm('You have unsaved product changes. Discard them?')}
window.addEventListener('beforeunload',e=>{if(hasEditorChanges()&&!savingEditor){e.preventDefault();e.returnValue=''}}); 
function metric(label,value,hint=''){return '<article class="metric"><p>'+esc(label)+'</p><strong>'+esc(value)+'</strong>'+(hint?'<small>'+esc(hint)+'</small>':'')+'</article>'}
function prettyStatus(s){return String(s||'Unknown').toLowerCase().replaceAll('_',' ').replace(/^./,c=>c.toUpperCase())}
async function allPages(action,fields={},limit=25){let after=null,rows=[];for(let i=0;i<limit;i++){const result=await api(action,{...fields,after});rows.push(...result.nodes);if(!result.pageInfo.hasNextPage)return {rows,complete:true};after=result.pageInfo.endCursor}return {rows,complete:false}}
function dateKey(date){return new Intl.DateTimeFormat('en-CA',{timeZone:'America/New_York',year:'numeric',month:'2-digit',day:'2-digit'}).format(new Date(date))}
async function renderDashboard(n,report=false){
 const today=dateKey(Date.now()),month=today.slice(0,7);
 const [counts,stock,orders]=await Promise.allSettled([api('counts'),allPages('products',{query:'status:active'}),allPages('orders',{query:'created_at:>='+month+'-01'})]);
 if(n!==generation)return;
 const c=counts.status==='fulfilled'?counts.value:null,s=stock.status==='fulfilled'?stock.value:null,o=orders.status==='fulfilled'?orders.value:null;
 const totals=(rows)=>{const currencies=new Map();for(const order of rows){const m=order.totalPriceSet?.shopMoney;if(m&&Number.isFinite(Number(m.amount)))currencies.set(m.currencyCode,(currencies.get(m.currencyCode)||0)+Number(m.amount))}return [...currencies].map(([iso,v])=>money(v,iso)).join(' / ')||'No orders'};
 const low=s?.rows.filter(p=>p.totalInventory!=null&&p.totalInventory>0&&p.totalInventory<=5)||[],out=s?.rows.filter(p=>p.totalInventory!=null&&p.totalInventory<=0)||[];
 const count=k=>c?String(c[k].count)+(c[k].precision==='AT_LEAST'?'+':''):'Unavailable';
 const orderLabel=o?.complete?'Current month · gross order totals':'Limited results · not a complete total';
 const action=(name,label)=>'<button class="primary" data-jump="'+name+'">'+label+'</button>';
 view.innerHTML='<div class="dashboard-intro"><div><h2>'+ (report?'Catalog and order reporting':'Your store at a glance')+'</h2><p class="small">New Bedford time · '+esc(today)+'</p></div>'+action('new','Add product')+'</div><div class="metrics dashboard-metrics">'+metric("Today’s order value",o?totals(o.rows.filter(p=>dateKey(p.createdAt)===today)):'Unavailable',orderLabel)+metric('Month order value',o?totals(o.rows):'Unavailable',orderLabel)+metric('Open fulfillment',o?o.rows.filter(p=>['UNFULFILLED','PARTIALLY_FULFILLED','ON_HOLD','IN_PROGRESS'].includes(p.displayFulfillmentStatus)).length:'Unavailable','Orders created this month')+metric('Active products',count('active'))+metric('Draft products',count('drafts'))+metric('Low / no inventory',s?low.length+' / '+out.length:'Unavailable',s?.complete?'Product totals · low ≤ 5':'Partial product results')+'</div><div class="dashboard-grid">'+panel('Inventory attention',s?(low.concat(out).slice(0,8).map(p=>'<div class="dash-row">'+image(p)+'<div><strong>'+esc(p.title)+'</strong><p class="small">'+esc(p.totalInventory)+' available across locations</p></div><button data-edit="'+esc(p.id)+'">Manage</button></div>').join('')||'<p class="empty">No low-stock products found.</p>')+'<button data-jump="inventory">View inventory</button>':'<p class="small">Inventory unavailable: '+esc(stock.reason?.message)+'</p>')+panel('Recent orders',o?(o.rows.slice(0,6).map(p=>'<div class="dash-order"><div><strong>'+esc(p.name)+'</strong><p class="small">'+esc(prettyStatus(p.displayFulfillmentStatus))+'</p></div><span>'+money(p.totalPriceSet.shopMoney.amount,p.totalPriceSet.shopMoney.currencyCode)+'</span><a href="'+adminLink('orders',p.id)+'" target="_blank" rel="noopener">Open</a></div>').join('')||'<p class="empty">No orders this month.</p>')+'<button data-jump="orders">View orders</button>':'<p class="small">Orders unavailable: '+esc(orders.reason?.message)+'</p>')+'</div>'+panel('Shopify best-selling apparel',storeCatalog.filter(p=>p.cat!==5).slice(0,4).map(p=>'<div class="dash-row"><img src="'+safeUrl(p.image)+'" alt=""><div><strong>'+esc(p.name)+'</strong><p class="small">'+money(p.price)+'</p></div><a href="/products/'+esc(p.handle)+'" target="_blank" rel="noopener">View</a></div>').join('')+'<p class="small">Order follows the latest storefront Shopify best-selling snapshot, not this month’s sales.</p>')+panel('Catalog shortcuts','<div class="actions">'+action('products','Manage products')+'<button data-jump="bulk">Bulk upload</button><button data-jump="merchandising">Merchandising</button><button data-jump="settings">Connection settings</button></div>');
}

function message(value='',error=false){$('#message').textContent=value;$('#message').classList.toggle('error',error)}
let pendingPhotoCheck=null;
const delay=ms=>new Promise(resolve=>setTimeout(resolve,ms));
function syncStatus(text,failed=false,check=null){
  $('#sync-note').textContent=text;
  $('#sync-note').classList.toggle('error',failed);
  $('#sync').hidden=!failed;
  pendingPhotoCheck=check;
}
async function reportWebsite(website){
  if(!website||website.deferred)return;
  let check=website.pending||website.check||null;
  if(website.pending){
    syncStatus('Saved to Shopify. Waiting for the photos to finish processing before updating the website…',false,check);
    const deadline=Date.now()+120000;
    while(website.pending&&Date.now()<deadline){
      await delay(1500);
      try{website=await api('syncMedia',{check})}
      catch{website={queued:false,error:'Could not confirm photo processing. Your changes are saved in Shopify.',check}}
      check=website.pending||website.check||check;
    }
  }
  if(website.queued){syncStatus('Saved to Shopify. The website is updating automatically.');return}
  syncStatus((website.error||'Shopify is still processing photos. Your changes are saved.')+' Retry website sync if needed; do not save the product again.',true,check);
}
async function refreshWebsite(retryPhoto=true){
  try{
    await reportWebsite(retryPhoto&&pendingPhotoCheck?await api('syncMedia',{check:pendingPhotoCheck}):await api('deploy'));
  }catch{syncStatus('Your changes are saved in Shopify, but the website could not be refreshed. Retry website sync.',true,pendingPhotoCheck)}
}
// Chunked writes submit one deployment after the final successful request, or
// after a partially successful batch. Single saves synchronize on the server.
async function batchWrite(action,payloads){
  return saveChanges(payloads.map(payload=>({action,payload})));
}
async function saveChanges(changes,onSaved=()=>{}){
  if(changes.length===1){
    const change=changes[0];
    const result=await api(change.action,change.payload);
    onSaved(change);
    return result;
  }
  let changed=false,done=0;
  try{
    for(const change of changes){
      await api(change.action,{...change.payload,deferWebsite:true});
      changed=true;done++;
      onSaved(change);
    }
  }catch(e){
    changed ||= e.catalogChanged===true;
    throw new Error(done+' of '+changes.length+' groups saved before an error: '+e.message);
  }finally{
    if(changed)await refreshWebsite(false);
  }
}
function showLogin(){ $('#app').hidden=true;$('#login').hidden=false;generation++;editor=null;products=[];selected.clear();view.innerHTML='';syncStatus('Saved changes automatically update the online store. Allow a little time for the new catalog to go live.');}
function showApp(){ $('#login').hidden=true;$('#app').hidden=false;go('dashboard') }
async function api(action,fields={}){
  const response=await fetch('/api/admin',{method:'POST',credentials:'same-origin',headers:{'Content-Type':'application/json'},body:JSON.stringify({action,...fields})});
  const result=await response.json().catch(()=>({error:'Server returned an invalid response.'}));
  if(response.status===401&&action!=='login'){showLogin();throw new Error('Staff session expired. Sign in again.')}
  if(result.website)await reportWebsite(result.website);
  if(!response.ok){const error=new Error(result.error||'Request failed.');error.catalogChanged=!!result.website;throw error}
  return result.data??result;
}
async function run(button,fn){
  if(button?.disabled)return;
  const text=button?.textContent;
  if(button){button.disabled=true;button.textContent='Working…'}
  try{message();await fn()}catch(e){message(e.message,true)}
  finally{if(button?.isConnected){button.disabled=false;button.textContent=text}}
}
const safeUrl=url=>{try{const u=new URL(url);return u.protocol==='https:'?esc(u.href):''}catch{return ''}};
const image=p=>p.featuredImage?.url?'<img loading="lazy" src="'+safeUrl(p.featuredImage.url)+'" alt="">':'<span class="thumb" aria-label="No photo"></span>';
const adminLink=(kind,id)=>'https://admin.shopify.com/store/new-bedford/'+kind+'/'+String(id).split('/').pop();
const typeOptions=(value='',allowUnknown=false)=> (allowUnknown&&value&&!categories.includes(value)?'<option value="" selected>Choose category (current: '+esc(value)+')</option>':'<option value="">Choose category</option>')+categories.map(c=>'<option '+(value===c?'selected ':'')+'value="'+esc(c)+'">'+esc(c)+(c==='Youth'?' (not shown in shop)':'')+'</option>').join('');
const locationOptions=()=>locations.map(l=>'<option value="'+esc(l.id)+'">'+esc(l.name)+'</option>').join('');
async function getLocations(){locations=await api('locations');return locations}
function panel(title,body){return '<section class="panel"><h2>'+title+'</h2>'+body+'</section>'}
function load(){clearPhotoPreviews();view.innerHTML='<p class="loading">Loading from Shopify…</p>'}
const formVal=(form,name)=>form.elements[name]?.value??'';
const split=v=>v.split(',').map(x=>x.trim()).filter(Boolean);
const descriptionEditor=(value='')=>'<label class="wide description-editor">Product description<textarea name="description" rows="10" aria-describedby="description-help">\n'+esc(value)+'</textarea><span id="description-help" class="small">Type normally. Press Enter for a new line, or Enter twice for a blank line. The product page keeps your spacing.</span></label>';
function selectedCategory(p){const tag=(p.tags||[]).find(t=>/^NBSS_CATEGORY:/i.test(t));if(tag)return tag.split(':').slice(1).join(':');if(categories.includes(p.productType))return p.productType;const s=[p.title,p.productType,...(p.tags||[])].join(' ').toLowerCase();if(/\b(youth|kids?|children|toddler)\b/.test(s))return 'Youth';if(/\b(hats?|caps?|beanies?|headwear|trucker)\b/.test(s))return 'Headwear';if(/\b(pants|bottoms|joggers?|shorts|sweatpants|trousers)\b/.test(s))return 'Bottoms';if(/\b(outerwear|jackets?|hooded|hoodies?|sweatshirts?|fleeces?|vests?|pullovers?)\b/.test(s))return 'Outerwear';if(/\b(tops?|t-shirts?|tees?|shirts?|henleys?|polos?|long sleeve)\b/.test(s))return 'Tops';if(/\b(shop goods|accessories|stickers?|patches?|decals?|mugs?)\b/.test(s))return 'Shop Goods';return p.productType||''}
async function go(name,id){
  if(!titles[name])return;
  if(current==='edit'&&!confirmLeave())return;
  if(name==='edit'&&current!=='edit')editorTab=current==='inventory'?'inventory':'details';
  editorBusy=false;
  current=name;const n=++generation;
  $('#nav').classList.remove('open');$('#menu').setAttribute('aria-expanded','false');
  $('#heading').textContent=titles[name];$('#section-label').textContent=name==='edit'?'Catalog':'Shop management';
  document.querySelectorAll('[data-view]').forEach(b=>b.setAttribute('aria-current',b.dataset.view===name?'page':'false'));
  message();load();
  try{
    if(name==='dashboard'||name==='reports'){await renderDashboard(n,name==='reports');
    }else if(['products','inventory','archive','merchandising'].includes(name)){query='';statusFilter=name==='archive'?'ARCHIVED':'';listCategory='';listColor='';listStock='';listSort='updated';products=[];selected.clear();cursor=null;await productList(n)}
    else if(name==='new'){await getLocations();if(n!==generation)return;renderNew()}
    else if(name==='bulk'){await getLocations();if(n!==generation)return;renderBulk()}
    else if(name==='edit'){const [p]=await Promise.all([api('detail',{id}),getLocations()]);if(n!==generation)return;editor=p;renderEditor();if(current==='edit')await loadStock(inventoryLocation).catch(error=>message(error.message,true))}
    else if(name==='orders'){query='';await renderOrders(n)}
    else if(name==='discounts'){await renderDiscounts(n)}
    else if(name==='settings'){const s=await api('settings');if(n!==generation)return;renderSettings(s)}
  }catch(e){if(n===generation){view.innerHTML=panel('Unable to load '+esc(titles[name]),'<p role="alert">'+esc(e.message)+'</p><div class="actions"><button data-retry>Try again</button><a href="https://admin.shopify.com/store/new-bedford" target="_blank" rel="noopener">Open Shopify Admin</a></div>');message(e.message,true)}}
}
async function productList(n=generation,append=false){
  const request=++listRequest;const search=[statusFilter?'status:'+statusFilter:'',query.trim()].filter(Boolean).join(' ');
  const data=await api('products',{query:search,after:append?cursor:null});
  if(n!==generation||request!==listRequest)return;
  const searchFocused=document.activeElement?.matches('#product-search [name=q]');const selectionStart=searchFocused?document.activeElement.selectionStart:null;
  const mapped=data.nodes.map(p=>({...p,colorNames:p.options?.find(o=>colorOption(o.name))?.optionValues?.map(v=>v.name)||[]}));products=append?[...products,...mapped]:mapped;cursor=data.pageInfo.hasNextPage?data.pageInfo.endCursor:null;
  const inventory=current==='inventory',merch=current==='merchandising';
  const colors=[...new Set(products.flatMap(p=>p.colorNames||[]))].sort();
  const filtered=products.filter(p=>(!listCategory||selectedCategory(p)===listCategory)&&(!listColor||(p.colorNames||[]).includes(listColor))&&(!listStock||(listStock==='out'?(p.totalInventory!=null&&p.totalInventory<=0):listStock==='low'?p.totalInventory>0&&p.totalInventory<=5:p.totalInventory>0)));
  const priceOf=p=>Number(p.priceRangeV2?.minVariantPrice?.amount||0);
  if(listSort==='name')filtered.sort((a,b)=>a.title.localeCompare(b.title));
  if(listSort==='price')filtered.sort((a,b)=>priceOf(a)-priceOf(b));
  if(listSort==='stock')filtered.sort((a,b)=>(a.totalInventory??Infinity)-(b.totalInventory??Infinity));
  const opts=(values,selected)=>values.map(([v,l])=>'<option value="'+esc(v)+'" '+(v===selected?'selected':'')+'>'+esc(l)+'</option>').join('');
  view.innerHTML=panel(merch?'Storefront merchandising':inventory?'Inventory by product':'Product catalog',
    (merch?'<p class="small">Edit a product to set its featured placement and display priority. Products with no manual priority retain Shopify order.</p>':'')+
    '<form id="product-search" class="catalog-filter"><input type="search" name="q" aria-label="Search products" placeholder="Search name, SKU or tag" value="'+esc(query)+'"><select name="status" aria-label="Filter status">'+opts([['','All statuses'],['ACTIVE','Active'],['DRAFT','Draft'],['ARCHIVED','Archived']],statusFilter)+'</select><select name="category" aria-label="Filter category">'+opts([['','All categories'],...categories.map(x=>[x,x])],listCategory)+'</select><select name="color" aria-label="Filter color">'+opts([['','All colors'],...colors.map(x=>[x,x])],listColor)+'</select><select name="stock" aria-label="Filter stock">'+opts([['','All stock'],['in','In stock'],['low','Low stock'],['out','Out of stock']],listStock)+'</select><select name="sort" aria-label="Sort products">'+opts([['updated','Recently updated'],['name','Name A–Z'],['price','Price low to high'],['stock','Inventory low to high']],listSort)+'</select><button>Search</button><button type="button" data-jump="new" class="primary">Add product</button></form>'+
    '<div class="catalog-summary"><span>'+filtered.length+' of '+products.length+' loaded products'+(cursor?' · load more for remaining results':'')+'</span><div class="actions"><button data-list-mode="list" aria-pressed="'+(listMode==='list')+'">List</button><button data-list-mode="grid" aria-pressed="'+(listMode==='grid')+'">Grid</button>'+(inventory?'<button id="export-inventory">Export loaded inventory</button>':'')+'</div></div>'+
    (inventory||merch?'':'<div class="toolbar"><label class="check"><input id="select-all" type="checkbox" '+(filtered.length&&filtered.every(p=>selected.has(p.id))?'checked':'')+'> Select displayed</label><button type="button" data-bulk-status="ACTIVE">Publish selected</button><button type="button" data-bulk-status="DRAFT">Set draft</button><button type="button" data-bulk-status="ARCHIVED">Archive selected</button></div>')+
    '<div class="rows catalog-'+listMode+'">'+(filtered.length?filtered.map(p=>'<article class="row" data-product-row="'+esc(p.id)+'">'+image(p)+'<div><button class="product-name" data-edit="'+esc(p.id)+'">'+esc(p.title)+'</button><p class="small">'+esc(selectedCategory(p)||'Uncategorized')+' · <span class="badge '+esc(p.status.toLowerCase())+'">'+esc(p.status.toLowerCase())+'</span></p><p class="small">'+esc((p.colorNames||[]).join(', '))+'</p>'+(merch?'<p class="small">'+((p.tags||[]).includes('NBSS_FEATURED')?'Featured · ':'')+esc((p.tags||[]).find(t=>/^NBSS_MERCH_RANK:/i.test(t))?.replace('NBSS_MERCH_RANK:','Priority ')||'Shopify order')+'</p>':'')+(!inventory&&!merch?'<label class="check"><input type="checkbox" data-select="'+esc(p.id)+'" '+(selected.has(p.id)?'checked':'')+'> Select</label>':'')+'</div><p class="price">'+money(priceOf(p),p.priceRangeV2?.minVariantPrice?.currencyCode)+'</p><p class="stock '+(p.totalInventory!=null&&p.totalInventory<=5?'low-stock':'')+'">'+esc(p.totalInventory??'Not tracked')+' in stock</p><button data-edit="'+esc(p.id)+'">'+(merch?'Merchandise':inventory?'Stock':'Edit')+'</button></article>').join(''):'<p class="empty">No matching products.</p>')+'</div>'+(cursor?'<div class="actions"><button data-more-products>Load more</button></div>':''));
  if(searchFocused){const field=$('#product-search [name=q]');field.focus();if(selectionStart!==null)field.setSelectionRange(selectionStart,selectionStart)}
  view.querySelectorAll('[data-product-row]').forEach(row=>row.addEventListener('click',e=>{if(!e.target.closest('button,input,label,a'))go('edit',row.dataset.productRow)}));

}
const editorColors=p=>p.options.find(o=>colorOption(o.name))?.optionValues.map(v=>v.name)||[];
const colorOptions=(colors,selected='',empty='General / no color')=>'<option value="">'+esc(empty)+'</option>'+colors.map(color=>'<option value="'+esc(color)+'"'+(colorKey(color)===colorKey(selected)?' selected':'')+'>'+esc(color)+'</option>').join('');
const viewOptions=(selected='')=>'<option value="">Unassigned</option>'+views.map(role=>'<option value="'+role+'"'+(role===selected?' selected':'')+'>'+role+'</option>').join('');
function photoControls(colors,color='',role=''){
  return '<label>Photo color<input data-photo-color list="photo-color-values" maxlength="60" value="'+esc(color)+'" placeholder="Type or pick a color"></label><label>View<select data-photo-view>'+viewOptions(role)+'</select></label>';
}
const colorSuggestions=colors=>'<datalist id="photo-color-values">'+colors.map(color=>'<option value="'+esc(color)+'"></option>').join('')+'</datalist>';
let photoPreviewUrls=[];
let replacementPreviewUrls = new Map();

const clearPhotoPreviews = () => {

  photoPreviewUrls.forEach(URL.revokeObjectURL);
  photoPreviewUrls = [];

  replacementPreviewUrls.forEach(url => {
    URL.revokeObjectURL(url);
  });

  replacementPreviewUrls.clear();

};

function closeReplacementPanel(figure) {

  if (!figure) return;

  const panel = figure.querySelector(
    '[data-replacement-panel]'
  );

  if (!panel) return;

  const input = panel.querySelector(
    '[data-replacement-file]'
  );

  const preview = panel.querySelector(
    '[data-replacement-preview]'
  );

  const previewImage = panel.querySelector(
    '[data-replacement-preview-image]'
  );

  const saveButton = panel.querySelector(
    '[data-save-replacement]'
  );

  const mediaId = figure.dataset.photoId;

  if (replacementPreviewUrls.has(mediaId)) {

    URL.revokeObjectURL(
      replacementPreviewUrls.get(mediaId)
    );

    replacementPreviewUrls.delete(mediaId);

  }

  input.value = '';

  previewImage.removeAttribute('src');

  preview.hidden = true;

  saveButton.disabled = true;

  panel.hidden = true;

}

function openReplacementPanel(button) {

  const figure = button.closest('[data-photo-id]');

  if (!figure) return;

  const panel = figure.querySelector(
    '[data-replacement-panel]'
  );

  if (!panel) return;

  panel.hidden = false;

  panel.querySelector(
    '[data-replacement-file]'
  ).focus();

}

function previewReplacement(input) {

  const figure = input.closest('[data-photo-id]');

  if (!figure) return;

  const mediaId = figure.dataset.photoId;

  const panel = figure.querySelector(
    '[data-replacement-panel]'
  );

  const preview = panel.querySelector(
    '[data-replacement-preview]'
  );

  const previewImage = panel.querySelector(
    '[data-replacement-preview-image]'
  );

  const filename = panel.querySelector(
    '[data-replacement-filename]'
  );

  const saveButton = panel.querySelector(
    '[data-save-replacement]'
  );

  const file = input.files[0];

  if (replacementPreviewUrls.has(mediaId)) {

    URL.revokeObjectURL(
      replacementPreviewUrls.get(mediaId)
    );

    replacementPreviewUrls.delete(mediaId);

  }

  previewImage.removeAttribute('src');

  preview.hidden = true;

  saveButton.disabled = true;

  if (!file) return;

  const allowedExtension =
    /\.(jpe?g|png|webp|gif|avif|heic|heif)$/i;

  if (
    !file.type.startsWith('image/') &&
    !allowedExtension.test(file.name)
  ) {

    input.value = '';

    message('Please select a supported image file.', true);

    return;

  }

  if (file.size > 20 * 1024 * 1024) {

    input.value = '';

    message('The replacement image must be under 20 MB.', true);

    return;

  }

  const url = URL.createObjectURL(file);

  replacementPreviewUrls.set(mediaId, url);

  previewImage.src = url;

  filename.textContent = file.name;

  preview.hidden = false;

  saveButton.disabled = false;

  message();

}

async function saveReplacement(button) {

  const figure = button.closest('[data-photo-id]');

  if (!figure || !editor) {

    throw new Error('The selected product image could not be found.');

  }

  const productId = editor.id;

  const productTitle = editor.title;

  const mediaId = figure.dataset.photoId;

  const input = figure.querySelector(
    '[data-replacement-file]'
  );

  const file = input.files[0];

  if (!file) {

    throw new Error('Choose a replacement image first.');

  }

  const existingImage = editor.media.nodes.find(
    image => image.id === mediaId
  );

  if (!existingImage) {

    throw new Error('The original image could not be found.');

  }

  const cancelButton = figure.querySelector(
    '[data-cancel-replacement]'
  );

  input.disabled = true;

  cancelButton.disabled = true;

  try {

    message('Uploading replacement image…');

    const uploaded = await upload(
      [file],
      productTitle
    );

    if (!uploaded[0]?.originalSource) {

      throw new Error('The replacement image could not be uploaded.');

    }

    message('Replacing existing image in Shopify…');

    await api('replaceImage', {

      id: productId,

      mediaId,

      originalSource: uploaded[0].originalSource

    });

    if (
      current === 'edit' &&
      editor?.id === productId
    ) {

      closeReplacementPanel(figure);

      await go('edit', productId);

      message(
        'Image replacement saved to Shopify. Check website sync status for the online store update.'
      );

    }

  } finally {

    input.disabled = false;

    cancelButton.disabled = false;

  }

}

const photoPicker='<div class="photo-picker" data-photo-picker hidden></div>';
function selectedPhotoLabels(form){
  return [...form.querySelectorAll('[data-upload-index]')].map(row=>({color:row.querySelector('[data-photo-color]').value,view:row.querySelector('[data-photo-view]').value}));
}
const fileRole=(name,index)=>/\b(front|back|detail)\b/i.exec(name.replace(/[_-]/g,' '))?.[1]?.toLowerCase().replace(/^./,c=>c.toUpperCase())||views[Math.min(index,2)];
function renderPhotoPicker(form){
  const files=[...form.elements.photos.files],picker=form.querySelector('[data-photo-picker]');
  if(!picker)return;
  const colors=form.id==='new-form'?split(formVal(form,'colors')):editorColors(editor);
  const old=selectedPhotoLabels(form);
  clearPhotoPreviews();
  const positions=new Map();
  picker.hidden=!files.length;
  picker.innerHTML=files.length?(form.id==='new-form'?colorSuggestions(colors):'')+'<div class="photo-picker-head"><h3>Assign color and view</h3><label>Set color for all selected photos<input data-upload-color list="photo-color-values" maxlength="60" placeholder="Type or pick a color"></label></div><div class="photo-upload-list">'+files.map((file,i)=>{
    const guessed=[...colors].sort((a,b)=>b.length-a.length).find(c=>file.name.toLowerCase().replace(/[_-]/g,' ').includes(c.toLowerCase()))|| (colors.length===1?colors[0]:'');
    const color=old[i]?.color??guessed;
    const position=positions.get(color)||0;positions.set(color,position+1);
    const url=URL.createObjectURL(file);photoPreviewUrls.push(url);
    return '<div class="photo-upload-row" data-upload-index="'+i+'"><span class="photo-file"><img src="'+esc(url)+'" alt=""><strong>'+esc(file.name)+'</strong></span>'+photoControls(colors,color,old[i]?.view||fileRole(file.name,position))+'</div>';
  }).join('')+'</div><p class="small">Choose the actual garment color and view for each file. A front photo becomes the primary image for that color. Leave the color blank for general photos.</p>':'';
}
function newFields(){return '<div class="field-grid"><label class="wide">Product name<input name="title" required maxlength="250"></label><label>Category<select required name="productType">'+typeOptions()+'</select></label><label>Vendor<input name="vendor" value="New Bedford Ship Supply"></label><label>Price (USD)<input name="price" type="number" min="0" step=".01" required></label><label>Inventory location<select name="locationId" required>'+locationOptions()+'</select></label><label>Sizes (comma separated)<input name="sizes" placeholder="S, M, L, XL"></label><label>Colors (comma separated)<input name="colors" placeholder="Navy, Red"></label><label>Initial stock per variant<input name="quantity" type="number" min="0" step="1" value="0" required></label><label>Tags (comma separated)<input name="tags"></label>'+descriptionEditor()+'</div>'}
function renderNew(){view.innerHTML=panel('Create a draft','<form id="new-form">'+newFields()+'<label class="upload">Product images (first image is cover)<input name="photos" type="file" accept="image/jpeg,image/png,image/webp,image/gif,image/avif,image/heic,image/heif" multiple></label>'+photoPicker+'<p class="small">All size and color combinations will be created. Verify stock and photos before publishing.</p><div class="actions"><button class="primary">Create draft in Shopify</button></div></form>')}
async function upload(files,title,labels=[]){
  const result=[];
  if(files.length>30)throw new Error('Choose up to 30 images per product.');
  for(const file of files){
    if(file.size>20*1024*1024)throw new Error(file.name+' is over 20 MB.');
    message('Uploading '+file.name+'…');
    const mimeType=file.type||({'jpg':'image/jpeg','jpeg':'image/jpeg','png':'image/png','webp':'image/webp'}[file.name.split('.').pop().toLowerCase()]);
    const t=await api('stage',{filename:file.name,mimeType});
    const fd=new FormData();for(const p of t.parameters)fd.append(p.name,p.value);fd.append('file',file);
    const r=await fetch(t.url,{method:'POST',body:fd});if(!r.ok)throw new Error('Shopify image upload failed: '+file.name);
    const label=labels[result.length];
    result.push({originalSource:t.resourceUrl,alt:label?photoLabel(title,label.color,label.view):title,...(label||{})});
  }return result;
}
function values(form) {
  return {
    title: formVal(form, 'title'),
    productType: formVal(form, 'productType'),
    vendor: formVal(form, 'vendor'),
    price: formVal(form, 'price'),
    locationId: formVal(form, 'locationId'),
    sizes: split(formVal(form, 'sizes')),
    colors: split(formVal(form, 'colors')),
    quantity: formVal(form, 'quantity'),
    tags: split(formVal(form, 'tags')),
    descriptionHtml: descriptionToHtml(
      formVal(form, 'description')
    )
  };
}

function colorAvailabilityPanel(p) {

  const colors = Array.isArray(p.colorAvailability)
    ? p.colorAvailability
    : [];

  if (!colors.length) {
    return '';
  }

  return `

    <section
      class="color-availability-panel"
      data-color-availability-panel
    >

      <div class="color-availability-heading">

        <h3>Color availability</h3>

        <p class="small">
          Choose which colors customers can purchase.
          Colors with no available inventory are
          automatically hidden from the online store.
        </p>

      </div>

      <div class="color-availability-toolbar">

        <button
          type="button"
          data-enable-all-colors
        >
          Enable all
        </button>

        <button
          type="button"
          data-disable-all-colors
        >
          Disable all
        </button>

      </div>

      <div class="color-availability-list">

        ${colors.map(item => {

          const enabled = item.enabled !== false;

          const hasStock = item.hasStock === true;

          const visible = enabled && hasStock;

          const status = !enabled
            ? 'Manually disabled'
            : hasStock
              ? 'Visible on website'
              : 'Sold out';

          return `

            <article
              class="color-availability-row${visible
                ? ''
                : ' is-hidden'
              }"
              data-color-row
              data-has-stock="${hasStock}"
            >

              <div class="color-availability-main">

                <label class="color-availability-check">

                  <input
                    type="checkbox"
                    data-color-enabled
                    value="${esc(item.color)}"
                    ${enabled ? 'checked' : ''}
                  >

                  <span class="color-availability-name">
                    ${esc(item.color)}
                  </span>

                </label>

                <span
                  class="color-stock-status ${visible
                    ? 'status-visible'
                    : enabled
                      ? 'status-sold-out'
                      : 'status-disabled'
                  }"
                  data-color-status
                >
                  ${status}
                </span>

              </div>

              <div class="color-inventory-summary">

                <span>
                  <strong>
                    ${esc(item.totalInventory ?? 0)}
                  </strong>
                  tracked units
                </span>

                <span>
                  <strong data-available-size-count>
                    ${enabled
                      ? item.availableSizes
                      : 0
                    }
                  </strong>
                  of ${esc(item.totalSizes ?? 0)}
                  variants available
                </span>

              </div>

              <div class="color-size-grid">

                ${(item.sizes || []).map(size => {

                  const inStock =
                    size.inStock === true;

                  return `

                    <div
                      class="color-size-cell${inStock
                        ? ''
                        : ' is-sold-out'
                      }"
                      data-color-size
                      data-size-in-stock="${inStock}"
                    >

                      <span class="color-size-name">
                        ${esc(size.size)}
                      </span>

                      <strong class="color-size-quantity">
                        ${size.tracked === false
                          ? 'Not tracked'
                          : esc(size.quantity ?? 0)
                        }
                      </strong>

                      <span
                        class="color-size-status"
                        data-size-status
                      >
                        ${!enabled
                          ? 'Disabled'
                          : inStock
                            ? 'In stock'
                            : 'Sold out'
                        }
                      </span>

                    </div>

                  `;

                }).join('')}

              </div>

            </article>

          `;

        }).join('')}

      </div>

      <p
        class="small color-availability-note"
        data-color-save-note
      >
        Use Save changes to apply your color settings.
        Disabling a color does not delete its inventory
        or product photos.
      </p>

    </section>

  `;
}

function updateColorAvailabilityRow(row) {

  if (!row) return;

  const checkbox = row.querySelector(
    '[data-color-enabled]'
  );

  if (!checkbox) return;

  const enabled = checkbox.checked;

  const hasStock =
    row.dataset.hasStock === 'true';

  const visible = enabled && hasStock;

  row.classList.toggle(
    'is-hidden',
    !visible
  );

  const status = row.querySelector(
    '[data-color-status]'
  );

  if (status) {

    status.textContent = !enabled
      ? 'Manually disabled'
      : hasStock
        ? 'Visible on website'
        : 'Sold out';

    status.classList.toggle(
      'status-visible',
      visible
    );

    status.classList.toggle(
      'status-sold-out',
      enabled && !hasStock
    );

    status.classList.toggle(
      'status-disabled',
      !enabled
    );
  }

  let availableCount = 0;

  for (const size of row.querySelectorAll(
    '[data-color-size]'
  )) {

    const inStock =
      size.dataset.sizeInStock === 'true';

    if (enabled && inStock) {
      availableCount++;
    }

    size.classList.toggle(
      'is-disabled',
      !enabled
    );

    const sizeStatus = size.querySelector(
      '[data-size-status]'
    );

    if (sizeStatus) {
      sizeStatus.textContent = !enabled
        ? 'Disabled'
        : inStock
          ? 'In stock'
          : 'Sold out';
    }
  }

  const count = row.querySelector(
    '[data-available-size-count]'
  );

  if (count) {
    count.textContent = availableCount;
  }

  const note = row.closest(
    '[data-color-availability-panel]'
  )?.querySelector('[data-color-save-note]');

  if (note) {
    note.textContent =
      'Color settings changed. Click Save changes to apply them.';

    note.classList.add(
      'has-unsaved-changes'
    );
  }
}

function readColorAvailability(form) {

  return [
    ...form.querySelectorAll(
      '[data-color-enabled]'
    )
  ].map(input => ({
    color: input.value,
    enabled: input.checked
  }));

}

document.addEventListener('change', event => {

  const input = event.target.closest(
    '[data-color-enabled]'
  );

  if (!input) return;

  updateColorAvailabilityRow(
    input.closest('[data-color-row]')
  );

});

document.addEventListener('click', event => {

  const button = event.target.closest(
    '[data-enable-all-colors], [data-disable-all-colors]'
  );

  if (!button) return;

  const panel = button.closest(
    '[data-color-availability-panel]'
  );

  if (!panel) return;

  const enabled = button.hasAttribute(
    'data-enable-all-colors'
  );

  for (const input of panel.querySelectorAll(
    '[data-color-enabled]'
  )) {

    input.checked = enabled;

    updateColorAvailabilityRow(
      input.closest('[data-color-row]')
    );

  }
  updateSaveBar();
});

function renderEditor() {
  const p = editor;

  inventoryLocation =
    locations.some(
      location => location.id === inventoryLocation
    )
      ? inventoryLocation
      : locations.length === 1
        ? locations[0].id
        : '';
  view.innerHTML='<div class="editor-title"><div><button class="back-button" data-jump="products">Back to products</button><h2>'+esc(p.title)+'</h2><p class="small">'+esc(p.status)+' · '+esc(p.handle)+'</p></div><a href="'+adminLink('products',p.id)+'" target="_blank" rel="noopener">Open in Shopify</a></div>'+
    panel('Product information', `

    <form id="details-form">

      <div class="field-grid">

        <label class="wide">

          Product name

          <input
            name="title"
            required
            maxlength="250"
            value="${esc(p.title)}"
          >

        </label>

        <label>

          Category

          <select
            name="productType"
            required
          >

            ${typeOptions(
              selectedCategory(p),
              true
            )}

          </select>

        </label>

        <label>

          Vendor

          <input
            name="vendor"
            value="${esc(p.vendor)}"
          >

        </label>

        ${editorColors(p).length
          ? `

            <label>

              Default storefront color

              <select name="defaultColor">

                ${colorOptions(
                  editorColors(p),
                  chosenColor(p.tags),
                  'Automatic (first available color)'
                )}

              </select>

            </label>

          `
          : ''
        }

        <label class="wide">

          Tags (comma separated)

          <input
            name="tags"
            value="${esc(
              (p.tags || [])
                .filter(tag =>
                  !/^NBSS_CATEGORY:|^NBSS_DEFAULT_COLOR:|^NBSS_DISABLED_COLOR:|^NBSS_MERCH_RANK:|^NBSS_FEATURED$/i.test(tag)
                )
                .join(', ')
            )}"
          >

        </label>

        ${descriptionEditor(descriptionFromHtml(p.descriptionHtml))}

      </div>

      ${colorAvailabilityPanel(p)}



    </form>

  `)+
  variantPanel(p)+
  panel('Publication','<p class="small">Active + Headless publishes this product to the NBSS sales channel. Draft and Archive change its Shopify status across sales channels. Changes automatically update the website.</p><div class="actions"><button class="primary" data-status="ACTIVE">Publish to Headless</button><button data-status="DRAFT">Set draft</button><button class="danger" data-status="ARCHIVED">Archive</button></div>')+
  panel('Product photos',colorSuggestions(editorColors(p))+'<p class="small">Type a color or pick one from the product. To make a photo color selectable in the store, add a matching product variant.</p><form id="photo-labels-form"><div class="gallery">'+p.media.nodes.map(m=>{
    const label=parsePhotoLabel(m.alt);
        return '<figure '+(m.mediaContentType==='IMAGE'?'data-photo-id="'+esc(m.id)+'"':'')+'>'+

      (m.preview?.image?.url
        ?'<img src="'+safeUrl(m.preview.image.url)+'" alt="'+esc(m.alt||'Product image')+'">'
        :'<div class="thumb">'+esc(m.status)+'</div>')+

      '<figcaption>'+esc(m.mediaContentType)+' · '+esc(m.status)+'</figcaption>'+

      (m.mediaContentType==='IMAGE'
        ?photoControls(editorColors(p),label.color,label.view)+

        '<button type="button" class="replace-image-button" data-replace-image="'+esc(m.id)+'">Replace image</button>'+

        '<div class="image-replacement-panel" data-replacement-panel hidden>'+

          '<label class="upload">Choose replacement image'+
            '<input type="file" data-replacement-file accept="image/jpeg,image/png,image/webp,image/gif,image/avif,image/heic,image/heif">'+
          '</label>'+

          '<div class="replacement-preview" data-replacement-preview hidden>'+
            '<img data-replacement-preview-image alt="Replacement image preview">'+
            '<p class="small" data-replacement-filename></p>'+
          '</div>'+

          '<p class="small">Your existing color, view and image position will be preserved.</p>'+

          '<div class="replacement-actions">'+
            '<button type="button" class="primary" data-save-replacement="'+esc(m.id)+'" disabled>Save replacement</button>'+
            '<button type="button" data-cancel-replacement>Cancel</button>'+
          '</div>'+

        '</div>'+

        '<button type="button" data-cover="'+esc(m.id)+'">Set as overall cover</button>'+

        '<button type="button" class="danger" data-detach="'+esc(m.id)+'">Remove from product</button>'

        :'')+

      '</figure>';

  }).join('')+'</div>'+'</form><form id="photos-form"><label class="upload">Add photos<input name="photos" type="file" accept="image/*" multiple required></label>'+photoPicker+'</form><p class="small">Photos are saved to Shopify and the website updates automatically after processing.</p>');
  organizeEditor(p);
}
function organizeEditor(p){
 const panels=[...view.querySelectorAll(':scope > .panel')];
 const stockPanel=document.createElement('section');stockPanel.className='panel';stockPanel.innerHTML='<h2>Inventory</h2>';
 const variantPanel=panels[1];stockPanel.append(variantPanel.querySelector('.toolbar'),variantPanel.querySelector('#inventory-matrix'));variantPanel.querySelector('h2').textContent='Variants and pricing';variantPanel.after(stockPanel);
 const sections=[['details','Details',panels[0]],['photos','Photography',panels[3]],['variants','Variants',panels[1]],['inventory','Inventory',stockPanel],['publication','Publication',panels[2]]];
 const tabs=document.createElement('div');tabs.className='editor-tabs';tabs.setAttribute('role','tablist');
 for(const [id,label,panel] of sections){if(!panel)continue;panel.dataset.editorPanel=id;panel.id='editor-panel-'+id;panel.setAttribute('role','tabpanel');tabs.insertAdjacentHTML('beforeend','<button type="button" role="tab" data-editor-tab="'+id+'" aria-controls="'+panel.id+'">'+label+'</button>')}
 view.querySelector('.editor-title').after(tabs);
 const details=$('#details-form .field-grid');
 const rank=(p.tags||[]).find(t=>/^NBSS_MERCH_RANK:/i.test(t))?.split(':')[1]||'';
 details.insertAdjacentHTML('beforeend','<label>Display priority (optional)<input name="merchRank" type="number" min="1" max="999" value="'+esc(rank)+'" placeholder="Shopify order"></label><label class="check"><input type="checkbox" name="featured" '+((p.tags||[]).includes('NBSS_FEATURED')?'checked':'')+'> Feature on homepage</label><p class="small wide">Priority 1 appears first in curated and category sections. Best Sellers continues to use Shopify order.</p>');
 const photoPanel=panels[3];if(photoPanel){const gallery=photoPanel.querySelector('.gallery');const groups=new Map();for(const fig of [...gallery.children]){const image=p.media.nodes.find(m=>m.id===fig.dataset.photoId);const label=parsePhotoLabel(image?.alt);const key=label.color||'General / unassigned';if(!groups.has(key))groups.set(key,[]);groups.get(key).push({fig,role:label.view});}
 for(const color of editorColors(p))if(!groups.has(color))groups.set(color,[]);
 gallery.className='photo-groups';
 for(const [color,items] of groups){const group=document.createElement('section');group.className='photo-group';group.innerHTML='<h3>'+esc(color)+'</h3><p class="small">'+(['Front','Back','Detail'].filter(role=>!items.some(x=>x.role===role)).map(role=>'Missing '+role).join(' · ')||'Front, back and detail present')+'</p><div class="gallery"></div>';const grid=group.querySelector('.gallery');items.sort((a,b)=>['Front','Back','Detail'].indexOf(a.role)-['Front','Back','Detail'].indexOf(b.role));items.forEach(x=>grid.append(x.fig));group.insertAdjacentHTML('beforeend','<div class="photo-slot-controls"><label>View<select data-slot-view>'+viewOptions('Front')+'</select></label><label>Add '+esc(color)+' photos<input type="file" data-slot-upload="'+esc(color==='General / unassigned'?'':color)+'" accept="image/*" multiple></label></div>');gallery.append(group);}
 }
 const uploadLabel=$('#photos-form .upload');if(uploadLabel){uploadLabel.addEventListener('dragover',e=>{e.preventDefault();uploadLabel.classList.add('dragging')});uploadLabel.addEventListener('dragleave',()=>uploadLabel.classList.remove('dragging'));uploadLabel.addEventListener('drop',e=>{e.preventDefault();uploadLabel.classList.remove('dragging');const input=$('#photos-form [name=photos]'),transfer=new DataTransfer();[...input.files,...e.dataTransfer.files].filter(file=>file.type.startsWith('image/')).forEach(file=>transfer.items.add(file));input.files=transfer.files;renderPhotoPicker(input.form);updateSaveBar()})}
 view.insertAdjacentHTML('beforeend','<div class="editor-savebar"><div><strong id="editor-save-state">All changes saved</strong><p class="small">Shopify saves first; the storefront updates automatically.</p></div><button type="button" class="primary" id="editor-save" disabled>Save changes</button></div>');
 editorBaseline={};for(const id of trackedForms){const f=document.getElementById(id);if(f)editorBaseline[id]=formSignature(f)}
 setEditorTab(editorTab);updateSaveBar();
}
let inventoryLocation='';
function variantPanel(product){
  const options=product.options.filter(option=>option.name!=='Title');
  const variantName=variant=>variant.title==='Default Title'?'Standard':variant.title;
  const selections=(option,index,value='',label=option.name)=>`<input aria-label="${esc(label)}" data-option="${esc(option.name)}" list="variant-values-${index}" value="${esc(value)}" placeholder="Type or pick" maxlength="60" required>`;
  const optionLists=options.map((option,index)=>`<datalist id="variant-values-${index}">${option.optionValues.map(value=>`<option value="${esc(value.name)}"></option>`).join('')}</datalist>`).join('');
  const missingColor=!options.some(option=>colorOption(option.name));
  const missingSize=!options.some(option=>/^size$/i.test(option.name));
  const locationChoices='<option value="">Choose location</option>'+locations.map(location=>`<option value="${esc(location.id)}"${location.id===inventoryLocation?' selected':''}>${esc(location.name)}</option>`).join('');
  const rows=product.variants.nodes.map(variant=>`<tr data-variant="${esc(variant.id)}"><th scope="row">${esc(variantName(variant))}</th>
    ${options.map((option,index)=>`<td>${selections(option,index,variant.selectedOptions.find(value=>value.name===option.name)?.value,variantName(variant)+' '+option.name)}</td>`).join('')}
    <td><input aria-label="${esc(variantName(variant))} price" name="price" type="number" min="0" step=".01" value="${esc(variant.price)}" required></td>
    <td><input aria-label="${esc(variantName(variant))} compare at price" name="compareAtPrice" type="number" min="0" step=".01" value="${esc(variant.compareAtPrice||'')}"></td>
    <td><input aria-label="${esc(variantName(variant))} SKU" name="sku" value="${esc(variant.sku)}"></td>
    <td data-stock-cell hidden>${inventoryLocation?'Loading…':'Choose a location'}</td></tr>`).join('');
  return panel('Variants and inventory',optionLists+`
    <div class="toolbar"><label>Inventory location<select id="stock-location">${locationChoices}</select></label></div>
    <form id="variant-form"><div class="scroll-table"><table class="variants"><thead><tr><th>Variant</th>
      ${options.map(option=>`<th>${esc(option.name)}</th>`).join('')}<th>Price</th><th>Compare at</th><th>SKU</th><th hidden>Available stock</th>
    </tr></thead><tbody>${rows}</tbody></table></div></form><div id="inventory-matrix" class="inventory-matrix"></div>
    ${options.length<3&&(missingColor||missingSize)?`<details class="settings-help"><summary>Set up color or size options</summary>
      <form id="add-options-form"><p class="small">Each value you enter applies to all existing variants. You can edit individual variants after setup.</p><div class="field-grid">
      ${missingColor?'<label>Current color<input name="color" placeholder="Navy" maxlength="60"></label>':''}
      ${missingSize?'<label>Current size<input name="size" placeholder="M" maxlength="60"></label>':''}</div>
      <div class="actions"><button>Add product options</button></div></form></details>`:''}
    ${options.length?`<details class="settings-help"><summary>Add a variant</summary><form id="add-variant-form"><div class="field-grid">
      ${options.map((option,index)=>`<label>${esc(option.name)}${selections(option,index,'','New variant '+option.name)}</label>`).join('')}
      <label>Price<input name="price" type="number" min="0" step=".01" value="${esc(product.variants.nodes[0]?.price)}" required></label>
      <label>SKU<input name="sku"></label>
      <label>Stock location<select name="locationId">${locationChoices}</select></label>
      <label>Starting stock<input name="quantity" type="number" min="0" step="1" value="0" required></label></div>
      <div class="actions"><button>Add variant</button></div></form></details>`:''}
  `);
}
function renderStockMatrix(product){
 const target=$('#inventory-matrix');if(!target)return;
 const opt=(v,type)=>v.selectedOptions.find(o=>type==='color'?colorOption(o.name):/^size$/i.test(o.name))?.value||'Standard';
 const byColor=new Map(),sizes=[...new Set(product.variants.nodes.map(v=>opt(v,'size')))];
 for(const v of product.variants.nodes){const color=opt(v,'color');if(!byColor.has(color))byColor.set(color,[]);byColor.get(color).push(v)}
 target.innerHTML='<h3>Available stock</h3><p class="small">Enter the new total at the selected location. Blank cells are not existing variants.</p><div class="scroll-table"><table class="stock-matrix"><thead><tr><th>Color / size</th>'+sizes.map(s=>'<th>'+esc(s)+'</th>').join('')+'</tr></thead><tbody>'+[...byColor].map(([color,variants])=>'<tr><th scope="row">'+esc(color)+'</th>'+sizes.map(size=>'<td>'+variants.filter(v=>opt(v,'size')===size).map(v=>'<div data-stock-slot="'+esc(v.id)+'">'+(variants.filter(x=>opt(x,'size')===size).length>1?'<small>'+esc(v.title)+'</small>':'')+'<span>Loading…</span></div>').join('')+'</td>').join('')+'</tr>').join('')+'</tbody></table></div>';
 for(const row of view.querySelectorAll('[data-variant]')){const cell=row.querySelector('[data-stock-cell]'),slot=[...target.querySelectorAll('[data-stock-slot]')].find(x=>x.dataset.stockSlot===row.dataset.variant);if(slot){slot.querySelector('span').remove();while(cell.firstChild)slot.append(cell.firstChild);const field=slot.querySelector('input');if(field){field.setAttribute('form','variant-form');if(Number(field.dataset.previous)<=5)field.classList.add('low-stock')}}}
}
async function loadStock(locationId){
  inventoryLocation=locationId;
  const product=editor;editorBusy=!!locationId;updateSaveBar();
  const rows=[...view.querySelectorAll('[data-variant]')];
  rows.forEach(row=>row.querySelector('[data-stock-cell]').textContent=locationId?'Loading…':'Choose a location');
  renderStockMatrix(product);
  if(!locationId){editorBusy=false;updateSaveBar();return;}
  const ids=product.variants.nodes.map(variant=>variant.inventoryItem?.id).filter(Boolean);
  const levels=new Map();
  try{
    for(let i=0;i<ids.length;i+=100){
      const items=await api('inventory',{locationId,ids:ids.slice(i,i+100)});
      for(const item of items)if(item)levels.set(item.id,item);
    }
  }catch(error){
    if(product!==editor||locationId!==inventoryLocation)return;rows.forEach(row=>row.querySelector('[data-stock-cell]').textContent='Stock unavailable');editorBusy=false;renderStockMatrix(product);updateSaveBar();throw error;
  }
  if(product!==editor||locationId!==inventoryLocation)return;if(!rows.length||!rows[0]?.isConnected){editorBusy=false;updateSaveBar();return;}
  const variants=new Map(product.variants.nodes.map(variant=>[variant.id,variant]));
  for(const row of rows){
    const variant=variants.get(row.dataset.variant);
    const level=levels.get(variant.inventoryItem?.id);
    const quantity=level?.inventoryLevel?.quantities?.find(value=>value.name==='available')?.quantity;
    const cell=row.querySelector('[data-stock-cell]');
    if(!level?.tracked){cell.textContent='Not tracked';continue;}
    if(quantity==null){
      cell.innerHTML=`<button type="button" data-activate-stock="${esc(level.id)}">Stock here</button>`;
      continue;
    }
    cell.innerHTML=`<input data-stock="${esc(level.id)}" data-previous="${quantity}" aria-label="${esc(variant.title)} available stock (currently ${quantity})" value="" placeholder="${quantity}" type="number" min="0" step="1">`;
  }
  renderStockMatrix(product);editorBusy=false;updateSaveBar();
}
const readOptions=element=>[...element.querySelectorAll('[data-option]')].map(input=>({optionName:input.dataset.option,name:input.value.trim()}));
function changeGroups(action,field,items,context){
  const groups=[];
  for(let i=0;i<items.length;i+=100)groups.push({action,payload:{...context,[field]:items.slice(i,i+100)}});
  return groups;
}
function variantChanges(form){
  const product=editor;
  const previous=new Map(product.variants.nodes.map(variant=>[variant.id,variant]));
  const variants=[...form.querySelectorAll('[data-variant]')].flatMap(row=>{
    const original=previous.get(row.dataset.variant);
    const options=readOptions(row);
    const changedOptions=options.some(option=>!original.selectedOptions.some(old=>old.name===option.optionName&&old.value===option.name));
    const value=name=>row.querySelector('[name='+name+']').value;
    const price=value('price'),compareAtPrice=value('compareAtPrice'),sku=value('sku');
    const samePricing=Number(price)===Number(original.price)&&String(compareAtPrice)===String(original.compareAtPrice||'')&&sku===(original.sku||'');
    return samePricing&&!changedOptions?[]:[{id:original.id,price,compareAtPrice,sku,...(changedOptions?{optionValues:options}:{})}];
  });
  const quantities=[...view.querySelectorAll('[data-stock]')]
    .filter(input=>input.value!==''&&Number(input.value)!==Number(input.dataset.previous))
    .map(input=>({inventoryItemId:input.dataset.stock,previous:Number(input.dataset.previous),quantity:Number(input.value)}));
  return [...changeGroups('variants','variants',variants,{id:product.id}),...changeGroups('setInventory','quantities',quantities,{locationId:inventoryLocation})];
}
function inferType(clue){return selectedCategory({title:clue,productType:'',tags:[]})||''}
function ingest(files){
  const map=new Map(bulkGroups.map(g=>[g.key,g]));
  for(const f of files){
    const base=f.name.replace(/\.[^.]+$/,'');
    const m=/^(.+?)_([^_]+)_([^_]+)_\$?([\d.]+)_(\d+|front|back|detail)$/i.exec(base);
    const key=m?[m[1],m[2],m[4]].join('_').toLowerCase():base.replace(/[_ -]\d+$/,'').toLowerCase();
    if(!map.has(key))map.set(key,{key,title:m?m[1]:base.replace(/[_ -]\d+$/,'').replace(/_/g,' '),type:inferType(m?m[2]:base),colors:m?m[3]:'',price:m?m[4]:'',sizes:'',quantity:'0',description:'',files:[],state:'Ready to review'});
    const g=map.get(key);if(g.created)continue;
    if(m)g.colors=[...new Set([...split(g.colors),m[3]])].join(', ');
    if(!g.files.some(x=>x.file.name===f.name&&x.file.size===f.size)){
      const number=m&&/^\d+$/.test(m[5])?Number(m[5]):g.files.length+1;
      g.files.push({file:f,order:number,color:m?m[3]:'',view:m?fileRole(m[5],Math.max(0,number-1)):fileRole(f.name,number-1)});
    }
    g.files.sort((a,b)=>a.order-b.order);
  }
  bulkGroups=[...map.values()];
}
function captureBulk(){document.querySelectorAll('[data-group]').forEach(element=>{const g=bulkGroups[Number(element.dataset.group)];if(!g||g.created)return;for(const input of element.querySelectorAll('[data-field]'))g[input.dataset.field]=input.value})}
function renderBulk(){
  clearPhotoPreviews();
  view.innerHTML=panel('Bulk product intake','<ol class="bulk-steps"><li>1. Upload</li><li>2. Organize</li><li>3. Review</li><li>4. Create drafts</li></ol><p>Use <strong>Product name_garment type_Color_$Price_photo number.jpg</strong> (or use Front, Back, Detail). Photos with the same product name, garment type and price are grouped into one product with color variants. Review each product before uploading. All products are saved as drafts.</p><label class="upload">Choose product photos<input id="bulk-files" type="file" accept="image/*" multiple></label><div class="field-grid"><label>Stock location<select id="bulk-location">'+locationOptions()+'</select></label><label>Apply sizes to all<input id="bulk-sizes" placeholder="S, M, L, XL"></label><label>Apply price to all<input id="bulk-price" type="number" min="0" step=".01"></label><label>Apply stock per variant<input id="bulk-qty" type="number" min="0"></label></div><div class="actions"><button id="bulk-apply">Apply shared values</button><button id="bulk-reset">Clear queue</button></div>')+
    panel('Review '+bulkGroups.length+' products',bulkGroups.length?bulkGroups.map((g,i)=>'<article class="bulk-card" data-group="'+i+'"><h3>'+esc(g.title)+'</h3><p class="small">'+esc(g.state)+' · '+g.files.length+' photos</p>'+(g.created?'<button data-edit="'+esc(g.created)+'">Open draft</button>':'<div class="field-grid"><label>Product name<input data-field="title" value="'+esc(g.title)+'"></label><label>Category<select data-field="type">'+typeOptions(g.type)+'</select></label><label>Price<input data-field="price" type="number" min="0" step=".01" value="'+esc(g.price)+'"></label><label>Sizes<input data-field="sizes" value="'+esc(g.sizes)+'"></label><label>Colors<input data-field="colors" value="'+esc(g.colors)+'"></label><label>Stock per variant<input data-field="quantity" type="number" min="0" step="1" value="'+esc(g.quantity)+'"></label><label class="wide">Description<textarea data-field="description" rows="4">'+esc(g.description||'')+'</textarea></label></div><p class="small">'+g.files.map(x=>esc(x.file.name)+' · '+esc(x.color||'General')+' · '+esc(x.view||'Unassigned')).join('<br>')+'</p><div class="actions"><button data-remove-group="'+i+'">Remove from queue</button></div>')+'</article>').join('')+'<div class="actions"><button id="bulk-create" class="primary">Upload reviewed drafts</button></div>':'<p class="empty">Choose images to start.</p>');
  for(const card of view.querySelectorAll('[data-group]')){const g=bulkGroups[Number(card.dataset.group)];if(g.created)continue;const strip=document.createElement('div');strip.className='inline-photos';for(const item of g.files){const url=URL.createObjectURL(item.file);photoPreviewUrls.push(url);strip.insertAdjacentHTML('beforeend','<figure><img src="'+esc(url)+'" alt=""><figcaption>'+esc(item.color||'General')+' · '+esc(item.view)+'</figcaption></figure>')}card.querySelector('h3').after(strip);if(g.uncertain)card.insertAdjacentHTML('beforeend','<button type="button" data-retry-group="'+card.dataset.group+'">Retry after checking Shopify</button>')}
  const drop=$('#bulk-files')?.closest('.upload');if(drop){drop.addEventListener('dragover',e=>{e.preventDefault();drop.classList.add('dragging')});drop.addEventListener('dragleave',()=>drop.classList.remove('dragging'));drop.addEventListener('drop',e=>{e.preventDefault();captureBulk();ingest([...e.dataTransfer.files].filter(f=>f.type.startsWith('image/')));renderBulk()})}
}
async function bulkCreate(button){
  captureBulk();const locationId=$('#bulk-location').value;
  if(!locationId)throw new Error('Choose an inventory location.');
  const ready=bulkGroups.filter(g=>!g.created&&!g.uncertain);if(!ready.length)throw new Error('No remaining drafts to upload.');
  for(const g of ready)if(!g.title.trim()||!categories.includes(g.type)||g.price===''||Number(g.price)<0||!Number.isInteger(Number(g.quantity))||Number(g.quantity)<0)throw new Error('Review required fields for '+g.title+'.');
  if(!confirm('Create '+ready.length+' draft products in Shopify?'))return;
  let done=0,failed=0;
  const inputs=[...view.querySelectorAll('input,select,button')];inputs.forEach(x=>x.disabled=true);
  try{for(const g of ready){try{
    message('Creating '+g.title+' ('+(done+failed+1)+' of '+ready.length+')…');
    const media=await upload(g.files.map(x=>x.file),g.title,g.files.map(x=>({color:split(g.colors).includes(x.color)?x.color:'',view:x.view})));
    g.attemptedCreate=true;const p=await api('create',{title:g.title,productType:g.type,vendor:'New Bedford Ship Supply',price:g.price,sizes:split(g.sizes),colors:split(g.colors),quantity:g.quantity,locationId,media,descriptionHtml:descriptionToHtml(g.description||'')});
    g.created=p.id;g.attemptedCreate=false;g.state='Draft created';done++;
  }catch(e){g.state=(g.attemptedCreate?'Check Shopify before retrying: ':'Upload failed: ')+e.message;g.uncertain=!!g.attemptedCreate;failed++;}}}
  finally{renderBulk();message(done+' drafts created. '+failed+' failed. Check Shopify before retrying any uncertain request.',failed>0)}
}
let orderCursor=null,orderRows=[];
async function renderOrders(n=generation,append=false){
  const result=await api('orders',{query:[query,orderFinancial?'financial_status:'+orderFinancial:'',orderFulfillment?'fulfillment_status:'+orderFulfillment:''].filter(Boolean).join(' '),after:append?orderCursor:null});if(n!==generation)return;
  orderRows=append?orderRows.concat(result.nodes):result.nodes;orderCursor=result.pageInfo.hasNextPage?result.pageInfo.endCursor:null;
  view.innerHTML=panel('Recent orders','<form id="orders-search" class="toolbar"><input name="q" value="'+esc(query)+'" placeholder="Search order name or Shopify filter" aria-label="Search orders"><select name="financial" aria-label="Payment status">'+[['','All payments'],['paid','Paid'],['pending','Pending'],['refunded','Refunded']].map(([v,l])=>'<option value="'+v+'" '+(v===orderFinancial?'selected':'')+'>'+l+'</option>').join('')+'</select><select name="fulfillment" aria-label="Fulfillment status">'+[['','All fulfillment'],['unfulfilled','Unfulfilled'],['fulfilled','Fulfilled'],['partial','Partial']].map(([v,l])=>'<option value="'+v+'" '+(v===orderFulfillment?'selected':'')+'>'+l+'</option>').join('')+'</select><button>Search</button></form>'+orderRows.map(o=>'<div class="list-row"><div><h3>'+esc(o.name)+'</h3><p class="small">'+esc(new Date(o.createdAt).toLocaleDateString())+' · '+money(o.totalPriceSet.shopMoney.amount,o.totalPriceSet.shopMoney.currencyCode)+'</p></div><span class="small">'+esc(o.displayFinancialStatus)+' / '+esc(o.displayFulfillmentStatus)+'</span><a href="'+adminLink('orders',o.id)+'" target="_blank" rel="noopener">Manage order</a></div>').join('')+(!orderRows.length?'<p class="empty">No orders returned.</p>':'')+(orderCursor?'<div class="actions"><button data-more-orders>Load more</button></div>':'')+'<p class="small settings-help">Shopify may limit access to orders from the most recent 60 days.</p>');
}
let discountCursor=null,discountRows=[];
async function renderDiscounts(n=generation,append=false){
  const result=await api('discounts',{after:append?discountCursor:null});if(n!==generation)return;
  discountRows=append?discountRows.concat(result.nodes):result.nodes;discountCursor=result.pageInfo.hasNextPage?result.pageInfo.endCursor:null;
  const productResult=await allPages('products',{query:'status:active'}).catch(()=>null);if(n!==generation)return;
  const eligible=productResult?.rows||[];
  view.innerHTML=panel('Create a discount','<form id="discount-form"><div class="field-grid"><label>Discount code<input name="code" required maxlength="100"></label><label>Discount type<select name="kind"><option value="percent">Percentage</option><option value="fixed">Fixed amount (store currency)</option></select></label><label>Discount value<input name="amount" type="number" min=".01" step=".01" required></label><label>Minimum order subtotal (optional)<input name="minimum" type="number" min="0" step=".01"></label><label>Start date (optional)<input type="datetime-local" name="startsAt"></label><label>Expiration (optional)<input type="datetime-local" name="endsAt"></label><label>Usage limit (optional)<input name="limit" type="number" min="1" step="1"></label><label class="check"><input type="checkbox" name="once"> Once per customer</label><label class="wide">Eligible products<select name="scope"><option value="all">All products</option><option value="selected" '+(!eligible.length?'disabled':'')+'>Selected products</option></select></label><div class="wide discount-products" hidden><p class="small">Select specific products. Category changes do not automatically update this selection.</p>'+eligible.map(p=>'<label class="check"><input type="checkbox" name="productIds" value="'+esc(p.id)+'">'+esc(p.title)+' · '+esc(selectedCategory(p))+'</label>').join('')+'</div></div><div class="actions"><button class="primary">Create discount</button></div></form>')+panel('Existing discounts','<label class="discount-filter">Status<select id="discount-status">'+[['','All discounts'],['ACTIVE','Active'],['SCHEDULED','Scheduled'],['EXPIRED','Expired']].map(([v,l])=>'<option value="'+v+'" '+(v===discountStatus?'selected':'')+'>'+l+'</option>').join('')+'</select></label>'+discountRows.filter(d=>!discountStatus||d.discount?.status===discountStatus).map(d=>'<div class="list-row"><div><h3>'+esc(d.discount?.title||'Other discount type')+'</h3><p class="small">'+esc(d.discount?.codes?.nodes[0]?.code||'Automatic or other discount')+'</p><p class="small">'+(d.discount?.startsAt?esc(new Date(d.discount.startsAt).toLocaleString()):'')+(d.discount?.endsAt?' – '+esc(new Date(d.discount.endsAt).toLocaleString()):'')+'</p></div><span class="badge '+esc(d.discount?.status?.toLowerCase()||'')+'">'+esc(prettyStatus(d.discount?.status))+'</span><a href="'+adminLink('discounts',d.id)+'" target="_blank" rel="noopener">Manage</a></div>').join('')+(!discountRows.length?'<p class="empty">No discounts found.</p>':'')+(discountCursor?'<div class="actions"><button data-more-discounts>Load more</button></div>':''));

}
function renderSettings(s){
  const picked=s.configuredPublication||publication||(s.publications.filter(p=>p.headless).length===1?s.publications.find(p=>p.headless).id:'');
  view.innerHTML=panel('Shopify connection','<p>Connected to '+esc(s.domain)+'</p><form id="settings-form"><label class="settings-help">Publishing channel<select name="publication" '+(s.configuredPublication?'disabled':'')+'><option value="">Automatic Headless detection</option>'+s.publications.map(p=>'<option value="'+esc(p.id)+'" '+(p.id===picked?'selected':'')+'>'+esc(p.name)+(p.headless?' (Headless)':'')+'</option>').join('')+'</select></label><p class="small">Choose the publication belonging to the existing NBSS Headless storefront. '+(s.configuredPublication?'The Vercel variable overrides this setting.':'This selection is saved on this browser.')+'</p><div class="actions"><button '+(s.configuredPublication?'disabled':'')+'>Save selection</button></div></form>')+panel('Website refresh','<p>'+ (s.deployReady?'Production deploy hook is configured.':'Production deploy hook is not configured. Add NBSS_DEPLOY_HOOK_URL to Vercel.')+'</p><p class="settings-help">The existing storefront is generated from Shopify during deployment. Updates become public when the new production build completes. Saving catalog changes automatically queues a production update. No separate deployment step is needed.</p>');
}
$('#login-form').addEventListener('submit',async e=>{e.preventDefault();const form=e.target,button=form.querySelector('button');button.disabled=true;$('#login-error').textContent='Signing in…';try{await api('login',{username:formVal(form,'username'),password:formVal(form,'password')});form.reset();$('#login-error').textContent='';showApp()}catch(e){$('#login-error').textContent=e.message}finally{button.disabled=false}});
$('#logout').onclick=async()=>{if(savingEditor||!confirmLeave())return;try{await api('logout')}finally{showLogin()}};
$('#menu').onclick=()=>{const open=$('#nav').classList.toggle('open');$('#menu').setAttribute('aria-expanded',String(open))};
$('#sync').onclick=()=>run($('#sync'),refreshWebsite);
document.addEventListener('click',e=>{
  const b=e.target.closest('button');if(!b)return;
  if(b.dataset.editorTab){setEditorTab(b.dataset.editorTab);return}
  if(b.id==='editor-save'){saveEditor();return}
  if(b.dataset.listMode){listMode=b.dataset.listMode;productList().catch(e=>message(e.message,true));return}
  if(b.id==='export-inventory'){const q=v=>'"'+String(v??'').replace(/^([=+@-])/,"'$1").replaceAll('"','""')+'"';const csv=[['Product','Category','Stock','Status'],...products.map(p=>[p.title,selectedCategory(p),p.totalInventory,p.status])].map(row=>row.map(q).join(',')).join('\n');const url=URL.createObjectURL(new Blob([csv],{type:'text/csv'}));const a=document.createElement('a');a.href=url;a.download='nbss-inventory.csv';a.click();setTimeout(()=>URL.revokeObjectURL(url),1000);return}
  if(current==='edit'&&hasEditorChanges()&&(b.dataset.status||b.dataset.cover||b.dataset.detach||b.hasAttribute('data-save-replacement'))){message('Save your pending changes before this action.',true);return}

  if(b.hasAttribute('data-retry')){go(current,current==='edit'?editor?.id:undefined);return}
  if(savingEditor)return;
  if(b.dataset.view||b.dataset.jump){go(b.dataset.view||b.dataset.jump);return}
  if(b.dataset.edit){go('edit',b.dataset.edit);return}
  if(b.hasAttribute('data-more-products'))run(b,()=>productList(generation,true));
  if(b.hasAttribute('data-more-orders'))run(b,()=>renderOrders(generation,true));
  if(b.hasAttribute('data-more-discounts'))run(b,()=>renderDiscounts(generation,true));
  if(b.dataset.status)run(b,async()=>{if(!confirm('Change '+editor.title+' to '+b.dataset.status+'? This changes Shopify product status.'))return;await api('publication',{id:editor.id,status:b.dataset.status,publication});await go('edit',editor.id);message('Product status saved.')});
  if(b.dataset.bulkStatus)run(b,async()=>{if(!selected.size)throw new Error('Select products first.');if(!confirm('Change '+selected.size+' products to '+b.dataset.bulkStatus+'?'))return;const ids=[...selected];await batchWrite('publication',ids.map(id=>({id,status:b.dataset.bulkStatus,publication})));selected.clear();await productList();message(ids.length+' products updated.')});
  if(b.dataset.activateStock)run(b,async()=>{
    const locationId=inventoryLocation;
    await api('activateInventory',{inventoryItemId:b.dataset.activateStock,locationId});
    if(locationId===inventoryLocation)await loadStock(locationId);
  });
    if (b.hasAttribute('data-replace-image')) {

    openReplacementPanel(b);

    return;

  }

  if (b.hasAttribute('data-cancel-replacement')) {

    closeReplacementPanel(
      b.closest('[data-photo-id]')
    );

    message();

    return;

  }

  if (b.hasAttribute('data-save-replacement')) {

    run(b, () => saveReplacement(b));

    return;

  }

  if(b.dataset.detach)run(b,async()=>{if(!confirm('Remove this photo from the product?'))return;await api('detach',{id:editor.id,mediaId:b.dataset.detach});await go('edit',editor.id);message('Photo removed from this product.')});

  if(b.dataset.cover)run(b,async()=>{await api('cover',{id:editor.id,mediaId:b.dataset.cover});await go('edit',editor.id);message('Cover photo change saved.')});
  if(b.id==='bulk-apply'){captureBulk();const sizes=$('#bulk-sizes').value,price=$('#bulk-price').value,qty=$('#bulk-qty').value;for(const g of bulkGroups.filter(g=>!g.created)){if(sizes)g.sizes=sizes;if(price!=='')g.price=price;if(qty!=='')g.quantity=qty}renderBulk()}
  if(b.id==='bulk-reset'&&confirm('Clear the upload queue? Created Shopify drafts will not be deleted.')){bulkGroups=[];renderBulk()}
  if(b.dataset.retryGroup!==undefined&&confirm('Confirm you checked Shopify and this product was not created.')){captureBulk();const g=bulkGroups[Number(b.dataset.retryGroup)];g.uncertain=false;g.attemptedCreate=false;g.state='Ready to retry';renderBulk()}
  if(b.dataset.removeGroup!==undefined){captureBulk();bulkGroups.splice(Number(b.dataset.removeGroup),1);renderBulk()}
  if(b.id==='bulk-create')run(b,()=>bulkCreate(b))
});
document.addEventListener('change',e=>{
  const el=e.target;

  if(el.hasAttribute('data-slot-upload')){
    const form=$('#photos-form'),primary=form.elements.photos;const existing=[...primary.files];const chosen=[...el.files];if(!chosen.length)return;
    const transfer=new DataTransfer();[...existing,...chosen].forEach(file=>transfer.items.add(file));primary.files=transfer.files;
    const color=el.dataset.slotUpload,role=el.closest('.photo-group').querySelector('[data-slot-view]').value;
    renderPhotoPicker(form);[...form.querySelectorAll('[data-upload-index]')].slice(existing.length).forEach((row,i)=>{row.querySelector('[data-photo-color]').value=color;row.querySelector('[data-photo-view]').value=i===0?role:'Detail'});
    el.value='';updateSaveBar();return;
  }
  if (el.hasAttribute('data-replacement-file')) {

    previewReplacement(el);

    return;

  }

  if(el.dataset.select){if(el.checked)selected.add(el.dataset.select);else selected.delete(el.dataset.select)}

  if(el.id==='select-all'){view.querySelectorAll('[data-select]').forEach(x=>{x.checked=el.checked;if(el.checked)selected.add(x.dataset.select);else selected.delete(x.dataset.select)})}
  if(el.id==='discount-status'){discountStatus=el.value;renderDiscounts().catch(e=>message(e.message,true))}
  if(el.name==='scope'&&el.form?.id==='discount-form')el.form.querySelector('.discount-products').hidden=el.value!=='selected';
  if(el.id==='bulk-files'){captureBulk();ingest([...el.files]);renderBulk()}
  if(el.name==='photos'&&el.form?.matches('#photos-form,#new-form')){el.form.querySelector('[data-photo-picker]').innerHTML='';renderPhotoPicker(el.form)}
  if(el.name==='colors'&&el.form?.id==='new-form')renderPhotoPicker(el.form);
  if(el.hasAttribute('data-upload-color')){el.closest('[data-photo-picker]').querySelectorAll('[data-photo-color]').forEach(input=>input.value=el.value);updateSaveBar()}
  if(el.id==='stock-location'){
    if(changedStocks().length){el.value=inventoryLocation;message('Save stock changes before switching locations.',true);return;}
    const addLocation=view.querySelector('#add-variant-form [name=locationId]');
    if(addLocation)addLocation.value=el.value;
    loadStock(el.value).catch(error=>message(error.message,true));
  }
});
function detailsPayload(f){
      const colorAvailability =
        readColorAvailability(f);

      const payload = {

        id: editor.id,

        title: formVal(
          f,
          'title'
        ),

        productType: formVal(
          f,
          'productType'
        ),

        vendor: formVal(
          f,
          'vendor'
        ),

        tags: split(
          formVal(f, 'tags')
        ),

        descriptionHtml: normalizeDescription(formVal(f, 'description')) === descriptionFromHtml(editor.descriptionHtml)
          ? editor.descriptionHtml || ''
          : descriptionToHtml(formVal(f, 'description')),

        colorAvailability,
        merchRank: formVal(f,'merchRank'),
        featured: !!f.elements.featured?.checked

      };

      if (f.elements.defaultColor) {

        payload.defaultColor = formVal(
          f,
          'defaultColor'
        );

      }

return payload;
}
function getLabelChanges(f){return [...f.querySelectorAll('[data-photo-id]')].map(row=>({id:row.dataset.photoId,color:row.querySelector('[data-photo-color]').value,view:row.querySelector('[data-photo-view]').value})).filter(label=>{const old=parsePhotoLabel(editor.media.nodes.find(x=>x.id===label.id)?.alt);return old.color!==label.color||old.view!==label.view})}
async function saveEditor(){
 if(savingEditor||editorBusy||!hasEditorChanges())return;
 for(const id of ['details-form','variant-form']){const form=document.getElementById(id);if(form&&!form.checkValidity()){setEditorTab(id==='details-form'?'details':'variants');const invalid=[...form.elements].find(x=>!x.validity?.valid);if(invalid?.hasAttribute('data-stock'))setEditorTab('inventory');form.reportValidity();return}}
 const p=editor,details=$('#details-form'),variants=$('#variant-form'),labels=$('#photo-labels-form'),photos=$('#photos-form');
 const changes=[];if(formChanged('details-form'))changes.push({action:'save',payload:detailsPayload(details)});
 changes.push(...variantChanges(variants));
 const updatedLabels=getLabelChanges(labels),files=[...photos.elements.photos.files];
 savingEditor=true;updateSaveBar();
 // Lock editing while asynchronous writes run; preserve entered values if the first write fails.
 const controls=[...view.querySelectorAll('input,select,textarea,button')].filter(e=>!e.disabled);controls.forEach(e=>e.disabled=true);
 let done=0;
 try{
  const media=files.length?await upload(files,p.title,selectedPhotoLabels(photos)):[];
  const finalWrites=[...changes,...(updatedLabels.length?[{action:'labels',payload:{id:p.id,labels:updatedLabels}}]:[]),...(media.length?[{action:'attach',payload:{id:p.id,media}}]:[])];
  if(!finalWrites.length){message('No changes to save.');return}
  for(let i=0;i<finalWrites.length;i++){const {action,payload}=finalWrites[i];await api(action,{...payload,deferWebsite:i<finalWrites.length-1&&!['labels','attach'].includes(action)});done++;}
  await go('edit',p.id);message('Product changes saved to Shopify.');
 }catch(e){
  if(done||e.catalogChanged){if(!e.catalogChanged)await refreshWebsite(false);await go('edit',p.id);message(done+' change groups saved. Remaining edits must be reviewed and re-entered: '+e.message,true)}
  else message(e.message,true)
 }finally{controls.forEach(e=>{if(e.isConnected)e.disabled=false});savingEditor=false;updateSaveBar()}
}
document.addEventListener('input',e=>{if(current==='edit')updateSaveBar();if(e.target.matches('#product-search [name=q]')){clearTimeout(listTimer);listRequest++;const form=e.target.form;query=e.target.value;listTimer=setTimeout(()=>{if(form.isConnected){query=formVal(form,'q');productList().catch(e=>message(e.message,true))}},450)}});
document.addEventListener('change',e=>{if(current==='edit')updateSaveBar();if(e.target.matches('#product-search select'))e.target.form.requestSubmit()});
document.addEventListener('submit',e=>{
  const f=e.target;if(!f.id||f.id==='login-form')return;e.preventDefault();
  if(current==='edit'&&trackedForms.includes(f.id)){saveEditor();return;}
  if(current==='edit'&&hasEditorChanges()){message('Save your pending changes before adding options or variants.',true);return;}
  run(e.submitter||f.querySelector('button'),async()=>{
    if(f.id==='product-search'){query=formVal(f,'q');statusFilter=formVal(f,'status');listCategory=formVal(f,'category');listColor=formVal(f,'color');listStock=formVal(f,'stock');listSort=formVal(f,'sort');selected.clear();await productList()}
    if(f.id==='new-form'){const data=values(f);data.media=await upload([...f.elements.photos.files],data.title,selectedPhotoLabels(f));const p=await api('create',data);await go('edit',p.id);message('Draft created in Shopify. Review it before publishing.')}
    if(f.id==='add-options-form'){
      const productId=editor.id,color=formVal(f,'color').trim(),size=formVal(f,'size').trim();
      if(!color&&!size)throw new Error('Enter the current color or size.');
      await api('addOptions',{id:productId,color,size});
      await go('edit',productId);
      message('Product options added.');
    }
    if(f.id==='add-variant-form'){
      const productId=editor.id;
      await api('addVariant',{id:productId,price:formVal(f,'price'),sku:formVal(f,'sku'),optionValues:readOptions(f),locationId:formVal(f,'locationId'),quantity:formVal(f,'quantity')});
      await go('edit',productId);
      message('Variant added.');
    }
    if(f.id==='orders-search'){query=formVal(f,'q');orderFinancial=formVal(f,'financial');orderFulfillment=formVal(f,'fulfillment');await renderOrders()}
    if(f.id==='discount-form'){const code=formVal(f,'code'),kind=formVal(f,'kind'),amount=formVal(f,'amount'),scope=formVal(f,'scope'),productIds=scope==='selected'?[...f.querySelectorAll('[name=productIds]:checked')].map(x=>x.value):[];if(scope==='selected'&&!productIds.length)throw new Error('Select at least one product.');if(kind==='percent'&&Number(amount)>100)throw new Error('Percentage cannot exceed 100.');if(!confirm('Create '+code+' for '+amount+(kind==='percent'?'%':' in store currency')+' off '+(scope==='all'?'all products':productIds.length+' selected products')+'?'))return;const parseDate=v=>v?new Date(v).toISOString():undefined;await api('discountCreate',{code,kind,amount,percent:amount,productIds,minimum:formVal(f,'minimum'),startsAt:parseDate(formVal(f,'startsAt')),endsAt:parseDate(formVal(f,'endsAt')),limit:formVal(f,'limit'),once:f.elements.once.checked});await renderDiscounts();message('Discount created in Shopify.')}
    if(f.id==='settings-form'){publication=formVal(f,'publication');try{localStorage.setItem('nbss_admin_publication',publication)}catch{}message('Publication selection saved.')}
  });
});
api('session').then(showApp).catch(()=>showLogin());

