
(function () {
  'use strict';
  const C=globalThis.WashCore, data=globalThis.WashStations;
  const root=document.getElementById('wash-app');
  const get=id=>root.querySelector('#'+id);
  const el=Object.fromEntries([
    'query','type','map-panel','map-view','list-panel','list-view','open-only','nearest','locate',
    'zoom-in','zoom-out','reset-map','map-message','wash-map','station-card','sources-card',
    'info-button','close-sources','source-summary','excluded','toast','counter','results','empty-list','sort-label'
  ].map(id=>[id,get(id)]));
  const state={query:'',type:'all',open:false,position:null,view:'map',selected:null};
  const indexed=new Map(data.stations.map(s=>[s.id,s]));
  const number=new Intl.NumberFormat('sv-SE',{maximumFractionDigits:1});
  const dayFormat=new Intl.DateTimeFormat('sv-SE',{dateStyle:'medium',timeZone:'Europe/Stockholm'});
  function escape(value){
    return String(value??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'})[c]);
  }
  const icon=id=>'<svg aria-hidden="true"><use href="#i-'+id+'"/></svg>';
  const indicator=(status,word=C.labels[status])=>'<span class="status '+status+'"><i class="dot" aria-hidden="true"></i>'+escape(word)+'</span>';
  const formatDistance=km=>km<1?number.format(Math.round(km*100)*10)+' m':number.format(km)+' km';
  const dateLabel=key=>dayFormat.format(new Date(key+'T12:00:00Z'));
  let clock=C.localClock(), listKey='', previousFocus=null, cardKey='', toastTimer, locating=false, mapNotice='';
  const map=createWashMap(el['wash-map'],id=>select(id,true),message=>{mapNotice=message;applyMapMessage()});

  el['source-summary'].textContent=data.stations.length+' stationer i '+new Set(data.stations.map(s=>s.municipality)).size+' av Stockholms läns '+data.municipalities.length+' kommuner. Kontrollerat '+dateLabel(data.checked)+'.';
  el.excluded.textContent=data.unconfirmed.map(s=>s.name+'. '+s.notes).join(' ');
  function currentRows(){return C.matching(data.stations,state,clock);}
  function statusOf(s){return C.stationStatus(s,state.type,clock);}
  function applyMapMessage(count){
    const value=count===0?'Inga stationer matchar dina filter.':mapNotice;
    el['map-message'].textContent=value;
    el['map-message'].hidden=!value;
  }
  function announce(message){
    clearTimeout(toastTimer);
    el.toast.hidden=false;
    el.toast.textContent=message;
    toastTimer=setTimeout(()=>{el.toast.hidden=true},3800);
  }
  function view(next){
    state.view=next;
    for(const mode of ['map','list']){
      el[mode+'-panel'].hidden=mode!==next;
      el[mode+'-view'].setAttribute('aria-pressed',mode===next);
    }
    if(next==='map')requestAnimationFrame(()=>map.refresh());
    update();
  }
  function closeStation(restore=true){
    if(!state.selected)return;
    const origin=previousFocus;
    state.selected=null;
    el['station-card'].hidden=true;
    cardKey='';
    previousFocus=null;
    if(restore&&origin?.isConnected)origin.focus({preventScroll:true});
  }
  function select(id,fromMap){
    if(!indexed.has(id))return;
    if(!state.selected)previousFocus=document.activeElement;
    el['sources-card'].hidden=true;
    state.selected=id;
    update();
    el['station-card'].focus({preventScroll:true});
    if(fromMap)map.focus(indexed.get(id),12,true);
  }
  function weekTable(week,active){
    return '<dl class="hours">'+C.dayNames.map((day,i)=>
      '<div class="'+(i===active?'today':'')+'"><dt>'+day+'</dt><dd>'+escape(C.formatHours(week?.[i]))+'</dd></div>'
    ).join('')+'</dl>';
  }
  function exceptionsList(exceptions){
    return Object.entries(exceptions||{}).sort(([a],[b])=>a.localeCompare(b)).map(([key,v])=>
      '<div><dt>'+escape(v.name||dateLabel(key))+' · '+escape(dateLabel(key))+'</dt><dd>'+escape(C.formatHours(v.intervals))+'</dd></div>'
    ).join('');
  }
  function showCard(station) {
    const distance=C.distance(state.position,station);
    const key=[station.id,state.type,clock.key,statusOf(station),distance].join('|');
    if(cardKey===key)return;
    cardKey=key;
    const card=el['station-card'];
    const openDetails=new Set([...card.querySelectorAll('details[open]')].map(e=>e.dataset.hours));
    const details=(title,id,content)=>'<details data-hours="'+id+'"'+(openDetails.has(id)?' open':'')+'><summary>'+title+'</summary>'+content+'</details>';
    const kinds=state.type==='all'?Object.keys(station.washes):[state.type];
    const today=kinds.map(id=>{
      const w=station.washes[id];
      return '<div><dt>'+C.names[id]+'</dt><dd>'+escape(C.formatHours(C.hoursFor(w,clock.key,clock.index)))+'</dd></div>';
    }).join('');
    const allHours=kinds.map(id=>{
      const w=station.washes[id], exceptions=exceptionsList(w.exceptions);
      return '<h3>'+C.names[id]+'</h3>'+weekTable(w.week,clock.index)
        +(exceptions?'<h3>Avvikande tvättider</h3><dl class="hours">'+exceptions+'</dl>':'');
    }).join('');
    const stationExceptions=exceptionsList(station.stationExceptions);
    const shopDiff=station.stationHours&&(stationExceptions||kinds.some(k=>JSON.stringify(station.washes[k].week)!==JSON.stringify(station.stationHours)));
    const limited=station.roundTheClockListed&&kinds.some(k=>!station.washes[k].week);
    const annotation=limited?(station.atLeastOneRoundTheClock?'OKQ8 anger att minst en tvätt är öppen dygnet runt. Tvätttypen anges inte.':'OKQ8 anger tvätt dygnet runt på stationen. Det framgår inte vilken tvättjänst som omfattas.'):'';
    card.innerHTML='<div class="card-title"><div><h2 id="station-title">'+escape(station.name)+'</h2>'
      +'<p>'+escape(station.municipality)+(distance===null?'':' · '+escape(formatDistance(distance))+' fågelvägen')+'</p></div>'
      +'<button class="icon-button" id="close-station" aria-label="Stäng stationskort">'+icon('close')+'</button></div>'
      +'<p class="place">'+escape(station.address)+'</p>'+indicator(statusOf(station))
      +'<h3>I dag</h3><dl class="hours">'+today+'</dl>'
      +(annotation?'<p class="source-note">'+escape(annotation)+'</p>':'')
      +'<div class="actions"><button id="copy-address">'+icon('copy')+'Kopiera adress</button><a class="waze" href="'+escape(C.waze(station))+'" target="_blank" rel="noopener">'+icon('near')+'Öppna i Waze</a></div>'
      +details('Veckans tvättider','wash',allHours)
      +(shopDiff?details('Stationens öppettider','station',weekTable(station.stationHours,clock.index)
        +(stationExceptions?'<h3>Publicerade helgtider för stationen</h3><dl class="hours">'+stationExceptions+'</dl>':'')):'')
      +'<div class="source-links"><a class="source-link" href="'+escape(station.url)+'" target="_blank" rel="noopener">Stationens sida hos OKQ8</a>'
      +(station.addressSource?'<a class="source-link" href="'+escape(station.addressSource)+'" target="_blank" rel="noopener">Källa till postnummer</a>':'')+'</div>'
      +(station.notes?'<p class="source-note">'+escape(station.notes)+'</p>':'')
      +'<p class="source-note">Kontrollerad '+escape(dateLabel(station.verifiedAt))+'.</p>';
    card.hidden=false;
    card.querySelector('#close-station').addEventListener('click',()=>{closeStation();update()});
    card.querySelector('#copy-address').addEventListener('click',()=>copyAddress(station.address));
  }
  function copyBySelection(address) {
    const field=document.createElement('textarea');
    field.value=address;
    field.setAttribute('readonly','');
    field.style.cssText='position:fixed;top:3px;left:3px;width:2px;height:2px;opacity:.01;font-size:16px';
    const focus=document.activeElement;
    root.append(field);
    field.focus({preventScroll:true});
    field.select();
    field.setSelectionRange(0,address.length);
    let ok=false;
    try{ok=document.execCommand('copy')}catch(error){ /* Urklippet kan vara blockerat i en inbäddning. */ }
    field.remove();
    focus?.focus({preventScroll:true});
    return ok;
  }
  async function copyAddress(address){
    let copied=false;
    if(navigator.clipboard?.writeText){
      try{await navigator.clipboard.writeText(address);copied=true}catch(error){copied=copyBySelection(address)}
    }else copied=copyBySelection(address);
    if(copied){announce('Adressen kopierades');return;}
    let input=el['station-card'].querySelector('.manual-copy');
    if(!input){
      input=document.createElement('input');
      input.className='manual-copy';
      input.readOnly=true;
      input.setAttribute('aria-label','Adress för manuell kopiering');
      el['station-card'].querySelector('.actions').after(input);
    }
    input.value=address;
    input.focus();input.select();
    announce('Markera och kopiera adressen manuellt.');
  }
  function list(rows){
    const key=rows.map(s=>s.id+':'+statusOf(s)).join(',')+';'+(state.position?state.position.lat+','+state.position.lng:'');
    if(listKey===key)return;
    listKey=key;
    const items=rows.map(s=>{
      const dist=C.distance(state.position,s);
      return '<li><button class="result" type="button" data-station="'+escape(s.id)+'"><span class="result-name"><strong>'+escape(s.name)
        +'</strong><small>'+escape(s.address)+'</small></span><span class="result-meta">'+indicator(statusOf(s))
        +(dist===null?'':'<small>'+escape(formatDistance(dist))+'</small>')+'</span></button></li>';
    });
    el.results.innerHTML=items.join('');
    el['empty-list'].hidden=rows.length!==0;
    el['sort-label'].textContent=state.position?'Avstånd fågelvägen':'Namn A–Ö';
  }
  function update(){
    clock=C.localClock();
    const rows=currentRows();
    if(state.selected&&!rows.some(s=>s.id===state.selected))closeStation(false);
    if(state.view==='map')map.draw(rows,state.selected,statusOf);
    if(state.view==='list')list(rows);
    if(state.selected)showCard(indexed.get(state.selected));
    const n=data.stations.length, countText=rows.length===n?'<strong>'+n+'</strong> verifierade stationer':
      '<strong>'+rows.length+'</strong> av '+n+' verifierade stationer';
    if(el.counter.innerHTML!==countText)el.counter.innerHTML=countText;
    applyMapMessage(rows.length);
  }
  function locate(nearby){
    if(locating)return;
    const done=()=>{
      map.position(state.position);
      if(nearby){
        closeStation(false);
        view('list');
        el['list-panel'].scrollTop=0;
        const closest=currentRows()[0];
        announce(closest?'Närmast är '+closest.name+'.':'Inga stationer matchar dina filter.');
      }else{
        closeStation(false);
        view('map');
        requestAnimationFrame(()=>{map.refresh();map.focus(state.position,11,false)});
        announce('Din position visas på kartan.');
      }
    };
    if(nearby&&state.position){done();return;}
    if(!navigator.geolocation){announce('Platsåtkomst saknas i den här webbläsaren.');return;}
    locating=true;
    announce('Hämtar din position…');
    navigator.geolocation.getCurrentPosition(p=>{
      locating=false;
      state.position={lat:p.coords.latitude,lng:p.coords.longitude};
      done();
    },error=>{
      locating=false;
      announce(error.code===1?'Platsåtkomst nekades. Öppna den publicerade sidan i Safari och kontrollera platsbehörigheten.':'Ingen position kunde hämtas. Försök igen.');
    },{enableHighAccuracy:false,timeout:10000,maximumAge:60000});
  }

  el.query.addEventListener('input',()=>{state.query=el.query.value;update()});
  el.query.addEventListener('keydown',event=>{if(event.key==='Enter'){el.query.blur();if(state.query.trim())view('list')}});
  el.type.addEventListener('change',()=>{state.type=el.type.value;update()});
  el['open-only'].addEventListener('click',()=>{state.open=!state.open;el['open-only'].setAttribute('aria-pressed',state.open);update()});
  el['map-view'].addEventListener('click',()=>view('map'));
  el['list-view'].addEventListener('click',()=>view('list'));
  el.results.addEventListener('click',event=>{const b=event.target.closest('button[data-station]');if(b)select(b.dataset.station,false)});
  el.locate.addEventListener('click',()=>locate(false));
  el.nearest.addEventListener('click',()=>locate(true));
  el['zoom-in'].addEventListener('click',()=>map.zoom(1));
  el['zoom-out'].addEventListener('click',()=>map.zoom(-1));
  el['reset-map'].addEventListener('click',()=>{closeStation(false);update();map.fit()});
  el['info-button'].addEventListener('click',()=>{closeStation(false);el['sources-card'].hidden=false;el['sources-card'].focus({preventScroll:true});update()});
  function closeSources(){el['sources-card'].hidden=true;el['info-button'].focus({preventScroll:true});}
  el['close-sources'].addEventListener('click',closeSources);
  root.addEventListener('keydown',event=>{if(event.key==='Escape'){
    if(!el['sources-card'].hidden)closeSources();
    else if(state.selected){closeStation();update();}
  }});
  window.addEventListener('resize',()=>{if(state.view==='map')map.refresh()});
  document.addEventListener('visibilitychange',()=>{if(!document.hidden)update()});
  setInterval(update,15000);
  update();
})();