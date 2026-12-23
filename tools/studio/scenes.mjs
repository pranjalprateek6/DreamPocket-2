export const scenes = [
{ name: 'console', bg: 0x4b5bc7, cast: 0x2434a9, ta: [0,1.2,0], ro: [0,1.7,7.6], glsl: `
vec3 L(vec3 p){ p-=vec3(0,1.28,.1); p.xy*=rot(.22); p.xz*=rot(-.3); p.yz*=rot(-1.12); return p/1.02; }
vec2 map(vec3 p){ float B=length(p-vec3(0,1.28,.1))-1.75; if(B>.4) return vec2(B,1.); vec3 q=L(p); float a=abs(q.x), th=mix(.2,.27,smoothstep(-.1,.75,q.z));
 float f=smin(box2(vec2(a,q.z+.16),vec2(.92,.4),.3),cap2(vec2(a,q.z),vec2(.88,.02),vec2(1.1,.78),.33,.25),.3);
 float body=extr(f,q.y,th,.19); float seam=abs(f+.16)-.008; body=max(body,-max(seam,-(q.y-th+.02)));
 vec2 r=vec2(body,1.);
 vec3 s=vec3(a-.37,q.y-.24,q.z-.16); float well=cyl(s-vec3(0,.03,0),.235,.06,.03); r=U(r,vec2(well,2.));
 vec3 st=s-vec3(0,.16,0); st.xy*=rot(.06); float stick=max(cyl(st,.17,.055,.04),-(length(st-vec3(0,.42,0))-.385)); stick=min(stick,cyl(s-vec3(0,.09,0),.08,.1,.02)); r=U(r,vec2(stick,3.));
 vec3 pad=q-vec3(-.76,.215,-.2); float dp=min(box(pad,vec3(.19,.045,.068),.022),box(pad,vec3(.068,.045,.19),.022)); r=U(r,vec2(dp,3.));
 vec3 bt=q-vec3(.76,.215,-.2); vec2 o1=abs(bt.xz); bt.xz=o1.x>o1.y?vec2(o1.x-.14,o1.y):vec2(o1.y-.14,o1.x); r=U(r,vec2(cyl(bt,.066,.05,.02),4.));
 r=U(r,vec2(box(q-vec3(0,.195,-.24),vec3(.36,.03,.2),.05),5.));
 r=U(r,vec2(box(vec3(a-.74,q.y-.02,q.z+.56),vec3(.2,.13,.09),.07),3.));
 r.x*=1.02; return r; }
Mat mat_(float id, vec3 p){ if(id<1.5) return M(hex(0xf4f2ee),.32,0.,.05); if(id<2.5) return M(hex(0x23262e),.45,0.,.04); if(id<3.5) return M(hex(0x15171c),.5,0.,.04); if(id<4.5) return M(hex(0x20c997),.25,0.,.05); return M(hex(0xdfe2ea),.22,0.,.05); }` },
{ name: 'coast', bg: 0xc26449, cast: 0xaa3d22, ta: [0,1.12,0], glsl: `
vec3 L(vec3 p){ p-=vec3(.1,.25,-.1); p.xy*=rot(-.2); p.yz*=rot(-.1); return p; }
float sand(vec3 p){ float m=ell(p-vec3(0,-.12,.1),vec3(1.55,.42,1.1)); return m+.012*sin(p.x*17.+sin(p.z*5.)*1.4)*smoothstep(.6,-.1,p.y); }
vec2 map(vec3 p){ vec2 r=vec2(sand(p)*.8,1.); vec3 q=L(p); r=U(r,vec2(cap(q,vec3(0,-.1,0),vec3(0,2.05,0),.035),2.)); r=U(r,vec2(length(q-vec3(0,2.1,0))-.065,2.));
 float an=atan(q.z,q.x), seg=PI/4., k=abs(mod(an,seg)-seg*.5)/(seg*.5); vec3 c=q-vec3(0,.72,0); float R=1.36-.035*(1.-k*k); float sh=abs(length(c)-R)-.018; float rim=1.33+.07*(1.-k*k); float cut=rim-.06-q.y; sh=smax(sh,cut-.0,.02); r=U(r,vec2(sh*.8,3.));
 vec3 b=p-vec3(-.98,.42,.75); r=U(r,vec2(length(b)-.3,4.)); return r; }
Mat mat_(float id, vec3 p){ if(id<1.5) return M(hex(0xf0d9b0),.95,0.,.01); if(id<2.5) return M(hex(0xf6efe2),.4,0.,.04); if(id<3.5){ vec3 q=L(p); float s=mod(floor(atan(q.z,q.x)/(PI/4.)),2.); return M(s<.5?hex(0xfbf7ee):hex(0x0f7f86),.6,0.,.03); }
 vec3 b=p-vec3(-.98,.42,.75); b.xy*=rot(.5); b.yz*=rot(.5); float s=floor(mod(atan(b.z,b.x)/(PI/3.)+6.,3.)); return M(length(b.xz)<.07?hex(0xfbf7ee):s<.5?hex(0xf8c537):s<1.5?hex(0xfbf7ee):hex(0x0f7f86),.18,0.,.05); }` },
{ name: 'sneaker', bg: 0xc1913c, cast: 0xa36d1c, ro: [0,3.7,6.9], ta: [0,.6,0], step: .7, glsl: `
vec3 L(vec3 p){ p-=vec3(-.04,.02,0); p.xz*=rot(-.62); return p/1.25; }
float seg(vec2 p, vec2 a, vec2 b, inout float s){ vec2 e=b-a,w=p-a; vec2 q=w-e*clamp(dot(w,e)/dot(e,e),0.,1.); bvec3 c=bvec3(p.y>=a.y,p.y<b.y,e.x*w.y>e.y*w.x); if(all(c)||all(not(c))) s*=-1.; return dot(q,q); }
float prof(vec2 p){ vec2 v[14]=vec2[14](vec2(-.99,.1),vec2(-1.02,.5),vec2(-1.0,.76),vec2(-.93,.8),vec2(-.8,.75),vec2(-.58,.71),vec2(-.42,.78),vec2(-.3,.98),vec2(-.16,.96),vec2(.3,.63),vec2(.6,.53),vec2(.88,.47),vec2(1.07,.33),vec2(1.1,.1)); float d=1e3,s=1.; for(int i=0,j=13;i<14;j=i,i++) d=min(d,seg(p,v[i],v[j],s)); return s*sqrt(d); }
float foot(vec2 q){ q.y+=.05*sin(q.x*1.7+.3); return cap2(q,vec2(-.7,0),vec2(.74,.0),.33,.4); }
float upper(vec3 q){ float fr=smoothstep(.0,.8,q.x); float w=foot(q.xz)+.0+max(q.y-.2,0.)*mix(.12,.2,fr); return smax(prof(q.xy)-.02,w,mix(.1,.2,fr)); }
float hole(vec3 q){ return max(cap2(q.xz,vec2(-.7,0),vec2(-.36,0),.185,.15),.2-q.y); }
vec2 map(vec3 p){ vec3 q=L(p); float B=length(q-vec3(0,.45,0))-1.45; if(B>.4) return vec2(B,1.);
 float u=upper(q); float h=hole(q); vec2 ln=normalize(vec2(.46,-.36)); vec2 o=q.xy-vec2(-.2,.98); float al=dot(o,ln), up_=dot(o,vec2(-ln.y,ln.x)); float slot=max(max(abs(q.z)-.075-.03*al,abs(al-.24)-.3),-up_-.07);
 vec2 s=vec2(smax(smax(u,-h,.05),-slot,.025),1.);
 float ov=smax(smax(u-.018,-h-.012,.04),-slot,.02);
 s=U(s,vec2(smax(smax(u-.018,-h-.03,.05),q.x+.66-.3*(q.y-.2),.02),2.));
 s=U(s,vec2(smax(ov,-(q.x-.6+.55*(q.y-.2)),.02),3.));
 s=U(s,vec2(smax(smax(ov,abs(abs(q.z)-.17)-.075,.02),max(abs(al-.22)-.36,-up_-.16),.02),3.));
 float pk=pocket2(vec2(q.x-.03+.3*(q.y-.4),q.y-.36),vec2(.13,.145),.025,.11); s=U(s,vec2(smax(ov,pk,.012),2.));
 vec3 t=vec3(al,up_,q.z); float bend=.35*max(-t.x-.05,0.); t.y-=bend*.5; s=U(s,vec2(box(t-vec3(.16,-.045,0),vec3(.42,.032,.13),.03),4.));
 for(int i=0;i<5;i++){ float f=float(i)/4.; float w=mix(.15,.18,f); vec3 z=vec3(al-mix(-.03,.43,f),up_-.012+.02*f,q.z); z.y+=z.z*z.z*1.4; z.x+=z.z*(mod(float(i),2.)<.5?.12:-.12); float c=length(vec3(z.x*.8,z.y*1.3,max(abs(z.z)-w,0.)))-.034; s=U(s,vec2(c*.75,5.)); }
 for(int i=0;i<2;i++){ float sg=i==0?1.:-1.; vec3 z=vec3(al+.02,up_-.05,q.z-sg*.13); z.xz*=rot(sg*.35); z.zy*=rot(sg*.45); s=U(s,vec2((length(vec2(length(z.xz*vec2(1.5,1.))-.095,z.y))-.022)*.65,5.)); }
 float sp=.07*smoothstep(.5,1.15,q.x), he=.04*smoothstep(-.3,-1.,q.x); vec3 k=q-vec3(0,sp,0); float so=extr(foot(k.xz)-.03,k.y-.125-he*.5,.085+he*.5,.045); so=max(so,-max(abs(k.y-.15)-.007,-(foot(k.xz)-.014))); s=U(s,vec2(so*.9,6.));
 s=U(s,vec2(extr(foot(k.xz)-.028,k.y-.025,.028,.012)*.9,7.)); s.x*=1.25; return s; }
Mat mat_(float id, vec3 p){ if(id<1.5) return M(hex(0xf6f3ec),.75,0.,.03); if(id<2.5) return M(hex(0x2138b8),.45,0.,.05); if(id<3.5) return M(hex(0xe9e2d2),.6,0.,.04); if(id<4.5) return M(hex(0xf4efe4),.8,0.,.02); if(id<5.5) return M(hex(0xdf4a22),.8,0.,.02); if(id<6.5) return M(hex(0xfbf8f1),.5,0.,.04); return M(hex(0xdf4a22),.6,0.,.03); }` },
{ name: 'laptop', bg: 0x7c75a9, cast: 0x453b7b, ro: [0,2.35,7.5], ta: [0,.92,0], glsl: `
vec3 L(vec3 p){ p-=vec3(-.05,.02,.35); p.xz*=rot(.5); return p/1.02; }
vec2 map(vec3 p){ vec3 q=L(p); vec2 r=vec2(box(q-vec3(0,.06,0),vec3(1.16,.05,.8),.045),1.);
 vec3 k=q-vec3(0,.112,-.2); vec2 c=vec2(.158,.148); vec2 id=clamp(floor(k.xz/c+.5),vec2(-6,-2),vec2(6,2)); vec2 kc=k.xz-id*c; float keys=box(vec3(kc.x,k.y,kc.y),vec3(.066,.01,.061),.012); r=U(r,vec2(keys,2.));
 r=U(r,vec2(box(q-vec3(0,.112,.5),vec3(.42,.003,.23),.003),3.));
 vec3 l=q-vec3(0,.1,-.78); l.yz*=rot(-.28); r=U(r,vec2(box(l-vec3(0,.78,0),vec3(1.16,.78,.03),.028),1.)); r=U(r,vec2(box(l-vec3(0,.79,.02),vec3(1.1,.72,.013),.012),4.)); r.x*=1.; return r; }
Mat mat_(float id, vec3 p){ if(id<1.5) return M(hex(0xd9dce1),.32,1.,.9); if(id<2.5) return M(hex(0x1a1c21),.5,0.,.04); if(id<3.5) return M(hex(0xc9cdd4),.25,1.,.9);
 vec3 q=L(p),l=q-vec3(0,.1,-.78); l.yz*=rot(-.28); vec2 s=l.xy-vec2(0,.79); if(abs(s.x)>1.07||abs(s.y)>.69) return M(hex(0x0a0b0d),.12,0.,.05);
 vec3 c=hex(0x0b1f6b); float d1=pocket2(s-vec2(.42,.02),vec2(.5,.52),.06,.36),d2=pocket2(s-vec2(-.1,-.14),vec2(.5,.52),.06,.36),d3=pocket2(s-vec2(-.6,-.3),vec2(.5,.52),.06,.36); c=mix(c,hex(0xff7f55),step(d1,0.)); c=mix(c,hex(0xffc53d),step(d2,0.)); c=mix(c,hex(0x20c997),step(d3,0.)); Mat m=M(vec3(.01),.08,0.,.05); m.e=c*.8; return m; }` },
{ name: 'headphones', bg: 0x6f7887, cast: 0x2f3644, ta: [0,1.16,0], glsl: `
vec3 L(vec3 p){ p-=vec3(0,1.28,0); p.xy*=rot(.2); p.xz*=rot(-.55); p.yz*=rot(.12); return p; }
vec2 map(vec3 p){ vec3 q=L(p); float a=abs(q.x); float R=.86; float len=length(vec2(q.x,max(q.y,0.)))-R; float band=box2(vec2(len,q.z),vec2(.03,.1),.028); band=max(band,-q.y-.34); vec2 r=vec2(band,1.);
 float an=atan(q.x,q.y); float pd=box2(vec2(len+.0,q.z),vec2(.07,.15),.065); pd=smax(pd,abs(an)-.82,.06); r=U(r,vec2(pd,2.));
 vec3 c=vec3(a-.86,q.y+.36,q.z); c.y/=1.16; vec3 y=c.yxz; r=U(r,vec2(cyl(y-vec3(0,.04,0),.37,.13,.1)*.9,3.)); r=U(r,vec2(cyl(y-vec3(0,.165,0),.235,.02,.015)*.9,1.)); r=U(r,vec2(max(cyl(y-vec3(0,-.15,0),.37,.1,.085),-cyl(y-vec3(0,-.25,0),.19,.12,.04))*.9,2.));
 r=U(r,vec2(box(vec3(a-.86,q.y+.02,q.z),vec3(.045,.16,.085),.035),1.)); return r; }
Mat mat_(float id, vec3 p){ if(id<1.5) return M(hex(0xe8e6e1),.22,1.,.9); if(id<2.5) return M(hex(0xe2502b),.7,0.,.03); return M(hex(0xf5f1ea),.34,0.,.05); }` },
{ name: 'suitcase', bg: 0x3c7c7a, cast: 0x134f52, ta: [0,1.2,0], glsl: `
vec3 L(vec3 p){ p-=vec3(0,1.02,0); p.xz*=rot(.56); return p; }
vec2 map(vec3 p){ vec3 q=L(p); float rb=.016*smoothstep(-.3,.6,cos(q.x*27.))*smoothstep(.62,.5,abs(q.x))*smoothstep(.84,.72,abs(q.y)); float b=box(q,vec3(.7,.86,.37),.17)-rb; b=max(b,-(abs(q.z)-.014+max(0.,-b-.03)*9.)); vec2 r=vec2(b*.8,1.); r=U(r,vec2(box(q,vec3(.685,.845,.03),.02),2.));
 vec3 w=vec3(abs(q.x)-.5,q.y+.93,abs(q.z)-.2); r=U(r,vec2(cyl(w.yxz,.085,.045,.02),2.)); r=U(r,vec2(box(w-vec3(0,.09,0),vec3(.07,.04,.07),.02),2.));
 vec3 h=vec3(abs(q.x)-.27,q.y-1.05,q.z+.24); r=U(r,vec2(box(h,vec3(.028,.3,.018),.012),3.)); r=U(r,vec2(box(q-vec3(0,1.36,-.24),vec3(.33,.05,.045),.04),2.));
 r=U(r,vec2(max(tor(vec3(q.x,q.z,(q.y-.86)*1.9),.19,.032),-(q.y-.86))*.6,2.));
 vec3 lk=q-vec3(0,.0,.0); lk=vec3(q.x-.71,q.y-.1,q.z); r=U(r,vec2(box(lk,vec3(.03,.12,.07),.02),3.));
 vec3 t=q-vec3(.24,.55,.415); t.xy*=rot(.2); r=U(r,vec2(extr(pocket2(t.xy,vec2(.11,.14),.02,.1),t.z,.014,.01),4.)); return r; }
Mat mat_(float id, vec3 p){ if(id<1.5) return M(hex(0xffb42e),.3,0.,.05); if(id<2.5) return M(hex(0x26282d),.55,0.,.04); if(id<3.5) return M(hex(0xd8dade),.25,1.,.9); return M(hex(0xfaf6ee),.5,0.,.04); }` },
{ name: 'bag', bg: 0xb37789, cast: 0x96445f, ta: [0,1.12,0], glsl: `
float bag(vec3 q, vec3 b, out float inner){ float pinch=.09*(1.-abs(q.z)/b.z)*smoothstep(-b.y,b.y*.3,q.y); vec3 k=q; k.x=abs(k.x)+pinch*smoothstep(b.x*.7,b.x,abs(k.x)); float o=box(k,b,.025); inner=box(k-vec3(0,.12,0),b-vec3(.022,-.05,.022),.01); return max(o,-inner)*.85; }
float hand(vec3 q, float R){ float d=length(vec2(length(vec2(q.x,max(q.y,0.)))-R,q.z))-.026; return max(d,-q.y-.16); }
vec2 map(vec3 p){ vec3 q=p-vec3(-.3,.92,-.15); q.xz*=rot(.42); float in1; vec2 r=vec2(bag(q,vec3(.72,.9,.34),in1),1.);
 r=U(r,vec2(hand(q-vec3(0,.98,.345),.27),3.)); r=U(r,vec2(hand(q-vec3(0,.98,-.345),.27),3.));
 r=U(r,vec2(extr(pocket2(q.xy-vec2(0,-.05),vec2(.24,.27),.04,.2),q.z-.34,.008,.004),4.));
 for(int i=0;i<4;i++){ float f=float(i); vec3 t=q-vec3(-.42+f*.28,.92+.07*sin(f*2.3),.05*cos(f*3.)); t.xz*=rot(f*1.1); t.xy*=rot(.3*sin(f*1.7)); r=U(r,vec2((ell(t,vec3(.2,.26,.17))+.03*sin(t.x*17.+f)*sin(t.y*13.+t.z*15.))*.6,5.)); }
 vec3 s=p-vec3(.86,.52,.62); s.xz*=rot(-.38); float in2; r=U(r,vec2(bag(s,vec3(.42,.5,.22),in2),2.)); r=U(r,vec2(hand(s-vec3(0,.55,.225),.16),6.)); r=U(r,vec2(hand(s-vec3(0,.55,-.225),.16),6.)); return r; }
Mat mat_(float id, vec3 p){ if(id<1.5) return M(hex(0xfbf6ec),.6,0.,.03); if(id<2.5) return M(hex(0x1f36c9),.4,0.,.05); if(id<3.5) return M(hex(0x2b2024),.7,0.,.03); if(id<4.5) return M(hex(0xe2502b),.4,0.,.05); if(id<5.5) return M(hex(0xffffff),.9,0.,.01); return M(hex(0xfbf6ec),.7,0.,.03); }` },
{ name: 'parcel', bg: 0x7a8d66, cast: 0x3f5536, ta: [0,1.0,0], glsl: `
vec3 A(vec3 p){ p-=vec3(-.04,.56,0); p.xz*=rot(.5); return p; }
vec3 B(vec3 p){ p-=vec3(.06,1.42,.02); p.xz*=rot(-.22); return p; }
vec2 map(vec3 p){ vec3 q=A(p); float b=box(q,vec3(.98,.55,.7),.03); b=max(b,-max(abs(q.z)-.006,-(q.y-.535))); vec2 r=vec2(b,1.);
 float tp=max(abs(q.z)-.1,max(abs(q.x)-.983,max(q.y-.555,-(q.y-.2)))); tp=max(tp,-box(q,vec3(.976,.548,2.),.028)); r=U(r,vec2(tp,2.));
 r=U(r,vec2(box(q-vec3(-.46,-.08,.7),vec3(.34,.25,.005),.004),3.));
 r=U(r,vec2(extr(pocket2(q.xy-vec2(-.62,-.02),vec2(.11,.125),.02,.09),q.z-.705,.004,.002),4.));
 for(int i=0;i<3;i++){ float f=float(i); r=U(r,vec2(box(q-vec3(-.3,.06-f*.09,.705),vec3(.12-.03*mod(f,2.),.018,.003),.002),6.)); }
 vec3 k=B(p); float c=box(k,vec3(.6,.3,.45),.028); r=U(r,vec2(c,5.));
 float rb=min(max(abs(k.x-.12)-.075,box(k,vec3(.608,.308,.458),.03)),max(abs(k.z)-.075,box(k,vec3(.608,.308,.458),.03))); r=U(r,vec2(rb,7.));
 return r; }
Mat mat_(float id, vec3 p){ if(id<1.5) return M(hex(0xd99a57),.85,0.,.02); if(id<2.5) return M(hex(0xfbf0d9),.35,0.,.05); if(id<3.5) return M(hex(0xfdfaf2),.6,0.,.03); if(id<4.5) return M(hex(0xe2502b),.5,0.,.04); if(id<5.5) return M(hex(0x1f36c9),.45,0.,.05); if(id<6.5) return M(hex(0x2b2f3a),.6,0.,.03); return M(hex(0xfbf6ec),.35,0.,.06); }` },
{ name: 'study', bg: 0x9d8d60, cast: 0x6c5b2c, ta: [0,.98,0], glsl: `
vec2 book(vec3 q, vec3 b, float id){ float o=box(q,b,.03); vec3 i=q-vec3(0,0,-.08); float in1=box(i,vec3(b.x+.2,b.y-.045,b.z),.005); float cv=max(o,-in1); float round_=0.; float pg=box(q-vec3(0,0,-.03),vec3(b.x-.05,b.y-.04,b.z-.06),.01); return U(vec2(cv,id),vec2(pg,1.)); }
vec2 map(vec3 p){ vec3 q=p-vec3(0,.2,0); q.xz*=rot(.32); vec2 r=book(q,vec3(1.08,.2,.74),2.);
 q=p-vec3(.05,.55,0); q.xz*=rot(.62); r=U(r,book(q,vec3(.98,.15,.68),3.)); q=p-vec3(-.04,.88,0); q.xz*=rot(.2); r=U(r,book(q,vec3(.9,.18,.64),4.)); q=p-vec3(.02,1.17,0); q.xz*=rot(.5); r=U(r,book(q,vec3(.8,.11,.58),5.));
 vec3 m=p-vec3(-.1,1.57,-.02); float cup=max(cyl(m,.29,.29,.05),-cyl(m-vec3(0,.08,0),.255,.29,.03)); r=U(r,vec2(cup,6.));
 for(int i=0;i<3;i++){ float f=float(i); vec3 k=m-vec3(-.08+f*.09,.0,.06*sin(f*2.5)); k.xy*=rot(-.2+f*.2); k.yz*=rot(.12*cos(f*2.)); float h=.72; float bd=cap(k,vec3(0,-.1,0),vec3(0,h,0),.042); r=U(r,vec2(max(bd,k.y-h+.02),7.+f)); float tip=max(length(k.xz)-.042*clamp((h+.13-k.y)/.15,0.,1.),max(k.y-h-.12,-(k.y-h+.03))); r=U(r,vec2(tip*.7,1.)); } return r; }
Mat mat_(float id, vec3 p){ if(id<1.5){ return M(hex(0xf7efdc),.9,0.,.01); } if(id<2.5) return M(hex(0x17308f),.5,0.,.04); if(id<3.5) return M(hex(0xe2502b),.5,0.,.04); if(id<4.5) return M(hex(0xfbf6ec),.5,0.,.04); if(id<5.5) return M(hex(0x0c6b5a),.5,0.,.04); if(id<6.5) return M(hex(0xfaf7f0),.2,0.,.05); if(id<7.5) return M(hex(0xffb42e),.4,0.,.04); if(id<8.5) return M(hex(0x1d1f24),.4,0.,.04); return M(hex(0xe2502b),.4,0.,.04); }` },
{ name: 'shield', bg: 0xa69886, cast: 0x80705a, ta: [0,1.1,0], glsl: `
vec3 L(vec3 p){ p-=vec3(0,1.12,0); p.xz*=rot(.5); return p; }
vec2 map(vec3 p){ vec3 q=L(p); float b=box(q,vec3(.98,.98,.72),.13); vec2 dq=abs(q.xy)-vec2(.76); float gz=q.z-.72; float dr=box2(q.xy,vec2(.77),.09); b=max(b,-max(abs(dr)-.02,-gz-.05)); vec2 r=vec2(b,1.);
 r=U(r,vec2(box(q-vec3(0,0,.735),vec3(.73,.73,.03),.022),1.)); r=U(r,vec2(max(abs(box2(q.xy,vec2(.6),.06))-.008,abs(gz-.05)-.004),2.));
 vec3 h=q-vec3(.02,-.02,.86); vec3 y=h.xzy; r=U(r,vec2(tor(y,.31,.036),2.)); r=U(r,vec2(cyl(y,.1,.09,.03),2.)); float an=atan(h.y,h.x)+.3, sg=2.*PI/5.; float a=mod(an+sg*.5,sg)-sg*.5; vec2 s=length(h.xy)*vec2(cos(a),sin(a)); r=U(r,vec2(cap(vec3(s,h.z),vec3(0),vec3(.42,0,0),.027),2.)); r=U(r,vec2(length(vec3(s-vec2(.44,0),h.z))-.052,2.));
 vec3 d=q-vec3(.02,.5,.79); r=U(r,vec2(cyl(d.xzy,.11,.04,.015),2.));
 vec3 g=vec3(q.x+.86,abs(q.y)-.48,q.z-.72); r=U(r,vec2(cyl(g,.055,.14,.02),2.));
 vec3 f=vec3(abs(q.x)-.72,q.y+1.03,abs(q.z)-.48); r=U(r,vec2(cyl(f,.12,.08,.03),3.)); return r; }
Mat mat_(float id, vec3 p){ if(id<1.5) return M(hex(0x0d5c4a),.28,0.,.05); if(id<2.5) return M(hex(0xe9b662),.22,1.,.9); return M(hex(0x1d1f24),.5,0.,.04); }` },
{ name: 'road', bg: 0x6089a4, cast: 0x28597f, ta: [0,1.12,0], step: .8, glsl: `
vec3 L(vec3 p){ p-=vec3(-.05,1.14,0); p.xz*=rot(-.72); p.yz*=rot(-.06); return p/1.04; }
float shell(vec3 q, float g){ float s=ell(q-vec3(0,.12,-.06),vec3(.84,.92,1.04)+g); float c=ell(q-vec3(0,-.46,.34),vec3(.6,.48,.76)+g); float d=smin(s,c,.3); return smax(d,-(q.y+.84)-g,.08); }
vec2 map(vec3 p){ vec3 q=L(p); float B=length(q)-1.45; if(B>.4) return vec2(B,1.); float o=shell(q,0.); float an=atan(q.x,q.z+.25); vec2 e=vec2(an*.92,q.y-.1-.05*cos(an*1.2)); float port=box2(e,vec2(.98,.29),.2); float zs=q.z+.1; float pt=max(port,-zs); float bd=smax(o,-pt,.03); vec2 r=vec2(bd,1.);
 float vs=max(shell(q,-.022),pt+.012); r=U(r,vec2(vs,2.)); float rm=max(abs(shell(q,.006))-.012,abs(pt)-.022); r=U(r,vec2(rm,3.));
 float st=max(max(shell(q,.007),abs(abs(q.x)-.13)-.05),-(q.y-.42)); r=U(r,vec2(st,4.)); r=U(r,vec2(max(max(shell(q,.007),abs(abs(q.x)-.13)-.05),max(q.y+.3,-q.z)),4.));
 vec3 v=vec3(abs(q.x)-.0,q.y+.5,0.); float vent=max(shell(q,.012),box2(v.xy,vec2(.17,.055),.05)); r=U(r,vec2(max(vent,-q.z),3.));
 vec3 pv=vec3(abs(q.x)-.83,q.y-.1,q.z+.12); r=U(r,vec2(cyl(pv.yxz,.13,.045,.03),3.)); float tr=max(abs(shell(q,.004))-.02,abs(q.y+.82)-.035); r=U(r,vec2(tr,3.)); r.x*=1.; return r; }
Mat mat_(float id, vec3 p){ if(id<1.5) return M(hex(0xf7f1e4),.16,0.,.055); if(id<2.5) return M(hex(0x14181f),.05,0.,.12); if(id<3.5) return M(hex(0x1d1f24),.5,0.,.04); return M(hex(0xe2502b),.16,0.,.055); }` },
{ name: 'orbit', bg: 0x6c4f7c, cast: 0x3b2149, ta: [0,1.12,0], glsl: `
vec2 map(vec3 p){ vec2 r=vec2(cyl(p-vec3(0,.09,0),.62,.09,.03),3.); r=U(r,vec2(cyl(p-vec3(0,.22,0),.42,.05,.025),1.)); r=U(r,vec2(cap(p,vec3(0,.2,0),vec3(0,.42,0),.05),1.)); vec3 q=p-vec3(0,1.32,0); q.xz*=rot(.35);
 vec3 a=q; r=U(r,vec2(box2(vec2(length(a.xy)-.9,a.z),vec2(.028,.05),.012),1.)); vec3 b=q; b.xy*=rot(.42); r=U(r,vec2(box2(vec2(length(b.xz)-.82,b.y),vec2(.02,.1),.01),1.)); vec3 c=q; c.xy*=rot(.42); c.yz*=rot(1.05); r=U(r,vec2(box2(vec2(length(c.xz)-.74,c.y),vec2(.018,.04),.01),1.)); vec3 d=q; d.xy*=rot(.42); r=U(r,vec2(cap(d,vec3(0,-.93,0),vec3(0,.93,0),.022),1.)); r=U(r,vec2(length(q)-.36,2.)); r=U(r,vec2(length(d-vec3(0,.95,0))-.055,1.)); r=U(r,vec2(length(q-vec3(-.63,.3,.46))-.085,4.)); return r; }
Mat mat_(float id, vec3 p){ if(id<1.5) return M(hex(0xeab765),.2,1.,.9); if(id<2.5) return M(hex(0xff7f55),.2,0.,.05); if(id<3.5) return M(hex(0x241a2e),.25,0.,.05); return M(hex(0xfbf6ec),.3,0.,.05); }` },
{ name: 'tiffin', bg: 0xa84c3a, cast: 0x782212, ta: [0,1.2,0], glsl: `
vec2 map(vec3 p){ vec3 q=p; q.xz*=rot(.5); vec2 r=vec2(1e3,1.); for(int i=0;i<3;i++){ vec3 c=q-vec3(0,.33+float(i)*.58,0); float d=cyl(c,.74,.275,.09); d=smin(d,tor(c-vec3(0,.23,0),.735,.035),.03); r=U(r,vec2(d,1.)); }
 vec3 l=q-vec3(0,1.86,0); r=U(r,vec2(cyl(l,.755,.085,.07),1.)); r=U(r,vec2(max(ell(l-vec3(0,.02,0),vec3(.66,.17,.66)),-l.y),1.)); r=U(r,vec2(cyl(l-vec3(0,.19,0),.13,.03,.02),1.));
 vec3 a=vec3(abs(q.x)-.81,q.y-1.06,q.z); r=U(r,vec2(box(a,vec3(.022,1.02,.085),.018),1.)); r=U(r,vec2(box(a-vec3(.03,.52,0),vec3(.03,.2,.05),.02),2.)); r=U(r,vec2(box(vec3(q.x,q.y-.03,q.z),vec3(.8,.02,.085),.015),1.));
 vec3 h=q-vec3(0,2.06,0); float ha=box2(vec2(length(vec2(h.x,max(h.y,0.)*1.9))-.81,h.z),vec2(.022,.085),.018); r=U(r,vec2(max(ha,-h.y)*.55,1.)); r=U(r,vec2(cap(h,vec3(-.24,.425,0),vec3(.24,.425,0),.075),2.)); return r; }
Mat mat_(float id, vec3 p){ if(id<1.5) return M(hex(0xe9ebee),.17,1.,.9); return M(hex(0x13161b),.4,0.,.05); }` },
{ name: 'coins', bg: 0x162136, cast: 0x0e1828, ta: [0,1.05,0], glsl: `
float coin(vec3 q){ float an=atan(q.y,q.x); float rr=length(q.xy); float d=extr(rr-1.,q.z,.105,.03); d+=.007*smoothstep(-.2,.6,cos(an*84.))*smoothstep(.93,.99,rr)*smoothstep(.09,.06,abs(q.z)); float f=max(rr-.84,-(abs(q.z)-.07)); d=smax(d,-f,.02); float pk=pocket2(q.xy-vec2(0,.0),vec2(.36,.42),.05,.31); float em=extr(max(pk,-(pk+.085)),q.z,.1,.018); float lv=extr(max(pk+.13,q.y+.02+.03*sin(q.x*7.)),q.z,.1,.018); return min(d,min(em,lv)); }
vec2 map(vec3 p){ vec3 q=p-vec3(.22,1.12,.1); q.xy*=rot(.16); q.xz*=rot(-.42); q.yz*=rot(.12); vec2 r=vec2(coin(q)*.9,1.);
 for(int i=0;i<4;i++){ float f=float(i); vec3 c=p-vec3(-1.0+.05*sin(f*2.),.075+f*.152,-.55+.05*cos(f*3.)); c.xz*=rot(f); r=U(r,vec2(coin(c.xzy/.72)*.72*.9,1.)); } vec3 c=p-vec3(1.12,.06,.75); r=U(r,vec2(coin(c.xzy/.5)*.45,1.)); return r; }
Mat mat_(float id, vec3 p){ return M(hex(0xdfe3ec),.27,1.,.9); }` },
{ name: 'card', bg: 0x228566, cast: 0x105945, ta: [0,1.12,0], glsl: `
vec3 A(vec3 p){ p-=vec3(.08,1.22,.35); p.xy*=rot(.24); p.xz*=rot(-.5); p.yz*=rot(.24); return p; }
vec3 B2(vec3 p){ p-=vec3(-.12,1.1,-.5); p.xy*=rot(-.1); p.xz*=rot(-.42); p.yz*=rot(.24); return p; }
vec2 map(vec3 p){ vec3 q=A(p); vec2 r=vec2(extr(box2(q.xy,vec2(1.36,.86),.11),q.z,.024,.01),1.); float pk=pocket2(q.xy-vec2(.86,.36),vec2(.2,.235),.03,.17); r=U(r,vec2(extr(max(pk,-(pk+.045)),q.z-.022,.012,.005),3.)); r=U(r,vec2(extr(max(pk+.07,q.y-.34),q.z-.022,.012,.005),4.)); r=U(r,vec2(extr(box2(q.xy-vec2(-.9,.08),vec2(.17,.135),.035),q.z-.022,.006,.003),3.));
 vec3 b=B2(p); r=U(r,vec2(extr(box2(b.xy,vec2(1.36,.86),.11),b.z,.024,.01),2.)); return r; }
Mat mat_(float id, vec3 p){ if(id<1.5) return M(hex(0x11161f),.34,1.,.9); if(id<2.5) return M(hex(0xf6f2e8),.35,0.,.05); if(id<3.5) return M(hex(0xf0cf8e),.18,1.,.9); return M(hex(0x20c997),.25,0.,.06); }` },
]
