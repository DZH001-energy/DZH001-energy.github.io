(() => {
 'use strict';
 const data=window.CEAISE_DATA;if(!data)return;
 const el=(tag,cls,text)=>{const n=document.createElement(tag);if(cls)n.className=cls;if(text!==undefined)n.textContent=text;return n;};
 const link=(href,text,cls)=>{const a=el('a',cls,text);a.href=href;return a;};
 // Light WebP copies of the posters: large images still downloading would delay the video on a phone.
  const thumbOf=src=>src.replace(/posters\/([^/]+)\.jpg/,'posters/thumb/$1.webp');
  const img=(src,alt,cls)=>{const i=el('img',cls);i.src=src;i.alt=alt;i.loading='lazy';return i;};
 data.research.forEach(item=>{const a=link(item.href,'','research-card');const line=el('div','research-card-top');line.append(el('span','',item.number),el('span','research-symbol',item.symbol));a.append(line,el('h3','',item.title),el('p','',item.text),el('span','research-arrow','↗'));a.setAttribute('aria-label',item.label);document.querySelector('#research-grid').append(a);});
 const order=['assembled','cutaway','exploded','top','posture','telescopic','routing'];
 const names={assembled:'Product',cutaway:'Internal layout',exploded:'Exploded view',top:'Top view',posture:'Diver position',telescopic:'Telescopic support',routing:'System routing'};
 const views=[...order.map(id=>data.images.find(x=>x.id===id)).filter(Boolean),...data.images.filter(item=>!order.includes(item.id))],apps=data.applications||[];
 let selected=1,activeImages=views,currentImage=1,lastTrigger=null;
 const imageDialog=document.querySelector('#image-dialog'),videoDialog=document.querySelector('#video-dialog'),player=document.querySelector('#research-player'),mainImage=document.querySelector('#device-view-image'),mainOpen=document.querySelector('#device-image-open');
 function selectView(index,focus=false){selected=(index+views.length)%views.length;const item=views[selected];mainImage.src=item.src;mainImage.alt=item.alt;mainImage.dataset.view=item.id;document.querySelector('#device-view-title').textContent=item.title;document.querySelector('#device-view-caption').textContent=item.caption;mainOpen.setAttribute('aria-label','Enlarge '+item.title);document.querySelector('#device-view-panel').setAttribute('aria-labelledby','view-tab-'+item.id);document.querySelectorAll('.device-view-tab').forEach((b,i)=>{b.setAttribute('aria-selected',String(i===selected));b.tabIndex=i===selected?0:-1;});if(focus)document.querySelectorAll('.device-view-tab')[selected].focus();}
 views.forEach((item,index)=>{const b=el('button','device-view-tab');b.type='button';b.id='view-tab-'+item.id;b.setAttribute('role','tab');b.setAttribute('aria-controls','device-view-panel');b.setAttribute('aria-label',names[item.id]||item.title);b.append(img(item.src,''),el('span','',names[item.id]||item.title));b.addEventListener('click',()=>selectView(index));b.addEventListener('keydown',e=>{if(!['ArrowLeft','ArrowRight','Home','End'].includes(e.key))return;e.preventDefault();selectView(e.key==='Home'?0:e.key==='End'?views.length-1:selected+(e.key==='ArrowRight'?1:-1),true);});document.querySelector('#device-view-tabs').append(b);});
 selectView(1);
 function showImage(index,trigger,collection){if(collection)activeImages=collection;currentImage=(index+activeImages.length)%activeImages.length;const item=activeImages[currentImage];if(trigger)lastTrigger=trigger;if(activeImages===views)selectView(currentImage);document.querySelector('#image-dialog-title').textContent=item.title;const image=document.querySelector('#dialog-image');image.src=item.src;image.alt=item.alt;document.querySelector('#dialog-image-caption').textContent=item.caption;const download=document.querySelector('#download-image');download.href=item.src;download.download=item.src.split('/').pop();if(!imageDialog.open){openDialog(imageDialog);document.body.classList.add('modal-open');}}
 mainOpen.addEventListener('click',()=>showImage(selected,mainOpen,views));
 document.querySelector('.image-prev').addEventListener('click',()=>showImage(currentImage-1));document.querySelector('.image-next').addEventListener('click',()=>showImage(currentImage+1));imageDialog.addEventListener('keydown',e=>{if(e.key==='ArrowLeft')showImage(currentImage-1);if(e.key==='ArrowRight')showImage(currentImage+1);});
 apps.forEach((item,index)=>{const card=el('article','application-card');const b=el('button','application-image');b.type='button';b.setAttribute('aria-label','Enlarge '+item.title);b.append(img(item.src,item.alt),el('span','expand-icon','↗'));b.addEventListener('click',()=>showImage(index,b,apps));const body=el('div','application-copy');body.append(el('span','application-index',String(index+1).padStart(2,'0')),el('h4','',item.title),el('p','',item.summary),el('p','application-task',item.task));card.append(b,body);document.querySelector('#applications-grid').append(card);});
 // Older browsers (e.g. iOS before 15.4) have no showModal(); fall back to a plain open dialog.
 const openDialog=d=>{if(typeof d.showModal==='function')d.showModal();else{d.setAttribute('open','');d.classList.add('dialog-fallback');}};
 const closeDialog=d=>{if(typeof d.close==='function')d.close();else{d.removeAttribute('open');d.dispatchEvent(new Event('close'));}};
 const videoStatus=document.querySelector('#video-status'),videoError=document.querySelector('#video-error'),qualityBar=document.querySelector('#video-quality');
 let sources=[],sourceIndex=0,stallTimer=0;
 // iPhones do not report their connection speed, so estimate it from the pictures already downloaded; unknown counts as slow.
 function fastEnough(){
  const rates=(performance.getEntriesByType?performance.getEntriesByType('resource'):[]).filter(e=>e.initiatorType==='img'&&e.encodedBodySize>40000&&e.transferSize>40000&&e.responseEnd>e.requestStart).map(e=>e.encodedBodySize*8/(e.responseEnd-e.requestStart)/1000);
  return rates.length>0&&Math.max(...rates)>4;
 }
 function videoSources(item){
  const all=[{label:'Full',src:item.src},{label:'720p',src:item.mobileSrc},{label:'480p',src:item.lowSrc}].filter(q=>q.src);
  const mobile=matchMedia('(max-width:850px), (pointer:coarse)').matches,net=navigator.connection||{};
  const slow=!!net.saveData||/2g|3g/.test(net.effectiveType||'');
  return {all,start:!mobile&&!slow?0:Math.min(slow||!fastEnough()?2:1,all.length-1)};
 }
 // Switch down only when no data has arrived for 8 s, or when a higher quality still cannot play after 24 s.
 // On the lowest quality keep waiting: iPhones on a weak signal can need longer, and restarting would lose what is loaded.
 let lastData=0,waitSince=0;
 function watchStall(){
  clearInterval(stallTimer);lastData=waitSince=Date.now();
  stallTimer=setInterval(()=>{
   if(player.paused&&player.readyState>=2||player.readyState>=3||!player.getAttribute('src')){clearInterval(stallTimer);return;}
   const quiet=Date.now()-lastData>8000,long=Date.now()-waitSince>24000;
   if(!quiet&&!long)return;
   if(nextSource())return;
   videoStatus.textContent='Still loading. The connection is slow.';videoStatus.hidden=false;
  },1000);
 }
 player.addEventListener('progress',()=>{lastData=Date.now();});
 function nextSource(){if(sourceIndex<sources.length-1){playSource(sourceIndex+1,true,player.currentTime||0);return true;}return false;}
 function playSource(index,automatic,at){
  sourceIndex=index;videoError.hidden=true;
  videoStatus.textContent=automatic?'Slow connection. Switched to '+sources[index].label+'.':'Loading video…';videoStatus.hidden=false;
  document.querySelector('#video-fallback').href=document.querySelector('#video-direct').href=sources[index].src;
  qualityBar.querySelectorAll('button').forEach((b,n)=>b.setAttribute('aria-pressed',String(n===index)));
  player.src=sources[index].src;player.load();
  if(at>1)player.addEventListener('loadedmetadata',()=>{player.currentTime=at;},{once:true});
  const started=player.play();if(started)started.catch(e=>{if(e.name==='NotAllowedError'){videoStatus.textContent='Tap the play button to start.';videoStatus.hidden=false;}});
  watchStall();
 }
 player.addEventListener('playing',()=>{clearInterval(stallTimer);videoStatus.hidden=true;videoError.hidden=true;});
 player.addEventListener('waiting',watchStall);
 player.addEventListener('pause',()=>clearInterval(stallTimer));
 function showVideo(item,trigger){lastTrigger=trigger;document.querySelector('#video-dialog-title').textContent=item.title;document.querySelector('#video-dialog-description').textContent=item.description;const original=document.querySelector('#video-original');original.href=item.src;original.download=item.src.split('/').pop().split('?')[0];player.replaceChildren();player.poster=thumbOf(item.poster);if(item.captions){const track=el('track');track.kind='captions';track.src=item.captions;track.srclang='en';track.label='English';player.append(track);}
  const v=videoSources(item);sources=v.all;qualityBar.replaceChildren(el('span','','Quality'),...sources.map((q,n)=>{const b=el('button','',q.label);b.type='button';b.addEventListener('click',()=>playSource(n,false,player.currentTime||0));return b;}));
  openDialog(videoDialog);document.body.classList.add('modal-open');playSource(v.start,false,0);}
 data.videos.forEach(item=>{const card=el('article','video-card');const b=link(item.mobileSrc||item.src,'','video-cover');b.setAttribute('role','button');b.setAttribute('aria-label','Play '+item.title);b.append(img(thumbOf(item.poster),item.title+' — still frame from the recording'),el('span','play-button','▶'),el('span','duration',item.duration));b.addEventListener('click',e=>{
  if(e.metaKey||e.ctrlKey||e.shiftKey)return;
  try{showVideo(item,b);e.preventDefault();}catch(err){console.error(err);}
 });b.addEventListener('keydown',e=>{if(e.key===' '){e.preventDefault();b.click();}});const body=el('div','video-card-body');body.append(el('p','eyebrow',item.category),el('h3','',item.title),el('p','video-summary',item.description));card.append(b,body);document.querySelector('#video-grid').append(card);});
 (data.links||[]).filter(item=>item&&item.title&&/^https:\/\/[^\s]+$/i.test(item.href)).forEach(item=>{const card=el('article','video-card link-card');const visual=el('div','link-visual');visual.append(el('span','link-eyebrow','RESEARCH & DEVELOPMENT'),el('span','link-wordmark',item.title),el('p','link-strapline',item.strapline));const topics=el('ul','link-topics');(item.topics||[]).forEach(t=>topics.append(el('li','',t)));visual.append(topics);const body=el('div','video-card-body');const meta=el('p','eyebrow',item.category+' ');meta.append(el('span','link-external','External website'));const a=link(item.href,item.linkLabel+' ↗','link-cta');a.target='_blank';a.rel='noopener noreferrer';a.setAttribute('aria-label',item.linkLabel+' at '+item.title+' (opens in a new tab)');body.append(meta,el('h3','',item.title),el('p','video-summary',item.description),a);card.append(visual,body);document.querySelector('#video-grid').append(card);});
 player.addEventListener('error',()=>{if(!player.getAttribute('src'))return;if(nextSource())return;clearInterval(stallTimer);videoStatus.hidden=true;videoError.hidden=false;});
 [imageDialog,videoDialog].forEach(dialog=>{dialog.querySelector('.close-dialog').addEventListener('click',()=>closeDialog(dialog));dialog.addEventListener('click',e=>{if(e.target===dialog){const r=dialog.getBoundingClientRect();if(e.clientX<r.left||e.clientX>r.right||e.clientY<r.top||e.clientY>r.bottom)closeDialog(dialog);}});dialog.addEventListener('close',()=>{if(dialog===videoDialog){clearInterval(stallTimer);player.pause();player.removeAttribute('src');player.replaceChildren();player.load();}if(!document.querySelector('dialog[open]'))document.body.classList.remove('modal-open');lastTrigger?.focus();});});
 data.people.forEach(person=>{const card=el('article','team-card');const figure=el('div','team-photo');const photo=img(person.image,'Portrait of '+person.name);photo.style.objectPosition=person.position;figure.append(photo);const info=el('div','team-info');info.append(el('h3','',person.name),el('p','',person.affiliation));const a=link(person.link,person.label+' ↗','text-link');if(person.link.startsWith('https:')){a.target='_blank';a.rel='noopener noreferrer';}info.append(a);card.append(figure,info);document.querySelector('#team-grid').append(card);});
 const menu=document.querySelector('.menu-toggle'),nav=document.querySelector('#main-nav');menu.addEventListener('click',()=>{const open=menu.getAttribute('aria-expanded')!=='true';menu.setAttribute('aria-expanded',String(open));nav.classList.toggle('open',open);});nav.querySelectorAll('a').forEach(a=>a.addEventListener('click',()=>{menu.setAttribute('aria-expanded','false');nav.classList.remove('open');}));document.addEventListener('keydown',e=>{if(e.key==='Escape'){menu.setAttribute('aria-expanded','false');nav.classList.remove('open');}});document.querySelector('#year').textContent=new Date().getFullYear();
})();
