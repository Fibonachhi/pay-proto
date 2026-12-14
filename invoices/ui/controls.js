/* Fractal Select + Dropdown: form values are selected, never edited in the trigger. */
function closeFractal(root,focus=false){
  if(!root)return;
  root.querySelector('.fractal-trigger').setAttribute('aria-expanded','false');
  root.querySelector('.fractal-menu').hidden=true;
  if(focus)root.querySelector('.fractal-trigger').focus({preventScroll:true});
}
function toggleFractal(trigger,keyboard=false){
  const root=trigger.closest('.fractal-select');
  const menu=root.querySelector('.fractal-menu');
  if(!menu.hidden){closeFractal(root,true);return}
  document.querySelectorAll('.fractal-select').forEach(x=>{if(x!==root)closeFractal(x)});
  menu.hidden=false;trigger.setAttribute('aria-expanded','true');
  const search=menu.querySelector('.fractal-search input');
  if(search){search.value='';renderInvoiceChoices(root);if(keyboard)search.focus()}
  else if(keyboard)menu.querySelector('.fractal-option')?.focus();
}
function fractalSelect(label,value,body,id,icon='',valueId='',prompt=false){
  return '<div class="fractal-select" '+(id?'data-control="'+id+'"':'')+'><button type="button" class="fractal-trigger" aria-label="'+esc(label)+'" aria-haspopup="dialog" aria-expanded="false" onclick="toggleFractal(this,event.detail===0)">'+(icon?invoiceIcon(icon):'')+'<span class="fractal-value'+(prompt?' placeholder':'')+'"'+(valueId?' id="'+valueId+'"':'')+'>'+value+'</span>'+invoiceIcon('down')+'</button><div class="fractal-menu" role="dialog" aria-label="'+esc(label)+'" hidden>'+body+'</div></div>';
}
document.addEventListener('pointerdown',event=>document.querySelectorAll('.fractal-select').forEach(x=>{if(!x.contains(event.target))closeFractal(x)}));
document.addEventListener('focusin',event=>document.querySelectorAll('.fractal-select').forEach(x=>{if(!x.contains(event.target))closeFractal(x)}));
document.addEventListener('keydown',event=>{
  const x=event.target.closest('.fractal-select');
  if(!x)return;
  const trigger=x.querySelector('.fractal-trigger'),menu=x.querySelector('.fractal-menu');
  if(event.key==='Escape'&&!menu.hidden){
    event.preventDefault();event.stopPropagation();closeFractal(x,true);return;
  }
  if(!['ArrowDown','ArrowUp','Home','End'].includes(event.key))return;
  if(menu.hidden){
    if(event.key==='ArrowDown'||event.key==='ArrowUp'){event.preventDefault();toggleFractal(trigger,true)}
    return;
  }
  const items=[...menu.querySelectorAll('.fractal-option:not([disabled])')];
  if(!items.length)return;
  if((event.key==='Home'||event.key==='End')&&event.target.matches('input:not([type=checkbox])'))return;
  const idx=items.indexOf(event.target.closest('.fractal-option'));
  const next=event.key==='Home'?0:event.key==='End'?items.length-1:event.key==='ArrowDown'?Math.min(idx+1,items.length-1):idx>0?idx-1:items.length-1;
  event.preventDefault();(items[next].matches('button')?items[next]:items[next].querySelector('input'))?.focus();
},true);
const accountOrg=i=>i<3?org:'ООО «Венера Юпитер»';
const accountType=i=>['Расчётный счёт','Расчётный счёт','Расчётный счёт','Специальный счёт обеспечения договорных обязательств СРО','Специальный счёт СРО'][i];
const payerCities=['Москва','Санкт-Петербург','Химки'];
const invoiceOption=(name,aside,detail,action,active=false)=>'<button type="button" class="fractal-option'+(active?' current':'')+'" '+(active?'aria-current="true" ':'')+'onclick="'+action+'"><span class="fractal-option-main"><span>'+esc(name)+'</span>'+(aside?'<span class="fractal-aside">'+esc(aside)+'</span>':'')+'</span>'+(detail?'<small>'+esc(detail)+'</small>':'')+'</button>';
function invoiceSelect(key){
  const payer=key==='client',title=payer?(d.act?'Заказчик':'Кому выставить (плательщик)'):'Куда зачислить (ваш счёт)';
  return '<div class="invoice-select"><b>'+title+'</b>'+fractalSelect(title,esc(d[key]||(payer?'Выберите плательщика':'Выберите счёт')),
    '<label class="fractal-search">'+invoiceIcon('search')+'<input aria-label="'+(payer?'Поиск плательщика':'Поиск счёта')+'" placeholder="'+(payer?'Наименование или ИНН':'Номер счёта')+'" oninput="renderInvoiceChoices(this.closest(\'.fractal-select\'))"></label><div class="fractal-options"></div>',
    key,'','',!d[key])+(payer&&d.clientManual?'<label class="invoice-manual">Наименование плательщика<input value="'+esc(d.client)+'" oninput="updateManualInvoicePayer(this)"></label>':'')+'</div>';
}
function renderInvoiceChoices(root){
  const key=root.dataset.control,payer=key==='client',box=root.querySelector('.fractal-options');
  const query=root.querySelector('.fractal-search input').value.toLocaleLowerCase('ru').trim();
  if(payer){
    const matches=people.map(([name,inn,kpp],i)=>({name,inn,kpp,i})).filter(v=>(v.name+' '+v.inn+' '+v.kpp).toLocaleLowerCase('ru').includes(query));
    box.innerHTML=(matches.length?'<div class="fractal-group">Контрагенты</div>'+matches.map(v=>invoiceOption(v.name,payerCities[v.i],'ИНН '+v.inn+(v.kpp?' · КПП '+v.kpp:''),'pickInvoiceOption(1,'+v.i+')',d.client===v.name&&!d.clientManual)).join(''):'<p class="fractal-no-results">Контрагенты не найдены</p>')+'<button type="button" class="fractal-option fractal-action" onclick="manualInvoicePayer(this)">Ввести реквизиты вручную</button>';
  }else{
    const matches=accounts.map((name,i)=>({name,i})).filter(v=>(v.name+' '+accountOrg(v.i)).toLocaleLowerCase('ru').includes(query));
    box.innerHTML=[0,3].map(group=>{
      const rows=matches.filter(v=>group===0?v.i<3:v.i>=3);
      return rows.length?'<div class="fractal-group">'+esc(accountOrg(group))+'</div>'+rows.map(v=>invoiceOption(v.name,money(balances[v.i]),accountType(v.i),'pickInvoiceOption(0,'+v.i+')',d.acc===v.name)).join(''):'';
    }).join('')||'<p class="fractal-no-results">Счета не найдены</p>';
  }
}
function pickInvoiceOption(payer,i){
  const key=payer?'client':'acc';
  if(payer){[d.client,d.inn,d.kpp,d.email]=people[i];d.clientManual=false}
  else d.acc=accounts[i];
  renderBill(true);
  document.querySelector('[data-control="'+key+'"] .fractal-trigger')?.focus({preventScroll:true});
}
function updateManualInvoicePayer(input){
  d.client=input.value;
  const label=document.querySelector('[data-control=client] .fractal-value');
  label.textContent=d.client||'Выберите плательщика';
  label.classList.toggle('placeholder',!d.client);
}
function manualInvoicePayer(button){
  const query=button.closest('.fractal-menu').querySelector('input').value.trim();
  d.clientManual=true;
  if(query||!d.client){d.client=query;d.inn='';d.kpp='';d.email=''}
  renderBill(true);
  document.querySelector('.invoice-manual input')?.focus({preventScroll:true});
}
function fractalEditorSelect(name,options){
  const picked=options.find(v=>v.selected)||options[0];
  const label=name==='vat'?'Выбрать НДС позиции':'Выбрать единицу измерения';
  const input='<input type="hidden" name="'+name+'" value="'+esc(picked.value)+'">';
  return input+fractalSelect(label,esc(picked.label),options.map((o,i)=>'<button type="button" class="fractal-option'+(o.selected?' current':'')+'" data-value="'+esc(o.value)+'" onclick="pickEditorOption(this)">'+esc(o.label)+'</button>').join(''),'editor-'+name);
}
function pickEditorOption(button){
  const root=button.closest('.fractal-select');
  root.previousElementSibling.value=button.dataset.value;
  root.querySelector('.fractal-value').textContent=button.textContent;
  root.querySelectorAll('.fractal-option').forEach(x=>x.classList.toggle('current',x===button));
  closeFractal(root,true);
}

