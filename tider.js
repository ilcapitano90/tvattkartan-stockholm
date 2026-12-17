
(function () {
  'use strict';
  const swedishClock = new Intl.DateTimeFormat('sv-SE', {
    timeZone:'Europe/Stockholm', year:'numeric', month:'2-digit',
    day:'2-digit', hour:'2-digit', minute:'2-digit', hourCycle:'h23'
  });
  const labels = { open:'Öppet nu', closed:'Stängt nu', unknown:'Tider okända' };
  const names = { automat:'Automattvätt', snabb:'Snabbtvätt' };
  const dayNames = ['Måndag','Tisdag','Onsdag','Torsdag','Fredag','Lördag','Söndag'];

  function localClock(date = new Date()) {
    const value = Object.fromEntries(swedishClock.formatToParts(date).map(p=>[p.type,p.value]));
    const key = [value.year,value.month,value.day].join('-');
    const day = new Date(key + 'T12:00:00Z');
    const index = (day.getUTCDay()+6)%7;
    day.setUTCDate(day.getUTCDate()-1);
    return { key, index, minute:(+value.hour%24)*60 + +value.minute, previous:day.toISOString().slice(0,10) };
  }

  function hoursFor(wash, key, index) {
    return wash?.exceptions?.[key]?.intervals ?? wash?.week?.[index] ?? null;
  }

  function minutes(value) {
    const [hour, minute] = value.split(':').map(Number);
    return hour*60 + minute;
  }

  function washStatus(wash, clock) {
    const hours = hoursFor(wash,clock.key,clock.index);
    const previous = hoursFor(wash,clock.previous,(clock.index+6)%7);
    if (!wash?.exceptions?.[clock.key] && previous?.some(([start,end])=>{
      return minutes(end)<minutes(start) && clock.minute<minutes(end);
    })) return 'open';
    if (hours===null) return 'unknown';
    return hours.some(([start,end])=>{
      const from=minutes(start), until=minutes(end);
      return clock.minute>=from && (until<from || clock.minute<until);
    })?'open':'closed';
  }

  function stationStatus(station, type, clock) {
    if(type==='all' && station.atLeastOneRoundTheClock && !Object.values(station.washes).some(w=>w.exceptions?.[clock.key])) return 'open';
    const kinds=type==='all'?Object.keys(station.washes):[type];
    const states=kinds.map(k=>washStatus(station.washes[k],clock));
    if(states.includes('open'))return 'open';
    if(states.includes('unknown')||states.length===0)return 'unknown';
    return 'closed';
  }

  function formatHours(hours) {
    if (hours===null || hours===undefined) return 'Ej publicerat';
    if (!hours.length) return 'Stängt';
    if (hours.length===1 && hours[0][0]==='00:00' && hours[0][1]==='24:00') return 'Dygnet runt';
    return hours.map(([start,end])=>start+'–'+end+(minutes(end)<minutes(start)?' nästa dag':'')).join(', ');
  }

  function normalize(value) {
    return String(value).normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase().replace(/[^a-z0-9]+/g,' ').trim();
  }

  function distance(position, station) {
    if(!position)return null;
    const rad=Math.PI/180;
    const dLat=(station.lat-position.lat)*rad,dLng=(station.lng-position.lng)*rad;
    const a=Math.sin(dLat/2)**2+Math.cos(position.lat*rad)*Math.cos(station.lat*rad)*Math.sin(dLng/2)**2;
    return 12742*Math.asin(Math.sqrt(Math.min(1,a)));
  }

  function matching(stations, criteria, clock) {
    const terms=normalize(criteria.query).split(' ').filter(Boolean);
    return stations.filter(s=>{
      if(criteria.type!=='all' && !s.washes[criteria.type])return false;
      if(criteria.open && stationStatus(s,criteria.type,clock)!=='open')return false;
      const content=normalize(s.name+' '+s.municipality+' '+s.address);
      return terms.every(term=>content.includes(term) || content.replace(/ /g,'').includes(term));
    }).sort((a,b)=>{
      if(criteria.position){const delta=distance(criteria.position,a)-distance(criteria.position,b);if(delta)return delta}
      return a.name.localeCompare(b.name,'sv');
    });
  }

  function waze(station) {
    return 'https://waze.com/ul?ll='+encodeURIComponent(station.lat+','+station.lng)+'&navigate=yes&utm_source=tvattkartan_stockholm';
  }

  globalThis.WashCore={localClock,hoursFor,washStatus,stationStatus,formatHours,matching,distance,waze,labels,names,dayNames};
})();