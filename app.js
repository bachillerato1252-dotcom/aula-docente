"use strict";
const allData=window.CATALOG||[];
const originalById=new Map(allData.map(d=>[d.id,d]));
const $=id=>document.getElementById(id);
const $all=(s,r=document)=>[...r.querySelectorAll(s)];
const el=(tag,cls,content)=>{const e=document.createElement(tag);if(cls)e.className=cls;if(content!==undefined)e.textContent=content;return e};
const uniq=arr=>[...new Set(arr.filter(Boolean))];
const uniqueFiles=arr=>[...new Map(arr.filter(Boolean).map(d=>[d.id,d])).values()];
const isMedia=d=>Boolean(d&&['MP3','MP4','MPEG','WEBM','WAV'].includes(d.format));
const gradeList=d=>d.grades||[d.g];
const gradeLabel=d=>gradeList(d).length>1?gradeList(d).join("–")+" классы":d.g+" класс";
const gradeMatches=(d,g)=>g==="all"||gradeList(d).some(n=>String(n)===g);
const isVideo=d=>Boolean(d&&['MP4','MPEG','WEBM'].includes(d.format));
const normalize=v=>String(v||"").toLocaleLowerCase("ru").replace(/ё/g,"е").normalize("NFD").replace(/[\u0300-\u036f]/g,"");
const icons={
  download:'<path d="M10 2v11m-4-4 4 4 4-4M3 14v4h14v-4"/>',
  external:'<path d="M11 3h6v6M17 3l-9 9M9 4H3v13h13v-6"/>',
  eye:'<path d="M2 10s3-5.5 8-5.5 8 5.5 8 5.5-3 5.5-8 5.5S2 10 2 10z"/><circle cx="10" cy="10" r="2.3"/>',
  bookmark:'<path d="M5 3h10v15l-5-3.5L5 18z"/>',
  share:'<path d="M8 6l3-3a4 4 0 0 1 5.7 5.7l-3 3m-1 2-3 3a4 4 0 0 1-5.7-5.7l3-3m-1 6 8-8"/>',
  zip:'<path d="M5 2h7l4 4v12H5zM10 3v2m1 1v2m-1 1v2m1 1v2m-2 1h3v2H9z"/>',
  files:'<path d="M5 2h8l3 3v12H5zM13 2v4h3M3 5v14h11"/>'
};
const svg=name=>'<svg viewBox="0 0 20 20" aria-hidden="true">'+icons[name]+'</svg>';
function iconButton(name,label,cls='file-icon-button'){let b=el('button',cls);b.type='button';b.innerHTML=svg(name);b.title=label;b.setAttribute('aria-label',label);return b}
function textButton(name,label,cls='kit-button'){const b=el('button',cls);b.type='button';if(name)b.innerHTML=svg(name);b.append(document.createTextNode(label));return b}
function storageRead(key,def){try{return JSON.parse(localStorage.getItem(key))??def}catch{return def}}
function storageWrite(key,value){try{localStorage.setItem(key,JSON.stringify(value));return true}catch{return false}}
const favorites=new Set(storageRead('aula-favorites-v1',[]));
const memories=storageRead('aula-views-v1',{});
let toastTimer;
function notify(msg){const t=$('toast');t.textContent=msg;t.hidden=false;clearTimeout(toastTimer);toastTimer=setTimeout(()=>{t.hidden=true},3800)}
const byPair=new Map();
for(const d of allData)if(d.pair){if(!byPair.has(d.pair))byPair.set(d.pair,[]);byPair.get(d.pair).push(d)}
function pairedKeys(d){return (d.pair?byPair.get(d.pair)||[]:[]).filter(f=>f.role==='key'&&f.g===d.g&&f.w===d.w)}
const bundledIds=new Set(),teacherToStudents=new Map();
const studentCards=[];
const fileToCard=new Map();
function makeStudentCard(primary,id,docs,media,teacher,sources=[]){
  docs=uniqueFiles(docs.filter(f=>f.role==='student'&&!isMedia(f)));
  media=uniqueFiles(media.filter(f=>f.role==='student'&&isMedia(f)));
  teacher=uniqueFiles([...teacher,...docs.flatMap(pairedKeys)].filter(f=>f.role==='key'));
  const members=uniqueFiles([...docs,...media,...teacher]);
  const types=uniq([primary.type,...docs.map(x=>x.type),...media.map(x=>x.type)]);
  const topics=uniq([primary.topic,...docs.map(x=>x.topic),...media.map(x=>x.topic)]);
  const type=media.some(isVideo)?'Видео':primary.type;
  const complete=docs.length&&media.length&&teacher.length;
  const expectsMedia=types.some(x=>['Видео','Аудирование','Интервью'].includes(x));
  const interview=media.length&&teacher.some(x=>x.type==='Интервью')&&types.includes('Интервью');
  let status='standalone',statusLabel='Отдельный материал',warning='';
  if(complete){status='complete';statusLabel='Задание + запись + материалы учителя'}
  else if(media.length&&docs.length){status='incomplete';statusLabel='Задание + запись';warning='Отдельные ключи или методика не привязаны.'}
  else if(interview&&!docs.length){status='paired';statusLabel='Запись + сценарий';}
  else if(media.length&&!docs.length){
    status=expectsMedia?'incomplete':'standalone';statusLabel=teacher.length?'Запись + методика':'Отдельная запись';
    if(expectsMedia)warning='Отдельный рабочий лист не привязан.';
  }else if(expectsMedia){status='incomplete';statusLabel='Нет связанной записи';warning='Запись пока не найдена в каталоге.'}
  else if(teacher.length){status='paired';statusLabel='Задание + материалы учителя';}
  if(sources.some(f=>f.role==='archive')){
    status='incomplete';statusLabel='Есть материал на подготовке';
    warning='Часть комплекта требует проверки; исходник не включён в готовые файлы.';
  }
  const added=members.map(f=>f.added||'').sort().at(-1)||'';
  const recent=Boolean(added)||members.some(f=>f.local&&f.url.startsWith('files/reviewed/'));
  const d={...primary,id,role:'student',type,types,topics,docs,media,teacher,sources,files:members,local:members.some(f=>f.local),status,statusLabel,warning,recent,added};
  studentCards.push(d);
  for(const f of [...docs,...media])fileToCard.set(f.id,d);
  for(const f of teacher){if(!teacherToStudents.has(f.id))teacherToStudents.set(f.id,[]);teacherToStudents.get(f.id).push(d)}
  return d;
}
for(const b of window.MEDIA_BUNDLES||[]){
  const docs=b.docs.map(id=>originalById.get(id)).filter(Boolean);
  const media=b.media.map(id=>originalById.get(id)).filter(Boolean);
  const teachers=b.teacher.map(id=>originalById.get(id)).filter(Boolean);
  const sources=b.source.map(id=>originalById.get(id)).filter(Boolean);
  const primary=docs.find(f=>f.role==='student')||media.find(f=>f.role==='student');
  if(!primary||(!media.some(isMedia)&&docs.length<2))continue;
  makeStudentCard(primary,b.id,docs,media,teachers,sources);
  [...docs,...media].filter(f=>f.role==='student').forEach(f=>bundledIds.add(f.id))
}
for(const f of allData.filter(d=>d.role==='student'&&!bundledIds.has(d.id)))
  makeStudentCard(f,f.id,isMedia(f)?[]:[f],isMedia(f)?[f]:[],pairedKeys(f));
