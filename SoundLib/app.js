(function(){
  "use strict";
  const E=globalThis.SoundLibGWAVE8, historical=globalThis.SoundLibPresets, aliases=globalThis.SoundLibAliases||{};
  const $=id=>document.getElementById(id), esc=s=>String(s??"").replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
  const specs=[
    ["GECHO","Echo passes (4-bit). Zero wraps to 256.","Echo passes",15],
    ["GCCNT","Waveform cycles at each period (4-bit). Zero wraps to 256.","Cycles per period",15],
    ["GECDEC","Waveform decay subtractions at the end of each echo (4-bit).","Decay per echo",15],
    ["PRDECA","Initial waveform pre-decay, subtracting original sample >> 4 per count.","Pre-decay",255],
    ["GDFINC","Signed delta frequency increment. Added modulo 256 to FOFSET after a sweep.","Freq. increment",255],
    ["GDCNT","Frequency sweep counter; if GDFINC≠0, zero wraps to 256.","Sweep count",255],
    ["FOFSET","Initial frequency-offset byte, interpreted using GDFINC sign.","Initial offset",255]
  ];
  const inputFor=i=>$("param"+i);
  const clone=x=>JSON.parse(JSON.stringify(x));let customs=[];
  try{const saved=JSON.parse(localStorage.getItem("soundlib.custom.v1")||"[]");if(Array.isArray(saved))customs=saved.filter(p=>{try{E.validate(p);return typeof p.id==="string"&&p.id.startsWith("custom:")}catch{return false}})}catch{}
  let mode="hex",selected=null,baseline=null,cache=null,audioCtx=null,gain=null,source=null,refAudio=null,runId=0,liveLoaded=false,liveLoading=null;
  function status(s,error=false){$("status").textContent=s;$("status").dataset.error=String(error)}
  function array(s){return E.bytes(s)}
  function safeParse(text,i){
    text=String(text).trim();
    if(mode==="hex"){
      const t=text.replace(/^\$/,"").replace(/^0x/i,"");if(!/^[0-9a-f]{1,2}$/i.test(t))throw Error(specs[i][0]+": enter a hexadecimal byte.");
      return parseInt(t,16);
    }
    if(!/^-?\d+$/.test(text))throw Error(specs[i][0]+": enter a decimal integer.");
    let v=Number(text);if(i===4&&v>=-128&&v<0)v+=256;return v;
  }
  function paramText(v,i){return mode==="hex"?E.hex(v):String(i===4&&v>=128?v-256:v)}
  function params(){
    const p=[];
    for(let i=0;i<7;i++){
      const el=inputFor(i);
      try{const v=safeParse(el.value,i);if(v<0||v>specs[i][3])throw Error(specs[i][0]+": range 0–"+specs[i][3]+(i<3?" (00–0F).":"."));
        el.removeAttribute("aria-invalid");p.push(v)}
      catch(err){el.setAttribute("aria-invalid","true");throw err}
    }
    return p;
  }
  function dataBytes(id,min,max){
    const el=$(id);try{let a=array(el.value);if(a.length<min||a.length>max)throw Error((id==="waveBytes"?"Waveform":"Period")+" needs "+min+"–"+max+" bytes.");
      el.removeAttribute("aria-invalid");return a
    }catch(e){el.setAttribute("aria-invalid","true");throw e}
  }
  function getClock(){return $("clock").value==="custom"?Number($("customClock").value):Number($("clock").value)}
  function getInput(){return E.validate({parameters:params(),waveform:dataBytes("waveBytes",1,80),period:dataBytes("periodBytes",1,255),clock:getClock()})}
  function key(i){return JSON.stringify([i.parameters,i.waveform,i.period,i.clock,Number($("rate").value),Number($("duration").value)])}
  function baseKey(i){return JSON.stringify([i.parameters,i.waveform,i.period,i.clock])}
  function editKey(){return baseKey(getInput())}
  function setupParams(){
    $("paramGrid").innerHTML=specs.map((x,i)=>'<div class="param" id="paramBox'+i+'" title="'+esc(x[1])+'"><label for="param'+i+'">'+x[0]+'</label><input id="param'+i+'" type="text" inputmode="'+(i<3?"text":"text")+'" autocomplete="off" spellcheck="false" aria-label="'+x[0]+'"><small>'+esc(x[2])+'</small></div>').join("");
    for(let i=0;i<7;i++)inputFor(i).addEventListener("input",changed);
  }
  function setMode(next){try{const a=params();mode=next;for(let i=0;i<7;i++)inputFor(i).value=paramText(a[i],i);$("hexMode").setAttribute("aria-pressed",String(mode==="hex"));$("decMode").setAttribute("aria-pressed",String(mode==="dec"));changed(false)}catch(e){status(e.message,true)}}
  function updateGroups(){
    const groups=new Map();for(const p of historical)groups.set(p.group,p.groupSize);
    const old=$("group").value;$("group").replaceChildren(new Option("All period groups","all"),new Option("My custom presets","custom"),new Option("Shared period tables only","shared"));
    for(const [k,n] of [...groups].sort((a,b)=>a[0].localeCompare(b[0])))$("group").add(new Option(k+" ("+n+")",k));$("group").value=[...$("group").options].some(x=>x.value===old)?old:"all";
  }
  function listPresets(){
    const q=$("search").value.trim().toLowerCase(),g=$("group").value,all=[...customs,...historical];const target=aliases[q]||null;
    const items=all.filter(p=>{
      if(g==="custom"&&!p.id.startsWith("custom:"))return false;
      if(g==="shared"&&!(p.groupSize>1))return false;
      if(g!=="all"&&g!=="custom"&&g!=="shared"&&p.group!==g)return false;
      const s=[p.id,p.label,p.group,...(p.games||[])].join(" ").toLowerCase();
      return !q||p.id===target||q.split(/\s+/).every(t=>s.includes(t));
    });
    $("presetCount").textContent=String(items.length);
    let last="",html="";
    for(const p of items){
      const group=p.id.startsWith("custom:")?"Custom presets":(p.groupSize>1?p.group+" · "+p.groupSize+" presets":"Individual period tables");
      if(group!==last){html+='<div class="preset-group-title">'+esc(group)+'</div>';last=group}
      html+='<button class="preset-item" type="button" data-preset="'+esc(p.id)+'" aria-current="'+String(p.id===selected?.id)+'"><strong>'+esc(p.id)+'</strong><span>'+esc(p.label||"Historical preset")+'</span></button>';
    }
    $("presetList").innerHTML=html||'<div class="preset-group-title">No matching presets</div>';
  }
  function displayPreset(p){
    const valid=E.validate(p);
    stopAudio(false);cache=null;selected=clone(p);baseline=clone(valid);
    $("presetID").textContent=p.id+(p.group?" · "+p.group:"");
    $("presetName").textContent=p.label||"Historical sound";
    $("presetGames").textContent=p.games?.length?p.games.join(" · "):p.id.startsWith("custom:")?"User-created preset":"Source-only vector; command not confirmed";
    for(let i=0;i<7;i++)inputFor(i).value=paramText(valid.parameters[i],i);
    $("waveBytes").value=E.hexBytes(valid.waveform);$("periodBytes").value=E.hexBytes(valid.period);
    $("clock").value=[894886,895000,1000000].includes(valid.clock)?String(valid.clock):"custom";$("customClock").value=String(valid.clock);$("customClockField").hidden=$("clock").value!=="custom";
    $("playReference").disabled=!p.reference?.path;$("dirty").hidden=true;$("reset").disabled=true;
    listPresets();changed(false);clearOutput();status("Preset loaded. Press Play to audition.");
  }
  function findPreset(id){id=aliases[id]||id;return customs.find(x=>x.id===id)||historical.find(x=>x.id===id)}
  function getCanvas(canvas){const dpr=Math.min(2,window.devicePixelRatio||1),r=canvas.getBoundingClientRect(),w=Math.max(1,r.width),h=Math.max(1,r.height);if(canvas.width!==Math.round(w*dpr)||canvas.height!==Math.round(h*dpr)){canvas.width=Math.round(w*dpr);canvas.height=Math.round(h*dpr)}
    const ctx=canvas.getContext("2d");ctx.setTransform(dpr,0,0,dpr,0,0);return{ctx,w,h}}
  function canvasGrid(canvas,bars=false){
    const {ctx,w,h}=getCanvas(canvas),left=29,right=10,top=10,bottom=22,px=w-left-right,py=h-top-bottom;
    ctx.clearRect(0,0,w,h);ctx.fillStyle="#f8fbfd";ctx.fillRect(0,0,w,h);
    ctx.font="10px Consolas, monospace";ctx.textBaseline="middle";ctx.strokeStyle="#dce6ed";ctx.fillStyle="#75899a";ctx.lineWidth=1;
    for(const v of [255,192,128,64,0]){const y=top+(255-v)*py/255;ctx.beginPath();ctx.moveTo(left,y);ctx.lineTo(w-right,y);ctx.stroke();ctx.fillText(E.hex(v),5,y)}
    return{ctx,w,h,left,right,top,bottom,px,py};
  }
  function drawData(canvas,data,period=false){
    const a=canvasGrid(canvas),{ctx,w,h,left,top,px,py}=a;
    const step=px/data.length,y=v=>top+(255-v)*py/255;
    const dx=i=>left+i*step;ctx.strokeStyle="#a1b9ca";ctx.lineWidth=.7;
    for(let i=0;i<=Math.min(16,data.length);i++){let x=left+px*i/Math.min(16,data.length);ctx.beginPath();ctx.moveTo(x,top);ctx.lineTo(x,top+py);ctx.stroke()}
    ctx.fillStyle=period?"#5b879f":"#27779d";
    if(period){
      for(let i=0;i<data.length;i++){let yy=y(data[i]),bw=Math.max(.5,Math.min(step-1,step*.72));ctx.fillRect(dx(i)+(step-bw)/2,yy,bw,Math.max(1,top+py-yy));}
    }else{
      ctx.strokeStyle="#236f98";ctx.lineWidth=2;ctx.beginPath();ctx.moveTo(left,y(data[0]));
      for(let i=0;i<data.length;i++){ctx.lineTo(dx(i),y(data[i]));ctx.lineTo(dx(i+1),y(data[i]))}ctx.stroke();
      if(data.length<=40)for(let i=0;i<data.length;i++){ctx.beginPath();ctx.arc(dx(i)+step/2,y(data[i]),2.7,0,Math.PI*2);ctx.fill()}
    }
    ctx.fillStyle="#75899a";ctx.textBaseline="top";ctx.fillText("0",left,top+py+7);ctx.textAlign="right";ctx.fillText(String(data.length-1),left+px,top+py+7);ctx.textAlign="left";
  }
  function drawOutput(pcm){
    const canvas=$("outputCanvas"),{ctx,w,h}=getCanvas(canvas);ctx.clearRect(0,0,w,h);ctx.fillStyle="#f8fbfd";ctx.fillRect(0,0,w,h);
    ctx.strokeStyle="#d6e2eb";ctx.beginPath();ctx.moveTo(0,h/2);ctx.lineTo(w,h/2);ctx.stroke();
    if(!pcm?.length){ctx.fillStyle="#71889a";ctx.font="12px system-ui";ctx.textAlign="center";ctx.textBaseline="middle";ctx.fillText("Generated audio waveform",w/2,h/2-13);ctx.textAlign="left";return}
    const width=Math.floor(w),y=v=>4+(255-v)*(h-8)/255;ctx.strokeStyle="#286e96";ctx.lineWidth=1;ctx.beginPath();
    for(let x=0;x<width;x++){
      let a=Math.floor(x*pcm.length/width),b=Math.min(pcm.length,Math.max(a+1,Math.floor((x+1)*pcm.length/width))),lo=255,hi=0;
      for(let i=a;i<b;i++){if(pcm[i]<lo)lo=pcm[i];if(pcm[i]>hi)hi=pcm[i]}
      ctx.moveTo(x+.5,y(hi));ctx.lineTo(x+.5,y(lo));
    }ctx.stroke();
  }
  function clearOutput(){cache=null;drawOutput(null);$("metrics").textContent="Render a preset to see the output waveform and timing."}
  function changed(mark=true){
    try{
      const i=getInput();const modified=baseline&&baseKey(i)!==baseKey(baseline);$("dirty").hidden=!modified;$("reset").disabled=!modified;
      for(let j=0;j<7;j++)$("paramBox"+j).classList.toggle("edited",!!baseline&&baseline.parameters[j]!==i.parameters[j]);
      $("waveLength").textContent=i.waveform.length+" bytes";$("periodLength").textContent=i.period.length+" bytes";
      drawData($("waveCanvas"),i.waveform);drawData($("periodCanvas"),i.period,true);
      $("assembly").value=E.assembly(i,$("asmLabel").value);
      if(cache&&cache.key!==key(i))clearOutput();
      if(mark&&mark!==false)status(source||refAudio?"Parameters edited. Press Play to restart with new values.":"Parameters ready to render.");
    }catch(e){status(e.message,true);$("dirty").hidden=false;$("reset").disabled=false;clearOutput()}
  }
  function editCanvas(canvas,id,isPeriod){
    let dragging=false,last=null;
    const point=e=>{
      const a=dataBytes(id,1,isPeriod?255:80),r=canvas.getBoundingClientRect(),px=r.width-39,py=r.height-32;
      const x=Math.max(0,Math.min(a.length-1,Math.floor((e.clientX-r.left-29)/px*a.length))),v=Math.min(255,Math.max(0,Math.round(255*(1-(e.clientY-r.top-10)/py))));
      if(last&&last.x!==x){let s=Math.min(last.x,x),t=Math.max(last.x,x);for(let j=s;j<=t;j++)a[j]=Math.round(last.v+(v-last.v)*(j-last.x)/(x-last.x))}a[x]=v;last={x,v};$(id).value=E.hexBytes(a);changed(false);
    };
    canvas.addEventListener("pointerdown",e=>{if(e.button!==0&&e.pointerType==="mouse")return;try{dragging=true;last=null;canvas.setPointerCapture(e.pointerId);point(e)}catch(err){dragging=false;status(err.message,true)}});
    canvas.addEventListener("pointermove",e=>{if(dragging)try{point(e)}catch(err){dragging=false;status(err.message,true)}});
    const end=()=>{if(dragging){dragging=false;last=null;changed()}};canvas.addEventListener("pointerup",end);canvas.addEventListener("pointercancel",end);canvas.addEventListener("lostpointercapture",end);
  }
  function shape(kind){
    const i=getInput(),n=i.waveform.length;
    const out=Array.from({length:n},(_,j)=>{let f=j/n;switch(kind){case"sine":return Math.round(127.5+127.5*Math.sin(f*2*Math.PI));case"square":return f<.5?255:0;case"triangle":return Math.round(255*(1-Math.abs(f*2-1)));default:return Math.round(255*f)}});
    $("waveBytes").value=E.hexBytes(out);changed()
  }
  function periodShape(kind){
    const a=getInput().period,n=a.length,start=Math.min(...a),end=Math.max(...a);
    let out=kind==="reverse"?a.slice().reverse():kind==="flat"?a.map(()=>a[0]):a.map((_,i)=>Math.round(start+(end-start)*(kind==="rise"?i:Math.max(0,n-1-i))/Math.max(1,n-1)));
    $("periodBytes").value=E.hexBytes(out);changed()
  }
  function stopAudio(update=true){
    runId++;if(source){try{source.port?.postMessage("stop");source.stop?.();source.disconnect?.()}catch{}source=null}
    if(refAudio){refAudio.pause();refAudio.src="";refAudio=null}$("stop").disabled=true;if(update)status("Stopped.");
  }
  async function getAudioContext(){
    if(!audioCtx){const A=window.AudioContext||window.webkitAudioContext;if(!A)throw Error("Web Audio is unavailable in this browser.");audioCtx=new A();gain=audioCtx.createGain();gain.gain.value=Number($("volume").value)/100;gain.connect(audioCtx.destination)}
    await audioCtx.resume();return audioCtx;
  }
  function renderCurrent(){
    const i=getInput(),k=key(i);if(cache?.key===k)return cache.result;
    const rate=Number($("rate").value),maxSeconds=Number($("duration").value),started=performance.now();
    const result=E.render(i,{rate,maxSeconds});cache={key:k,result};drawOutput(result.pcm);
    const fields=[["Time",(result.pcm.length/rate).toFixed(3)+" s"],["DAC writes",result.writes.toLocaleString()],["Cycles",result.cycles.toLocaleString()],["Samples",result.pcm.length.toLocaleString()],["Render",Math.round(performance.now()-started)+" ms"],["Status",result.status==="capped"?"Limit reached":"Returned"]];
    $("metrics").innerHTML=fields.map(([k,v])=>'<span>'+esc(k)+' <strong>'+esc(v)+'</strong></span>').join("");
    return result;
  }
  async function playBuffered(){
    try{
      stopAudio(false);const id=runId;const ctx=await getAudioContext();if(id!==runId)return;
      const r=renderCurrent();if(!r.pcm.length)throw Error("This configuration returns before producing a complete audio sample.");
      const b=ctx.createBuffer(1,r.pcm.length,r.rate),a=b.getChannelData(0);for(let j=0;j<a.length;j++)a[j]=(r.pcm[j]-128)/128;
      const s=ctx.createBufferSource();s.buffer=b;s.connect(gain);source=s;s.onended=()=>{if(source===s&&runId===id){s.disconnect();source=null;$("stop").disabled=true;status(r.status==="capped"?"Playback reached WAV capture limit.":"Playback complete.")}};
      s.start();$("stop").disabled=false;status(r.status==="capped"?"Playing buffered capture (duration limit reached).":"Playing generated WAV samples.");
    }catch(e){status(e.message,true)}
  }
  async function playLive(){
    try{
      const i=getInput();stopAudio(false);const id=runId;const ctx=await getAudioContext();if(id!==runId)return;
      if(!ctx.audioWorklet||typeof AudioWorkletNode==="undefined"||location.protocol==="file:")throw Error("Live playback needs the GitHub Pages HTTPS site or a local HTTP server. Render & play still works locally.");
      status("Starting live sound…");$("stop").disabled=false;
      if(!liveLoaded){liveLoading??=ctx.audioWorklet.addModule(new URL("audio-worklet.js",location.href).href).then(()=>{liveLoaded=true}).catch(e=>{liveLoading=null;throw e});await liveLoading}
      if(id!==runId)return;
      const node=new AudioWorkletNode(ctx,"soundlib-gwave8",{numberOfInputs:0,numberOfOutputs:1,outputChannelCount:[1],processorOptions:{input:i}});
      node.port.onmessage=e=>{if(e.data.type==="ended"&&source===node&&runId===id){node.disconnect();source=null;$("stop").disabled=true;status("Live generator returned ("+e.data.writes.toLocaleString()+" DAC writes).")}};
      node.onprocessorerror=()=>{if(source===node){stopAudio(false);status("Live processor error. Try Render & play.",true)}};
      source=node;node.connect(gain);status("Live synthesis — runs until routine returns or Stop is pressed.");
    }catch(e){stopAudio(false);status(e.message,true)}
  }
  async function playReference(){
    try{
      const p=selected;if(!p?.reference?.path)return;
      stopAudio(false);const id=runId;
      const a=new Audio("../docs/"+p.reference.path);refAudio=a;a.volume=Number($("volume").value)/100;
      a.addEventListener("ended",()=>{if(refAudio===a&&id===runId){refAudio=null;$("stop").disabled=true;status("Reference playback complete.")}});
      a.addEventListener("error",()=>{if(refAudio===a&&id===runId){refAudio=null;$("stop").disabled=true;status("Reference WAV not found. Put SoundLib inside the existing catalog folder.",true)}});
      await a.play();if(id!==runId){a.pause();return}$("stop").disabled=false;status("Playing the existing catalog WAV (unedited reference).");
    }catch(e){if(refAudio){refAudio=null;$("stop").disabled=true}status("Reference playback unavailable. Put SoundLib inside the existing catalog folder.",true)}
  }
  function filename(){return (selected?.id||"soundlib").replace(/[^a-z0-9_-]/gi,"-")}
  function download(data,name,type){const u=URL.createObjectURL(new Blob([data],{type})),a=document.createElement("a");a.href=u;a.download=name;document.body.appendChild(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(u),30000)}
  function exportJSON(){try{const i=getInput();download(JSON.stringify({format:"SoundLib-GWAVE8",version:1,label:selected?.label||"Custom sound",...i},null,2),filename()+".json","application/json");status("Preset JSON exported.")}catch(e){status(e.message,true)}}
  function saveCustom(){
    try{const i=getInput(),name=prompt("Name this custom preset",selected?.label||"My GWAVE8 sound");if(name==null)return;
      const p={id:selected?.id.startsWith("custom:")?selected.id:"custom:"+Date.now(),label:name.trim()||"Custom sound",...i,group:"custom"};
      customs=customs.filter(x=>x.id!==p.id);customs.unshift(p);
      let persistent=true;try{localStorage.setItem("soundlib.custom.v1",JSON.stringify(customs))}catch{persistent=false}
      $("search").value="";$("group").value="custom";displayPreset(p);status(persistent?"Saved in this browser. Export JSON to keep an independent copy.":"Saved for this session. Export JSON to retain it.");
    }catch(e){status(e.message,true)}
  }
  function newPreset(){
    const p={id:"custom:unsaved-"+Date.now(),label:"New GWAVE8 sound",parameters:[1,3,0,0,0,0,0],waveform:[128,218,255,218,128,38,0,38],period:[16,20,24,32,48,64],clock:895000,group:"custom"};
    $("search").value="";$("group").value="all";displayPreset(p);status("New unsaved preset. Edit or save a custom copy.")
  }
  async function importPreset(file){
    if(!file)return;
    try{const p=JSON.parse(await file.text()),i=E.validate(p);$("search").value="";$("group").value="all";displayPreset({id:"custom:imported-"+Date.now(),label:typeof p.label==="string"?p.label:"Imported preset",...i,group:"custom"});status("Imported JSON. Save a custom copy to keep it.")}catch(e){status("Could not import: "+e.message,true)}
    finally{$("importFile").value=""}
  }
  function safe(f){return()=>{try{f()}catch(e){status(e.message,true)}}}
  setupParams();updateGroups();
  $("presetList").addEventListener("click",e=>{const b=e.target.closest("button[data-preset]");if(b){let p=findPreset(b.dataset.preset);if(p)displayPreset(p)}});
  $("search").addEventListener("input",listPresets);$("group").addEventListener("change",listPresets);
  $("hexMode").addEventListener("click",()=>setMode("hex"));$("decMode").addEventListener("click",()=>setMode("dec"));
  for(const id of ["waveBytes","periodBytes","customClock","asmLabel"])$(id).addEventListener("input",changed);
  $("clock").addEventListener("change",()=>{$("customClockField").hidden=$("clock").value!=="custom";changed()});
  for(const id of ["rate","duration"])$(id).addEventListener("change",()=>{clearOutput();changed(false)});
  $("volume").addEventListener("input",()=>{const v=Number($("volume").value)/100;$("volValue").textContent=$("volume").value+"%";if(gain)gain.gain.setTargetAtTime(v,audioCtx.currentTime,.02);if(refAudio)refAudio.volume=v});
  editCanvas($("waveCanvas"),"waveBytes",false);editCanvas($("periodCanvas"),"periodBytes",true);
  document.querySelectorAll("[data-shape]").forEach(b=>b.addEventListener("click",safe(()=>shape(b.dataset.shape))));
  document.querySelectorAll("[data-period]").forEach(b=>b.addEventListener("click",safe(()=>periodShape(b.dataset.period))));
  $("play").addEventListener("click",playBuffered);$("live").addEventListener("click",playLive);$("stop").addEventListener("click",()=>stopAudio());$("playReference").addEventListener("click",playReference);
  $("downloadWav").addEventListener("click",safe(()=>{let r=renderCurrent();if(!r.pcm.length)throw Error("No complete audio sample to export.");download(E.encodeWav(r.pcm,r.rate),filename()+".wav","audio/wav");status("WAV exported"+(r.status==="capped"?" (duration limit reached).":"."))}));
  $("copyAsm").addEventListener("click",async()=>{try{const t=E.assembly(getInput(),$("asmLabel").value);try{await navigator.clipboard.writeText(t)}catch{$("assembly").focus();$("assembly").select();if(!document.execCommand("copy"))throw Error("Select and copy the assembly text manually.")}status("Assembly copied.")}catch(e){status(e.message,true)}});
  $("downloadAsm").addEventListener("click",safe(()=>{download(E.assembly(getInput(),$("asmLabel").value),filename()+".asm","text/plain");status("Assembly exported.")}));
  $("newPreset").addEventListener("click",newPreset);$("savePreset").addEventListener("click",saveCustom);$("exportJSON").addEventListener("click",exportJSON);
  $("reset").addEventListener("click",()=>{if(selected)displayPreset(selected)});$("importPreset").addEventListener("click",()=>$("importFile").click());$("importFile").addEventListener("change",e=>importPreset(e.target.files[0]));
  window.addEventListener("resize",()=>{try{const i=getInput();drawData($("waveCanvas"),i.waveform);drawData($("periodCanvas"),i.period,true);drawOutput(cache?.result.pcm)}catch{}});
  const requested=new URLSearchParams(location.search).get("preset");
  // Default to our original test pair so the reader recognizes the preset.
  displayPreset(findPreset(requested||"gwave8:44")||historical[0]);
})();
