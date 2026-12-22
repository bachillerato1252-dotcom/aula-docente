"use strict";
const allData=window.CATALOG;
const originalById=new Map(allData.map(d=>[d.id,d]));
const bundles=(window.MEDIA_BUNDLES||[]).map(b=>{
  const docs=b.docs.map(id=>originalById.get(id)).filter(Boolean),media=b.media.map(id=>originalById.get(id)).filter(Boolean),teacher=b.teacher.map(id=>originalById.get(id)).filter(Boolean),source=b.source.map(id=>originalById.get(id)).filter(Boolean);
  const primary=docs[0]||media[0];
  if(!primary||!media.length)return null;
  const members=[...docs,...media,...teacher,...source];
  const groupTitle=(media[0].type==='Видео'?'Видео':primary.type)+' — '+primary.topic;
  return {...primary,id:b.id,title:groupTitle,role:'student',format:media[0].format,local:docs.some(d=>d.local)||media.some(d=>d.local),pair:null,desc:'',bundle:{docs,media,teacher,source},types:[...new Set([primary.type,...docs.map(d=>d.type),...media.map(d=>d.type)])],topics:[...new Set([primary.topic,...docs.map(d=>d.topic),...media.map(d=>d.topic)])],searchExtra:members.map(d=>[d.title,d.topic,d.previousTitle,d.originalTitle,d.format].join(' ')).join(' ')};
}).filter(Boolean);
const groupedStudentIds=new Set(bundles.flatMap(b=>[...b.bundle.docs,...b.bundle.media].map(d=>d.id)));
const bundleByRelatedId=new Map();
for(const b of bundles)for(const d of [...b.bundle.teacher,...b.bundle.source])bundleByRelatedId.set(d.id,b.id);
const data=[...allData.filter(d=>!groupedStudentIds.has(d.id)),...bundles];
const typesOf=d=>d.types||[d.type],topicsOf=d=>d.topics||[d.topic];
const hasMedia=d=>Boolean(d.bundle||['MP3','MP4','MPEG'].includes(d.format));
const mediaExpected=d=>d.role==='student'&&['Видео','Аудирование','Интервью'].includes(d.type)&&!hasMedia(d);
const $=id=>document.getElementById(id);
const state={role:"student",grade:"all",week:"all",type:"all",group:"all",topic:"all",local:false,media:false,bundleId:null,relatedIds:null,query:"",sort:"prepared",pair:null,page:1};
const PAGE_SIZE=24;
const sections={student:["Материалы к урокам","Задания и дополнительные материалы для учеников."],key:["Ключи и методика","Файлы с ответами, критериями и рекомендациями отдельно от ученических заданий."],archive:["На подготовке","Только материалы, в которых остались нерешённые вопросы. Причина указана в карточке. Не раздавайте их ученикам до исправления."],source:["Исходники","Оригиналы уже обработанных материалов, дубликаты и восстановленные копии. Для уроков используйте готовые версии."]};
const hashes={student:"materials",key:"keys",archive:"review",source:"originals"};
const svgFile='<svg viewBox="0 0 20 20" aria-hidden="true"><path d="M5 2h7l4 4v12H5z M12 2v5h4 M7.5 11h6 M7.5 14h6"/></svg>';
const svgDownload='<svg viewBox="0 0 20 20" aria-hidden="true"><path d="M10 2v11m-4-4 4 4 4-4M3 14v4h14v-4"/></svg>';
const svgExternal='<svg viewBox="0 0 20 20" aria-hidden="true"><path d="M11 3h6v6M17 3l-9 9M9 4H3v13h13v-6"/></svg>';
function normalize(v){return String(v||"").toLocaleLowerCase("ru").replace(/ё/g,"е").normalize("NFD").replace(/[\u0300-\u036f]/g,"")}
function el(tag,cls,content){const e=document.createElement(tag);if(cls)e.className=cls;if(content!==undefined)e.textContent=content;return e}
function setOptions(id,items,label,field){const sorted=items.slice().sort((a,b)=>a.localeCompare(b,"ru",{numeric:true}));$(id).replaceChildren(new Option(label,"all"),...sorted.map(v=>new Option(v,v)));if(!items.includes(state[field]))state[field]="all";$(id).value=state[field]}
function refreshFilters(){
  const scope=data.filter(d=>d.role===state.role&&(state.grade==="all"||String(d.g)===state.grade));
  const weeks=[...new Set(scope.map(d=>String(d.w)))].sort((a,b)=>(Number(a)||99)-(Number(b)||99));
  $("week-filter").replaceChildren(new Option("Все недели","all"),...weeks.map(w=>new Option(w==="0"?"Без недели / доп. материалы":"Неделя "+w,w)));
  if(!weeks.includes(state.week))state.week="all";$("week-filter").value=state.week;
  const byWeek=scope.filter(d=>state.week==="all"||String(d.w)===state.week);
  setOptions("type-filter",[...new Set(byWeek.flatMap(typesOf))],"Все виды","type");
  const byType=byWeek.filter(d=>state.type==="all"||typesOf(d).includes(state.type));
  $("group-container").hidden=state.grade!=="8";
  if(state.grade!=="8")state.group="all";
  setOptions("group-filter",[...new Set(byType.filter(d=>d.group).map(d=>d.group))],"Все разделы","group");
  const byGroup=byType.filter(d=>state.group==="all"||d.group===state.group);
  setOptions("topic-filter",[...new Set(byGroup.flatMap(topicsOf))],"Все темы","topic");
}
function selectRole(role,keepPair=false){if(!sections[role])return;state.role=role;if(!keepPair){state.pair=null;state.bundleId=null;state.relatedIds=null;}$("media-filter").hidden=role!=="student";if(role!=="student"){state.media=false;$("media-only").checked=false;}document.querySelectorAll(".tab").forEach(b=>{const active=b.dataset.role===role;b.classList.toggle("active",active);b.setAttribute("aria-pressed",active)});$("section-heading").textContent=sections[role][0];$("section-description").textContent=sections[role][1];state.page=1;refreshFilters();render();if(location.hash!=="#"+hashes[role])history.replaceState(null,"","#"+hashes[role])}
function reset(){state.grade=state.week=state.type=state.group=state.topic="all";state.local=false;state.media=false;state.bundleId=null;state.relatedIds=null;state.query="";state.pair=null;state.sort="prepared";state.page=1;$("search").value="";$("type-filter").value="all";$("sort").value="prepared";$("local-only").checked=false;$("media-only").checked=false;$("week-filter").value="all";document.querySelectorAll("#grade-filter button").forEach(b=>{b.classList.toggle("selected",b.dataset.value==="all");b.setAttribute("aria-pressed",b.dataset.value==="all")});refreshFilters();render()}
function linkFor(d,label,kind=''){
  const a=el('a','file-button bundle-button'+(d.local?'':' external')+(kind?' '+kind:''));
  a.href=d.url;
  if(d.local){a.download=d.downloadName||d.url.split('/').pop();a.innerHTML=svgDownload;}
  else{a.target='_blank';a.rel='noopener noreferrer';a.innerHTML=svgExternal;}
  a.append(document.createTextNode(label));a.title=d.title;a.setAttribute('aria-label',label+' — '+d.title);return a;
}
const svgEye='<svg viewBox="0 0 20 20" aria-hidden="true"><path d="M2 10s3-5.5 8-5.5 8 5.5 8 5.5-3 5.5-8 5.5S2 10 2 10z"/><circle cx="10" cy="10" r="2.3"/></svg>';
const previewDialog=$('file-preview');
let previewOpener=null;
function previewSource(d){
  if(d.local){
    if(d.format==='DOCX')return {url:d.url.replace(/^files\//,'previews/').replace(/\.docx$/i,'.pdf'),kind:'Word · просмотр PDF-копии'};
    if(['PDF','PNG','GIF','MP3','MP4','MPEG'].includes(d.format))return {url:d.url,kind:d.format};
    return null;
  }
  try{
    const u=new URL(d.url),id=u.pathname.match(/\/d\/([A-Za-z0-9_-]+)/)?.[1];
    if(u.protocol==='https:'&&['drive.google.com','docs.google.com'].includes(u.hostname)&&id)return {url:'https://drive.google.com/file/d/'+id+'/preview',kind:d.format+' · Google Диск',drive:true};
  }catch(e){}
  return null;
}
function showPreview(d,opener){
  const source=previewSource(d);if(!source)return;
  previewOpener=opener;
  $('preview-title').textContent=d.title;
  $('preview-kind').textContent='Предпросмотр · '+source.kind+(d.role==='archive'?' · Исходник для проверки':d.role==='source'?' · Оригинал':d.role==='key'?' · Для преподавателя':'');
  const area=$('preview-content');area.replaceChildren();
  if(!source.drive&&['PNG','GIF'].includes(d.format)){
    const img=el('img','preview-image');img.alt=d.title;img.src=source.url;area.append(img);
  }else if(!source.drive&&['MP3','MP4','MPEG'].includes(d.format)){
    const player=el(d.format==='MP3'?'audio':'video','preview-player');player.controls=true;player.preload='metadata';player.src=source.url;area.append(player);
  }else{
    const frame=el('iframe','preview-frame');frame.title='Предпросмотр: '+d.title;frame.src=source.url;frame.allowFullscreen=true;frame.allow='fullscreen';frame.referrerPolicy='no-referrer';area.append(frame);
  }
  $('preview-note').textContent=source.drive?'Просмотр зависит от прав доступа на Google Диске. Если окно не загрузилось, откройте исходный файл.':d.format==='DOCX'?'PDF-копия для просмотра. Исходный Word сохранён отдельно; при преобразовании форматирование может немного отличаться.':'Оригинальный файл доступен для скачивания.';
  const actions=$('preview-actions');actions.replaceChildren(linkFor(d,d.local?'Скачать '+wordFormat(d):'Открыть в Google Диске'));
  if(d.local&&d.format==='DOCX'){
    const a=el('a','file-button external preview-open-pdf','Открыть PDF в новой вкладке');a.href=source.url;a.target='_blank';a.rel='noopener noreferrer';actions.append(a);
  }else if(d.local&&d.format==='PDF'){
    const a=el('a','file-button external preview-open-pdf','Открыть PDF в новой вкладке');a.href=d.url;a.target='_blank';a.rel='noopener noreferrer';actions.append(a);
  }
  if(!previewDialog.open)previewDialog.showModal();document.body.classList.add('preview-open');$('preview-close').focus();
}
function previewButton(d){
  if(!previewSource(d))return null;
  const b=el('button','preview-button');b.type='button';b.innerHTML=svgEye;b.append(document.createTextNode('Просмотр'));b.setAttribute('aria-label','Предпросмотр — '+d.title);b.addEventListener('click',()=>showPreview(d,b));return b;
}
function fileRow(d,label,kind=''){
  const row=el('div','bundle-file-row');row.append(linkFor(d,label,kind));const b=previewButton(d);if(b)row.append(b);return row;
}
$('preview-close').addEventListener('click',()=>previewDialog.close());
previewDialog.addEventListener('click',e=>{if(e.target===previewDialog){const r=previewDialog.getBoundingClientRect();if(e.clientX<r.left||e.clientX>r.right||e.clientY<r.top||e.clientY>r.bottom)previewDialog.close();}});
previewDialog.addEventListener('close',()=>{$('preview-content').replaceChildren();document.body.classList.remove('preview-open');previewOpener?.focus();previewOpener=null;});
function wordFormat(d){return ['DOC','DOCX'].includes(d.format)?'Word':d.format;}
function makeBundleCard(d){
  const card=el('article','material-card bundle-card'+(d.local?' ready':''));
  const b=d.bundle,top=el('div','card-top'),icon=el('div','fileicon media');
  icon.innerHTML=svgFile;icon.append(el('span','',b.media.some(x=>x.format!=='MP3')?'ВИДЕО':'АУДИО'));
  top.append(icon,el('span','source-tag bundle-tag','Комплект'));card.append(top);
  const meta=el('div','meta');[d.g+' класс',d.w?'Неделя '+d.w:(d.g===8?'Без недели':'Доп. материалы'),...(d.date?[d.date]:[]),...(d.group?[d.group]:[])].forEach(t=>meta.append(el('span','',t)));card.append(meta,el('h3','',d.title));
  const files=el('div','bundle-files');
  if(b.docs.length){
    const area=el('div','bundle-section');area.append(el('div','bundle-label','Задания'));
    b.docs.forEach((f,i)=>area.append(fileRow(f,(b.docs.length>1?'Задание '+(i+1)+' · ':'')+(f.local?'Скачать ':'Открыть ')+wordFormat(f))));files.append(area);
  }
  const area=el('div','bundle-section');area.append(el('div','bundle-label',b.media.every(f=>f.format==='MP3')?'Аудиозапись':'Видео'));
  b.media.forEach((f,i)=>{const label=f.format==='MP3'?'Аудио':'Видео';const detail=b.media.length>1?(f.topic!==d.topic&&!/Файл [12]$/.test(f.title)?' · '+f.topic:' '+(i+1)):'';area.append(fileRow(f,label+detail+' · '+f.format,'recording-button'));});files.append(area);
  if(b.teacher.length||b.source.length){
    const teachers=el('div','bundle-section teacher-section');teachers.append(el('div','bundle-label','Для преподавателя'));
    b.teacher.forEach((f,i)=>{let label=f.type==='Интервью'?'Сценарий / вопросы':/ТРАНСКРИПЦИ|Транскрипци/i.test(f.originalTitle||f.title)?'Транскрипция':/демонстрационная/i.test(f.topic)?'Демоверсия с ответами':f.pairLabel||'Ключи / методика';teachers.append(fileRow(f,label+' · '+wordFormat(f)+(b.teacher.length>1?' '+(i+1):''),'teacher-button'));});
    b.source.forEach((f,i)=>teachers.append(fileRow(f,'Исходник · '+wordFormat(f)+(b.source.length>1?' '+(i+1):'')+' (проверить)','source-button')));
    if(b.source.length)teachers.append(el('p','bundle-note','Исходный документ может содержать ответы.'));
    files.append(teachers);
  }
  card.append(files);return card;
}
function openBundle(id){reset();state.bundleId=id;selectRole('student',true);$('section-heading').scrollIntoView({block:'start',behavior:'smooth'});}
function makeCard(d){if(d.bundle)return makeBundleCard(d);const card=el("article","material-card"+(d.local?" ready":""));const top=el("div","card-top");const icon=el("div","fileicon"+(d.format==="PDF"?" pdf":["MP3","MP4","MPEG"].includes(d.format)?" media":""));icon.innerHTML=svgFile;icon.append(el("span","",d.format));top.append(icon,el("span","source-tag "+(d.local?"ready":d.role==="archive"?"archive":""),d.local?"Готовый файл":d.role==="archive"?"Нужна проверка":d.role==="source"?"Исходник":"Google Диск"));card.append(top);
const meta=el("div","meta");[d.g+" класс",d.w?"Неделя "+d.w:(d.g===8?"Без недели":"Доп. материалы"),...(d.date?[d.date]:[]),...(d.group?[d.group]:[])].forEach(t=>meta.append(el("span","",t)));card.append(meta,el("h3","",d.title));
if(d.desc)card.append(el("p","description",d.desc));
if(mediaExpected(d))card.append(el("p","bundle-note missing-recording","Связанная запись пока не найдена."));
if(d.role==='student'&&hasMedia(d)&&!d.bundle)card.append(el('p','bundle-note missing-recording','Связанный документ пока не найден.'));
const actions=el("div","card-actions");const a=el("a","file-button"+(!d.local?" external":""));a.href=d.url;if(d.local){a.download=d.downloadName||d.url.split("/").pop();a.innerHTML=svgDownload;a.append(document.createTextNode("Скачать "+d.format))}else{a.target="_blank";a.rel="noopener noreferrer";a.innerHTML=svgExternal;a.append(document.createTextNode(["MP3","MP4","MPEG"].includes(d.format)?"Открыть запись":"Открыть в Drive"))}actions.append(a);const preview=previewButton(d);if(preview)actions.append(preview);
if(d.role==='source'&&d.relatedIds?.length){
 for(const role of ['student','key']){
  const refs=d.relatedIds.filter(id=>originalById.get(id)?.role===role);
  if(!refs.length)continue;
  const displayed=refs.map(id=>bundles.find(b=>b.bundle.docs.some(f=>f.id===id)||b.bundle.media.some(f=>f.id===id))?.id||id);
  const btn=el('button','pair-link',role==='student'?'Готовое задание':'Ключи / методика');btn.type='button';
  btn.addEventListener('click',()=>{reset();state.relatedIds=new Set(role==='student'?displayed:refs);selectRole(role,true);$('section-heading').scrollIntoView({block:'start',behavior:'smooth'})});actions.append(btn);
 }
}else if(bundleByRelatedId.has(d.id)){const b=el('button','pair-link','К комплекту');b.type='button';b.addEventListener('click',()=>openBundle(bundleByRelatedId.get(d.id)));actions.append(b)}else if(d.pair){const b=el("button","pair-link",d.role==="student"?(d.pairLabel||(d.type==="Письмо"&&/эссе/i.test(d.title)?"Критерии":d.type==="Письмо"?"Образец ответа":"Ключи")):"Задание");b.type="button";b.addEventListener("click",()=>{reset();state.pair=d.pair;selectRole(d.role==="student"?"key":"student",true);$("section-heading").scrollIntoView({block:"start",behavior:"smooth"})});actions.append(b)}card.append(actions);return card}
function render(){const q=normalize(state.query).split(/\s+/).filter(Boolean);let items=data.filter(d=>d.role===state.role&&(state.grade==="all"||String(d.g)===state.grade)&&(state.week==="all"||String(d.w)===state.week)&&(state.type==="all"||typesOf(d).includes(state.type))&&(state.group==="all"||d.group===state.group)&&(state.topic==="all"||topicsOf(d).includes(state.topic))&&(!state.local||d.local)&&(!state.media||hasMedia(d))&&(!state.bundleId||d.id===state.bundleId)&&(!state.relatedIds||state.relatedIds.has(d.id))&&(!state.pair||d.pair===state.pair)&&(q.every(word=>normalize([d.title,d.topic,d.originalTitle,d.previousTitle,d.type,d.group,d.date,d.g+" класс",d.w?"неделя "+d.w:"дополнительные материалы",d.format,d.desc,d.searchExtra].join(" ")).includes(word))));items.sort((a,b)=>state.sort==="name"?a.title.localeCompare(b.title,"ru"):state.sort==="week"?(a.w||99)-(b.w||99)||a.g-b.g||a.title.localeCompare(b.title,"ru"):Number(b.local)-Number(a.local)||a.g-b.g||(a.w||99)-(b.w||99)||a.title.localeCompare(b.title,"ru"));const pages=Math.max(1,Math.ceil(items.length/PAGE_SIZE));state.page=Math.min(Math.max(1,state.page),pages);const start=(state.page-1)*PAGE_SIZE;
$("grid").replaceChildren(...items.slice(start,start+PAGE_SIZE).map(makeCard));$("pagination").hidden=pages===1;$("prev-page").disabled=state.page===1;$("next-page").disabled=state.page===pages;$("page-info").textContent="Страница "+state.page+" из "+pages;$("empty").hidden=items.length>0;$("clear-search").hidden=!state.query;$("result-count").textContent=state.bundleId?"Связанный комплект · "+items.length:state.relatedIds?"Связанные материалы · "+items.length:state.pair?"Связанный файл · "+items.length:"Найдено: "+items.length+" из "+data.filter(d=>d.role===state.role).length}
document.querySelectorAll(".tab").forEach(b=>b.addEventListener("click",()=>selectRole(b.dataset.role)));
document.querySelectorAll("#grade-filter button").forEach(b=>b.addEventListener("click",()=>{state.grade=b.dataset.value;state.week=state.type=state.group=state.topic="all";state.pair=null;state.bundleId=null;state.relatedIds=null;state.page=1;document.querySelectorAll("#grade-filter button").forEach(x=>{x.classList.toggle("selected",x===b);x.setAttribute("aria-pressed",x===b)});refreshFilters();render()}));
$("week-filter").addEventListener("change",e=>{state.week=e.target.value;state.pair=null;state.bundleId=null;state.relatedIds=null;state.page=1;refreshFilters();render()});
$("group-filter").addEventListener("change",e=>{state.group=e.target.value;state.pair=null;state.bundleId=null;state.relatedIds=null;state.page=1;refreshFilters();render()});
$("topic-filter").addEventListener("change",e=>{state.topic=e.target.value;state.pair=null;state.bundleId=null;state.relatedIds=null;state.page=1;render()});
$("prev-page").addEventListener("click",()=>{state.page--;render();$("section-heading").scrollIntoView({block:"start",behavior:"smooth"})});
$("next-page").addEventListener("click",()=>{state.page++;render();$("section-heading").scrollIntoView({block:"start",behavior:"smooth"})});
$("type-filter").addEventListener("change",e=>{state.type=e.target.value;state.pair=null;state.bundleId=null;state.relatedIds=null;state.page=1;refreshFilters();render()});
$("media-only").addEventListener("change",e=>{state.media=e.target.checked;state.pair=null;state.bundleId=null;state.relatedIds=null;state.page=1;render()});
$("local-only").addEventListener("change",e=>{state.local=e.target.checked;state.pair=null;state.bundleId=null;state.relatedIds=null;state.page=1;render()});
$("search").addEventListener("input",e=>{state.query=e.target.value.trim();state.pair=null;state.bundleId=null;state.relatedIds=null;state.page=1;render()});
$("clear-search").addEventListener("click",()=>{$("search").value="";state.query="";state.pair=null;state.bundleId=null;state.relatedIds=null;state.page=1;render();$("search").focus()});
$("sort").addEventListener("change",e=>{state.sort=e.target.value;state.page=1;render()});
$("reset").addEventListener("click",reset);document.querySelector(".empty-reset").addEventListener("click",reset);
document.querySelector(".brand").addEventListener("click",()=>{reset();selectRole("student")});
for(const role of Object.keys(sections)){$(role+"-tab-count").textContent=data.filter(d=>d.role===role).length}
$("total-count").textContent=allData.length+" позиций";$("material-count").textContent=allData.filter(d=>d.role==="student").length;$("key-count").textContent=allData.filter(d=>d.role==="key").length;
window.addEventListener("hashchange",()=>selectRole(Object.keys(hashes).find(k=>"#"+hashes[k]===location.hash)||"student"));
selectRole(Object.keys(hashes).find(k=>"#"+hashes[k]===location.hash)||"student");
