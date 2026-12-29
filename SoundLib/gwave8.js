/* SoundLib / GWAVE8: portable, cycle-accounted semantic translation of the
 * user-supplied Williams sound routine. No 6800 ROM image is required.
 * Addresses in comments refer to the Varkon implementation used for the
 * canonical reference captures. Fresh-reset direct GWAVE entry, no IRQ wrapper.
 */
(function(root){
  "use strict";
  const FIELDS=["GECHO","GCCNT","GECDEC","PRDECA","GDFINC","GDCNT","FOFSET"];
  const u8=x=>x&255;
  const hex=x=>u8(x).toString(16).toUpperCase().padStart(2,"0");
  const hexBytes=a=>Array.from(a,hex).join(" ");
  function bytes(value){if(typeof value==="string"){
    const t=value.trim().replace(/\$/g,"").replace(/0x/gi,"").split(/[\s,]+/).filter(Boolean);
    if(t.some(x=>!(/^[0-9a-f]{1,2}$/i.test(x))))throw Error("Use hex bytes (00–FF), separated by spaces or commas.");
    return t.map(x=>parseInt(x,16));
  } if(!Array.isArray(value)&&!ArrayBuffer.isView(value))throw Error("Expected byte array.");return Array.from(value);}
  function validate(input){
    const params=bytes(input.parameters??input.params),waveform=bytes(input.waveform),period=bytes(input.period);
    const check=(v,n)=>{if(v.some(x=>!Number.isInteger(x)||x<0||x>255))throw Error(n+" must contain bytes (0–255).")};
    check(params,"Parameters");check(waveform,"Waveform");check(period,"Period");
    if(params.length!==7||params.slice(0,3).some(x=>x>15))throw Error("GECHO, GCCNT and GECDEC are packed 4-bit fields (00–0F); the remaining fields are 8-bit.");
    if(waveform.length<1||waveform.length>80)throw Error("Waveform must have 1–80 samples (safe original RAM/stack budget).");
    if(period.length<1||period.length>255)throw Error("Period table must have 1–255 bytes.");
    const clock=Number(input.clock??895000);
    if(!Number.isInteger(clock)||clock<100000||clock>4000000)throw Error("E-clock must be 100,000–4,000,000 Hz.");
    return {parameters:params,waveform,period,clock};
  }
  // WVDECA ($FACA): subtract (original sample >> 4) once per decay count,
  // modulo 256. Timing includes the subroutine's RTS, not caller JSR/BSR.
  function decay(w,original,count){
    if(!count)return 11;
    for(let i=0;i<w.length;i++)w[i]=u8(w[i]-(original[i]>>4)*count);
    return 27+w.length*(65+12*count);
  }
  // WVTRAN ($FAB8) including TRANS and return.
  const transferCycles=n=>57+43*n;
  function* events(input){
    const p=validate(input),[echo,count,ecdec,pre,inc,initialSweep,initialOffset]=p.parameters;
    const original=p.waveform,w=original.slice(),period=p.period,negative=!!(inc&128);
    let offset=initialOffset,sweep=initialSweep,begin=0,end=period.length,cycles=0;
    decay(w,original,pre); // loader executes before isolated capture begins
    cycles+=7; // FA23 LDAA + BNE
    let needsScan=offset!==0;
    while(true){
      if(needsScan){
        // GEND50/FOFSET entry ($FA7C): find contiguous legal period range.
        cycles+=10;let found=false,x=begin;
        for(;x<end;){
          const sum=offset+period[x],carry=sum>255,result=u8(sum);
          cycles+=13; // LDAA, TST, BMI
          let good;
          if(!negative){cycles+=9;good=!carry;if(good)cycles+=4;}
          else{cycles+=9;if(result===0)good=false;else{cycles+=4;good=carry;}}
          if(!good){
            cycles+=6; // TSTB + BEQ
            if(found){cycles+=4;break;} // BRA FAA8
          }else{
            cycles+=6;
            if(!found){cycles+=7;begin=x;found=true;}
          }
          x++;cycles+=12;
        }
        if(x===end){
          cycles+=6; // TSTB + BNE
          if(!found)return {cycles:cycles+5};
        }
        end=x;
        cycles+=12; // STX, LDAA, BEQ
        if(ecdec){
          cycles+=8+transferCycles(w.length);
          for(let i=0;i<w.length;i++)w[i]=original[i];
          cycles+=3+8+decay(w,original,pre);
        }
        cycles+=3; // JMP FA27
      }
      cycles+=7; // GECHO -> live echo counter
      let remainingEcho=echo;
      do{
        cycles+=9; // reset live table pointer
        for(let x=begin;;x++){
          cycles+=24; // load period, add FOFSET, compare end, branch
          if(x===end)break;
          const delay=u8(period[x]+offset)||256;
          cycles+=12; // LDAB, INX, STX
          let remainingCount=count;
          do{
            cycles+=3; // LDX #$25
            for(let i=0;i<w.length;i++){
              cycles+=3+6*delay+5; // LDAA, DECA/BNE, LDAA waveform
              yield {cycle:cycles+5,value:w[i]}; // DAC value becomes held after STAA completes
              cycles+=17; // STAA, INX, CPX, BNE
            }
            remainingCount=u8(remainingCount-1);
            cycles+=6;
            if(remainingCount)cycles+=40; // padding + BRA, loop count
          }while(remainingCount);
        }
        cycles+=3+8+decay(w,original,ecdec); // GEND: BSR WVDECA
        remainingEcho=u8(remainingEcho-1);cycles+=10;
      }while(remainingEcho);
      cycles+=7; // fresh-reset flag $09 == 0
      cycles+=7; // load GDFINC, BEQ
      if(!inc)return {cycles:cycles+5};
      sweep=u8(sweep-1);cycles+=10;
      if(!sweep)return {cycles:cycles+5};
      offset=u8(inc+offset);cycles+=3;
      needsScan=true;
    }
  }
  // Streaming zero-order-hold DAC with exact integer time integration. Both
  // the offline WAV and live audio adapters consume the same event generator.
  class PCMStream{
    constructor(input,rate=64000){
      this.input=validate(input);this.rate=rate;this.clock=this.input.clock;
      if(!Number.isInteger(rate)||rate<8000||rate>192000)throw Error("Invalid sample rate.");
      this.generator=events(this.input);this.next=this.generator.next();
      this.held=0;this.time=0;this.writes=0;this.changes=0;this.finished=false;this.samples=0;
    }
    // Each unit is 1/(clock * rate) seconds. No floating drift.
    read(maxSamples){
      const out=new Uint8Array(maxSamples);
      let n=0;
      while(n<maxSamples&&!this.finished){
        const stop=this.time+this.clock;let t=this.time,integral=0;
        while(!this.next.done && this.next.value.cycle*this.rate<stop){
          const edge=this.next.value.cycle*this.rate;
          if(edge>t){integral+=(edge-t)*this.held;t=edge;}
          const v=this.next.value.value;this.writes++;this.changes+=+(v!==this.held);this.held=v;
          this.next=this.generator.next();
        }
        if(this.next.done&&this.next.value.cycles*this.rate<stop){
          this.finished=true;break; // match reference: emit complete samples only
        }
        integral+=(stop-t)*this.held;
        out[n++]=Math.floor((integral+Math.floor(this.clock/2))/this.clock);
        this.time=stop;this.samples++;
      }
      return n===maxSamples?out:out.subarray(0,n);
    }
    get cycles(){return this.next.done?this.next.value.cycles:Math.floor(this.time/this.rate)}
  }
  function trimPCM(pcm,rate){
    if(pcm.length<2)return pcm;
    let start=0,end=pcm.length;
    while(start+1<end&&pcm[start+1]===pcm[0])start++;
    start=Math.max(0,start-Math.floor(rate/200));
    let last=end-1;while(last>start&&pcm[last-1]===pcm[end-1])last--;
    if(end-last>Math.floor(rate/10))end=last+Math.floor(rate/10);
    return pcm.slice(start,end);
  }
  function render(input,{rate=64000,maxSeconds=10,trim=true}={}){
    if(!Number.isFinite(maxSeconds)||maxSeconds<=0||maxSeconds>120)throw Error("WAV limit must be >0 and ≤120 seconds.");
    const stream=new PCMStream(input,rate),all=stream.read(Math.floor(rate*maxSeconds));
    const pcm=trim?trimPCM(all,rate):all;
    return {pcm,rate,cycles:stream.cycles,writes:stream.writes,changes:stream.changes,status:stream.finished||stream.next.done&&stream.next.value.cycles*rate<=stream.time?"returned":"capped",rawSamples:all.length};
  }
  function encodeWav(pcm,rate=64000){
    const n=pcm.length,bytes=new Uint8Array(44+n+(n&1)),dv=new DataView(bytes.buffer);
    const text=(p,s)=>{for(let i=0;i<s.length;i++)bytes[p+i]=s.charCodeAt(i)};
    text(0,"RIFF");dv.setUint32(4,bytes.length-8,true);text(8,"WAVE");text(12,"fmt ");dv.setUint32(16,16,true);dv.setUint16(20,1,true);dv.setUint16(22,1,true);dv.setUint32(24,rate,true);dv.setUint32(28,rate,true);dv.setUint16(32,1,true);dv.setUint16(34,8,true);text(36,"data");dv.setUint32(40,n,true);bytes.set(pcm,44);
    return bytes;
  }
  function assembly(input,label="NEWSND"){
    const {parameters:p,waveform:w,period:t}=validate(input);
    const fcb=a=>"FCB\t"+Array.from(a,x=>"$"+hex(x)).join(",");
    const rows=(a,n=16)=>Array.from({length:Math.ceil(a.length/n)},(_,i)=>"\t"+fcb(a.slice(i*n,i*n+n))).join("\n");
    label=String(label).toUpperCase().replace(/[^A-Z0-9_]/g,"_");if(!/^[A-Z_]/.test(label))label="SND_"+label;
    const vector=[(p[0]<<4)|p[1],p[2]<<4,p[3],p[4],p[5],p[6],t.length,0];
    return "; GWAVE8 standalone slot 0 example; relocate waveform index/period offset\r\n; "+FIELDS.join(", ")+"\r\n"+label+"\t"+fcb(vector)+"\r\n"+label+"_W\t"+fcb([w.length])+"\r\n"+rows(w)+"\r\n"+label+"_P\r\n"+rows(t)+"\r\n";
  }
  const api={FIELDS,hex,hexBytes,bytes,validate,events,PCMStream,render,encodeWav,assembly,trimPCM};
  root.SoundLibGWAVE8=api;if(typeof module!=="undefined"&&module.exports)module.exports=api;
})(globalThis);
