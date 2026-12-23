#version 300 es
precision highp float; precision highp int; precision highp sampler2D;
uniform sampler2D prev; uniform int frame, mode; uniform vec2 res; uniform vec3 uBg, uCast, ro, ta, uKeyDir; uniform float fov, uKey, uAmb, uSoft; uniform vec4 uWin;
out vec4 o;
const float PI=3.14159265;
uint seed;
float rnd(){ seed=seed*747796405u+2891336453u; uint w=((seed>>((seed>>28u)+4u))^seed)*277803737u; return float((w>>22u)^w)/4294967296.; }
mat2 rot(float a){ float c=cos(a),s=sin(a); return mat2(c,-s,s,c); }
float box(vec3 p, vec3 b, float r){ vec3 q=abs(p)-b+r; return length(max(q,0.))+min(max(q.x,max(q.y,q.z)),0.)-r; }
float box2(vec2 p, vec2 b, float r){ vec2 q=abs(p)-b+r; return length(max(q,0.))+min(max(q.x,q.y),0.)-r; }
float cyl(vec3 p, float R, float h, float r){ vec2 d=vec2(length(p.xz)-R,abs(p.y)-h)+r; return min(max(d.x,d.y),0.)+length(max(d,0.))-r; }
float cap(vec3 p, vec3 a, vec3 b, float r){ vec3 pa=p-a,ba=b-a; float h=clamp(dot(pa,ba)/dot(ba,ba),0.,1.); return length(pa-ba*h)-r; }
float cap2(vec2 p, vec2 a, vec2 b, float ra, float rb){ vec2 pa=p-a,ba=b-a; float h=clamp(dot(pa,ba)/dot(ba,ba),0.,1.); return length(pa-ba*h)-mix(ra,rb,h); }
float tor(vec3 p, float R, float r){ return length(vec2(length(p.xz)-R,p.y))-r; }
float ell(vec3 p, vec3 r){ float k=length(p/r), k2=length(p/(r*r)); return k*(k-1.)/k2; }
float smin(float a,float b,float k){ float h=max(k-abs(a-b),0.)/k; return min(a,b)-h*h*k*.25; }
float smax(float a,float b,float k){ return -smin(-a,-b,k); }
float extr(float d, float y, float h, float r){ vec2 w=vec2(d,abs(y)-h)+r; return min(max(w.x,w.y),0.)+length(max(w,0.))-r; }
vec2 U(vec2 a, vec2 b){ return a.x<b.x?a:b; }
// The brand's pocket outline: flat top, deep rounded base.
float pocket2(vec2 p, vec2 b, float rt, float rb){ float r=p.y>0.?rt:rb; vec2 q=abs(p)-b+r; return min(max(q.x,q.y),0.)+length(max(q,0.))-r; }
struct Mat { vec3 a; float rough; float metal; float spec; vec3 e; };
Mat M(vec3 a,float r,float m,float s){ return Mat(a,r,m,s,vec3(0)); }
vec3 hex(int h){ vec3 c=vec3(float((h>>16)&255),float((h>>8)&255),float(h&255))/255.; return mix(c/12.92,pow((c+.055)/1.055,vec3(2.4)),step(.04045,c)); }
//SCENE
float backdrop(vec3 p){ float a=p.y, b=p.z+3.4, r=2.6; vec2 u=max(vec2(r-a,r-b),0.); return max(r,min(a,b))-length(u); }
vec2 world(vec3 p){ return U(vec2(backdrop(p),0.), map(p)); }
vec3 nrm(vec3 p){ vec2 e=vec2(.0007,-.0007); return normalize(e.xyy*world(p+e.xyy).x+e.yyx*world(p+e.yyx).x+e.yxy*world(p+e.yxy).x+e.xxx*world(p+e.xxx).x); }
float march(vec3 a, vec3 d, float mx, out float id){ float t=.004; id=-1.; for(int i=0;i<200;i++){ vec2 h=world(a+d*t); if(h.x<.00035+t*.00006){ id=h.y; return t; } t+=h.x*STEP; if(t>mx) break; } return -1.; }
float panel(vec3 d, vec3 c, vec2 s){ c=normalize(c); float k=dot(d,c); if(k<=.02) return 0.; vec3 r=normalize(cross(vec3(0,1,0),c)),u=cross(c,r); vec3 q=d/k; vec2 v=abs(vec2(dot(q,r),dot(q,u)))-s; return smoothstep(.06,-.06,max(v.x,v.y)); }
vec3 env(vec3 d){ vec3 c=vec3(uAmb)*mix(.55,1.15,smoothstep(-.3,1.,d.y)); c+=vec3(1.,.985,.96)*5.5*panel(d,vec3(-1.1,1.2,.9),vec2(.42,.6)); c+=vec3(.95,.98,1.)*3.2*panel(d,vec3(1.5,.55,.75),vec2(.16,.8)); c+=2.*panel(d,vec3(.1,.35,1.),vec2(.5,.08)); return c; }
vec3 onb(vec3 n, vec3 v){ float s=n.z>=0.?1.:-1.,a=-1./(s+n.z),b=n.x*n.y*a; return v.x*vec3(1.+s*n.x*n.x*a,s*b,-s*n.x)+v.y*vec3(b,s+n.y*n.y*a,-n.y)+v.z*n; }
vec3 cosd(vec3 n){ float a=2.*PI*rnd(),r=sqrt(rnd()); return onb(n,vec3(r*cos(a),r*sin(a),sqrt(max(0.,1.-r*r)))); }
Mat surf(float id, vec3 p){ if(mode==1) return M(uCast,.85,0.,.018); if(id<.5) return M(uBg,.8,0.,.012); return mat_(id,p); }
void main(){
  ivec2 px=ivec2(gl_FragCoord.xy); seed=uint(px.x)*1973u+uint(px.y)*9277u+uint(frame)*26699u+1u; rnd();
  vec3 w=normalize(ta-ro),u=normalize(cross(w,vec3(0,1,0))),v=cross(u,w); vec3 sum=vec3(0);
  if(mode==2){ vec2 q=((gl_FragCoord.xy*2.-res)/res.y*uWin.z+uWin.xy)*tan(fov*.5); float id; march(ro,normalize(w+q.x*u+q.y*v),40.,id); o=vec4(vec3(id>.5?1.:0.),1); return; }
  const int SPP=2;
  for(int s=0;s<SPP;s++){
    vec2 q=(((gl_FragCoord.xy+vec2(rnd(),rnd())-.5)*2.-res)/res.y*uWin.z+uWin.xy)*tan(fov*.5); vec3 a=ro,d=normalize(w+q.x*u+q.y*v),T=vec3(1),L=vec3(0);
    for(int b=0;b<6;b++){
      float id; float t=march(a,d,40.,id); if(t<0.){ if(b>0) L+=min(T*env(d),vec3(6.)); else L+=uBg; break; }
      vec3 p=a+d*t,n=nrm(p); if(dot(n,d)>0.) n=-n; Mat m=surf(id,p); L+=T*m.e;
      vec3 F0=mix(vec3(m.spec),m.a,m.metal); float c=pow(1.-max(dot(n,-d),0.),5.); vec3 F=F0+(max(vec3(1.-m.rough),F0)-F0)*c; float f=max(F.x,max(F.y,F.z)), P=m.metal>.5?1.:clamp(f*1.6+.06,.08,.7);
      vec3 st=p+n*.0025;
      if(m.metal<.5){ float r=sqrt(rnd())*uSoft,h=2.*PI*rnd(); vec3 kd=normalize(uKeyDir); kd=normalize(onb(kd,vec3(r*cos(h),r*sin(h),1.))); float nl=dot(n,kd),x; if(nl>0.&&march(st,kd,12.,x)<0.) L+=T*m.a*uKey*vec3(1.,.97,.92)*nl*(1.-f); }
      if(rnd()<P){ float al=m.rough*m.rough; float r1=rnd(),r2=rnd(); float ct=sqrt((1.-r1)/(1.+(al*al-1.)*r1)),sn=sqrt(max(0.,1.-ct*ct)); vec3 hv=onb(n,vec3(sn*cos(2.*PI*r2),sn*sin(2.*PI*r2),ct)); d=reflect(d,hv); if(dot(d,n)<=0.) break; T*=F/P; } else { d=cosd(n); T*=m.a*(1.-F)/(1.-P); }
      a=st; if(b>1){ float k=clamp(max(T.x,max(T.y,T.z)),.05,1.); if(rnd()>k) break; T/=k; }
    }
    sum+=min(L,vec3(8.));
  }
  o=vec4(texelFetch(prev,px,0).rgb+sum/float(SPP),1.);
}
