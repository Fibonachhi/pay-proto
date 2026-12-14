/* The product catalog is transient; only items and applied invoices are persisted. */
let catalogState=null;
let catalogEditor=null;
let catalogScroll=null;
const emptyCatalogFilter=()=>({vat:[],min:'',max:''});
const catalogImage=(name)=>invoiceIcon('cat-'+name);
const catalogIconButton=(label,icon,action,extra='')=>'<button type="button" class="cat-icon '+extra+'" aria-label="'+esc(label)+'" title="'+esc(label)+'" onclick="'+action+'">'+catalogImage(icon)+'</button>';
const catalogRub=(n)=>money(n);
const catalogMoney=(value)=>Number(String(value).replace(/[\s₽]/g,'').replace(',','.'));
const catalogCount=(n)=>n+' '+(n%10===1&&n%100!==11?'позиция':n%10>=2&&n%10<=4&&!(n%100>=12&&n%100<=14)?'позиции':'позиций');

function catalog(only=false,direct=false){
  catalogState={only,direct,q:'',open:true,onlySelected:false,applied:emptyCatalogFilter(),draft:emptyCatalogFilter(),chosen:Object.fromEntries((only?[]:d.items).map(x=>[x.id,x.qty])),scroll:0};
  catalogScroll=window.scrollY;
  if(!only)window.scrollTo(0,0);
  if(direct)editGood(-1);
  else renderCatalog();
}
function catalogPanel(title,content,footer='',back=false){
  dr.classList.add('catalog-panel');
  dr.setAttribute('aria-labelledby','cat-title');
  dr.innerHTML='<header class="cat-header">'+(back?catalogIconButton('Назад к справочнику','back','returnCatalog()'):'')+'<h2 id="cat-title">'+esc(title)+'</h2>'+catalogIconButton('Закрыть','close','dr.close()')+'</header><div class="cat-scroll">'+content+'</div>'+(footer?'<footer class="cat-footer">'+footer+'</footer>':'');
  if(!dr.open)dr.showModal();
}
dr.addEventListener('close',()=>{
  if(!dr.classList.contains('catalog-panel'))return;
  dr.classList.remove('catalog-panel');
  dr.removeAttribute('aria-labelledby');
  catalogState=null;
  catalogEditor=null;
  if(catalogScroll!==null){window.scrollTo(0,catalogScroll);catalogScroll=null}
});

