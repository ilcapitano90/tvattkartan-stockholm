
(function () {
  'use strict';
  const bounds = [[58.68,17.05],[60.31,19.77]];
  const labelPoints = [
    [59.33,18.085,'Stockholm'],[59.76,18.72,'Norrtälje'],[59.19,17.62,'Södertälje'],
    [58.91,17.94,'Nynäshamn'],[59.615,17.94,'Arlanda'],[59.40,18.39,'Vaxholm'],
    [59.30,18.67,'Värmdö'],[59.96,18.83,'Väddö'],[59.14,18.53,'Dalarö'],
    [59.60,17.72,'Märsta'],[59.05,18.34,'Muskö'],[59.17,19.04,'Östersjön']
  ];
  const pin = status=>'<span class="pin"><b>'+({open:'✓', closed:'–', unknown:'?'})[status]+'</b></span>';
  const stationLabel = (s,status)=>s.name+', '+WashCore.labels[status];

  function leaflet(node, pick, message) {
    const L=globalThis.L;
    const map=L.map(node,{zoomControl:false,zoomSnap:.25,minZoom:5,maxZoom:18,preferCanvas:true,attributionControl:true});
    const pins=L.layerGroup().addTo(map), geo=L.layerGroup().addTo(map), labels=L.layerGroup();
    const tiles=L.tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png',{
      maxNativeZoom:19, attribution:'&copy; <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noopener">OpenStreetMap</a>',
      updateWhenIdle:true, keepBuffer:1
    });
    let timer, hasLoaded=false, foundError=false;
    const report=()=>{
      if(foundError&&!hasLoaded){
        if(!map.hasLayer(labels))labels.addTo(map);
        message('Kartbakgrunden är otillgänglig. Stationerna visas ändå.');
      }
    };
    tiles.on('tileerror',()=>{foundError=true;clearTimeout(timer);timer=setTimeout(report,260)});
    tiles.on('tileload',()=>{hasLoaded=true;if(map.hasLayer(labels))map.removeLayer(labels);message('')});
    for(const [lat,lng,name] of labelPoints){
      const icon=L.divIcon({className:'map-label',html:name,iconSize:[70,16],iconAnchor:[35,8]});
      L.marker([lat,lng],{icon,interactive:false,keyboard:false,zIndexOffset:-1000}).addTo(labels);
    }
    const fit=()=>map.fitBounds(bounds,{padding:[22,18],animate:false});
    tiles.addTo(map);
    fit();
    const registry=new Map();
    function draw(rows,selected,statusOf){
      const active=new Set(rows.map(s=>s.id));
      for(const [id,m] of registry){if(!active.has(id)){pins.removeLayer(m.marker);registry.delete(id)}}
      for(const s of rows){
        const status=statusOf(s), chosen=s.id===selected, label=stationLabel(s,status);
        const info=registry.get(s.id);
        if(info?.status===status&&info.chosen===chosen)continue;
        const icon=L.divIcon({className:'marker '+status+(chosen?' is-selected':''),html:pin(status),iconSize:[44,44],iconAnchor:[22,39]});
        if(info){
          info.marker.setIcon(icon).setZIndexOffset(chosen?900:0);
          info.marker.getElement()?.setAttribute('aria-label',label);
          info.marker.options.title=label;
          registry.set(s.id,{marker:info.marker,status,chosen});
          continue;
        }
        const marker=L.marker([s.lat,s.lng],{icon,title:label,alt:label,riseOnHover:true,zIndexOffset:chosen?900:0});
        marker.on('click',()=>pick(s.id)).on('add',()=>marker.getElement()?.setAttribute('aria-label',label)).addTo(pins);
        registry.set(s.id,{marker,status,chosen});
      }
    }
    return {
      draw, fit, zoom:d=>map.setZoom(Math.round(map.getZoom()+d)),
      refresh:()=>map.invalidateSize({pan:false}),
      focus(p,z,aboveCard){
        map.setView([p.lat,p.lng],Math.max(map.getZoom(),z),{animate:false});
        if(aboveCard)map.panBy([0,Math.min(96,map.getSize().y*.22)],{animate:false});
      },
      position(p){geo.clearLayers();L.circleMarker([p.lat,p.lng],{radius:8,color:'white',weight:3,fillColor:'#2685ff',fillOpacity:1,interactive:false}).addTo(geo)}
    };
  }

  function native(node,pick,message) {
    node.classList.add('native-map');
    const scaleLng=.505, panels=[];
    const store=new Map(), pointers=new Map();
    const origin={lat:59.495,lng:18.41};
    let center={...origin}, size=1, baseScale=1, zoom=1, positionNode=null;
    for(const [lat,lng,name] of labelPoints){
      const el=document.createElement('span');
      el.className='map-label';
      el.textContent=name;
      el.setAttribute('aria-hidden','true');
      node.append(el);
      panels.push({lat,lng,el});
    }
    const credit=document.createElement('small');
    credit.className='map-credit';
    credit.textContent='Översikt med OKQ8:s stationskoordinater';
    node.append(credit);
    const scale=()=>baseScale*zoom;
    function project(item) {
      return [node.clientWidth/2+(item.lng-center.lng)*scale()*scaleLng,node.clientHeight/2-(item.lat-center.lat)*scale()];
    }
    function place(item){
      const [x,y]=project(item);
      item.el.style.left=x+'px';
      item.el.style.top=y+'px';
      item.el.hidden=x<-25||y<-25||x>node.clientWidth+25||y>node.clientHeight+25;
    }
    function render(){panels.forEach(place);store.forEach(place);if(positionNode)place(positionNode);}
    function refresh(){
      size=Math.min(Math.max(100,node.clientHeight-32)/(bounds[1][0]-bounds[0][0]),
        Math.max(100,node.clientWidth-46)/((bounds[1][1]-bounds[0][1])*scaleLng));
      baseScale=size;
      render();
    }
    function zoomBy(amount, point){
      const anchor=point||[node.clientWidth/2,node.clientHeight/2];
      const px=anchor[0]-node.clientWidth/2,py=anchor[1]-node.clientHeight/2, prior=scale();
      zoom=Math.min(80,Math.max(.75,zoom*amount));
      center.lng+=px/scaleLng*(1/prior-1/scale());
      center.lat-=py*(1/prior-1/scale());
      render();
    }
    function offset(event){const r=node.getBoundingClientRect();return [event.clientX-r.left,event.clientY-r.top]}
    node.addEventListener('wheel',e=>{e.preventDefault();zoomBy(e.deltaY<0?1.35:1/1.35,offset(e));},{passive:false});
    node.addEventListener('pointerdown',e=>{
      if(e.button!==0||e.target.closest('.marker'))return;
      pointers.set(e.pointerId,offset(e));node.setPointerCapture?.(e.pointerId);
    });
    node.addEventListener('pointermove',e=>{
      const before=pointers.get(e.pointerId);if(!before)return;
      const after=offset(e), other=[...pointers].find(([id])=>id!==e.pointerId)?.[1];
      pointers.set(e.pointerId,after);
      if(other){
        const d=Math.hypot(before[0]-other[0],before[1]-other[1]);
        if(d>2)zoomBy(Math.hypot(after[0]-other[0],after[1]-other[1])/d,other);
      }else{
        center.lng-=(after[0]-before[0])/(scale()*scaleLng);
        center.lat+=(after[1]-before[1])/scale();
        render();
      }
    });
    for(const event of ['pointerup','pointercancel','lostpointercapture'])node.addEventListener(event,e=>pointers.delete(e.pointerId));
    message('Översiktskarta. Du kan zooma och välja stationer.');
    refresh();
    return {
      draw(rows,selected,statusOf){
        const active=new Set(rows.map(s=>s.id));
        for(const [id,item] of store){if(!active.has(id)){item.el.remove();store.delete(id)}}
        for(const s of rows){
          const value=statusOf(s), chosen=s.id===selected;
          let item=store.get(s.id);
          if(!item){
            const el=document.createElement('button');
            el.type='button';
            el.addEventListener('click',()=>pick(s.id));
            node.append(el);
            item={lat:s.lat,lng:s.lng,el};
            store.set(s.id,item);
          }
          if(item.value!==value||item.chosen!==chosen){
            item.el.className='marker '+value+(chosen?' is-selected':'');
            item.el.style.zIndex=chosen?'3':'2';
            item.el.setAttribute('aria-label',stationLabel(s,value));
            item.el.innerHTML=pin(value);
            item.value=value;item.chosen=chosen;
          }
        }
        render();
      },
      fit(){center={...origin};zoom=1;refresh()},
      zoom:d=>zoomBy(d>0?1.65:1/1.65),
      refresh,
      focus(p,z,aboveCard){center={lat:p.lat,lng:p.lng};zoom=Math.max(zoom,2**((z-8)*.62));if(aboveCard)center.lat-=Math.min(96,node.clientHeight*.22)/scale();render()},
      position(p){
        if(!positionNode){
          const el=document.createElement('span');el.className='position';node.append(el);positionNode={el};
        }
        Object.assign(positionNode,p);
        place(positionNode);
      }
    };
  }
  globalThis.createWashMap=(node,pick,message)=>globalThis.L&&window.location.protocol!=='file:'?leaflet(node,pick,message):native(node,pick,message);
})();