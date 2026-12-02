'use strict';
(() => {
  const $ = id => document.getElementById(id);
  const setText = (id, value) => {
    const node = $(id);
    const text = String(value);
    if (node.textContent !== text) node.textContent = text;
  };
  const APERTURES=[4,4.5,5,5.6,6.3,7.1,8,9,10,11,13,14,16,18,20,22];
  const ISO=[100,125,160,200,250,320,400,500,640,800,1000,1250,1600,2000,2500,3200,4000,5000,6400,8000,10000,12800,16000,20000,25600,32000,40000,51200];
  const TIMES=[30,25,20,15,13,10,8,6,5,4,3.2,2.5,2,1.6,1.3,1,0.8,0.625,0.5,0.4,1/3,1/4,1/5,1/6,1/8,1/10,1/13,1/15,1/20,1/25,1/30,1/40,1/50,1/60,1/80,1/100,1/125,1/160,1/200,1/250,1/320,1/400,1/500,1/640,1/800,1/1000,1/1250,1/1600,1/2000,1/2500,1/3200,1/4000,1/5000,1/6400,1/8000,1/10000,1/12500,1/16000];
  const PRESETS={
    travel:{f:5.6,iso:200,scene:12,target:250,cap:12800},
    landscape:{f:8,iso:100,scene:13,target:125,cap:3200},
    architecture:{f:8,iso:100,scene:12,target:125,cap:3200},
    portrait:{f:4,iso:200,scene:13,target:250,cap:6400},
    basket:{f:4,iso:3200,scene:7,target:800,cap:25600},
    night:{f:8,iso:100,scene:4,target:0,cap:100}
  };
  const clamp=(x,a,b)=>Math.max(a,Math.min(b,x));
  const fmtF=x=>'f/'+String(x).replace('.',',');
  const fmtTime=t=> t>=1?Number(t.toFixed(2)).toLocaleString('it-IT')+' s':'1/'+Math.round(1/t)+' s';
  const closest=(values,x)=>values.reduce((best,v)=>Math.abs(Math.log(v/x))<Math.abs(Math.log(best/x))?v:best,values[0]);
  function fill(id,items,selected,label){const el=$(id);for(const item of items)el.add(new Option(label?label(item):String(item),String(item)));el.value=String(selected);}
  fill('aperture',APERTURES,5.6,fmtF);fill('iso',ISO,200,x=>'ISO '+x);fill('iso-max',ISO,12800,x=>String(x));
  fill('cal-time',TIMES,1/125,fmtTime);fill('cal-f',APERTURES,8,fmtF);fill('cal-iso',ISO,100,x=>String(x));
  let stream=null, loop=null, facing='environment', last=null,calibration=null,lastOut=null;
  let frozen=false, spot={x:0.5,y:0.5};
  let calibrations={};
  const CAL_KEY='nikon-live-calibration-v6-cameras';
  const GUIDED_KEY='nikon-live-v72-guided-samples';
  const STAGES=['bright','mid','dim'];
  const STAGE_LABEL={bright:'Luminosa',mid:'Intermedia',dim:'Poco illuminata'};
  let guidedSamples={};
  try{const previous=JSON.parse(localStorage.getItem(GUIDED_KEY)||'{}');if(previous&&typeof previous==='object'&&!Array.isArray(previous))guidedSamples=previous;}catch(e){}
  let selectedCameraId='',cameraBusy=false,cameraRequest=0;
  const usesSpot = () => $('metering').value === 'spot';
  // La prima lettura video fissa SOLO un riferimento tonale relativo.
  let zoom=1;
  const zoomSlider=$('zoom-range');
  function updateZoom(zoomValue){
    const value=clamp(Number(zoomValue)||1,1,4);
    if (zoom === value) return;
    zoom=value;
    zoomSlider.value=String(zoom);
    setText('zoom-value', zoom.toLocaleString('it-IT',{maximumFractionDigits:1})+'×');
    $('camera').style.transform='scale('+zoom+')';
    baseline=null;
    last=null;
    loadCameraCalibration();
    if(stream){positionSpotMarker();analyze();}
  }
  zoomSlider.addEventListener('input',()=>updateZoom(zoomSlider.value));
  let baseline=null;
  const canvas=document.createElement('canvas');
  canvas.width=160;
  canvas.height=120;
  const context=canvas.getContext('2d',{willReadFrequently:true});
  const graph=$('histogram').getContext('2d');
  try {
    const saved=JSON.parse(localStorage.getItem(CAL_KEY)||'{}');
    if(saved && typeof saved==='object' && !Array.isArray(saved)) calibrations=saved;
  } catch(e) {}
  function cameraKey(){
    return selectedCameraId || stream?.getVideoTracks()[0]?.getSettings()?.deviceId || 'default-'+facing;
  }
  function saveCalibrations(){
    try{localStorage.setItem(CAL_KEY,JSON.stringify(calibrations));return true;}catch(e){return false;}
  }
  function guidedCurrent(){return guidedSamples[calibrationKey()]||{};}
  function saveGuided(){try{localStorage.setItem(GUIDED_KEY,JSON.stringify(guidedSamples));return true;}catch(e){return false;}}
  function renderReferences() {
    const records=guidedCurrent();
    const count=STAGES.filter(stage=>records[stage]).length;
    setText('wizard-progress',count+'/3 riferimenti guidati');
    const list=$('wizard-samples');
    list.replaceChildren(...STAGES.map(stage=>{
      const record=records[stage];
      const row=document.createElement('div');
      row.className='sample-item';
      const label=document.createElement('strong');
      label.textContent=STAGE_LABEL[stage];
      const value=document.createElement('span');
      value.textContent=record?'EV '+record.ev.toFixed(2)+' · mediana '+Math.round(record.median*100)+'%':'Da registrare';
      row.append(label,value);
      return row;
    }));
    updateCalibrationControls();
  }
  function updateCalibrationControls() {
    const single=$('calibration-kind').value==='single';
    $('cal-camera-open').hidden=Boolean(stream);
    $('calibrate').disabled=!stream || !last || frozen || cameraBusy;
    const reset=$('reset-calibration');
    reset.hidden=single?!calibration:!STAGES.some(stage=>guidedCurrent()[stage]);
    setText('reset-calibration',single?'Rimuovi lettura singola':'Rimuovi scene guidate');
  }
  function guidedReference(){
    const saved=guidedCurrent();const candidates=STAGES.map(k=>saved[k]).filter(Boolean);
    if(!candidates.length || !last)return null;
    const winner=candidates.reduce((a,b)=>Math.abs(a.median-last.median)<=Math.abs(b.median-last.median)?a:b);
    return {sample:winner,count:candidates.length};
  }
  function calibrationMatches(){
    if(!calibration) return false;
    if(calibration.metering!==$('metering').value || Math.abs((calibration.zoom||1)-zoom)>.051) return false;
    if(calibration.metering==='spot' && Math.hypot(calibration.spotX-spot.x,calibration.spotY-spot.y)>.012) return false;
    return true;
  }
  function calibrationKey(){return cameraKey()+'|'+$('metering').value+'|z'+zoom.toFixed(1)+'|'+($('metering').value==='spot'?(Math.round(spot.x*100)+'_'+Math.round(spot.y*100)):'all');}
  function loadCameraCalibration(){
    const item=calibrations[calibrationKey()] || calibrations[cameraKey()];
    calibration=item && Number.isFinite(item.ev) && item.ev>-15 && item.ev<25 ? item : null;
    renderReferences();
    recalculate();
  }
  function showCalibration(guided){
    let status='Riferimento EV dalla scena selezionata in Live.';
    if(guided) status='Riferimento guidato in uso · EV100 '+guided.sample.ev.toFixed(2)+'.';
    else if(calibrationMatches()) status='Lettura singola in uso · EV100 '+calibration.ev.toFixed(2)+'.';
    if(frozen) status+=' Sblocca la lettura per salvare una calibrazione.';
    setText('calibration-status',status);
  }
  function applyPreset(name){const p=PRESETS[name];$('aperture').value=String(p.f);$('iso').value=String(p.iso);$('scene').value=String(p.scene);$('target').value=String(p.target);$('iso-max').value=String(p.cap);recalculate();}
  function targetEV(){
    const scene=Number($('scene').value);
    const matched=calibrationMatches();
    const guided=guidedReference();
    const anchor=guided?guided.sample.ev:(matched?calibration.ev:scene);
    const reference=guided?guided.sample.median:(matched&&calibration.median!=null?calibration.median:baseline);
    let d=0;
    if(last && reference!=null && $('tone-correction').checked){
      // Rapporto tra luminanze VIDEO sRGB: non equivale a stop di luce misurati.
      // Con riferimento Nikon limitiamo la variazione per evitare correzioni arbitrarie.
      d=clamp(0.70*Math.log2((last.median+0.03)/(reference+0.03)),guided||matched?-1: -2,guided||matched?1:2);
    }
    const desc=guided?'Riferimento Nikon guidato ('+guided.count+'/3)':matched?'EV Nikon singolo':'EV scena presunto';
    return {ev:anchor+d,description:desc,delta:d,guided};
  }
  // EV100 = log2(N²/t) - log2(ISO/100). A positive comp means more exposure.
  const exposureSeconds=(ev,f,iso,comp)=>f*f*100/iso*Math.pow(2,comp-ev);
  function recalculate(){
    if(frozen) return;
    const {ev,description,delta,guided}=targetEV();const f=Number($('aperture').value),initialIso=Number($('iso').value),comp=Number($('comp').value),maxIso=Number($('iso-max').value),den=Number($('target').value);const minTime=den?1/den:0;
    // Choose the lowest available ISO at or above initial ISO that reaches the requested minimum shutter time.
    const candidates=ISO.filter(x=>x>=initialIso&&x<=maxIso);
    const isoList=candidates.length?candidates:[Math.min(initialIso,maxIso)];
    let iso=isoList[0],raw=exposureSeconds(ev,f,iso,comp),warning=[];
    if(minTime){const match=isoList.find(x=>exposureSeconds(ev,f,x,comp)<=minTime);iso=match||isoList[isoList.length-1];raw=exposureSeconds(ev,f,iso,comp);if(raw>minTime*1.02) warning.push('Il tempo minimo richiesto non è raggiungibile con questi ISO e f/'+f+'.');}
    if(initialIso>maxIso)warning.push('ISO iniziale superiore al limite: riduci ISO iniziale o aumenta il limite.');
    let clipped=clamp(raw,TIMES[TIMES.length-1],TIMES[0]);const t=closest(TIMES,clipped);
    if(raw>30||raw<1/16000)warning.push('Esposizione calcolata fuori intervallo 30 s–1/16000 s; il valore mostrato è limitato.');
    const error=Math.log2(t/raw);
    // Mostra i valori continui, oltre a quelli Nikon arrotondati per passi.
    const fixedIsoSeconds=exposureSeconds(ev,f,initialIso,comp);
    const theoreticalIso=minTime ? initialIso*fixedIsoSeconds/minTime : initialIso;
    const formatExactTime=seconds=>seconds>=1?seconds.toFixed(2)+' s':
      '1/'+(1/seconds).toFixed(1)+' s';
    setText('continuous-time', formatExactTime(fixedIsoSeconds));
    setText('continuous-iso', minTime ? 'ISO '+Math.round(theoreticalIso) : 'Nessun tempo minimo');
    const deltaText=(delta>=0?'+':'')+delta.toFixed(2)+' EV';
    setText('live-explanation', last
      ? ($('tone-correction').checked ? 'Correzione relativa dal video '+deltaText+'. L’autoesposizione dell’iPhone può compensare la luce.' : 'Correzione tonale disattivata.')
      : 'La stima usa la scena scelta in Live. Avvia la fotocamera per vedere l’istogramma.');
    setText('out-time',fmtTime(t));
    setText('out-aperture',fmtF(f));
    setText('out-iso',iso);
    setText('ev-value',ev.toFixed(2));
    setText('error-value',(error>=0?'+':'')+error.toFixed(2)+' EV');
    setText('confidence',description);
    setText('warnings',warning.join(' '));
    $('warnings').hidden=warning.length===0;
    const mode=$('preset').value;
    const focus={travel:'AF-C · persone se presenti',landscape:'AF-S · punto singolo',architecture:'AF-S · punto singolo',portrait:'AF-C · rilevamento occhi',basket:'AF-C · persone · raffica H',night:'AF-S o MF · autoscatto'}[mode];
    const support={night:'Treppiede · VR OFF su supporto stabile',landscape:'Treppiede se il tempo è lento',architecture:'Controlla le verticali',portrait:'Controlla la nitidezza degli occhi',travel:'Controlla il mosso a mano libera',basket:'Prova 1/800–1/1000 s'}[mode];
    const light=last&&last.high>8?' · Alte luci da verificare sulla Nikon':'';
    setText('context-tip',focus+' · '+support+light);
    showCalibration(guided);
    updateCalibrationControls();
    lastOut={ev,iso,aperture:f,shutterSeconds:t,comp,source:description};
    renderEquivalents();
  }
  let equivalentKey='';
  function renderEquivalents() {
    if (!$('reading-details').open || !$('equivalent-details').open || !lastOut) return;
    const {ev,iso,aperture,comp}=lastOut;
    const key=[ev,iso,aperture,comp].join('|');
    if (key===equivalentKey) return;
    equivalentKey=key;
    const rows=[4,5.6,8,11,16,22].map(f=>{
      const duration=closest(TIMES,clamp(exposureSeconds(ev,f,iso,comp),1/16000,30));
      const row=document.createElement('tr');
      if(f===aperture) row.className='current';
      for(const value of [fmtF(f),fmtTime(duration),iso]){
        row.insertCell().textContent=String(value);
      }
      return row;
    });
    $('equivalents').replaceChildren(...rows);
  }
  for(const id of ['reading-details','equivalent-details']) $(id).addEventListener('toggle',renderEquivalents);
  function drawHistogram(bins){
    const w=graph.canvas.width,h=graph.canvas.height;
    graph.clearRect(0,0,w,h);
    const peak=Math.max(1,...bins);
    for(let i=0;i<bins.length;i++){
      const bh=(bins[i]/peak)*(h-6);
      graph.fillStyle=i>=29?'#ff9d64':i<=2?'#7aafdb':'#f5cf64';
      graph.fillRect(i*w/bins.length,h-bh,w/bins.length-1,bh);
    }
  }
  function analyze(){
    const video=$('camera');if(!stream||video.readyState<2||(frozen&&!$('reading-details').open))return;
    try{
      // Ritaglia il centro del fotogramma nello stesso rapporto mostrato dal video.
      const vw=video.videoWidth,vh=video.videoHeight;
      const cropW=vw/zoom,cropH=vh/zoom;
      context.drawImage(video,(vw-cropW)/2,(vh-cropH)/2,cropW,cropH,0,0,canvas.width,canvas.height);const data=context.getImageData(0,0,canvas.width,canvas.height).data;const metering=$('metering').value,bins=new Array(32).fill(0),samples=[];let high=0,low=0,total=0;
      for(let y=0;y<canvas.height;y+=2){for(let x=0;x<canvas.width;x+=2){let nx=(x-canvas.width/2)/(canvas.width/2),ny=(y-canvas.height/2)/(canvas.height/2),radius=Math.sqrt(nx*nx+ny*ny);if(metering==='center'&&radius>0.52)continue;if(metering==='spot'&&Math.hypot(x/canvas.width-spot.x,y/canvas.height-spot.y)>0.075)continue;const i=(y*canvas.width+x)*4;const lum=(.2126*data[i]+.7152*data[i+1]+.0722*data[i+2])/255;samples.push(lum);bins[Math.min(31,Math.floor(lum*32))]++;total++;if(lum>.95)high++;if(lum<.05)low++;}}
      if(!total)return;samples.sort((a,b)=>a-b);const median=samples[Math.floor(samples.length/2)];
      if(frozen){if($('reading-details').open)drawHistogram(bins);return;}
      last={median,high:100*high/total,low:100*low/total};
      if(baseline===null) baseline=median;
      setText('median',(median*100).toFixed(1)+'%');
      setText('highlights',last.high.toFixed(1)+'%');
      setText('shadows',last.low.toFixed(1)+'%');
      if($('reading-details').open)drawHistogram(bins);
      recalculate();
    }catch(err){cameraStatus('Analisi video non disponibile: '+err.message);}
  }
  function cameraStatus(message) {
    setText('camera-status',message);
    $('camera-status').hidden=!message;
  }
  function cameraBusyUI(busy){
    cameraBusy=busy;
    setText('camera-toggle',busy?'Avvio fotocamera…':stream?'Ferma fotocamera':'Avvia fotocamera');
    $('camera-toggle').disabled=busy;
    $('switch-camera').disabled=busy||!stream;
    $('camera-device').disabled=busy||!stream||$('camera-device').options.length<2;
    $('freeze-reading').disabled=busy||!stream;
    updateCalibrationControls();
  }
  function cameraLabel(d,i){
    // Mostriamo SOLO il nome riportato da Safari: non deduciamo falsi sensori fisici.
    return d.label?.trim()||('Sorgente video '+(i+1));
  }
  async function refreshCameraDevices(){
    const sel=$('camera-device');
    if(!navigator.mediaDevices?.enumerateDevices){
      $('device-status').textContent='Questo Safari non consente di elencare le sorgenti video.';
      cameraBusyUI(cameraBusy);return;
    }
    try{
      const devices=(await navigator.mediaDevices.enumerateDevices()).filter(d=>d.kind==='videoinput');
      const actual=stream?.getVideoTracks()[0]?.getSettings()?.deviceId||selectedCameraId;
      sel.replaceChildren();
      if(!devices.length){
        sel.add(new Option('Nessuna fotocamera elencata',''));
        $('device-status').textContent='Nessuna sorgente alternativa rilevata. Puoi provare Inverti.';
      }else{
        devices.forEach((device,i)=>sel.add(new Option(cameraLabel(device,i),device.deviceId||'')));
        let selected=devices.find(d=>d.deviceId&&d.deviceId===actual);
        if(!selected&&devices.length===1)selected=devices[0];
        if(selected)sel.value=selected.deviceId;
        else sel.selectedIndex=0;
        $('device-status').textContent=devices.length+' sorgent'+(devices.length===1?'e video disponibile':'i video disponibili')+'. Seleziona una voce per cambiare inquadratura; Safari potrebbe raggruppare più lenti.';
      }
      cameraBusyUI(cameraBusy);
    }catch(e){
      $('device-status').textContent='Impossibile elencare le fotocamere: '+e.message;
    }
  }
  function stopCamera(){
    cameraRequest += 1;
    if(loop){clearInterval(loop);loop=null;}
    if(stream){stream.getTracks().forEach(track=>track.stop());stream=null;}
    const video=$('camera');
    video.pause();
    video.srcObject=null;
    $('camera-live').hidden=true;
    setText('camera-pill','Video spento');
    $('camera-pill').classList.remove('active');
    zoomSlider.disabled=true;
    last=null;
    baseline=null;
    calibration=null;
    setFrozen(false);
    for(const id of ['median','highlights','shadows']) setText(id,'—');
    graph.clearRect(0,0,graph.canvas.width,graph.canvas.height);
    cameraBusyUI(false);
    renderReferences();
  }
  async function startCamera(deviceId=''){
    if(cameraBusy||stream)return;
    if(!navigator.mediaDevices?.getUserMedia){
      cameraStatus('Per usare la fotocamera apri l’app in un browser compatibile tramite HTTPS.');
      return;
    }
    const request=++cameraRequest;
    cameraBusyUI(true);
    cameraStatus('Richiesta di accesso alla fotocamera.');
    try{
      const constraints=deviceId
        ? {deviceId:{exact:deviceId},width:{ideal:1280},height:{ideal:720}}
        : {facingMode:{ideal:facing},width:{ideal:1280},height:{ideal:720}};
      const newStream=await navigator.mediaDevices.getUserMedia({audio:false,video:constraints});
      if(request!==cameraRequest){
        newStream.getTracks().forEach(track=>track.stop());
        return;
      }
      stream=newStream;
      const video=$('camera');
      video.srcObject=stream;
      await video.play();
      if(request!==cameraRequest)return;
      const track=stream.getVideoTracks()[0];
      track?.addEventListener('ended',()=>{
        if(stream!==newStream)return;
        stopCamera();
        cameraStatus('Fotocamera interrotta. Puoi riavviarla.');
      });
      selectedCameraId=track?.getSettings()?.deviceId||deviceId||'';
      baseline=null;
      last=null;
        loadCameraCalibration();
      $('camera-live').hidden=false;
      setText('camera-pill','Video attivo');
      $('camera-pill').classList.add('active');
      zoomSlider.disabled=false;
      video.style.transform='scale('+zoom+')';
      loop=window.setInterval(analyze,500);
      updateROI();
      analyze();
      cameraStatus('');
      await refreshCameraDevices();
    }catch(error){
      if(request!==cameraRequest)return;
      stopCamera();
      cameraStatus(error.name==='NotAllowedError'
        ? 'Accesso alla fotocamera negato. Per una stima puoi scegliere una scena.'
        : 'Impossibile avviare la fotocamera ('+error.name+').');
    }finally{
      if(request===cameraRequest)cameraBusyUI(false);
    }
  }
  async function switchToDevice(id){
    if(!id||cameraBusy||!stream)return;
    const oldId=stream.getVideoTracks()[0]?.getSettings()?.deviceId||selectedCameraId;
    if(id===oldId)return;
    // iOS spesso consente una sola sorgente video contemporaneamente.
    stopCamera();selectedCameraId=id;
    await startCamera(id);
    if(!stream){
      cameraStatus('Sorgente non disponibile. Prova ad avviare la fotocamera predefinita.');
      selectedCameraId='';
    }
  }
  function positionSpotMarker(){
    const video=$('camera');const wrap=$('camera-wrap-control');
    if(!stream||!video.videoWidth) return;
    const rect=video.getBoundingClientRect(), outer=wrap.getBoundingClientRect();
    const ratio=video.videoWidth/video.videoHeight;
    const imageWidth=Math.min(rect.width,rect.height*ratio);
    const imageHeight=imageWidth/ratio;
    const px=rect.left+rect.width/2+(spot.x-.5)/zoom*imageWidth;
    const py=rect.top+rect.height/2+(spot.y-.5)/zoom*imageHeight;
    $('roi').style.setProperty('--spot-x',100*clamp((px-outer.left)/outer.width,0,1)+'%');
    $('roi').style.setProperty('--spot-y',100*clamp((py-outer.top)/outer.height,0,1)+'%');
  }
  function updateROI(){
    const metering=$('metering').value;
    $('roi').className='roi roi-'+metering;
    positionSpotMarker();
    $('camera-wrap-control').classList.toggle('spot-enabled',usesSpot());
    $('spot-status').hidden=!usesSpot();
    if(usesSpot()) setText('spot-status','Tocca il punto dell’anteprima da misurare.');
  }
  function setFrozen(value){
    frozen=Boolean(value && stream && lastOut);
    setText('freeze-reading',frozen?'Sblocca lettura':'Blocca lettura');
    $('freeze-reading').setAttribute('aria-pressed',String(frozen));
    $('freeze-reading').classList.toggle('on',frozen);
    $('freeze-reading').disabled=!stream;
    if(!frozen){
      baseline=last?last.median:null;
      recalculate();
    }else{
      setText('confidence','Lettura bloccata');
      updateCalibrationControls();
    }
  }
  $('freeze-reading').addEventListener('click',()=>setFrozen(!frozen));
  function handleSpotTouch(event){
    if(!usesSpot() || !stream) return;
    const video=$('camera');
    const rect=video.getBoundingClientRect();
    const wrap=$('camera-wrap-control').getBoundingClientRect();
    if(!video.videoWidth || !video.videoHeight) return;
    // object-fit:contain + transform:scale(zoom): use visible video image geometry.
    const naturalRatio=video.videoWidth/video.videoHeight;
    const displayedWidth=Math.min(rect.width,rect.height*naturalRatio);
    const displayedHeight=displayedWidth/naturalRatio;
    const dx=(event.clientX-(rect.left+rect.width/2))/displayedWidth;
    const dy=(event.clientY-(rect.top+rect.height/2))/displayedHeight;
    // Coordinates on the CROPPED sampling canvas (after the digital zoom).
    spot.x=clamp(0.5+dx*zoom,0.01,0.99);
    spot.y=clamp(0.5+dy*zoom,0.01,0.99);
    // Display the marker in the visible preview, matching the sampling position.
    const markerX=clamp(event.clientX-wrap.left,0,wrap.width);
    const markerY=clamp(event.clientY-wrap.top,0,wrap.height);
    $('roi').style.setProperty('--spot-x',100*markerX/wrap.width+'%');
    $('roi').style.setProperty('--spot-y',100*markerY/wrap.height+'%');
    // Non azzerare il riferimento relativo: in caso contrario il cambio di punto
    // viene immediatamente annullato dal nuovo fotogramma di riferimento.
    $('spot-status').textContent='Spot aggiornato: '+Math.round(spot.x*100)+'% orizzontale, '+Math.round(spot.y*100)+'% verticale. Tocca altrove per confrontare la luce.';
    loadCameraCalibration();if(stream)analyze();
  }
  // pointerup supporta il tocco iOS e il mouse; click è il fallback per browser più vecchi.
  let lastPointerAt=0;
  $('camera-wrap-control').addEventListener('pointerup',event=>{
    if(!usesSpot() || !stream)return;
    lastPointerAt=Date.now();
    handleSpotTouch(event);
  });
  $('camera-wrap-control').addEventListener('click',event=>{
    if(Date.now()-lastPointerAt<600)return;
    handleSpotTouch(event);
  });
  $('camera-toggle').addEventListener('click',()=>{
    if(stream){stopCamera();cameraStatus('');}
    else startCamera();
  });
  $('camera-details').addEventListener('toggle',()=>{
    if($('camera-details').open&&stream&&!cameraBusy)refreshCameraDevices();
  });
  $('cal-camera-open').addEventListener('click',()=>{
    window.addEventListener('hashchange',()=>$('camera-toggle').focus(),{once:true});
    location.hash='live';
  });
  $('camera-device').addEventListener('change',event=>switchToDevice(event.target.value));
  $('switch-camera').addEventListener('click',async()=>{
    if(cameraBusy)return;
    facing=facing==='environment'?'user':'environment';
    stopCamera();selectedCameraId='';await startCamera();
  });
  navigator.mediaDevices?.addEventListener?.('devicechange',()=>{
    if(stream&&!cameraBusy)refreshCameraDevices();
  });
  $('metering').addEventListener('change',()=>{
    // Il cambio modalità conserva la lettura precedente per confrontare subito le aree.
    if(last && baseline===null)baseline=last.median;
    updateROI();loadCameraCalibration();if(stream)analyze();
  });
  $('preset').addEventListener('change',()=>{baseline=last?last.median:null;applyPreset($('preset').value);});
  for(const id of ['aperture','iso','comp','target','iso-max','tone-correction'])$(id).addEventListener('change',recalculate);
  $('scene').addEventListener('change',()=>{baseline=last?last.median:null;recalculate();});
  const calibrationKind=$('calibration-kind');
  function calibrationMessage(message='') {
    setText('calibration-message',message);
    $('calibration-message').hidden=!message;
  }
  calibrationKind.addEventListener('change',()=>{
    calibrationMessage();
    $('guided-overview').open=calibrationKind.value!=='single';
    updateCalibrationControls();
  });
  $('calibrate').addEventListener('click',()=>{
    if(!stream||!last||frozen)return;
    const t=Number($('cal-time').value),f=Number($('cal-f').value),iso=Number($('cal-iso').value);
    const ev=Math.log2(f*f/t)-Math.log2(iso/100);
    if(!Number.isFinite(ev))return;
    const reference=calibrationKind.value;
    const key=calibrationKey();
    let persistent;
    if(reference==='single'){
      calibration={ev,median:last.median,zoom,metering:$('metering').value,spotX:spot.x,spotY:spot.y};
      calibrations[key]=calibration;
      persistent=saveCalibrations();
    }else{
      const samples=guidedCurrent();
      samples[reference]={ev,median:last.median,ts:Date.now()};
      guidedSamples[key]=samples;
      persistent=saveGuided();
      calibrationKind.value=STAGES.find(stage=>!samples[stage])||reference;
      $('guided-overview').open=true;
    }
    baseline=last.median;
    renderReferences();
    recalculate();
    calibrationMessage((reference==='single'?'Lettura singola':STAGE_LABEL[reference])+
      ' · EV100 '+ev.toFixed(2)+(persistent?' salvato.':' disponibile per questa sessione.'));
  });
  $('reset-calibration').addEventListener('click',()=>{
    if(calibrationKind.value==='single'){
      delete calibrations[calibrationKey()];
      delete calibrations[cameraKey()];
      saveCalibrations();
    }else{
      if(!window.confirm('Rimuovere le scene guidate di questa sorgente, zoom e zona?'))return;
      delete guidedSamples[calibrationKey()];
      saveGuided();
    }
    loadCameraCalibration();
    calibrationMessage('Riferimento rimosso.');
  });
  $('copy-settings').addEventListener('click',async()=>{if(!lastOut)return;$('copy-feedback').hidden=false;const o=lastOut;const val=`Nikon Z6 III | M | ${fmtTime(o.shutterSeconds)} | ${fmtF(o.aperture)} | ISO ${o.iso} | EV100 ${o.ev.toFixed(2)} | Comp. ${o.comp.toFixed(2)} EV | ${o.source}`;try{await navigator.clipboard.writeText(val);$('copy-feedback').textContent='Valori copiati negli appunti.';}catch(e){$('copy-feedback').textContent='Copia automatica non disponibile: seleziona manualmente i valori mostrati.';}});
  $('send-scriptable').addEventListener('click',()=>{if(!lastOut)return;const o=lastOut;const query=new URLSearchParams({ev:o.ev.toFixed(3),iso:String(o.iso),aperture:String(o.aperture),shutter:String(o.shutterSeconds)});window.location.href='scriptable:///run/Nikon%20Live%20Import?'+query.toString();});
  window.addEventListener('pagehide',stopCamera);
  applyPreset('travel');
  renderReferences();
  updateROI();
  if('serviceWorker'in navigator&&window.isSecureContext)navigator.serviceWorker.register('./sw.js').catch(()=>{});
})();