function catalogFilters(){
  const x=catalogState.draft;
  const display=x.vat.length?x.vat.map(v=>v===0?'Без НДС':v+'%').join(', '):'Выберите НДС';
  const options=[22,20,10,7,5,0].map(v=>'<label class="fractal-option"><input class="cat-check" type="checkbox" '+(x.vat.includes(v)?'checked ':'')+'onchange="setCatalogVat('+v+',this.checked)">'+(v===0?'Без НДС':v+'%')+'</label>').join('');
  const value=x.vat.length?'<span class="cat-chip">'+esc(display)+'</span>':esc(display);
  const dropdown=fractalSelect('Выбрать НДС',value,options+(x.vat.length?'<button type="button" class="fractal-option fractal-action" onclick="clearDraftVat()">Сбросить выбор</button>':''),'vat-filter','','',!x.vat.length);
  return '<div class="cat-filter"><div class="cat-filter-row"><span>НДС</span><div class="cat-vat">'+dropdown+'</div></div><div class="cat-filter-row"><span>Цена</span><div class="cat-price"><input aria-label="Цена от" inputmode="decimal" placeholder="0,00" value="'+esc(x.min)+'" oninput="catalogState.draft.min=this.value"><span>—</span><input aria-label="Цена до" inputmode="decimal" placeholder="До" value="'+esc(x.max)+'" oninput="catalogState.draft.max=this.value"></div></div><button type="button" class="pri cat-apply-filter" onclick="applyCatalogFilters()">Применить</button></div>';
}
function refreshCatalogVat(index){
  document.querySelector('.cat-filter').outerHTML=catalogFilters();
  const trigger=document.querySelector('.cat-vat .fractal-trigger');
  if(index==null){trigger.focus();return}
  toggleFractal(trigger);
  document.querySelectorAll('.cat-vat .cat-check')[index]?.focus();
}
function setCatalogVat(v,on){
  const x=catalogState.draft;
  x.vat=on?[...new Set([...x.vat,v])]:x.vat.filter(k=>k!==v);
  refreshCatalogVat([22,20,10,7,5,0].indexOf(v));
}
function clearDraftVat(){catalogState.draft.vat=[];refreshCatalogVat(null)}
function catalogChips(){
  const f=catalogState.applied;
  const chip=(label,key)=>'<span class="cat-chip">'+esc(label)+catalogIconButton('Сбросить '+(key==='vat'?'НДС':'цену'),'chip-x',"clearCatalogFilter('"+key+"')")+'</span>';
  return '<div class="cat-chips">'+(f.vat.length?chip('НДС: '+f.vat.map(v=>v?v+'%':'без НДС').join(', '),'vat'):'')+(f.min||f.max?chip('Цена: '+(f.min?'от '+catalogRub(catalogMoney(f.min)):'')+(f.min&&f.max?' · ':'')+(f.max?'до '+catalogRub(catalogMoney(f.max)):''),'price'):'')+'</div>';
}
function applyCatalogFilters(){
  const f=catalogState.draft,min=f.min.trim(),max=f.max.trim();
  if((min&&(!Number.isFinite(catalogMoney(min))||catalogMoney(min)<0))||(max&&(!Number.isFinite(catalogMoney(max))||catalogMoney(max)<0))||(min&&max&&catalogMoney(min)>catalogMoney(max))){toast('Укажите корректный диапазон цен');return}
  catalogState.applied={vat:[...f.vat],min,max};
  catalogState.open=false;
  renderCatalog(false);
}
function clearCatalogFilter(key){
  if(key==='vat'){catalogState.applied.vat=[];catalogState.draft.vat=[]}
  else{catalogState.applied.min=catalogState.draft.min='';catalogState.applied.max=catalogState.draft.max=''}
  renderCatalog(false);
}
function toggleCatalogFilters(){catalogState.open=!catalogState.open;renderCatalog(false);document.querySelector('.cat-fold')?.focus()}
function catalogFooter(){
  const c=catalogState;
  if(c.only)return B('Закрыть','dr.close()');
  const n=Object.keys(c.chosen).length;
  return B('Отменить','dr.close()')+'<button class="pri" type="button" onclick="applyGoods()" '+(!n&&!d.items.length?'disabled':'')+'>Добавить в '+(d.act?'акт':'счёт')+' · '+n+'</button>';
}
function renderCatalog(restore=true){
  const c=catalogState;
  if(!data.goods.length){
    catalogPanel('Товары и услуги','<div class="cat-empty"><div class="cat-empty-slot"><img class="cat-empty-visual" alt="" src="./ui/cat-empty.png"></div><h3>В справочнике пока пусто</h3><p>Создайте первую позицию — она сохранится и пригодится в следующих счетах</p>'+B('Создать позицию','editGood(-1)')+'</div>');
    return;
  }
  const body='<div class="cat-search-row"><label class="cat-search">'+catalogImage('search')+'<input aria-label="Поиск товара или услуги" id="query" type="search" placeholder="Наименование товара или услуги" value="'+esc(c.q)+'" oninput="catalogState.q=this.value;goods()"></label>'+invoiceAdd('Новая позиция','editGood(-1)')+'</div><div class="cat-filter-area">'+(c.open?catalogFilters():catalogChips())+'<button type="button" class="cat-fold cat-icon" aria-label="'+(c.open?'Свернуть фильтры':'Развернуть фильтры')+'" aria-expanded="'+c.open+'" onclick="toggleCatalogFilters()">'+catalogImage('fold')+'</button></div><div id="cat-results" class="cat-results"></div><div id="goods" class="cat-list"></div>';
  catalogPanel('Товары и услуги',body,catalogFooter());
  goods();
  if(restore)dr.querySelector('.cat-scroll').scrollTop=c.scroll;
}
function goods(){
  const c=catalogState,f=c.applied;
  const found=data.goods.map((entry,i)=>({entry,i})).filter(({entry:v})=>String(v.name).toLocaleLowerCase('ru').includes(c.q.trim().toLocaleLowerCase('ru'))&&(!f.vat.length||f.vat.includes(+v.vat))&&(!f.min||+v.price>=catalogMoney(f.min))&&(!f.max||+v.price<=catalogMoney(f.max)));
  const n=Object.keys(c.chosen).length;
  const rows=c.onlySelected?found.filter(({entry:v})=>Object.hasOwn(c.chosen,v.id)):found;
  const filtered=c.q.trim()||f.vat.length||f.min||f.max;
  document.getElementById('cat-results').innerHTML='<span>'+(filtered?'Найдено '+found.length:catalogCount(data.goods.length))+(c.only?'':' · выбрано '+n)+'</span>'+(c.only?'':B(c.onlySelected?'Показать все':'Показать выбранные','catalogState.onlySelected=!catalogState.onlySelected;goods()','link'));
  document.getElementById('goods').innerHTML=rows.map(({entry:v,i})=>{
    const on=Object.hasOwn(c.chosen,v.id);
    const qty=on&&!c.only?'<input class="cat-qty" type="number" min="0.001" step="any" aria-label="Количество: '+esc(v.name)+'" value="'+esc(c.chosen[v.id])+'" onchange="setCatalogQty('+i+',this)"><span class="cat-unit">'+esc(v.unit)+'</span>':'';
    return '<div class="cat-entry">'+(c.only?'':'<input class="cat-check" type="checkbox" aria-label="'+esc(v.name)+'" '+(on?'checked ':'')+'onchange="selectGood('+i+',this.checked)">')+'<div class="cat-entry-text"><div>'+esc(v.name)+'</div><small>'+catalogRub(v.price)+' за '+esc(v.unit)+' · '+(+v.vat?'НДС '+esc(v.vat)+'%':'Без НДС')+'</small></div>'+qty+catalogIconButton('Редактировать: '+v.name,'edit','editGood('+i+')')+'</div>';
  }).join('')||'<p class="cat-none">'+(c.onlySelected?'Нет выбранных позиций по этому запросу':'Ничего не найдено')+'</p>';
  const footer=dr.querySelector('.cat-footer');
  if(footer)footer.innerHTML=catalogFooter();
}
function selectGood(i,on){
  const v=data.goods[i];
  if(on)catalogState.chosen[v.id]=1;
  else delete catalogState.chosen[v.id];
  goods();
  const el=Array.from(dr.querySelectorAll('.cat-check')).find(x=>x.getAttribute('aria-label')===v.name);
  el?.focus({preventScroll:true});
}
function setCatalogQty(i,input){
  const id=data.goods[i].id;
  catalogState.chosen[id]=Number.isFinite(input.valueAsNumber)&&input.valueAsNumber>0?input.valueAsNumber:1;
  input.value=catalogState.chosen[id];
}
function applyGoods(){
  const picked=catalogState.chosen;
  d.items=data.goods.filter(v=>Object.hasOwn(picked,v.id)).map(v=>({...v,qty:picked[v.id]}));
  renderBill(true);
}
function editGood(i){
  const scroll=dr.querySelector('.cat-scroll');
  if(scroll)catalogState.scroll=scroll.scrollTop;
  const v=data.goods[i]||{id:uid(),name:'',price:'',unit:'шт.',vat:22};
  catalogEditor={...v,i};
  const unitOptions=[...new Set(['шт.','усл. ед.','упак.','кг','м','л',v.unit])].filter(Boolean);
  const units=unitOptions.map(u=>({value:u,label:u,selected:v.unit===u}));
  const vat=[22,20,10,7,5,0].map(x=>({value:x,label:x?'В том числе '+x+'%':'Без НДС',selected:+v.vat===x}));
  const field=(label,control)=>'<div class="cat-editor-field"><span>'+label+'</span>'+control+'</div>';
  const select=fractalEditorSelect;
  const body='<form id="cat-editor" class="cat-editor" onsubmit="saveGood(event)">'+field('Наименование товара или услуги','<input aria-label="Наименование товара или услуги" name="name" required value="'+esc(v.name)+'">')+field('Цена за единицу, с НДС','<input aria-label="Цена за единицу, с НДС" name="price" inputmode="decimal" required value="'+(v.price===''?'':esc(catalogRub(v.price)))+'">')+'<div class="cat-editor-row">'+field('Единица измерения',select('unit',units))+field('НДС',select('vat',vat))+'</div>'+(i<0?'':'<button class="link" type="button" onclick="deleteGood()">'+catalogImage('delete')+'Удалить из справочника</button>')+'</form>';
  catalogPanel(i<0?'Новая позиция':'Редактирование позиции',body,B('Отменить','returnCatalog()')+'<button type="submit" class="pri" form="cat-editor">'+(i<0?'Создать':'Сохранить')+'</button>',true);
}
function returnCatalog(){catalogEditor=null;renderCatalog()}
function saveGood(event){
  event.preventDefault();
  const form=event.target, fields=new FormData(form),name=fields.get('name').trim(),price=catalogMoney(fields.get('price'));
  if(!name||!Number.isFinite(price)||price<=0){toast('Укажите наименование и цену больше нуля');return}
  const {id,i}=catalogEditor;
  const v={id,name,price,unit:fields.get('unit'),vat:+fields.get('vat')};
  const previous=data.goods.slice();
  if(i<0)data.goods.unshift(v);
  else data.goods[i]=v;
  if(!save()){data.goods=previous;return}
  if(i<0){
    if(!catalogState.only)catalogState.chosen[id]=1;
    catalogState.q='';
    catalogState.applied=emptyCatalogFilter();
    catalogState.draft=emptyCatalogFilter();
    catalogState.onlySelected=false;
    catalogState.scroll=0;
  }
  returnCatalog();
}
function deleteGood(){
  if(!confirm('Удалить позицию из справочника?'))return;
  const i=catalogEditor.i;
  const [v]=data.goods.splice(i,1);
  if(!save()){data.goods.splice(i,0,v);return}
  delete catalogState.chosen[v.id];
  returnCatalog();
}
function invoiceCatalogSummary(doc){
  const rows=doc.items.map(v=>'<tr><td>'+esc(v.name)+'</td><td>'+esc(v.qty)+' '+esc(v.unit)+'</td><td>'+money(v.price)+'</td><td>'+ (v.vat?esc(v.vat)+'%':'Без НДС')+'</td><td>'+money(v.price*v.qty)+'</td></tr>').join('');
  return '<div class="invoice-catalog-table"><table><thead><tr><th>Наименование</th><th>Количество</th><th>Цена за ед.</th><th>НДС</th><th>Сумма</th></tr></thead><tbody>'+rows+'</tbody></table></div><div class="invoice-catalog-total"><b>Итого: '+money(total(doc))+'</b><small>в т. ч. НДС: '+money(tax(doc))+'</small></div>';
}
