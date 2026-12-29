#include <stdint.h>
#include <stdio.h>
#include <stdlib.h>
#include <string.h>
#include <inttypes.h>
/* 6800-family execution harness for user-supplied ROM dumps.
   PIA ports are modeled for ordinary command IRQ and DAC output only.
   No speech synthesizer or analog output stage. */
enum {C=1,V=2,Z=4,N=8,I=16,H=32};
typedef struct {
 uint8_t m[65536], valid[65536], a,b,cc,ora,orb,ddra,ddrb,cra,crb,inp,dac;
 uint16_t x,sp,pc; uint64_t cycles, writes, changes, lastchange;
 int fault,waiting,record; uint16_t faultpc; uint8_t faultop;
 uint32_t phase,integral,clock,rate; uint8_t *buf; size_t count,cap; 
 unsigned min,max; uint16_t pia,ram,at; int swap,raw,playball,sinistar; uint32_t hits[65536],dacpc[65536],reads[65536]; uint16_t order[65536],firstx[65536]; uint8_t firsta[65536],firstb[65536]; unsigned norder,ca2,cb2;
} CPU;
static void nz8(CPU *p,uint8_t v){p->cc=(p->cc&~(N|Z)) |(v==0?Z:0)|(v&128?N:0);}
static void nz16(CPU *p,uint16_t v){p->cc=(p->cc&~(N|Z)) |(v==0?Z:0)|(v&32768?N:0);}
static void logic(CPU *p,uint8_t v){p->cc&=~V;nz8(p,v);}
static uint8_t add8(CPU*p,uint8_t a,uint8_t b,int cy){
 unsigned t=(unsigned)a+b+cy;uint8_t r=t;
 p->cc&=~(H|C|V|N|Z);
 if(t>255)p->cc|=C;
 if(((a&15)+(b&15)+cy)>15)p->cc|=H;
 if((~(a^b)&(a^r)&128))p->cc|=V;
 nz8(p,r);return r;
}
static uint8_t sub8(CPU*p,uint8_t a,uint8_t b,int cy){
 unsigned t=(unsigned)a-(unsigned)b-cy;uint8_t r=t;
 p->cc&=~(C|V|N|Z); if(t&256)p->cc|=C; if((a^b)&(a^r)&128)p->cc|=V;nz8(p,r);return r;
}
static uint8_t rd(CPU*p,uint16_t a){
 if(a==p->pia)return p->cra&4?(p->swap?p->inp:(p->ora&p->ddra)|(0xff&~p->ddra)):p->ddra;
 if(a==p->pia+1)return p->cra;
 if(a==p->pia+2)return p->crb&4?(p->orb&p->ddrb)|((p->swap?0xff:p->inp)&~p->ddrb):p->ddrb;
 if(a==p->pia+3)return p->crb;
 if(p->record && a>=0xb000 && p->valid[a])p->reads[a]++;
 return p->m[a];
}
static void dac_write(CPU*p,uint8_t d){
 if(p->record){p->writes++;p->dacpc[p->at]++;if(d!=p->dac){p->changes++;p->lastchange=p->cycles;if(d<p->min)p->min=d;if(d>p->max)p->max=d;}}
 p->dac=d;
}
static void wr(CPU*p,uint16_t a,uint8_t v){
 if(a==p->pia){
  if(p->cra&4){p->ora=v;if(!p->swap)dac_write(p,p->ora&p->ddra);}else p->ddra=v;return;
 }
 if(a==p->pia+1){if(p->record && ((p->cra^v)&8))p->ca2++;p->cra=v&63;return;}
 if(a==p->pia+2){
  if(p->crb&4){p->orb=v;if(p->swap)dac_write(p,p->orb&p->ddrb);}else p->ddrb=v;return;
 }
 if(a==p->pia+3){if(p->record && ((p->crb^v)&8))p->cb2++;p->crb=v&63;return;}
 if(a<p->ram){p->m[a]=v;return;}
}
static uint16_t word(CPU*p,uint16_t a){return ((uint16_t)rd(p,a)<<8)|rd(p,a+1);}
static void wword(CPU*p,uint16_t a,uint16_t v){wr(p,a,v>>8);wr(p,a+1,v);}
static uint8_t fetch(CPU*p){return p->m[p->pc++];}
static uint16_t fword(CPU*p){uint16_t a=fetch(p);return (a<<8)|fetch(p);}
static void push(CPU*p,uint8_t v){wr(p,p->sp--,v);}
static uint8_t pull(CPU*p){return rd(p,++p->sp);}
static void push16(CPU*p,uint16_t v){push(p,v);push(p,v>>8);}
static uint16_t pull16(CPU*p){uint16_t hi=pull(p);return (hi<<8)|pull(p);}
static void irq(CPU*p,uint16_t vector){push16(p,p->pc);push16(p,p->x);push(p,p->a);push(p,p->b);push(p,p->cc|0xc0);p->cc|=I;p->pc=word(p,vector);p->waiting=0;p->cycles+=12;}
/* Time integration: average the held DAC over each 1/64000s interval.
   phase is in rational clock ticks; avoids per-write truncation drift. */