/* Invoice images stay local and keep their aspect ratio and transparency. */
const pendingInvoiceUploads=new WeakMap();
const uploadLabel={logo:'Логотип',seal:'Печать',sign:'Подпись'};
const uploadVerb={logo:'логотип',seal:'печать',sign:'подпись'};
function fileInput(key,i=-1){return '<input class="sr-input" type="file" aria-label="Файл: '+uploadLabel[key]+'" accept="image/png,image/jpeg" data-upload="'+key+':'+i+'" onchange="uploadInvoiceFile(this,\''+key+'\','+i+')">'}
function fileIcon(label,icon,action){return '<button type="button" class="invoice-file-icon" aria-label="'+esc(label)+'" title="'+esc(label)+'" onclick="'+action+'">'+invoiceIcon(icon)+'</button>'}
function fileSlot(key,i,holder,full=false){
  const prop=key==='sign'?'img':key;
  const value=holder[prop],name=holder[prop+'Name']||'Изображение';
  const info=holder[prop+'Size']?' · '+Math.max(1,Math.round(holder[prop+'Size']/1024))+' КБ':'';
  const load='openInvoiceFile(\''+key+'\','+i+')';
  const remove='removeInvoiceFile(\''+key+'\','+i+')';
  const thumb=value?'<img class="invoice-file-image" src="'+esc(value)+'" alt="">':invoiceIcon('upload');
  const addLabel='Загрузить '+uploadVerb[key],removeLabel='Удалить '+uploadVerb[key],changeLabel='Заменить '+uploadVerb[key];
  const field=full?
    '<div class="invoice-brand-file"><div class="invoice-file-thumb">'+thumb+'</div><div class="invoice-file-name"><b>'+uploadLabel[key]+'</b><small title="'+esc(name+info)+'">'+(value?esc(name+info):'PNG или JPEG, до 5 МБ')+'</small></div><button type="button" class="link invoice-file-replace" aria-label="'+(value?changeLabel:addLabel)+'" onclick="'+load+'">'+invoiceIcon(value?'file-replace':'upload')+(value?'Заменить':'Загрузить')+'</button>'+(value?fileIcon(removeLabel,'file-delete',remove):'')+'</div>':
    '<div class="invoice-sign-file"><span>Подпись</span>'+(value?
      '<div class="invoice-file-picked"><div class="invoice-file-thumb">'+thumb+'</div><span class="invoice-file-name" title="'+esc(name)+'">'+esc(name)+'</span>'+fileIcon(changeLabel,'file-edit',load)+fileIcon(removeLabel,'file-delete',remove)+'</div>':
      '<button type="button" class="upload-control" onclick="'+load+'">'+invoiceIcon('upload')+addLabel+'</button>')+'</div>';
  return '<div class="invoice-file-slot" data-file="'+key+':'+i+'">'+field+fileInput(key,i)+'<p class="invoice-file-status" role="status" hidden></p></div>';
}
function openInvoiceFile(key,i){document.querySelector('[data-upload="'+key+':'+i+'"]')?.click()}
function removeInvoiceFile(key,i){
  const owner=key==='sign'?d.signs[i]:d,prop=key==='sign'?'img':key;
  pendingInvoiceUploads.get(owner)?.delete(prop);delete owner[prop];delete owner[prop+'Name'];delete owner[prop+'Size'];
  renderBill(true);
}
function removeInvoiceSigner(i){d.signs.splice(i,1);renderBill(true)}
async function uploadInvoiceFile(input,key,i){
  const f=input.files?.[0];if(!f)return;
  input.value='';
  const doc=d,slot=input.closest('.invoice-file-slot'),status=slot.querySelector('.invoice-file-status'),owner=key==='sign'?d.signs[i]:d,prop=key==='sign'?'img':key;
  const report=(msg,err=false)=>{status.hidden=false;status.textContent=msg;slot.classList.toggle('has-error',err);slot.setAttribute('aria-busy','false')};
  if(!['image/png','image/jpeg'].includes(f.type)||f.size>5*1024*1024){report('Файл не подходит. Выберите PNG или JPEG до 5 МБ.',true);return}
  if(!f.size){report('Файл пуст. Выберите другое изображение.',true);return}
  const token=Symbol();const pending=pendingInvoiceUploads.get(owner)||new Map();pending.set(prop,token);pendingInvoiceUploads.set(owner,pending);report('Проверяем изображение…');slot.setAttribute('aria-busy','true');
  try{
    const img=await createImageBitmap(f);
    const canvas=document.createElement('canvas');
    const scale=Math.min(1,896/Math.max(img.width,img.height));
    canvas.width=Math.max(1,Math.round(img.width*scale));canvas.height=Math.max(1,Math.round(img.height*scale));
    canvas.getContext('2d').drawImage(img,0,0,canvas.width,canvas.height);img.close();
    if(d!==doc||pending.get(prop)!==token||(key==='sign'&&!d.signs.includes(owner)))return;
    owner[prop]=canvas.toDataURL('image/webp',.86);owner[prop+'Name']=f.name;owner[prop+'Size']=f.size;pending.delete(prop);
    renderBill(true);
  }catch{
    if(pending.get(prop)===token){pending.delete(prop);report('Не удалось открыть изображение. Выберите другой файл.',true)}
  }
}
function invoiceSigner(v,i){
  return '<div class="invoice-sign-grid">'+['role','name'].map((k,j)=>'<label>'+(j?'ФИО подписанта':'Должность подписанта')+'<input value="'+esc(v[k])+'" oninput="d.signs['+i+'].'+k+'=this.value"></label>').join('')+fileSlot('sign',i,v)+
    (i>0?'<span class="invoice-signer-remove">'+fileIcon('Убрать подписанта','file-delete','removeInvoiceSigner('+i+')')+'</span>':'')+'</div>';
}
