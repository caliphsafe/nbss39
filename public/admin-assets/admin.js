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
const titles={dashboard:'Overview',products:'Products',new:'Add product',bulk:'Bulk upload',inventory:'Inventory',orders:'Orders',discounts:'Discounts',archive:'Archive',settings:'Settings',edit:'Edit product'};
let current='dashboard', generation=0, locations=[], products=[], selected=new Set(), cursor=null, query='', statusFilter='', editor=null, bulkGroups=[];
let publication='';try{publication=localStorage.getItem('nbss_admin_publication')||''}catch{}
const view=$('#view');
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
  current=name;const n=++generation;
  $('#nav').classList.remove('open');$('#menu').setAttribute('aria-expanded','false');
  $('#heading').textContent=titles[name];$('#section-label').textContent=name==='edit'?'Catalog':'Shop management';
  document.querySelectorAll('[data-view]').forEach(b=>b.setAttribute('aria-current',b.dataset.view===name?'page':'false'));
  message();load();
  try{
    if(name==='dashboard'){
      const counts=await api('counts');if(n!==generation)return;
      view.innerHTML='<div class="metrics">'+['active','drafts','archived'].map(k=>'<article class="metric"><p>'+k[0].toUpperCase()+k.slice(1)+' products</p><strong>'+esc(counts[k].count)+(counts[k].precision==='AT_LEAST'?'+':'')+'</strong></article>').join('')+'</div>'+panel('Manage catalog','<p>Upload products, edit prices and images, or update stock at the correct Shopify location. New products start as drafts.</p><div class="actions"><button class="primary" data-jump="new">Add product</button><button data-jump="bulk">Bulk upload</button><button data-jump="products">Browse products</button></div>')+panel('Commerce','<p>View recent orders and discounts here. Use the Shopify admin for fulfillment, customer accounts and payment management.</p><div class="actions"><button data-jump="orders">Orders</button><button data-jump="discounts">Discounts</button><a href="https://admin.shopify.com/store/new-bedford" target="_blank" rel="noopener">Shopify Admin</a></div>');
    }else if(['products','inventory','archive'].includes(name)){query='';statusFilter=name==='archive'?'ARCHIVED':'';products=[];selected.clear();cursor=null;await productList(n)}
    else if(name==='new'){await getLocations();if(n!==generation)return;renderNew()}
    else if(name==='bulk'){await getLocations();if(n!==generation)return;renderBulk()}
    else if(name==='edit'){const [p]=await Promise.all([api('detail',{id}),getLocations()]);if(n!==generation)return;editor=p;renderEditor();if(current==='edit'&&inventoryLocation)await loadStock(inventoryLocation).catch(error=>message(error.message,true))}
    else if(name==='orders'){query='';await renderOrders(n)}
    else if(name==='discounts'){await renderDiscounts(n)}
    else if(name==='settings'){const s=await api('settings');if(n!==generation)return;renderSettings(s)}
  }catch(e){if(n===generation){view.innerHTML=panel('Unable to load '+esc(titles[name]),'<p role="alert">'+esc(e.message)+'</p><div class="actions"><button data-retry>Try again</button><a href="https://admin.shopify.com/store/new-bedford" target="_blank" rel="noopener">Open Shopify Admin</a></div>');message(e.message,true)}}
}
async function productList(n=generation,append=false){
  const search=[statusFilter?'status:'+statusFilter:'',query.trim()].filter(Boolean).join(' ');
  const data=await api('products',{query:search,after:append?cursor:null});
  if(n!==generation)return;
  products=append?[...products,...data.nodes]:data.nodes;cursor=data.pageInfo.hasNextPage?data.pageInfo.endCursor:null;
  const inventory=current==='inventory';
  view.innerHTML=panel(inventory?'Inventory by product':'Catalog',
    '<form id="product-search" class="toolbar"><input type="search" name="q" aria-label="Search products" placeholder="Search products" value="'+esc(query)+'"><select name="status" aria-label="Filter status">'+[['','All statuses'],['ACTIVE','Active'],['DRAFT','Draft'],['ARCHIVED','Archived']].map(([v,l])=>'<option '+(statusFilter===v?'selected ':'')+'value="'+v+'">'+l+'</option>').join('')+'</select><button>Search</button><button type="button" data-jump="new">Add product</button></form>'+
    (inventory?'':'<div class="toolbar"><label class="check"><input id="select-all" type="checkbox" '+(products.length&&products.every(p=>selected.has(p.id))?'checked':'')+'> Select displayed</label><button type="button" data-bulk-status="ACTIVE">Publish selected</button><button type="button" data-bulk-status="DRAFT">Set draft</button><button type="button" data-bulk-status="ARCHIVED">Archive selected</button></div>')+
    '<div class="rows">'+(products.length?products.map(p=>'<article class="row">'+image(p)+'<div><h3>'+esc(p.title)+'</h3><p class="small">'+esc(p.productType||'Uncategorized')+' · <span class="badge '+esc(p.status.toLowerCase())+'">'+esc(p.status.toLowerCase())+'</span></p>'+(!inventory?'<label class="check"><input type="checkbox" data-select="'+esc(p.id)+'" '+(selected.has(p.id)?'checked':'')+'> Select</label>':'')+'</div><p class="price">'+money(p.priceRangeV2?.minVariantPrice?.amount,p.priceRangeV2?.minVariantPrice?.currencyCode)+'</p><p class="stock">'+esc(p.totalInventory??'Not tracked')+' in stock</p><button data-edit="'+esc(p.id)+'">'+(inventory?'Stock':'Edit')+'</button></article>').join(''):'<p class="empty">No matching Shopify products.</p>')+'</div>'+(cursor?'<div class="actions"><button data-more-products>Load more</button></div>':''));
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
        Use Save details to apply your color settings.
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
      'Color settings changed. Click Save details to apply them.';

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
  view.innerHTML='<div class="editor-title"><div><h2>'+esc(p.title)+'</h2><p class="small">'+esc(p.status)+' · '+esc(p.handle)+'</p></div><a href="'+adminLink('products',p.id)+'" target="_blank" rel="noopener">Open in Shopify</a></div>'+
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
                  !/^NBSS_CATEGORY:|^NBSS_DEFAULT_COLOR:|^NBSS_DISABLED_COLOR:/i.test(tag)
                )
                .join(', ')
            )}"
          >

        </label>

        ${descriptionEditor(descriptionFromHtml(p.descriptionHtml))}

      </div>

      ${colorAvailabilityPanel(p)}

      <div class="actions">

        <button
          class="primary"
          type="submit"
        >
          Save details
        </button>

      </div>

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

  }).join('')+'</div>'+(p.media.nodes.some(m=>m.mediaContentType==='IMAGE')?'<div class="actions"><button class="primary">Save photo labels</button></div>':'')+'</form><form id="photos-form"><label class="upload">Add photos<input name="photos" type="file" accept="image/*" multiple required></label>'+photoPicker+'<button class="primary">Save photos</button></form><p class="small">Photos are saved to Shopify and the website updates automatically after processing.</p>');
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
    <td data-stock-cell>${inventoryLocation?'Loading…':'Choose a location'}</td></tr>`).join('');
  return panel('Variants and inventory',optionLists+`
    <div class="toolbar"><label>Inventory location<select id="stock-location">${locationChoices}</select></label></div>
    <form id="variant-form"><div class="scroll-table"><table class="variants"><thead><tr><th>Variant</th>
      ${options.map(option=>`<th>${esc(option.name)}</th>`).join('')}<th>Price</th><th>Compare at</th><th>SKU</th><th>Available stock</th>
    </tr></thead><tbody>${rows}</tbody></table></div><div class="actions"><button class="primary">Save variant changes</button></div></form>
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
async function loadStock(locationId){
  inventoryLocation=locationId;
  const product=editor;
  const rows=[...view.querySelectorAll('[data-variant]')];
  rows.forEach(row=>row.querySelector('[data-stock-cell]').textContent=locationId?'Loading…':'Choose a location');
  if(!locationId)return;
  const ids=product.variants.nodes.map(variant=>variant.inventoryItem?.id).filter(Boolean);
  const levels=new Map();
  try{
    for(let i=0;i<ids.length;i+=100){
      const items=await api('inventory',{locationId,ids:ids.slice(i,i+100)});
      for(const item of items)if(item)levels.set(item.id,item);
    }
  }catch(error){
    if(product===editor&&locationId===inventoryLocation)rows.forEach(row=>row.querySelector('[data-stock-cell]').textContent='Stock unavailable');
    throw error;
  }
  if(product!==editor||locationId!==inventoryLocation||!rows[0]?.isConnected)return;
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
}
const readOptions=element=>[...element.querySelectorAll('[data-option]')].map(input=>({optionName:input.dataset.option,name:input.value.trim()}));
function changeGroups(action,field,items,context){
  const groups=[];
  for(let i=0;i<items.length;i+=100)groups.push({action,payload:{...context,[field]:items.slice(i,i+100)}});
  return groups;
}
async function saveVariantForm(form){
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
  const quantities=[...form.querySelectorAll('[data-stock]')]
    .filter(input=>input.value!==''&&Number(input.value)!==Number(input.dataset.previous))
    .map(input=>({inventoryItemId:input.dataset.stock,previous:Number(input.dataset.previous),quantity:Number(input.value)}));
  const changes=[...changeGroups('variants','variants',variants,{id:product.id}),...changeGroups('setInventory','quantities',quantities,{locationId:inventoryLocation})];
  if(!changes.length)throw new Error('No variant or inventory changes to save.');
  const stockLocation=$('#stock-location');
  stockLocation.disabled=true;
  try{
    await saveChanges(changes,({action,payload})=>{
      if(action==='variants'){
        for(const variant of payload.variants){
          const original=previous.get(variant.id);
          original.price=variant.price;
          original.compareAtPrice=variant.compareAtPrice;
          original.sku=variant.sku;
          if(variant.optionValues)original.selectedOptions=variant.optionValues.map(option=>({name:option.optionName,value:option.name}));
        }
      }else{
        for(const stock of payload.quantities){
          const input=[...form.querySelectorAll('[data-stock]')].find(input=>input.dataset.stock===stock.inventoryItemId);
          if(!input)continue;
          input.dataset.previous=stock.quantity;
          input.placeholder=stock.quantity;
          input.setAttribute('aria-label',input.getAttribute('aria-label').replace(/\(currently .*\)$/,'(currently '+stock.quantity+')'));
        }
      }
    });
  }finally{
    stockLocation.disabled=false;
  }
  if(editor!==product||current!=='edit')return;
  await go('edit',product.id);
  message('Variant changes saved.');
}
function inferType(clue){return selectedCategory({title:clue,productType:'',tags:[]})||''}
function ingest(files){
  const map=new Map(bulkGroups.map(g=>[g.key,g]));
  for(const f of files){
    const base=f.name.replace(/\.[^.]+$/,'');
    const m=/^(.+?)_([^_]+)_([^_]+)_\$?([\d.]+)_(\d+|front|back|detail)$/i.exec(base);
    const key=m?[m[1],m[2],m[4]].join('_').toLowerCase():base.replace(/[_ -]\d+$/,'').toLowerCase();
    if(!map.has(key))map.set(key,{key,title:m?m[1]:base.replace(/[_ -]\d+$/,'').replace(/_/g,' '),type:inferType(m?m[2]:base),colors:m?m[3]:'',price:m?m[4]:'',sizes:'',quantity:'0',files:[],state:'Ready to review'});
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
  view.innerHTML=panel('Bulk product intake','<p>Use <strong>Product name_garment type_Color_$Price_photo number.jpg</strong> (or use Front, Back, Detail). Photos with the same product name, garment type and price are grouped into one product with color variants. Review each product before uploading. All products are saved as drafts.</p><label class="upload">Choose product photos<input id="bulk-files" type="file" accept="image/*" multiple></label><div class="field-grid"><label>Stock location<select id="bulk-location">'+locationOptions()+'</select></label><label>Apply sizes to all<input id="bulk-sizes" placeholder="S, M, L, XL"></label><label>Apply price to all<input id="bulk-price" type="number" min="0" step=".01"></label><label>Apply stock per variant<input id="bulk-qty" type="number" min="0"></label></div><div class="actions"><button id="bulk-apply">Apply shared values</button><button id="bulk-reset">Clear queue</button></div>')+
    panel('Review '+bulkGroups.length+' products',bulkGroups.length?bulkGroups.map((g,i)=>'<article class="bulk-card" data-group="'+i+'"><h3>'+esc(g.title)+'</h3><p class="small">'+esc(g.state)+' · '+g.files.length+' photos</p>'+(g.created?'<button data-edit="'+esc(g.created)+'">Open draft</button>':'<div class="field-grid"><label>Product name<input data-field="title" value="'+esc(g.title)+'"></label><label>Category<select data-field="type">'+typeOptions(g.type)+'</select></label><label>Price<input data-field="price" type="number" min="0" step=".01" value="'+esc(g.price)+'"></label><label>Sizes<input data-field="sizes" value="'+esc(g.sizes)+'"></label><label>Colors<input data-field="colors" value="'+esc(g.colors)+'"></label><label>Stock per variant<input data-field="quantity" type="number" min="0" step="1" value="'+esc(g.quantity)+'"></label></div><p class="small">'+g.files.map(x=>esc(x.file.name)+' · '+esc(x.color||'General')+' · '+esc(x.view||'Unassigned')).join('<br>')+'</p><div class="actions"><button data-remove-group="'+i+'">Remove from queue</button></div>')+'</article>').join('')+'<div class="actions"><button id="bulk-create" class="primary">Upload reviewed drafts</button></div>':'<p class="empty">Choose images to start.</p>');
}
async function bulkCreate(button){
  captureBulk();const locationId=$('#bulk-location').value;
  if(!locationId)throw new Error('Choose an inventory location.');
  const ready=bulkGroups.filter(g=>!g.created);if(!ready.length)throw new Error('No remaining drafts to upload.');
  for(const g of ready)if(!g.title.trim()||!categories.includes(g.type)||g.price===''||Number(g.price)<0||!Number.isInteger(Number(g.quantity))||Number(g.quantity)<0)throw new Error('Review required fields for '+g.title+'.');
  if(!confirm('Create '+ready.length+' draft products in Shopify?'))return;
  let done=0,failed=0;
  const inputs=[...view.querySelectorAll('input,select,button')];inputs.forEach(x=>x.disabled=true);
  try{for(const g of ready){try{
    message('Creating '+g.title+' ('+(done+failed+1)+' of '+ready.length+')…');
    const media=await upload(g.files.map(x=>x.file),g.title,g.files.map(x=>({color:split(g.colors).includes(x.color)?x.color:'',view:x.view})));
    const p=await api('create',{title:g.title,productType:g.type,vendor:'New Bedford Ship Supply',price:g.price,sizes:split(g.sizes),colors:split(g.colors),quantity:g.quantity,locationId,media});
    g.created=p.id;g.state='Draft created';done++;
  }catch(e){g.state='Failed: '+e.message;failed++;}}}
  finally{renderBulk();message(done+' drafts created. '+failed+' failed. Check Shopify before retrying any uncertain request.',failed>0)}
}
let orderCursor=null,orderRows=[];
async function renderOrders(n=generation,append=false){
  const result=await api('orders',{query,after:append?orderCursor:null});if(n!==generation)return;
  orderRows=append?orderRows.concat(result.nodes):result.nodes;orderCursor=result.pageInfo.hasNextPage?result.pageInfo.endCursor:null;
  view.innerHTML=panel('Recent orders','<form id="orders-search" class="toolbar"><input name="q" value="'+esc(query)+'" placeholder="Search order name or Shopify filter" aria-label="Search orders"><button>Search</button></form>'+orderRows.map(o=>'<div class="list-row"><div><h3>'+esc(o.name)+'</h3><p class="small">'+esc(new Date(o.createdAt).toLocaleDateString())+' · '+money(o.totalPriceSet.shopMoney.amount,o.totalPriceSet.shopMoney.currencyCode)+'</p></div><span class="small">'+esc(o.displayFinancialStatus)+' / '+esc(o.displayFulfillmentStatus)+'</span><a href="'+adminLink('orders',o.id)+'" target="_blank" rel="noopener">Manage order</a></div>').join('')+(!orderRows.length?'<p class="empty">No orders returned.</p>':'')+(orderCursor?'<div class="actions"><button data-more-orders>Load more</button></div>':'')+'<p class="small settings-help">Shopify may limit access to orders from the most recent 60 days.</p>');
}
let discountCursor=null,discountRows=[];
async function renderDiscounts(n=generation,append=false){
  const result=await api('discounts',{after:append?discountCursor:null});if(n!==generation)return;
  discountRows=append?discountRows.concat(result.nodes):result.nodes;discountCursor=result.pageInfo.hasNextPage?result.pageInfo.endCursor:null;
  view.innerHTML=panel('Create percentage code','<form id="discount-form"><div class="field-grid"><label>Code<input name="code" required></label><label>Percent off<input name="percent" type="number" min="1" max="100" required></label><label>Expiration (optional)<input type="datetime-local" name="endsAt"></label><label>Usage limit (optional)<input name="limit" type="number" min="1" step="1"></label><label class="check"><input type="checkbox" name="once"> Once per customer</label></div><div class="actions"><button class="primary">Create discount</button></div></form>')+panel('Discounts',discountRows.map(d=>'<div class="list-row"><div><h3>'+esc(d.discount?.title||'Other discount type')+'</h3><p class="small">'+esc(d.discount?.codes?.nodes[0]?.code||'Automatic or other discount')+'</p></div><span class="small">'+esc(d.discount?.status||'View in Shopify')+'</span><a href="'+adminLink('discounts',d.id)+'" target="_blank" rel="noopener">Manage</a></div>').join('')+(!discountRows.length?'<p class="empty">No discounts found.</p>':'')+(discountCursor?'<div class="actions"><button data-more-discounts>Load more</button></div>':''));
}
function renderSettings(s){
  const picked=s.configuredPublication||publication||(s.publications.filter(p=>p.headless).length===1?s.publications.find(p=>p.headless).id:'');
  view.innerHTML=panel('Shopify connection','<p>Connected to '+esc(s.domain)+'</p><form id="settings-form"><label class="settings-help">Publishing channel<select name="publication" '+(s.configuredPublication?'disabled':'')+'><option value="">Automatic Headless detection</option>'+s.publications.map(p=>'<option value="'+esc(p.id)+'" '+(p.id===picked?'selected':'')+'>'+esc(p.name)+(p.headless?' (Headless)':'')+'</option>').join('')+'</select></label><p class="small">Choose the publication belonging to the existing NBSS Headless storefront. '+(s.configuredPublication?'The Vercel variable overrides this setting.':'This selection is saved on this browser.')+'</p><div class="actions"><button '+(s.configuredPublication?'disabled':'')+'>Save selection</button></div></form>')+panel('Website refresh','<p>'+ (s.deployReady?'Production deploy hook is configured.':'Production deploy hook is not configured. Add NBSS_DEPLOY_HOOK_URL to Vercel.')+'</p><p class="settings-help">The existing storefront is generated from Shopify during deployment. Updates become public when the new production build completes. Saving catalog changes automatically queues a production update. No separate deployment step is needed.</p>');
}
$('#login-form').addEventListener('submit',async e=>{e.preventDefault();const form=e.target,button=form.querySelector('button');button.disabled=true;$('#login-error').textContent='Signing in…';try{await api('login',{username:formVal(form,'username'),password:formVal(form,'password')});form.reset();$('#login-error').textContent='';showApp()}catch(e){$('#login-error').textContent=e.message}finally{button.disabled=false}});
$('#logout').onclick=async()=>{try{await api('logout')}finally{showLogin()}};
$('#menu').onclick=()=>{const open=$('#nav').classList.toggle('open');$('#menu').setAttribute('aria-expanded',String(open))};
$('#sync').onclick=()=>run($('#sync'),refreshWebsite);
document.addEventListener('click',e=>{
  const b=e.target.closest('button');if(!b)return;
  if(b.hasAttribute('data-retry')){go(current,current==='edit'?editor?.id:undefined);return}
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
  if(b.dataset.removeGroup!==undefined){captureBulk();bulkGroups.splice(Number(b.dataset.removeGroup),1);renderBulk()}
  if(b.id==='bulk-create')run(b,()=>bulkCreate(b))
});
document.addEventListener('change',e=>{
  const el=e.target;

  if (el.hasAttribute('data-replacement-file')) {

    previewReplacement(el);

    return;

  }

  if(el.dataset.select){if(el.checked)selected.add(el.dataset.select);else selected.delete(el.dataset.select)}

  if(el.id==='select-all'){for(const p of products){if(el.checked)selected.add(p.id);else selected.delete(p.id)}view.querySelectorAll('[data-select]').forEach(x=>x.checked=el.checked)}
  if(el.id==='bulk-files'){captureBulk();ingest([...el.files]);renderBulk()}
  if(el.name==='photos'&&el.form?.matches('#photos-form,#new-form')){el.form.querySelector('[data-photo-picker]').innerHTML='';renderPhotoPicker(el.form)}
  if(el.name==='colors'&&el.form?.id==='new-form')renderPhotoPicker(el.form);
  if(el.hasAttribute('data-upload-color'))el.closest('[data-photo-picker]').querySelectorAll('[data-photo-color]').forEach(input=>input.value=el.value);
  if(el.id==='stock-location'){
    const addLocation=view.querySelector('#add-variant-form [name=locationId]');
    if(addLocation)addLocation.value=el.value;
    loadStock(el.value).catch(error=>message(error.message,true));
  }
});
document.addEventListener('submit',e=>{
  const f=e.target;if(!f.id||f.id==='login-form')return;e.preventDefault();
  run(e.submitter||f.querySelector('button'),async()=>{
    if(f.id==='product-search'){query=formVal(f,'q');statusFilter=formVal(f,'status');selected.clear();await productList()}
    if(f.id==='new-form'){const data=values(f);data.media=await upload([...f.elements.photos.files],data.title,selectedPhotoLabels(f));const p=await api('create',data);await go('edit',p.id);message('Draft created in Shopify. Review it before publishing.')}
    if (f.id === 'details-form') {

      const productId = editor.id;

      const colorAvailability =
        readColorAvailability(f);

      const payload = {

        id: productId,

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

        colorAvailability

      };

      if (f.elements.defaultColor) {

        payload.defaultColor = formVal(
          f,
          'defaultColor'
        );

      }

      message(
        'Saving product details and color settings…'
      );

      await api(
        'save',
        payload
      );

      await go(
        'edit',
        productId
      );

      message(
        'Product details and color availability saved.'
      );

    }
    if(f.id==='photo-labels-form'){
      const labels=[...f.querySelectorAll('[data-photo-id]')].map(row=>({id:row.dataset.photoId,color:row.querySelector('[data-photo-color]').value,view:row.querySelector('[data-photo-view]').value})).filter(label=>{const old=parsePhotoLabel(editor.media.nodes.find(x=>x.id===label.id)?.alt);return old.color!==label.color||old.view!==label.view});
      if(!labels.length)throw new Error('No photo label changes to save.');
      await api('labels',{id:editor.id,labels});await go('edit',editor.id);message('Photo labels saved.');
    }
    if(f.id==='photos-form'){const media=await upload([...f.elements.photos.files],editor.title,selectedPhotoLabels(f));await api('attach',{id:editor.id,media});await go('edit',editor.id);message('Photos saved to Shopify.')}
    if(f.id==='variant-form')await saveVariantForm(f);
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
    if(f.id==='orders-search'){query=formVal(f,'q');await renderOrders()}
    if(f.id==='discount-form'){const code=formVal(f,'code'),percent=formVal(f,'percent');if(!confirm('Create '+code+' for '+percent+'% off eligible purchases?'))return;const end=formVal(f,'endsAt');await api('discountCreate',{code,percent,endsAt:end?new Date(end).toISOString():undefined,limit:formVal(f,'limit'),once:f.elements.once.checked});await renderDiscounts();message('Discount created in Shopify.')}
    if(f.id==='settings-form'){publication=formVal(f,'publication');try{localStorage.setItem('nbss_admin_publication',publication)}catch{}message('Publication selection saved.')}
  });
});
api('session').then(showApp).catch(()=>showLogin());
