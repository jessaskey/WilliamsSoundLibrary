/* SoundLib 6800/6802 interpreter. Cycle timing and board model follow the
   previously validated C reference capture harness. No analog/CVSD emulation. */
(function(root){
"use strict";
const C=1,V=2,Z=4,N=8,I=16,H=32, u8=v=>v&255,u16=v=>v&65535,s8=v=>v&128?v-256:v;
class CPU {
 constructor(capsule){
  this.m=new Uint8Array(65536).fill(255);this.valid=new Uint8Array(65536);
  this.pia=capsule.pia;this.ram=capsule.ram;this.swap=this.pia===0x2000;
  this.playball=!!capsule.playball;this.sinistar=!!capsule.sinistar;
  this.m.fill(0,0,this.ram);this.valid.fill(1,0,this.ram);
  for(const [address,hex] of capsule.segments){const data=hex.match(/../g).map(s=>parseInt(s,16));this.m.set(data,address);this.valid.fill(1,address,address+data.length);}
  this.a=this.b=this.x=this.sp=this.pc=this.ora=this.orb=this.ddra=this.ddrb=this.cra=this.crb=this.dac=0;
  this.inp=255;this.cc=I|192;this.cycles=0;this.writes=0;this.changes=0;this.waiting=false;this.record=false;
 }
 nz8(v){this.cc=(this.cc&~(N|Z))|(v===0?Z:0)|(v&128?N:0)}
 nz16(v){this.cc=(this.cc&~(N|Z))|(v===0?Z:0)|(v&32768?N:0)}
 logic(v){this.cc&=~V;this.nz8(v)}
 add(a,b,cy){let t=a+b+cy,r=u8(t);this.cc&=~(H|C|V|N|Z);if(t>255)this.cc|=C;if((a&15)+(b&15)+cy>15)this.cc|=H;if(~(a^b)&(a^r)&128)this.cc|=V;this.nz8(r);return r}
 sub(a,b,cy){let t=a-b-cy,r=u8(t);this.cc&=~(C|V|N|Z);if(t&256)this.cc|=C;if((a^b)&(a^r)&128)this.cc|=V;this.nz8(r);return r}
 rd(a){a=u16(a);if(a===this.pia)return this.cra&4?this.swap?this.inp:(this.ora&this.ddra)|(255&~this.ddra):this.ddra;
  if(a===this.pia+1)return this.cra;if(a===this.pia+2)return this.crb&4?(this.orb&this.ddrb)|((this.swap?255:this.inp)&~this.ddrb):this.ddrb;
  if(a===this.pia+3)return this.crb;return this.m[a]}
 dacWrite(d){if(this.record){this.writes++;this.changes+=+(d!==this.dac)}this.dac=d}
 wr(a,v){a=u16(a);v=u8(v);if(a===this.pia){if(this.cra&4){this.ora=v;if(!this.swap)this.dacWrite(this.ora&this.ddra)}else this.ddra=v;return}
  if(a===this.pia+1){this.cra=v&63;return}if(a===this.pia+2){if(this.crb&4){this.orb=v;if(this.swap)this.dacWrite(this.orb&this.ddrb)}else this.ddrb=v;return}
  if(a===this.pia+3){this.crb=v&63;return}if(a<this.ram)this.m[a]=v}
 word(a){return (this.rd(a)<<8)|this.rd(a+1)}
 wword(a,v){this.wr(a,v>>8);this.wr(a+1,v)}
 fetch(){let v=this.m[this.pc];this.pc=u16(this.pc+1);return v}
 fword(){return (this.fetch()<<8)|this.fetch()}
 push(v){this.wr(this.sp,v);this.sp=u16(this.sp-1)}
 pull(){this.sp=u16(this.sp+1);return this.rd(this.sp)}
 push16(v){this.push(v);this.push(v>>8)}
 pull16(){return (this.pull()<<8)|this.pull()}
 irq(vec){this.push16(this.pc);this.push16(this.x);this.push(this.a);this.push(this.b);this.push(this.cc|192);this.cc|=I;this.pc=this.word(vec);this.waiting=false;this.cycles+=12}
 unary(k,v){let r=v,c=this.cc&C;
  switch(k){
   case 0:r=u8(-v);this.cc&=~(N|Z|V|C);if(v)this.cc|=C;if(v===128)this.cc|=V;this.nz8(r);break;
   case 3:r=u8(~v);this.cc&=~(N|Z|V|C);this.cc|=C;this.nz8(r);break;
   case 4:r=v>>1;this.cc&=~(N|Z|V|C);if(v&1)this.cc|=C|V;this.nz8(r);break;
   case 6:case 7:case 8:case 9:r=k===6?(v>>1)|(c?128:0):k===7?(v>>1)|(v&128):u8((v<<1)|(k===9&&c?1:0));this.cc&=~(N|Z|V|C);if(v&(k<8?1:128))this.cc|=C;this.nz8(r);if(!!(this.cc&N)!==!!(this.cc&C))this.cc|=V;break;
   case 10:r=u8(v-1);this.cc&=~(N|Z|V);if(v===128)this.cc|=V;this.nz8(r);break;
   case 12:r=u8(v+1);this.cc&=~(N|Z|V);if(v===127)this.cc|=V;this.nz8(r);break;
   case 13:this.cc&=~(N|Z|V|C);this.nz8(v);return -1;
   case 15:r=0;this.cc&=~(N|V|C);this.cc|=Z;break;
   default:return -2;
  }return r;
 }
 step(){
  const at=this.pc,o=this.fetch();let cy=2,adr=0,v,r,k=o&15,mode=(o>>4)&3;
  if(at>=this.ram&&!this.valid[at])throw Error('Execution left the captured routine at $'+at.toString(16).toUpperCase());
  const fault=()=>{throw Error('Unsupported 6800 opcode $'+o.toString(16).toUpperCase()+' at $'+at.toString(16).toUpperCase())};
  if(o>=32&&o<=47){
   let off=s8(this.fetch()),c=!!(this.cc&C),z=!!(this.cc&Z),n=!!(this.cc&N),v=!!(this.cc&V),take;
   switch(k){case 0:take=true;break;case 1:take=false;break;case 2:take=!(c||z);break;case 3:take=c||z;break;case 4:take=!c;break;case 5:take=c;break;case 6:take=!z;break;case 7:take=z;break;case 8:take=!v;break;case 9:take=v;break;case 10:take=!n;break;case 11:take=n;break;case 12:take=n===v;break;case 13:take=n!==v;break;case 14:take=!(z||n!==v);break;case 15:take=z||n!==v;break}
   if(take)this.pc=u16(this.pc+off);cy=4;
  }else if(o>=64&&o<128){
   if(mode===2){adr=u16(this.x+this.fetch());cy=7}else if(mode===3){adr=this.fword();cy=6}
   if(k===14&&mode>=2){this.pc=adr;cy=mode===2?4:3}
   else{v=mode===0?this.a:mode===1?this.b:this.rd(adr);r=this.unary(k,v);if(r===-2)fault();else if(r>=0){if(mode===0)this.a=r;else if(mode===1)this.b=r;else this.wr(adr,r)}}
  }else if(o>=128){
   const isB=o>=192,acc=isB?'b':'a';cy=mode===0?2:mode===1?3:mode===2?5:4;
   if(k===13&&!isB){if(mode===0){let off=s8(this.fetch());this.push16(this.pc);this.pc=u16(this.pc+off);cy=8}
    else{adr=mode===1?this.fetch():mode===2?u16(this.x+this.fetch()):this.fword();this.push16(this.pc);this.pc=adr;cy=mode===1?7:mode===2?8:9}}
   else if(k===12&&!isB){let w=mode===0?this.fword():this.word(mode===1?this.fetch():mode===2?this.x+this.fetch():this.fword());let t=u16(this.x-w),ah=this.x>>8,bh=w>>8,rr=u8(ah-bh);this.cc&=~(N|Z|V);if(!t)this.cc|=Z;if(rr&128)this.cc|=N;if((ah^bh)&(ah^rr)&128)this.cc|=V;cy++}
   else if(k===14||k===15){let reg=isB?'x':'sp';if(mode===0){if(k===15)fault();this[reg]=this.fword()}
    else{adr=mode===1?this.fetch():mode===2?u16(this.x+this.fetch()):this.fword();if(k===14)this[reg]=this.word(adr);else this.wword(adr,this[reg])}this.cc&=~V;this.nz16(this[reg]);cy+=k===14?1:2}
   else{
    if(mode===0)v=this.fetch();else{adr=mode===1?this.fetch():mode===2?u16(this.x+this.fetch()):this.fword();v=this.rd(adr)}
    let a=this[acc];
    switch(k){
     case 0:this[acc]=this.sub(a,v,0);break;case 1:this.sub(a,v,0);break;case 2:this[acc]=this.sub(a,v,this.cc&C?1:0);break;
     case 4:this[acc]=a&v;this.logic(this[acc]);break;case 5:this.logic(a&v);break;case 6:this[acc]=v;this.logic(v);break;
     case 7:if(mode===0)fault();this.wr(adr,a);this.logic(a);cy++;break;case 8:this[acc]=a^v;this.logic(this[acc]);break;
     case 9:this[acc]=this.add(a,v,this.cc&C?1:0);break;case 10:this[acc]=a|v;this.logic(this[acc]);break;case 11:this[acc]=this.add(a,v,0);break;default:fault();
    }
   }
  }else switch(o){
   case 1:break;case 6:this.cc=this.a|192;break;case 7:this.a=this.cc|192;break;
   case 8:this.x=u16(this.x+1);this.cc=(this.cc&~Z)|(this.x===0?Z:0);cy=4;break;
   case 9:this.x=u16(this.x-1);this.cc=(this.cc&~Z)|(this.x===0?Z:0);cy=4;break;
   case 10:this.cc&=~V;break;case 11:this.cc|=V;break;case 12:this.cc&=~C;break;case 13:this.cc|=C;break;case 14:this.cc&=~I;break;case 15:this.cc|=I;break;
   case 16:this.a=this.sub(this.a,this.b,0);break;case 17:this.sub(this.a,this.b,0);break;
   case 22:this.b=this.a;this.logic(this.b);break;case 23:this.a=this.b;this.logic(this.a);break;
   case 25:{let cf=0,ms=this.a&240,ls=this.a&15;if(ls>9||(this.cc&H))cf|=6;if(ms>144||(this.cc&C)||(ms>=144&&ls>9))cf|=96;let t=this.a+cf;this.a=u8(t);if(t>255)this.cc|=C;this.nz8(this.a);break}
   case 27:this.a=this.add(this.a,this.b,0);break;
   case 48:this.x=u16(this.sp+1);cy=4;break;case 49:this.sp=u16(this.sp+1);cy=4;break;
   case 50:this.a=this.pull();cy=4;break;case 51:this.b=this.pull();cy=4;break;case 52:this.sp=u16(this.sp-1);cy=4;break;case 53:this.sp=u16(this.x-1);cy=4;break;
   case 54:this.push(this.a);cy=4;break;case 55:this.push(this.b);cy=4;break;case 57:this.pc=this.pull16();cy=5;break;
   case 59:this.cc=this.pull()|192;this.b=this.pull();this.a=this.pull();this.x=this.pull16();this.pc=this.pull16();cy=10;break;
   case 62:this.waiting=true;cy=9;break;case 63:this.irq(0xfffa);cy=0;break;default:fault();
  }
  this.cycles+=cy;return cy;
 }
 park(limit=100000){let rep=0;for(let j=0;j<limit&&!this.waiting;j++){let before=this.pc;this.step();rep=before===this.pc?rep+1:0;if(rep>=3||this.playball&&this.pc===0xb613)return true;}return false}
 boot(){this.pc=this.word(0xfffe);if(!this.park()||(!this.playball&&(this.cc&I)))throw Error('Native reset did not reach idle')}
 setup(spec,bytes){
   // Exact fixed-length table patch, before reset. No writes to code or unrelated data.
   if(spec.patches){let i=0;for(const [address,length] of spec.patches)for(let j=0;j<length;j++){if(!this.valid[address+j])throw Error('Unmapped vector');this.m[address+j]=bytes[i++]}}
   else if(spec.address!=null){for(let j=0;j<bytes.length;j++){if(!this.valid[spec.address+j])throw Error('Unmapped vector');this.m[spec.address+j]=bytes[j]}}
   this.boot();
   if(spec.mode==='vari'){this.m.set(bytes,0x14);this.push16(0x100);this.pc=0xf843;this.direct=true}
   else if(spec.mode==='loader'){this.a=spec.index;this.push16(0x100);this.pc=spec.loader;for(let j=0;j<200000&&this.pc!==0x100&&!this.waiting;j++)this.step();if(this.pc!==0x100)throw Error('Native loader did not return');this.push16(0x100);this.pc=spec.entry;this.direct=true}
   else{
    for(const raw of spec.setup||[]){this.inp=raw;this.irq(0xfff8);if(!this.park())throw Error('Mode command did not return to idle')}
    if(spec.ram03!=null)this.m[3]=spec.ram03;
    this.inp=spec.raw;
   }
   this.record=true;this.cycles=0;this.rep=0;if(!this.direct)this.irq(0xfff8);
 }
 statusAfter(before){this.rep=before===this.pc?this.rep+1:0;
  if(this.direct&&this.pc===0x100)return 'returned';if(this.waiting)return 'wait';
  if(this.rep>=3||(this.sinistar&&this.pc===0xf0cd&&this.m[4]===0)||(this.playball&&this.pc===0xb613&&this.word(0x44)===0xde3f&&this.word(0x3b)===0xde3f&&this.m[0x3a]===0&&this.cycles>1000))return 'idle';return null;
 }
}
// Driver integrates the original DAC's hold time at instruction boundaries.
// A single block always has a finite instruction budget, even for no-DAC loops.
class NativeStream{
 constructor(capsule,spec,parameters,clock,rate=64000,maxSeconds=Infinity){
  this.cpu=new CPU(capsule);this.cpu.setup(spec,parameters);this.rate=rate;this.clock=clock;this.limit=maxSeconds*clock;
  this.pending=0;/* Initial IRQ cycles are not captured by the C reference tick. */this.held=this.cpu.dac;this.phase=0;this.integral=0;this.status=null;this.finished=false;this.samples=0;
 }
 read(n){const out=new Uint8Array(n);let i=0,steps=0;
  while(i<n){
   if(this.pending>0){
    const take=Math.min(this.pending,this.clock-this.phase);this.integral+=take*this.held;this.phase+=take;this.pending-=take;
    if(this.phase===this.clock){out[i++]=Math.floor((this.integral+Math.floor(this.clock/2))/this.clock);this.phase=this.integral=0;this.samples++}
    continue;
   }
   if(this.status){this.finished=true;break}
   if(this.cpu.cycles>=this.limit){this.status='capped';this.finished=true;break}
   if(++steps>Math.max(200000,n*600))throw Error('Native instruction budget exceeded');
   let before=this.cpu.pc,t=this.cpu.cycles;this.held=this.cpu.dac;const tick=this.cpu.step();this.pending=tick*this.rate;this.status=this.cpu.statusAfter(before);
  }
  return out.subarray(0,i)
 }
 get cycles(){return this.cpu.cycles}get writes(){return this.cpu.writes}get changes(){return this.cpu.changes}
}
root.SoundLibCPU={CPU,NativeStream};if(typeof module!=='undefined'&&module.exports)module.exports=root.SoundLibCPU;
})(globalThis);