static void tick(CPU*p,unsigned cycles,uint8_t prev){
 if(p->record){
  unsigned units=cycles*p->rate;
  while(units){
   unsigned rem=p->clock-p->phase;
   unsigned take=units<rem?units:rem;
   p->integral+=take*prev;p->phase+=take;units-=take;
   if(p->phase==p->clock){
    if(p->count<p->cap)p->buf[p->count++]=(p->integral+p->clock/2)/p->clock;
    p->phase=0;p->integral=0;
   }
  }
 }
 p->cycles+=cycles;
}
static uint8_t unary(CPU*p,unsigned k,uint8_t v,int *st){
 uint8_t r=v;int oldc=p->cc&C;
 switch(k){
 case 0:r=(uint8_t)-v;p->cc&=~(N|Z|V|C);if(v)p->cc|=C;if(v==128)p->cc|=V;nz8(p,r);break;
 case 3:r=~v;p->cc&=~(N|Z|V|C);p->cc|=C;nz8(p,r);break;
 case 4:r=v>>1;p->cc&=~(N|Z|V|C);if(v&1)p->cc|=C|V;nz8(p,r);break;
 case 6:r=(v>>1)|(oldc?128:0);p->cc&=~(N|Z|V|C);if(v&1)p->cc|=C;nz8(p,r);if(!!(p->cc&N)!=!!(p->cc&C))p->cc|=V;break;
 case 7:r=(v>>1)|(v&128);p->cc&=~(N|Z|V|C);if(v&1)p->cc|=C;nz8(p,r);if(!!(p->cc&N)!=!!(p->cc&C))p->cc|=V;break;
 case 8:r=v<<1;p->cc&=~(N|Z|V|C);if(v&128)p->cc|=C;nz8(p,r);if(!!(p->cc&N)!=!!(p->cc&C))p->cc|=V;break;
 case 9:r=(v<<1)|(oldc?1:0);p->cc&=~(N|Z|V|C);if(v&128)p->cc|=C;nz8(p,r);if(!!(p->cc&N)!=!!(p->cc&C))p->cc|=V;break;
 case 10:r=v-1;p->cc&=~(N|Z|V);if(v==128)p->cc|=V;nz8(p,r);break;
 case 12:r=v+1;p->cc&=~(N|Z|V);if(v==127)p->cc|=V;nz8(p,r);break;
 case 13:p->cc&=~(N|Z|V|C);nz8(p,v);*st=0;break;
 case 15:r=0;p->cc&=~(N|V|C);p->cc|=Z;break;
 default:*st=-1;
 }
 return r;
}
static int step(CPU*p){
 uint16_t at=p->pc;uint8_t prev=p->dac,o=fetch(p),v,r;unsigned cy=2;int ok=1;
 p->at=at;if(p->record){if(!p->hits[at]){p->order[p->norder++]=at;p->firsta[at]=p->a;p->firstb[at]=p->b;p->firstx[at]=p->x;}p->hits[at]++;}
 if(at>=p->ram&&!p->valid[at]){p->fault=1;p->faultpc=at;p->faultop=o;return 0;}
 if(o>=0x20&&o<=0x2f){
  int8_t off=fetch(p);int c=!!(p->cc&C),z=!!(p->cc&Z),n=!!(p->cc&N),v=!!(p->cc&V);
  int b[]={1,0,!(c||z),c||z,!c,c,!z,z,!v,v,!n,n,n==v,n!=v,!(z||n!=v),z||n!=v};
  if(b[o&15])p->pc+=off;
  cy=4;
 }else if(o>=0x40&&o<0x80){
  unsigned mode=(o>>4)&3,k=o&15;uint16_t adr=0;int store=1;
  if(mode==2){adr=p->x+fetch(p);cy=7;}else if(mode==3){adr=fword(p);cy=6;}
  if(k==14&&mode>=2){p->pc=adr;cy=mode==2?4:3;}
  else{
   v=mode==0?p->a:mode==1?p->b:rd(p,adr);
   r=unary(p,k,v,&store);
   if(store<0)ok=0;else if(store){if(mode==0)p->a=r;else if(mode==1)p->b=r;else wr(p,adr,r);}
  }
 }else if(o>=0x80){
  unsigned mode=(o>>4)&3,k=o&15,isB=o>=0xc0;uint8_t *acc=isB?&p->b:&p->a;uint16_t adr=0,w=0;
  cy=mode==0?2:mode==1?3:mode==2?5:4;
  if(k==13&&!isB){
   if(mode==0){int8_t off=fetch(p);push16(p,p->pc);p->pc+=off;cy=8;}
   else {adr=mode==1?fetch(p):mode==2?p->x+fetch(p):fword(p);push16(p,p->pc);p->pc=adr;cy=mode==1?7:mode==2?8:9;}
  }else if(k==12&&!isB){
   if(mode==0)w=fword(p);else {adr=mode==1?fetch(p):mode==2?p->x+fetch(p):fword(p);w=word(p,adr);}
   uint16_t t=p->x-w; /* 6800 CPX: N,V from high byte subtraction; Z from full result, C unchanged. */
   uint8_t ah=p->x>>8,bh=w>>8,rr=ah-bh;
   p->cc&=~(N|Z|V);if(t==0)p->cc|=Z;if(rr&128)p->cc|=N;if((ah^bh)&(ah^rr)&128)p->cc|=V;cy++;
  }else if(k==14||k==15){
   uint16_t *reg=isB?&p->x:&p->sp;
   if(mode==0){if(k==15)ok=0;else *reg=fword(p);}
   else{adr=mode==1?fetch(p):mode==2?p->x+fetch(p):fword(p);if(k==14)*reg=word(p,adr);else wword(p,adr,*reg);}
   p->cc&=~V;nz16(p,*reg);cy+=(k==14?1:2);
  }else{
   if(mode==0)v=fetch(p);else{adr=mode==1?fetch(p):mode==2?p->x+fetch(p):fword(p);v=rd(p,adr);}
   switch(k){
    case 0:*acc=sub8(p,*acc,v,0);break;
    case 1:sub8(p,*acc,v,0);break;
    case 2:*acc=sub8(p,*acc,v,p->cc&C?1:0);break;
    case 4:*acc&=v;logic(p,*acc);break;
    case 5:logic(p,*acc&v);break;
    case 6:*acc=v;logic(p,v);break;
    case 7:if(mode==0)ok=0;else{wr(p,adr,*acc);logic(p,*acc);cy++;}break;
    case 8:*acc^=v;logic(p,*acc);break;
    case 9:*acc=add8(p,*acc,v,p->cc&C?1:0);break;
    case 10:*acc|=v;logic(p,*acc);break;
    case 11:*acc=add8(p,*acc,v,0);break;
    default:ok=0;
   }
  }
 }else switch(o){
  case 0x01:break;
  case 0x06:p->cc=p->a|0xc0;break;case 0x07:p->a=p->cc|0xc0;break;
  case 0x08:p->x++;p->cc=(p->cc&~Z)|(p->x==0?Z:0);cy=4;break;
  case 0x09:p->x--;p->cc=(p->cc&~Z)|(p->x==0?Z:0);cy=4;break;
  case 0x0a:p->cc&=~V;break;case 0x0b:p->cc|=V;break;
  case 0x0c:p->cc&=~C;break;case 0x0d:p->cc|=C;break;
  case 0x0e:p->cc&=~I;break;case 0x0f:p->cc|=I;break;
  case 0x10:p->a=sub8(p,p->a,p->b,0);break;case 0x11:sub8(p,p->a,p->b,0);break;
  case 0x16:p->b=p->a;logic(p,p->b);break;case 0x17:p->a=p->b;logic(p,p->a);break;
  case 0x19:{unsigned cf=0,ms=p->a&0xf0,ls=p->a&15;if(ls>9||(p->cc&H))cf|=6;if(ms>0x90||(p->cc&C)||(ms>=0x90&&ls>9))cf|=0x60;unsigned t=p->a+cf;p->a=t;if(t>255)p->cc|=C;nz8(p,p->a);break;}
  case 0x1b:p->a=add8(p,p->a,p->b,0);break;
  case 0x30:p->x=p->sp+1;cy=4;break;case 0x31:p->sp++;cy=4;break;
  case 0x32:p->a=pull(p);cy=4;break;case 0x33:p->b=pull(p);cy=4;break;
  case 0x34:p->sp--;cy=4;break;case 0x35:p->sp=p->x-1;cy=4;break;
  case 0x36:push(p,p->a);cy=4;break;case 0x37:push(p,p->b);cy=4;break;
  case 0x39:p->pc=pull16(p);cy=5;break;
  case 0x3b:p->cc=pull(p)|0xc0;p->b=pull(p);p->a=pull(p);p->x=pull16(p);p->pc=pull16(p);cy=10;break;
  case 0x3e:p->waiting=1;cy=9;break;
  case 0x3f:irq(p,0xfffa);cy=0;break;
  default:ok=0;
 }
 if(!ok){p->fault=1;p->faultpc=at;p->faultop=o;return 0;}
 tick(p,cy,prev);return 1;
}
static void le16(FILE*f,unsigned n){fputc(n,f);fputc(n>>8,f);}
static void le32(FILE*f,unsigned n){le16(f,n);le16(f,n>>16);}
static void wav(const char*fn,CPU*p,size_t start,size_t end){
 FILE*f=fopen(fn,"wb");if(!f){perror(fn);exit(2);}unsigned n=end-start;
 fwrite("RIFF",1,4,f);le32(f,36+n+(n&1));fwrite("WAVEfmt ",1,8,f);le32(f,16);le16(f,1);le16(f,1);le32(f,p->rate);le32(f,p->rate);le16(f,1);le16(f,8);fwrite("data",1,4,f);le32(f,n);fwrite(p->buf+start,1,n,f);if(n&1)fputc(0,f);fclose(f);
}
int main(int argc,char**argv){
 if(argc<7){fprintf(stderr,"usage: %s rom.bin command output.wav seconds clock_hz rate [ram03]\n",argv[0]);return 2;}
 CPU*p=calloc(1,sizeof(CPU)); p->pia=getenv("PIA")?strtol(getenv("PIA"),0,16):0x400; p->swap=p->pia==0x2000; p->ram=getenv("RAM")?strtol(getenv("RAM"),0,16):0x80; p->raw=getenv("RAW")!=NULL; p->playball=getenv("PLAYBALL")!=NULL;p->sinistar=getenv("SINISTAR")!=NULL; memset(p->m,255,sizeof(p->m));memset(p->m,0,p->ram);memset(p->valid,1,p->ram);p->inp=255;p->cc=I|0xc0;p->clock=atoi(argv[5]);p->rate=atoi(argv[6]);double sec=atof(argv[4]);p->cap=(size_t)(sec*p->rate)+p->rate;p->buf=malloc(p->cap);
 FILE*f=fopen(argv[1],"rb");if(!f){perror(argv[1]);return 2;}fseek(f,0,SEEK_END);long len=ftell(f);rewind(f);if(len<8||len>65536)return 2;
 fread(p->m+65536-len,1,len,f);fclose(f);memset(p->valid+65536-len,1,len);
 if(len==65536){/* Assembled source image covers the whole address space; leave hardware RAM initialized. */memset(p->m,0,128);}
 p->pc=word(p,0xfffe);int rep=0;
 for(int i=0;i<100000&&!p->fault&&!p->waiting;i++){uint16_t before=p->pc;step(p);rep=before==p->pc?rep+1:0;if(p->playball && p->pc==0xb613){rep=3;break;}if(rep>=3)break;}
 if(p->fault||rep<3||(!p->playball && (p->cc&I))){printf("boot_error,%04X,%02X,%d\n",p->faultpc,p->faultop,rep);return 0;}
 int direct=0;
 if(argc>7 && !strncmp(argv[7],"gw:",3)){
  unsigned loader,entry,index;
  if(sscanf(argv[7]+3,"%x:%x:%x",&loader,&entry,&index)!=3)return 2;
  p->a=index;push16(p,0x0100);p->pc=loader;
  for(int i=0;i<200000&&!p->fault&&!p->waiting&&p->pc!=0x0100;i++)step(p);
  if(p->fault||p->pc!=0x0100){printf("loader_error,%04X,%02X,%04X\n",p->faultpc,p->faultop,p->pc);return 0;}
  push16(p,0x0100);p->pc=entry;direct=1;
 }else if(argc>7 && !strncmp(argv[7],"vari:",5)){
  const char*q=argv[7]+5; if(strlen(q)!=18)return 2;
  for(int j=0;j<9;j++){char a[3]={q[2*j],q[2*j+1],0};p->m[0x14+j]=strtol(a,0,16);}
  push16(p,0x0100);p->pc=0xf843;direct=1;
 }else if(argc>7 && !strncmp(argv[7],"seq:",4)){
  /* Send one or more mode-setting commands and let them park; record only the last IRQ. */
  char *q=strdup(argv[7]+4), *part=strtok(q,":");
  while(part){p->inp=(uint8_t)~strtol(part,0,16);irq(p,0xfff8);rep=0;
   for(int j=0;j<100000&&!p->fault&&!p->waiting;j++){uint16_t before=p->pc;step(p);rep=before==p->pc?rep+1:0;if(rep>=3)break;}
   if(p->fault||p->waiting||rep<3){printf("setup_error,%04X,%02X,%04X\n",p->faultpc,p->faultop,p->pc);return 0;}
   part=strtok(NULL,":");
  }
  free(q);
 }else if(argc>7)p->m[3]=(uint8_t)strtol(argv[7],0,0);
 p->inp=p->raw?(uint8_t)strtol(argv[2],0,0):(uint8_t)~strtol(argv[2],0,0);
 p->record=1;p->min=p->dac;p->max=p->dac;p->cycles=0;
 if(!direct)irq(p,0xfff8);
 rep=0;
 uint64_t lim=(uint64_t)(sec*p->clock);
 while(p->cycles<lim&&!p->fault&&!p->waiting&&!(direct&&p->pc==0x0100)){uint16_t before=p->pc;step(p);rep=before==p->pc?rep+1:0;if(p->sinistar && p->pc==0xf0cd && p->m[4]==0){rep=3;break;}if(p->playball && p->pc==0xb613 && word(p,0x44)==0xde3f && word(p,0x3b)==0xde3f && p->m[0x3a]==0 && p->cycles>1000){rep=3;break;}if(rep>=3)break;}
 const char*status=p->fault?"fault":p->waiting?"wait":direct&&p->pc==0x0100?"returned":rep>=3?"idle":"capped";
 /* Trim leading stationary DAC to first changed sample, while retaining 5ms pre-roll, and trailing stationary tail to at most 100ms.
    Keep the raw unsigned, averaged DAC samples; no gain normalization or synthesized replacement. */
 size_t st=0,en=p->count;
 if(en>0){
  while(st+1<en&&p->buf[st+1]==p->buf[0])st++;
  if(st>p->rate/200)st-=p->rate/200;else st=0;
  size_t last=en-1;while(last>st&&p->buf[last-1]==p->buf[en-1])last--;
  if(en-last>p->rate/10)en=last+p->rate/10;
 }
 if(!p->fault&&p->changes>=2&&en>st+2)wav(argv[3],p,st,en);
 printf("%s,%" PRIu64 ",%" PRIu64 ",%zu,%zu,%u,%u,%04X,%02X,%" PRIu64 ",%04X\n",status,p->writes,p->changes,en-st,p->count,p->min,p->max,p->faultpc,p->faultop,p->cycles,p->pc);
 if(getenv("TRACE")){
 FILE*t=fopen(getenv("TRACE"),"w");if(t){
 fprintf(t,"CTRL %u %u\n",p->ca2,p->cb2);
 for(unsigned i=0;i<p->norder;i++){unsigned a=p->order[i];fprintf(t,"PC %04X %u %02X %02X %04X %u\n",a,p->hits[a],p->firsta[a],p->firstb[a],p->firstx[a],p->dacpc[a]);}
 for(unsigned a=0xb000;a<65536;a++)if(p->reads[a])fprintf(t,"READ %04X %u\n",a,p->reads[a]);
 fclose(t);}
 }
 free(p->buf);free(p);return 0;
}