const auxiliaryCards=allData.filter(f=>f.role!=='student').map(f=>({...f,files:[f],types:[f.type],topics:[f.topic],status:f.role==='archive'?'archive':f.role==='source'?'source':'standalone',statusLabel:f.role==='archive'?'Нужна проверка':f.role==='source'?'Исходник':'Для преподавателя',recent:Boolean(f.added)||(f.local&&f.url.startsWith('files/reviewed/'))}));
const cards=[...studentCards,...auxiliaryCards];
const cardById=new Map(cards.map(d=>[d.id,d]));
for(const id of [...favorites])if(!cardById.has(id)){if(fileToCard.has(id))favorites.add(fileToCard.get(id).id);favorites.delete(id)}
const themes=window.PORTAL_THEMES||[];
const vocab=window.PORTAL_WORDS||[];
const themeEs=new Map(themes.map(([name,es])=>[name,es]));
function categoriesFor(d){
  const txt=uniq(d.topics||[d.topic]).join(' ');
  let out=themes.slice(0,-1).filter(([_,__,r])=>r.test(txt)).map(([name])=>name);
  if(d.type==='Грамматика')out.unshift('Грамматика и языковая практика');
  if(d.type==='Литературное чтение')out.unshift('Литература');
  if(d.type==='Пресса и дискуссия')out.push('Общество и пресса');
  if(d.type==='Олимпиада'&&!out.length)out.push('Методика и другие темы');
  return uniq(out.length?out:['Методика и другие темы']);
}
const examOptions={
 'oral12':'Устная часть · задания 1–2','oral3':'Устная часть · интервью (3)','oral4':'Устная часть · сравнение фото (4)',
 'write37':'Письмо · задание 37','write38':'Эссе · задание 38','audio':'Аудирование · задания 1–9',
 'read':'Чтение · задания 10–18','grammar':'Грамматика и лексика','demo':'Демоверсия / спецификация','other':'ЕГЭ · прочие материалы'
};
function examTags(d){
  const raw=normalize([d.title,d.topic,d.originalTitle,d.previousTitle,...d.files.flatMap(x=>[x.title,x.originalTitle,x.previousTitle])].join(' '));
  const isExam=/егэ|eгe|демонстрационн|демоверси|кодификатор|фипи/.test(raw);
  if(d.g===8&&!isExam)return [];
  if(/демонстрационн|демоверси|кодификатор|спецификаци/.test(raw)&&isExam)return ['demo'];
  const tags=[];
  if(d.types.includes('Устная часть')&&(/задани[ея] 1.*задани[ея] 2|задани[ея] 1[–—, -]+2|чтение и вопрос/.test(raw)))tags.push('oral12');
  if(d.types.includes('Устная часть')&&/сравнени.*(фото|изображ)/.test(raw))tags.push('oral4');
  if(d.types.includes('Интервью')&&isExam)tags.push('oral3');
  if(d.types.includes('Письмо')&&isExam)tags.push(/эссе|задани[ея] 38/.test(raw)?'write38':'write37');
  if(d.types.includes('Аудирование')&&isExam)tags.push('audio');
  if(d.types.includes('Чтение')&&isExam)tags.push('read');
  if(d.types.some(x=>['Грамматика','Лексико-грамматический тест'].includes(x))&&isExam)tags.push('grammar');
  if(isExam&&!tags.length)tags.push('other');
  return uniq(tags);
}
for(const d of cards){
  d.groups=categoriesFor(d);
  d.exam=examTags(d);
  const raw=[d.title,d.topic,d.originalTitle,d.previousTitle,d.type,d.group,d.date,...d.types,...d.topics,...d.files.flatMap(f=>[f.title,f.topic,f.originalTitle,f.previousTitle,f.format,f.desc,f.keywords])].filter(Boolean).join(' ');
  const subject=[...d.topics,...d.types].join(' ');
  const alias=vocab.filter(([rx])=>rx.test(subject)).map(([_,s])=>s).join(' ');
  d.searchExact=normalize([d.topic,d.title,...d.topics].join(' '));d.searchAlias=normalize(alias);d.searchRaw=normalize(raw);
  d.searchIndex=normalize([raw,alias,...d.groups,...d.groups.map(g=>themeEs.get(g)),gradeList(d).map(g=>g+' класс '+g+' grado').join(' '),d.w?'неделя '+d.w+' semana '+d.w:'дополнительные материалы',...d.exam.map(k=>examOptions[k])].join(' '));
}
const recentCards=cards.filter(d=>d.recent&&(d.role==='student'||(d.role==='key'&&!teacherToStudents.has(d.id))));
const sections={
  student:["Материалы к урокам","Задания, записи и отдельные файлы с ключами."],
  key:["Ключи и методика","Файлы для преподавателя: ответы, транскрипции и рекомендации."],
  recent:["Недавно обновлены","Новые материалы с меткой NEW и ранее обновлённые комплекты."],
  favorites:["Избранное","Ваши сохранённые материалы в этом браузере."],
  archive:["На подготовке","Материалы, требующие уточнений. Не раздавайте ученикам до исправления."],
  source:["Исходники","Оригиналы и дубликаты. Для уроков используйте готовые версии."]
};
const hashes={student:'materials',key:'keys',recent:'new',favorites:'favorites',archive:'review',source:'originals'};
const collections={all:'Все материалы',exam:'ЕГЭ',olymp:'Подготовка к олимпиадам',grammar:'Грамматический практикум',audio:'Аудиотека',video:'Видеотека',literature:'Литературная гостиная',press:'Пресса и дискуссия'};
const defaults={grade:'all',week:'all',group:'all',type:'all',topic:'all',exam:'all',status:'all',collection:'all',local:false,media:false,query:'',sort:'prepared',page:1,item:null};
const state={...defaults,role:'student'};
const PAGE_SIZE=24;
const stopwords=new Set(['de','del','la','el','los','las','en','y','a','o','para','por','the','и','в','на','по','с','для','о','об']);
const queryWords=q=>normalize(q).split(/[\s,;:/()–—]+/g).filter(w=>w&&!stopwords.has(w));
function baseFor(role){
  if(role==='recent')return recentCards;
  if(role==='favorites')return cards.filter(d=>favorites.has(d.id));
  return cards.filter(d=>d.role===role)
}
function collectionMatch(d,c){
  if(c==='all')return true;
  if(c==='exam')return d.exam.length>0;
  if(c==='olymp')return d.types.includes('Олимпиада')||/олимпиад/.test(normalize(d.topic));
  if(c==='grammar')return d.types.some(x=>['Грамматика','Лексико-грамматический тест','Словарный диктант','Лексика'].includes(x))||d.groups.includes('Грамматика и языковая практика');
  if(c==='audio')return Boolean(d.media?.some(f=>!isVideo(f))||d.types.some(t=>['Аудирование','Интервью'].includes(t))||isMedia(d)&&!isVideo(d));
  if(c==='video')return Boolean(d.media?.some(isVideo)||d.types.includes('Видео')||isVideo(d));
  if(c==='literature')return d.types.includes('Литературное чтение')||d.groups.includes('Литература');
  if(c==='press')return d.types.some(t=>['Пресса и дискуссия','Дискуссия'].includes(t));
  return true;
}
const matchesMedia=d=>Boolean(d.media?.length||isMedia(d));
function matchesSearch(d,q){return queryWords(q).every(w=>d.searchIndex.includes(w))}
const optionLabel=id=>$(id).selectedOptions[0]?.textContent||'';
function setOptions(id,items,field,label,labels={}){
  const sorted=uniq(items).sort((a,b)=>(labels[a]||a).localeCompare(labels[b]||b,'ru',{numeric:true}));
  if(state[field]!=='all'&&!sorted.includes(state[field]))state[field]='all';
  $(id).replaceChildren(new Option(label,'all'),...sorted.map(v=>new Option(labels[v]||v,v)));$(id).value=state[field];
}
function refreshFilters(){
  // Cascading facets keep previous choices whenever they still exist.
  let scope=baseFor(state.role).filter(d=>collectionMatch(d,state.collection)&&gradeMatches(d,state.grade));
  setOptions('week-filter',scope.map(d=>String(d.w||0)),'week','Все недели',Object.fromEntries(uniq(scope.map(d=>String(d.w||0))).map(w=>[w,w==='0'?'Без недели / доп. материалы':'Неделя '+w])));
  scope=scope.filter(d=>state.week==='all'||String(d.w||0)===state.week);
  setOptions('group-filter',scope.flatMap(d=>d.groups),'group','Все разделы');
  scope=scope.filter(d=>state.group==='all'||d.groups.includes(state.group));
  setOptions('type-filter',scope.flatMap(d=>d.types),'type','Все виды');
  scope=scope.filter(d=>state.type==='all'||d.types.includes(state.type));
  setOptions('topic-filter',scope.flatMap(d=>d.topics),'topic','Все темы');
  if(state.collection==='exam'){
    $('exam-field').hidden=false;
    setOptions('exam-filter',scope.flatMap(d=>d.exam),'exam','Все задания ЕГЭ',examOptions);
  }else{$('exam-field').hidden=true;state.exam='all'}
  const materialView=['student','recent','favorites'].includes(state.role);
  $('status-field').hidden=!materialView;
  $('media-filter').hidden=!materialView;
  if(!materialView){state.media=false;state.status='all'}
  $('status-filter').value=state.status;
  $('local-only').checked=state.local;$('media-only').checked=state.media;
  $('search').value=state.query;$('sort').value=state.sort;
  $all('#grade-filter button').forEach(b=>{const active=b.dataset.value===state.grade;b.classList.toggle('selected',active);b.setAttribute('aria-pressed',active)});
  $all('#collections button').forEach(b=>b.setAttribute('aria-pressed',b.dataset.collection===state.collection));
}
function currentFilters(){return Object.fromEntries(Object.keys(defaults).map(k=>[k,state[k]]))}
function remember(){memories[state.role]=currentFilters();memories[state.role].item=null;storageWrite('aula-views-v1',memories)}
function locationFor(role,params={}){
  const q=new URLSearchParams();
  for(const [k,v] of Object.entries(params))if(v!==null&&v!==false&&v!==''&&v!=='all'&&v!==undefined&&!(k==='sort'&&v==='prepared')&&!(k==='page'&&Number(v)===1))q.set(k,v===true?'1':String(v));
  return '#'+hashes[role]+(q.size?'?'+q.toString():'');
}
function writeURL(){const target=locationFor(state.role,currentFilters());if(location.hash!==target)history.replaceState(null,'',target)}
function readURL(){
  const [h,query]=location.hash.slice(1).split('?',2);const role=Object.keys(hashes).find(k=>hashes[k]===h)||'student';
  const p=new URLSearchParams(query||'');let opts={...defaults};
  // Explicit shared links take precedence over local memory.
  if(!query)opts={...opts,...(memories[role]||{}),item:null};
  else for(const [key,value] of p)if(key in defaults){opts[key]=typeof defaults[key]==='boolean'?value==='1':key==='page'?Math.max(1,Number(value)||1):value}
  if(!['all','8','10','11'].includes(opts.grade))opts.grade='all';
  if(!collections[opts.collection])opts.collection='all';
  if(!['all','complete','paired','incomplete','standalone'].includes(opts.status))opts.status='all';
  if(!['prepared','recent','week','name'].includes(opts.sort))opts.sort='prepared';
  if(opts.item&&!cardById.has(opts.item))opts.item=null;
  return {role,...opts};
}
function activate(role,explicit=false){
  if(!sections[role])return;
  remember();
  const previous={grade:state.grade,week:state.week,group:state.group,query:state.query};
  Object.assign(state,defaults,explicit?{}:(memories[role]||previous),{role,item:null});
  if(role==='recent'&&!memories.recent)state.sort='recent';
  refreshView();
}
function reset(){Object.assign(state,defaults,{role:state.role,sort:state.role==='recent'?'recent':'prepared'});refreshView()}
function refreshView(){
  $all('.tab').forEach(b=>{const active=b.dataset.role===state.role;b.classList.toggle('active',active);b.setAttribute('aria-pressed',active)});
  $('section-heading').textContent=state.collection!=='all'&&state.role==='student'?collections[state.collection]:sections[state.role][0];
  $('section-description').textContent=sections[state.role][1];
  refreshFilters();render();
}
function filterChange(field,value,clear=[]){state[field]=value;state.page=1;state.item=null;clear.forEach(k=>state[k]='all');refreshView()}
function filteredCards(){
  const base=baseFor(state.role);
  if(state.item){const d=cardById.get(state.item);return d?[d]:[]}
  return base.filter(d=>collectionMatch(d,state.collection)&&gradeMatches(d,state.grade)&&(state.week==='all'||String(d.w||0)===state.week)&&(state.type==='all'||d.types.includes(state.type))&&(state.group==='all'||d.groups.includes(state.group))&&(state.topic==='all'||d.topics.includes(state.topic))&&(state.exam==='all'||d.exam.includes(state.exam))&&(state.status==='all'||d.status===state.status)&&(!state.local||d.local)&&(!state.media||matchesMedia(d))&&matchesSearch(d,state.query));
}
function dateRank(d){if(d.added)return Number(d.added.replaceAll('-',''));if(d.recent)return 20261222;let m=String(d.date||'').match(/^(\d\d)\.(\d\d)\.(\d{4})$/);if(!m)m=String(d.originalTitle||'').match(/^(\d\d)(\d\d)(20\d\d)/);return m?Number(m[3]+m[2]+m[1]):0}
function sortItems(items){
  const terms=queryWords(state.query);const relevance=d=>terms.reduce((score,t)=>score+(d.searchExact.includes(t)?8:d.searchAlias.includes(t)?5:d.searchRaw.includes(t)?3:1),0);
  const name=(a,b)=>String(a.topic||a.title).localeCompare(String(b.topic||b.title),'ru')||a.g-b.g||(a.w||99)-(b.w||99);
  const week=(a,b)=>(a.w||99)-(b.w||99)||a.g-b.g||name(a,b);
  const prepared={complete:4,paired:3,standalone:2,incomplete:1,source:0,archive:0};
  return items.sort((a,b)=>state.sort==='name'?name(a,b):state.sort==='week'?week(a,b):state.sort==='recent'?dateRank(b)-dateRank(a)||b.w-a.w||name(a,b):(terms.length?relevance(b)-relevance(a):0)||Number(Boolean(b.added))-Number(Boolean(a.added))||(prepared[b.status]||0)-(prepared[a.status]||0)||Number(b.local)-Number(a.local)||a.g-b.g||week(a,b))
}
function updateCounts(){
  for(const role of Object.keys(sections))$(role+'-tab-count').textContent=baseFor(role).length;
  $('material-count').textContent=allData.filter(d=>d.role==='student').length;
  $('key-count').textContent=allData.filter(d=>d.role==='key').length;
  $('total-count').textContent=allData.length;
}
function filterChips(){
  const out=$('active-filters');out.replaceChildren();
  const items=[];
  if(state.item)items.push(['item','Один материал',null]);
  if(state.grade!=='all')items.push(['grade',state.grade+' класс','all']);
  if(state.week!=='all')items.push(['week',optionLabel('week-filter'),'all']);
  if(state.group!=='all')items.push(['group',state.group,'all']);
  if(state.type!=='all')items.push(['type',state.type,'all']);
  if(state.topic!=='all')items.push(['topic',state.topic,'all']);
  if(state.exam!=='all')items.push(['exam',examOptions[state.exam],'all']);
  if(state.status!=='all')items.push(['status',optionLabel('status-filter'),'all']);
  if(state.local)items.push(['local','Есть скачивание',false]);
  if(state.media)items.push(['media','Есть запись',false]);
  if(state.query)items.push(['query','«'+state.query+'»','']);
  for(const [field,label,value] of items){
    const b=el('button','filter-chip',label);b.type='button';b.append(el('span','','×'));b.setAttribute('aria-label','Убрать фильтр: '+label);b.addEventListener('click',()=>filterChange(field,value));out.append(b)
  }
}
function render(){
  const items=sortItems(filteredCards()),pages=Math.max(1,Math.ceil(items.length/PAGE_SIZE));
  state.page=Math.max(1,Math.min(pages,state.page||1));
  $('grid').replaceChildren(...items.slice((state.page-1)*PAGE_SIZE,state.page*PAGE_SIZE).map(makeCard));
  $('pagination').hidden=pages===1;$('prev-page').disabled=state.page===1;$('next-page').disabled=state.page===pages;
  $('page-select').replaceChildren(...Array.from({length:pages},(_,i)=>new Option('Страница '+(i+1),String(i+1))));$('page-select').value=String(state.page);$('page-info').textContent='из '+pages;
  $('empty').hidden=items.length>0;$('clear-search').hidden=!state.query;
  $('empty-title').textContent=state.role==='favorites'&&!favorites.size?'Пока нет избранных материалов':'Материалы не найдены';
  $('empty-note').textContent=state.role==='favorites'&&!favorites.size?'Нажмите на значок закладки в любой карточке.':'Попробуйте изменить запрос или сбросить фильтры.';
  $('result-count').textContent=state.item?'Выбранный материал':'Найдено: '+items.length+' из '+baseFor(state.role).length+' карточек';
  filterChips();updateCounts();remember();writeURL()
}
function favoriteButton(d){
  const b=iconButton('bookmark',favorites.has(d.id)?'Убрать из избранного: '+d.title:'В избранное: '+d.title,'bookmark');
  b.setAttribute('aria-pressed',favorites.has(d.id));
  b.addEventListener('click',()=>{
    const added=!favorites.has(d.id);
    added?favorites.add(d.id):favorites.delete(d.id);
    const persisted=storageWrite('aula-favorites-v1',[...favorites]);
    b.setAttribute('aria-pressed',added);b.setAttribute('aria-label',(added?'Убрать из избранного: ':'В избранное: ')+d.title);b.title=added?'Убрать из избранного':'В избранное';
    updateCounts();notify(persisted?(added?'Добавлено в избранное':'Удалено из избранного'):'Изменено на время сеанса: браузер не сохранил данные.');
    if(state.role==='favorites')render()
  });return b
}
function formatLabel(d){return ['DOC','DOCX'].includes(d.format)?'Word · '+d.format:d.format}
function fileLabel(f,kind,index=0,total=1){
  if(f.fileLabel)return f.fileLabel;
  if(kind==='media')return (isVideo(f)?'Видеозапись':'Аудиозапись')+(total>1?' '+(index+1):'');
  if(kind==='teacher'){
    let raw=normalize([f.title,f.originalTitle,f.pairLabel].join(' '));
    let label=f.type==='Интервью'?'Сценарий / вопросы':/транскрипц/.test(raw)?'Транскрипция':/критери/.test(raw)?'Критерии оценивания':/образец ответа|пример ответа/.test(raw)?'Образец ответа':/методик|разработка|план урок/.test(raw)?'Методика / ключи':'Ключи';
    return label+(total>1?' '+(index+1):'')
  }
  if(kind==='source')return f.role==='archive'?'Исходник для проверки':'Оригинальный файл';
  return 'Задание'+(total>1?' '+(index+1):'')
}
function downloadLink(f,textLabel,asIcon=false){
  const label=textLabel+' — '+f.title;
  const a=el('a',asIcon?'file-icon-button '+(f.local?'primary':'external'):'file-button '+(f.local?'':'external'));
  a.href=f.url;a.title=label;a.setAttribute('aria-label',label);
  a.innerHTML=svg(f.local?'download':'external');
  if(f.local)a.download=f.downloadName||f.url.split('/').pop();
  else{a.target='_blank';a.rel='noopener noreferrer'}
  if(!asIcon)a.append(document.createTextNode(textLabel));
  return a
}
const previewDialog=$('file-preview'), kitDialog=$('kit-dialog');
let previewOpener=null,kitOpener=null;
function previewSource(d){
  if(d.local){
    if(d.format==='DOCX')return {url:d.url.replace(/^files\//,'previews/').replace(/\.docx$/i,'.pdf'),kind:'Word · PDF-копия'};
    if(['PDF','PNG','GIF','MP3','MP4','MPEG','WEBM','WAV'].includes(d.format))return {url:d.url,kind:d.format};
    return null
  }
  try{
    const u=new URL(d.url),id=u.pathname.match(/\/d\/([A-Za-z0-9_-]+)/)?.[1];
    if(u.protocol==='https:'&&['drive.google.com','docs.google.com'].includes(u.hostname)&&id)return {url:'https://drive.google.com/file/d/'+id+'/preview',kind:d.format+' · Google Диск',drive:true}
  }catch{}
  return null
}
function showPreview(d,opener){
  const source=previewSource(d);if(!source)return;
  previewOpener=opener;
  $('preview-title').textContent=d.title;
  $('preview-kind').textContent='Предпросмотр · '+source.kind+(d.role==='archive'?' · Требует проверки':d.role==='source'?' · Исходник':d.role==='key'?' · Для преподавателя':'');
  const area=$('preview-content');area.replaceChildren();
  if(!source.drive&&['PNG','GIF'].includes(d.format)){const img=el('img','preview-image');img.alt=d.title;img.src=source.url;area.append(img)}
  else if(!source.drive&&isMedia(d)){const p=el(isVideo(d)?'video':'audio','preview-player');p.controls=true;p.preload='metadata';p.src=source.url;area.append(p)}
  else{const frame=el('iframe','preview-frame');frame.title='Предпросмотр: '+d.title;frame.src=source.url;frame.allowFullscreen=true;frame.allow='fullscreen';frame.referrerPolicy='no-referrer';area.append(frame)}
  $('preview-note').textContent=source.drive?'Если Google Диск не показывает файл, откройте его по ссылке. Доступ определяется правами оригинала.':d.format==='DOCX'?'PDF-копия для просмотра. Исходный Word сохранён отдельно; оформление может немного отличаться.':'Оригинальный файл можно скачать.';
  const actions=$('preview-actions');actions.replaceChildren(downloadLink(d,d.local?'Скачать '+formatLabel(d):'Открыть в Google Диске'));
  if(!source.drive&&['DOCX','PDF'].includes(d.format)){const a=el('a','file-button external','Открыть PDF');a.href=source.url;a.target='_blank';a.rel='noopener noreferrer';actions.append(a)}
  if(!previewDialog.open)previewDialog.showModal();document.body.classList.add('preview-open');$('preview-close').focus()
}
function fileRow(f,kind,index,total){
  const row=el('div','file-row '+(kind==='media'?'media-row':kind==='teacher'?'teacher-row':''));
  const label=el('div','file-role',fileLabel(f,kind,index,total));label.title=f.title;label.append(el('span','format-tag',formatLabel(f)+(f.local?' · скачать':' · Google Диск')));
  row.append(label);
  if(previewSource(f)){const b=iconButton('eye','Предпросмотр — '+f.title);b.addEventListener('click',()=>showPreview(f,b));row.append(b)}
  row.append(downloadLink(f,f.local?'Скачать '+formatLabel(f):'Открыть в Google Диске',true));return row
}
function fileSection(files,kind,title){
  const section=el('div','bundle-section');section.append(el('div','bundle-label',title));
  files.forEach((f,i)=>section.append(fileRow(f,kind,i,files.length)));return section
}
function bundleContent(d,container){
  if(d.role==='student'){
    if(d.docs.length)container.append(fileSection(d.docs,'student','Для ученика'));
    if(d.media.length)container.append(fileSection(d.media,'media','Запись'));
    if(d.teacher.length)container.append(fileSection(d.teacher,'teacher','Для преподавателя'));
  }else container.append(fileSection([d],d.role==='key'?'teacher':'source',d.role==='key'?'Для преподавателя':'Файл'))
}
function detailText(d){
  const topic=String(d.topic||'');let raw=String(d.title||'');
  // The topic is the headline; retain meaningful variant/set/exam identifiers.
  const start=d.type+' — '+topic;
  if(raw.startsWith(start))raw=raw.slice(start.length).replace(/^\s*[—–-]\s*/,'');
  else if(raw.includes(topic))raw=raw.split(topic).slice(1).join(topic).replace(/^\s*[—–-]\s*/,'');
  raw=raw.replace(/(?:\s*[—–-]\s*)?(?:Задания|Ключи|Исходник|Аудиозапись|Видеозапись)$/i,'').trim();
  if(['Задания','Ключи','Исходник','Аудиозапись','Видеозапись'].includes(raw))raw='';
  return raw
}
function relatedCards(d){
  if(d.role==='student')return [];
  if(d.role==='key')return uniqueFiles(teacherToStudents.get(d.id)||[]);
  const a=(d.relatedIds||[]).map(id=>fileToCard.get(id)||cardById.get(id)).filter(Boolean);
  if(d.role==='archive'||d.role==='source')for(const s of studentCards.filter(x=>x.sources.some(f=>f.id===d.id)))a.push(s);
  return uniqueFiles(a)
}
function shareButton(d){
  const button=iconButton('share','Скопировать ссылку на материал','share-button');
  button.addEventListener('click',async()=>{
    const href=location.origin+location.pathname+locationFor(d.role,{item:d.id});
    try{await navigator.clipboard.writeText(href);notify('Ссылка скопирована')}
    catch{const input=el('input');input.value=href;document.body.append(input);input.select();let ok=false;try{ok=document.execCommand('copy')}catch{}input.remove();notify(ok?'Ссылка скопирована':'Не удалось скопировать ссылку.')}
  });return button
}
function makeCard(d){
  const card=el('article','material-card'+(d.local?' ready':'')+(d.media?.length?' bundle-card':''));card.dataset.id=d.id;
  const top=el('div','card-top'),meta=el('div','meta');
  [gradeLabel(d),d.w?'Неделя '+d.w:'Доп. материалы',d.type].forEach(t=>meta.append(el('span','',t)));
  top.append(meta,favoriteButton(d));card.append(top,el('h3','',d.topic||d.title));
  const detail=detailText(d);if(detail)card.append(el('p','subtitle',detail));
  const statuses=el('div','status-line');
  statuses.append(el('span','status-pill '+d.status,d.statusLabel));
  if(d.added)statuses.append(el('span','status-pill new','NEW · '+d.added.slice(8,10)+'.'+d.added.slice(5,7)));
  else if(d.recent)statuses.append(el('span','status-pill recent','Обновлено 22.12'));
  card.append(statuses);
  if(d.role==='archive')card.append(el('p','archive-warning',d.desc||'Нужна проверка.'));
  else if(d.role==='source'&&d.desc)card.append(el('p','description',d.desc));
  else if(d.role==='student'&&d.warning)card.append(el('p','bundle-note',d.warning));
  const files=el('div','bundle-files');bundleContent(d,files);card.append(files);
  const foot=el('div','card-foot');
  if(d.role==='student'){
    if(d.files.length>1){const button=textButton('files','Комплект');button.addEventListener('click',()=>showKit([d],button));foot.append(button)}
    if(d.files.length>1&&d.files.some(f=>f.local))foot.append(zipButton(d));
    if(d.sources.some(f=>f.role==='archive')){const a=textButton(null,'На подготовке');a.addEventListener('click',()=>showKit(d.sources.filter(f=>f.role==='archive').map(f=>cardById.get(f.id)).filter(Boolean),a));foot.append(a)}
  }else{
    const related=relatedCards(d);
    if(related.length){const button=textButton('files',d.role==='key'?'К заданию':'Готовые версии');button.addEventListener('click',()=>showKit(related,button));foot.append(button)}
  }
  foot.append(shareButton(d));card.append(foot);return card
}
function showKit(items,opener){
  if(!items.length)return;kitOpener=opener;
  $('kit-title').textContent=items.length===1?items[0].topic||items[0].title:'Связанные материалы';
  $('kit-kind').textContent=items.length===1?gradeLabel(items[0])+' · '+items[0].type:'Связанные файлы';
  const area=$('kit-content');area.replaceChildren();
  for(const d of items){if(items.length>1)area.append(el('h3','',d.topic||d.title));if(d.role==='archive')area.append(el('p','archive-warning',d.desc));
    const files=el('div','bundle-files');bundleContent(d,files);area.append(files);
    if(d.warning)area.append(el('p','bundle-note',d.warning));
    if(d.role==='student'&&d.files.length>1&&d.files.some(f=>f.local)){const foot=el('div','card-foot');foot.append(zipButton(d));area.append(foot)}
  }
  if(!kitDialog.open)kitDialog.showModal();document.body.classList.add('preview-open');$('kit-close').focus()
}
$('preview-close').addEventListener('click',()=>previewDialog.close());
$('kit-close').addEventListener('click',()=>kitDialog.close());
for(const dialog of [previewDialog,kitDialog])dialog.addEventListener('click',e=>{if(e.target===dialog){const r=dialog.getBoundingClientRect();if(e.clientX<r.left||e.clientX>r.right||e.clientY<r.top||e.clientY>r.bottom)dialog.close()}});
previewDialog.addEventListener('close',()=>{$('preview-content').replaceChildren();if(!kitDialog.open)document.body.classList.remove('preview-open');previewOpener?.focus();previewOpener=null});
kitDialog.addEventListener('close',()=>{$('kit-content').replaceChildren();if(!previewDialog.open)document.body.classList.remove('preview-open');kitOpener?.focus();kitOpener=null});

// Generate a ZIP without external libraries. Only directly hosted files are fetched;
// original Drive URLs are included as links, so permissions never change.
const crcTable=Uint32Array.from({length:256},(_,i)=>{let n=i;for(let j=0;j<8;j++)n=n&1?0xedb88320^(n>>>1):n>>>1;return n>>>0});
function crc32(buf){let c=0xffffffff;for(const x of buf)c=crcTable[(c^x)&255]^(c>>>8);return(c^0xffffffff)>>>0}
const enc=new TextEncoder();
function zipBlob(entries){
  let offset=0,local=[],central=[],centralSize=0;
  for(const {name,bytes} of entries){
    const n=enc.encode(name),crc=crc32(bytes),l=new Uint8Array(30),c=new Uint8Array(46),lv=new DataView(l.buffer),cv=new DataView(c.buffer);
    lv.setUint32(0,0x04034b50,true);lv.setUint16(4,20,true);lv.setUint16(6,0x0800,true);lv.setUint16(12,33,true);lv.setUint32(14,crc,true);lv.setUint32(18,bytes.length,true);lv.setUint32(22,bytes.length,true);lv.setUint16(26,n.length,true);
    cv.setUint32(0,0x02014b50,true);cv.setUint16(4,20,true);cv.setUint16(6,20,true);cv.setUint16(8,0x0800,true);cv.setUint16(14,33,true);cv.setUint32(16,crc,true);cv.setUint32(20,bytes.length,true);cv.setUint32(24,bytes.length,true);cv.setUint16(28,n.length,true);cv.setUint32(42,offset,true);
    local.push(l,n,bytes);central.push(c,n);offset+=l.length+n.length+bytes.length;centralSize+=c.length+n.length
  }
  const end=new Uint8Array(22),v=new DataView(end.buffer);v.setUint32(0,0x06054b50,true);v.setUint16(8,entries.length,true);v.setUint16(10,entries.length,true);v.setUint32(12,centralSize,true);v.setUint32(16,offset,true);return new Blob([...local,...central,end],{type:'application/zip'})
}
const safeName=v=>String(v||'Файл').replace(/[<>:"/\\|?*\x00-\x1f]/g,'-').replace(/\s+/g,' ').slice(0,145).trim();
function zipButton(d){
  const local=d.files.filter(f=>f.local);
  const outside=d.files.filter(f=>!f.local);
  const b=textButton('zip','ZIP · '+local.length+(outside.length?' + ссылки':''),'zip-button');
  b.title='Скачать локальные задания и отдельные ключи ZIP'+(outside.length?'; ссылки на Google Диск внутри':'');b.setAttribute('aria-label',b.title+' — '+d.topic);
  b.addEventListener('click',async()=>{
    b.disabled=true;b.textContent='Готовлю ZIP…';const entries=[],failed=[],names=new Set();
    function unique(n){let out=n,i=2;while(names.has(out)){const dot=n.lastIndexOf('.');out=dot>0?n.slice(0,dot)+' ('+i+++')'+n.slice(dot):n+' ('+i+++')'}names.add(out);return out}
    try{
      for(const f of local){
        let response,bytes;
        try{response=await fetch(f.url);if(!response.ok)throw Error(response.status);bytes=new Uint8Array(await response.arrayBuffer())}
        catch{failed.push(f);continue}
        const ext='.'+String(f.format||'').toLowerCase();
        const base=(f.downloadName||f.url.split('/').pop()).replace(/\.[^.]+$/,'');
        entries.push({name:unique((f.role==='key'?'Ключи/':'Задания/')+safeName(base)+ext),bytes})
      }
      const links=[...outside,...failed];
      if(links.length){
        entries.push({name:'Ссылки на остальные файлы.txt',bytes:enc.encode('Aula docente — '+d.topic+'\n\n'+links.map(f=>(f.role==='key'?'Для преподавателя: ':'')+f.title+'\n'+new URL(f.url,location.href).href).join('\n\n')+'\n\nПрава на Google Диске остаются прежними.\n')})
      }
      if(!entries.length||!entries.some(e=>e.name!=='Ссылки на остальные файлы.txt'))throw Error('Нет доступных файлов');
      const blob=zipBlob(entries),url=URL.createObjectURL(blob),a=el('a');a.href=url;a.download=safeName(gradeLabel(d)+' — '+d.topic)+' — комплект.zip';document.body.append(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(url),2000);
      notify(failed.length?'ZIP создан; часть файлов добавлена ссылками.':'Комплект скачивается.')
    }catch{notify('Не удалось создать ZIP. Скачайте файлы по отдельности.')}
    finally{b.innerHTML=svg('zip');b.append(document.createTextNode('ZIP · '+local.length+(outside.length?' + ссылки':'')));b.disabled=false}
  });return b
}
$all('.tab').forEach(b=>b.addEventListener('click',()=>activate(b.dataset.role)));
$all('#collections button').forEach(b=>b.addEventListener('click',()=>filterChange('collection',b.dataset.collection,['type','group','topic','exam'])));
$all('#grade-filter button').forEach(b=>b.addEventListener('click',()=>filterChange('grade',b.dataset.value,['week','group','type','topic','exam'])));
for(const [id,field,clear] of [['week-filter','week',['type','topic']],['group-filter','group',['type','topic']],['type-filter','type',['topic']],['topic-filter','topic',[]],['exam-filter','exam',[]],['status-filter','status',[]],['sort','sort',[]]])$(id).addEventListener('change',e=>filterChange(field,e.target.value,clear));
for(const [id,field] of [['media-only','media'],['local-only','local']])$(id).addEventListener('change',e=>filterChange(field,e.target.checked));
$('search').addEventListener('input',e=>{state.query=e.target.value.trim();state.item=null;state.page=1;render()});
$('clear-search').addEventListener('click',()=>{state.query='';state.item=null;state.page=1;$('search').value='';render();$('search').focus()});
$('reset').addEventListener('click',reset);document.querySelector('.empty-reset').addEventListener('click',reset);
$('filter-toggle').addEventListener('click',e=>{const expanded=document.querySelector('.filters').classList.toggle('expanded');e.currentTarget.setAttribute('aria-expanded',expanded)});
const scrollResults=()=>$('section-heading').scrollIntoView({block:'start',behavior:matchMedia('(prefers-reduced-motion: reduce)').matches?'auto':'smooth'});
$('prev-page').addEventListener('click',()=>{state.page--;render();scrollResults()});
$('next-page').addEventListener('click',()=>{state.page++;render();scrollResults()});
$('page-select').addEventListener('change',e=>{state.page=Number(e.target.value);render();scrollResults()});
document.querySelector('.brand').addEventListener('click',e=>{e.preventDefault();activate('student',true);window.scrollTo({top:0,behavior:'smooth'})});
document.querySelector('.header-favorites').addEventListener('click',e=>{e.preventDefault();activate('favorites')});
window.addEventListener('hashchange',()=>{Object.assign(state,readURL());refreshView()});
Object.assign(state,readURL());refreshView();
