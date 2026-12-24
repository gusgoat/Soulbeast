// GrandFX: ชั้นเอฟเฟกต์ภาพ (VFX) เสริมของฉากต่อสู้ Soulbeast
// วาดภาพอย่างเดียว ไม่มีเสียง ไม่แตะดาเมจ กติกา หรือข้อมูลผู้เล่น
// playSkillFx() เรียก GrandFX.wrap(effect, ข้อมูลสกิล) แล้วใช้ผลลัพธ์แทน effect เดิม
// ปิดกลับไปใช้ภาพเดิม: เติม ?fx=classic ที่ URL หรือ localStorage['soulbeast-classic-fx']='1'
(() => {
  const NP = 900; // อนุภาคสูงสุดต่อหนึ่งตัวปล่อย

  const HEAD = `#version 300 es
precision highp float;
`;
  const CAM = `
uniform vec4 uV; uniform float uZ;
vec4 proj(vec2 w){ vec2 c=vec2(uV.x*.5,uV.y*.6); vec2 s=(w-c+uV.zw)*uZ+c; return vec4(s.x/uV.x*2.-1., 1.-s.y/uV.y*2., 0., 1.); }
`;
  const VQ = HEAD + CAM + `
layout(location=0) in vec2 q; uniform vec2 uP,uS; uniform float uR; out vec2 vq; out vec2 vw;
void main(){ vq=q; vec2 l=q*uS; float c=cos(uR),s=sin(uR); vw=uP+vec2(l.x*c-l.y*s,l.x*s+l.y*c); gl_Position=proj(vw); }`;

  // ชิ้นเอฟเฟกต์ทั้งหมดอยู่ใน shader เดียว เลือกด้วย uK
  const FFX = HEAD + `
in vec2 vq,vw; out vec4 o; uniform sampler2D uN; uniform int uK; uniform float uT,uP1,uP2,uA,uSeed; uniform vec4 uQ; uniform vec3 uC1,uC2;
#define ss smoothstep
const float PI=3.14159265;
float n1(vec2 p){ return texture(uN,p).r; }
float n2(vec2 p){ return texture(uN,p).g; }
vec3 ramp(float x){ return uC1*ss(0.,.34,x)*.8+uC2*ss(.26,.66,x)*1.05+vec3(1.,.93,.8)*ss(.6,.95,x)*1.5*(1.-.72*min(uC2.r,min(uC2.g,uC2.b))); }
float dn(float a,float b,float x){ return 1.-ss(a,b,x); }
float ring(float r,float R,float w){ return dn(0.,w,abs(r-R)); }
float hash(vec2 p){ return fract(sin(dot(p,vec2(127.1,311.7)))*43758.55); }
float seg(vec2 p,vec2 a,vec2 b){ vec2 e=b-a,w=p-a; return length(w-e*clamp(dot(w,e)/dot(e,e),0.,1.)); }
void main(){
  vec2 p=vq; float r=length(p); vec4 c=vec4(0.);
  if(uK==0){ // แสงนุ่ม
    c.rgb=uC1*pow(max(0.,1.-r),2.4);
  } else if(uK==1){ // วงเวท  uP1=เผยตัว
    float a=atan(p.y,p.x), g=0.; float rv=dn(uP1*1.25-.12,uP1*1.25,fract(a/(2.*PI)+.25));
    g+=ring(r,.95,.018)+ring(r,.9,.009)+ring(r,.7,.012)+ring(r,.36,.012);
    float ra=a+uT*.35; float k=ra/(2.*PI)*(24.+floor(uSeed*3.)*2.); float ce=floor(k); float band=ss(.73,.745,r)*dn(.86,.875,r);
    float row=floor((r-.74)/.13*4.); float gl=step(.5,hash(vec2(mod(ce,24.+floor(uSeed*3.)*2.),row+uSeed)))*ss(0.,.12,fract(k))*dn(.7,.82,fract(k));
    g+=band*gl*.8;
    float nn=uQ.x, stp=uQ.y, A=2.*PI/nn, hh=.7*cos(PI*stp/nn), hl=.7*sin(PI*stp/nn), b0=a+uT*.5*uQ.w, m=9.; for(int j=0;j<9;j++){ if(float(j)>=nn)break; float q=b0-float(j)*A; m=min(m,length(vec2(r*cos(q)-hh,max(abs(r*sin(q))-hl,0.)))); }
    g+=dn(0.,.014,m)*.9+dn(0.,.05,m)*.18+dn(.2,1.,r)*.14*(.6+n1(p*.4+uT*.05));
    float v=mod(b0-PI*stp/nn+A*.5,A)-A*.5; float vd=length(vec2(r*cos(v)-.7,r*sin(v))); if(uQ.z>.5) g=g*ss(.07,.09,vd)+ring(vd,.085,.014)+dn(0.,.035,vd)*.9;
    if(uQ.z>1.5) g+=ring(r,.52,.01)+ring(r,.49,.006); if(uQ.z>2.5) g+=dn(0.,.012,abs(mod(a-uT*.3,PI/12.)-PI/24.)*r)*ss(.36,.38,r)*dn(.46,.48,r)*.8;
    c.rgb=(uC1*.9+uC2*.7)*g*rv*1.7;
  } else if(uK==2){ // ลูกไฟระเบิด uP1=อายุ 0..1  uP2=ควัน
    vec2 s=vec2(uSeed*.37,uSeed*.71); float k=uP1;
    vec2 w=vec2(n1(p*.28+s-vec2(0.,uT*.06)),n2(p*.28+s.yx+vec2(uT*.05,0.)))-.5;
    vec2 pp=p*(1.-k*.25)+w*.55;
    float n=n1(pp*.42+s-vec2(0.,uT*.1))*.55+n2(pp*.95+s+w*.3)*.3+n1(pp*2.1+s-vec2(0.,uT*.3))*.15; n=clamp((n-.5)*1.45+.5,0.,1.);
    float ro=mix(.62,1.02,1.-pow(1.-k,3.));
    float b=ro-r+(n-.5)*1.25; b*=dn(.82,1.,r);
    float heat=clamp(b*1.0-k*k*1.15-k*.1+(n-.5)*.75+.16,0.,1.)*ss(0.,.12,b);
    float dens=ss(.05,.5,b-k*.35)*(1.-ss(.55,1.,k));
    vec3 sm=mix(vec3(.05,.045,.05),vec3(.2,.17,.17),n)*(1.-k*.4)+uC1*.1*(1.-k);
    c.rgb=ramp(heat)*1.1+sm*dens*uP2; c.a=max(dens*uP2*.9,ss(.1,.5,heat)*.8);
  } else if(uK==3){ // อุกกาบาต หัวอยู่ทาง +x
    vec2 P=vec2((p.x-.66)*2.8,p.y); float d=max(0.,-P.x);
    float n=n1(vec2(P.x*.2+uT*1.5,P.y*.42+uSeed))*.6+n2(vec2(P.x*.42+uT*2.4,P.y*.9))*.4;
    float wd=mix(.62,.1,pow(d/4.8,.7)); float fl=1.-length(vec2(max(0.,P.x)*1.25,P.y))/wd; fl=fl*.95+(n-.5)*(1.1+d*.35); fl*=dn(1.2,4.6,d)*dn(.8,1.,abs(p.y))*dn(.9,1.,p.x);
    float x=clamp(fl*1.25,0.,1.); c.rgb=ramp(x)*1.35; c.a=ss(.1,.6,fl)*.25;
    float rr=length(P-vec2(.02,0.))/.36; if(rr<1.){ vec2 sp=P*1.1; float cr=abs(n1(sp+vec2(uT*.25,uSeed))-.5); float ck=dn(0.,.075,cr); float sh=.35+.65*max(0.,dot(vec3(P/.36,sqrt(1.-rr*rr)),normalize(vec3(.8,-.1,.4))));
      vec3 rk=vec3(.16,.09,.07)*sh*(.5+n2(sp*2.))+ramp(ck*.9)*1.1+uC2*pow(rr,5.)*1.8; float m=dn(.9,1.,rr); c.rgb=mix(c.rgb,rk,m); c.a=mix(c.a,1.,m); }
  } else if(uK==4){ // รอยแตกบนพื้น uP1=ความร้อน uP2=กางออก
    vec2 pp=p+(vec2(n1(p*.5+uSeed),n2(p*.5+uSeed))-.5)*.22; vec2 g=pp*4.2+uSeed*3.; vec2 ip=floor(g),fp=fract(g); float f1=9.,f2=9.;
    for(int y=-1;y<=1;y++)for(int x=-1;x<=1;x++){ vec2 e=vec2(x,y); vec2 h=vec2(hash(ip+e),hash(ip+e+19.7)); float d=length(e+h-fp); if(d<f1){f2=f1;f1=d;}else if(d<f2)f2=d; }
    float m=dn(uP2*.35,uP2+.001,r+(n1(p*.7)-.5)*.5); float e=f2-f1; float ck=dn(0.,.10*m+.01,e)*m;
    float gl=dn(0.,.4,e)*m; float core=dn(0.,.42,r)*uP2;
    c.a=m*.62+ck*.3; c.rgb=vec3(.02,.016,.016)*c.a+(ramp(clamp(ck*uP1*1.15,0.,1.))*1.3+uC1*gl*gl*.55*uP1+ramp(core*uP1*.8)*.7*(.5+n1(p*.8+uT*.05)));
  } else if(uK==5){ // ลำแสงแนวตั้ง
    float n=n1(vec2(p.x*.18+uSeed,p.y*.35+uT*1.3)); float w=mix(.55,.95,dn(-1.,1.,p.y))*uP1; float x=abs(p.x)/max(.01,w); float b=dn(0.,1.,x+(n-.5)*.7)*dn(.8,1.,abs(p.x)); float cut=ss(-1.,-.5,p.y)*dn(.8,1.,p.y);
    c.rgb=ramp(b*(.62+uP1*.3)*(.6+n*.8))*cut*.85;
  } else if(uK==6){ // คลื่นกระแทก uP1=อายุ
    float n=n1(vec2(atan(p.y,p.x)/(2.*PI)*3.,uSeed+uT*.1)); float d=(r-.86)+(n-.5)*.1; float b=dn(0.,.05,max(d,0.))*pow(ss(-.34,0.,d),2.2)*.85; c.rgb=ramp(b*(1.-uP1))*(1.-uP1)*1.2*dn(.95,1.,r);
  } else if(uK==7){ // หลุมดำ
    float a=atan(p.y,p.x); vec2 q2=vec2(p.x,p.y*3.1-p.x*.35); float rr=length(q2); float aa=atan(q2.y,q2.x)/(2.*PI);
    float sw=n1(vec2(aa*3.+uT*.55-rr*1.1,rr*.55-uT*.12))*.6+n2(vec2(aa*6.+uT*.9-rr*1.6,rr*1.1))*.4;
    float disc=ss(.26,.36,rr)*dn(.42,1.,rr); float x=clamp(disc*(sw*1.75-.18)*1.25,0.,1.); float dop=1.+.6*sin(a+.4);
    float core=dn(.265,.285,r); float halo=dn(0.,.09,abs(r-.305))*(.75+.5*n1(vec2(a/(2.*PI)*4.+uT*.4,.3)));
    float hz=dn(.25,.95,r); vec3 back=ramp(x)*dop;
    c.a=max(core,hz*.55); c.rgb=back*(1.-core)+ramp(clamp(halo,0.,1.))*(1.-core*.7)+uC1*hz*hz*.35*(1.-core);
    if(q2.y>0.) c.rgb+=back*core*1.2;
  } else if(uK==8){ // เมฆพายุ uP1=แสงฟ้าแลบ
    vec2 u=vec2(p.x*.5,p.y*.32); float w=n1(u*.6+uT*.012); float n=n1(u+w*.35+vec2(uT*.02,0.))*.6+n2(u*2.1+w*.4-vec2(uT*.03,0.))*.4;
    float m=dn(-.45,1.,p.y+(n-.5)*1.3)*dn(.6,1.,p.y)*dn(.45,1.,abs(p.x)+(n-.5)*.4)*ss(-1.,-.75,p.y); vec3 k=mix(vec3(.035,.045,.07),vec3(.17,.2,.27),ss(.3,.72,n)); k+=uC1*uP1*ss(.35,.8,n)*1.3; c.a=m*.94; c.rgb=k*c.a;
  } else if(uK==9){ // เงาใต้เท้า
    c.a=dn(.1,1.,r)*.6;
  } else if(uK==10){ // ประกายดาว
    float s=max(0.,1.-abs(p.y)*16.*(1.+abs(p.x)*3.))*pow(max(0.,1.-abs(p.x)),2.)+max(0.,1.-abs(p.x)*16.*(1.+abs(p.y)*3.))*pow(max(0.,1.-abs(p.y)),2.); c.rgb=(uC2+vec3(.6))*s*2.+uC1*pow(max(0.,1.-r),4.)*2.;
  } else if(uK==12){ // รอยฟัน uP1=อายุ ขอบคม เส้นใย และหัวใบมีดนำ
    float a=atan(p.y,p.x)/(2.*PI)+.5, hd=uP1*1.9+.2, q=clamp((a-.2)/.6,0.,1.); float w=.5*sin(PI*q)+.001, d=(.94-r)/w;
    float fib=n1(vec2(r*3.4+uSeed,a*.7-uT*.3)), fine=n2(vec2(r*7.5+uSeed,a*1.4-uT*.5)); float body=ss(0.,.05,d)*dn(.04,1.,d)*clamp((fib*1.5-.25)*(.45+fine),0.,1.3), edge=dn(0.,.09,abs(d-.055)), echo=dn(0.,.045,abs(d-.42))*.5+dn(0.,.035,abs(d-.66))*.3;
    float tp=.07*(1.-d)+.01, win=dn(hd-tp-.05,hd-tp,a)*ss(hd-.95,hd-.1,a)*ss(0.,.1,q)*dn(.9,1.,q), lead=dn(0.,.09,hd-tp-.05-a)*step(a,hd-tp)*ss(0.,.05,d)*dn(.1,.7,d)*.8, f=1.-uP1*uP1;
    c.rgb=ramp(clamp((body*.95+edge+echo+lead*.7)*win*f,0.,1.))*1.2+vec3(1.)*(edge+lead*.5)*win*f*.75; c.a=clamp(body*win*f,0.,1.)*.35;
  } else if(uK==13){ // ลมหมุน uP1=อายุ
    float a=atan(p.y,p.x)/(2.*PI); float n=n1(vec2(a*2.+r*.8-uT*1.3,r*1.1+uSeed*.3)); float b=ss(.5,.82,n)*ss(.3,.62,r)*dn(.72,1.,r); c.rgb=ramp(b*.8*(1.-uP1))*(1.-uP1);
  } else if(uK==14){ // โล่ทรงกลม uP1=กางขึ้น
    vec2 g=vec2(p.x*5.,p.y*5.8); float cl=mod(floor(g.y),2.)*.5; vec2 f=fract(vec2(g.x+cl,g.y))-.5; float e=ss(.38,.5,max(abs(f.x),abs(f.y))); float b=ss(.55,.97,r)*dn(.97,1.,r); float up=ss(1.-uP1*2.2,1.-uP1*2.2+.2,p.y); float sw=dn(0.,.14,abs(p.y-(1.-uP1*2.2)));
    c.rgb=(uC1*(b*.9+e*.28*dn(.9,1.,r))+uC2*(b*b*.8+sw*dn(.92,1.,r)*.7))*up;
  } else if(uK==15){ // แท่งผลึก/หิน/หนาม งอกจากพื้น uP1=งอก uP2=ความเป็นหิน
    float y=(p.y+1.)*.5, g=max(uP1,.01), yy=(y-1.+g)/g; float n=n1(vec2(p.x*.6+uSeed,y*.5)); float hw=.6*pow(max(yy,0.),.8); float d=hw-abs(p.x+(n-.5)*.14); float m=ss(0.,.05,d)*step(0.,yy)*dn(.96,1.,y);
    float side=ss(-.02,.02,p.x+.1*sin(yy*7.+uSeed)); vec3 k=mix(uC2*.8+.18,uC1*.5,side)*(.4+.7*(1.-yy)+.3*n); k=mix(k,vec3(.2,.15,.12)*(.6+n)*(1.35-side*.75),uP2); k+=uC2*dn(0.,.1,d)*.75*(1.-uP2*.55);
    c.a=m; c.rgb=k*m+uC1*dn(0.,.3,-d)*(1.-m)*.3*step(0.,yy)*dn(.7,1.,abs(p.x));
  } else if(uK==16){ // พายุหมุน: ผิวกรวยมีแสงเงา เส้นลมหนา และแกนเรืองแสง
    float y=(1.-p.y)*.5, w=mix(.15,.88,pow(y,.75)), cx=(.13*sin(y*5.+uT*5.)+.05*sin(y*11.-uT*8.))*y, x=(p.x-cx)/w; if(abs(x)<1.){ float a=asin(clamp(x,-1.,1.))/PI; float s1=n1(vec2(a*.9+uT*1.5+y*.7,y*.7+uSeed)),s2=n2(vec2(a*1.4+uT*2.3+y*1.3,y*1.6)); float v=s1*.65+s2*.35; float b=ss(.42,.7,v+.06*(1.-y)), str=dn(0.,.06,abs(fract(y*5.5-a*1.3-uT*2.4+s1*.5)-.5)-.05);
      float en=ss(0.,.07,y)*dn(.82,1.,y), li=(.35+.65*sqrt(1.-x*x))*(.75-.35*x), ed=dn(.72,1.,abs(x)); vec3 k=mix(uC1*.22,uC2*.95,b)*li+ramp(b*b*.85)*.55*li+(uC2+.25)*str*.65*li; k+=uC1*dn(0.,.55,abs(x))*.35*(1.-y);
      c.a=en*ed*(.22+.5*b+.3*str)*uP1; c.rgb=k*en*ed*uP1; }
  } else if(uK==17){ // กำแพงคลื่น uP1=ความสูง: หน้าคลื่นมีลายน้ำไหลขึ้น สันคลื่นเป็นฟองม้วน เงาใต้สัน และฟองที่ฐาน
    float e=pow(max(0.,1.-p.x*p.x),.45), n=n1(vec2(p.x*.5+uSeed-uT*.35,uT*.1)), y=(1.-p.y)*.5, H=max(.02,uP1*e*(.76+.07*sin(p.x*6.+uSeed+uT*2.5)+.34*(n-.5))), d=H-y, v=clamp(y/H,0.,1.);
    float fo=n2(vec2(p.x*1.5-uT*.55+uSeed,y*1.7+uT*.8)), st=n1(vec2(p.x*2.3+.55*v*v,v*.3-uT*.6+uSeed)), lw=(.13+.09*n)*uP1+.01, b=ss(-.012,.03,d+(fo-.5)*.09)*ss(0.,.3,y+.12*(fo-.5)+.05)*dn(.8,1.,abs(p.x));
    vec3 k=mix(uC1*.34,uC1*.75+uC2*.32,v)*(.55+.6*st)+uC2*ss(.52,.78,st)*(.25+.5*v)*.8; k+=uC1*dn(0.,.34,abs(d-lw*1.7))*.5; k*=1.-.5*dn(0.,.07,abs(d-lw*1.25))*uP1;
    float foam=dn(lw*.55,lw*1.15,d)*ss(.26,.56,fo+.22*dn(0.,.05,d)), base=dn(.02,.17,y)*ss(.42,.66,fo+.1); k=mix(k,uC2*.55+.72,clamp(foam*.95+base*.6,0.,1.)); c.a=b*mix(.8,.96,foam); c.rgb=k*b;
  } else if(uK==18){ // เส้นแทงทะลุ ไปทาง +x uP1=ความคืบหน้า
    float x=p.x, w=.5*ss(-1.,.75,x)*dn(.75,1.,x)+.02, hd=uP1*2.6-1.; float n=n1(vec2(x*.7-uT*2.,p.y*1.4+uSeed)); float b=dn(0.,w,abs(p.y)+(n-.5)*.12)*dn(hd-.05,hd,x)*ss(hd-1.7,hd-.5,x)*ss(-1.,-.8,x); c.rgb=ramp(clamp(b*1.25,0.,1.))*1.1;
  } else if(uK==19){ // ลำแสง ไปทาง +x uP1=ความกว้าง: แกนขาว ปลอกพลัง เกลียวคู่ และพัลส์วิ่ง
    float x=p.x; float n=n1(vec2(x*.9-uT*2.2,p.y*.3+uSeed)),m=n2(vec2(x*1.8-uT*3.6,p.y*.8)); float w=uP1*(.46+.18*n), y=abs(p.y)+(m-.5)*.24*uP1; float core=dn(0.,w*.6+.001,y), sh=dn(w*.45,w+.16,y), hx=sin(x*8.-uT*15.+uSeed)*.74*uP1, hz=cos(x*8.-uT*15.+uSeed);
    float h1=dn(0.,.055,abs(p.y-hx))*(.55+.45*hz),h2=dn(0.,.055,abs(p.y+hx))*(.55-.45*hz); float ec=max(0.,(x-.8)/.2); float en=ss(-1.,-.95,x)*dn(.5,1.,length(vec2(ec,p.y*min(1.,ec*4.)))+(m-.5)*.25*min(1.,ec*3.))*dn(.95,1.,x)*dn(.86,1.,abs(p.y)), pu=.82+.45*ss(.55,1.,sin(x*5.-uT*20.));
    c.rgb=(ramp(clamp(core*1.2,0.,1.))*1.2*pu+uC1*sh*(.55+.7*m)+(uC2*1.25+.25)*(h1+h2))*en; c.a=max(core*.55,sh*.3)*en;
  } else if(uK==20){ // ลมหายใจ ไปทาง +x uP1=หัว uP2=หาง ปลายโค้งมนเป็นลอนตามแรงลม จบก่อนถึงขอบภาพเสมอ
    float x=(p.x+1.)*.5; float n=n1(vec2(x*.7-uT*1.1,p.y*.4+uSeed))*.6+n2(vec2(x*1.5-uT*1.9,p.y*.9))*.4, lick=n1(vec2(p.y*.42+uSeed*.7,uT*.5-x*.35))-.5;
    float nose=.36, hd=min(uP1,1.)*.82+lick*.2*min(uP1*1.5,1.), k=clamp((x-hd+nose)/nose,0.,1.), w=mix(.055,.6,pow(clamp(x/.7,0.,1.),.85))*sqrt(max(0.,1.-k*k));
    float b=(1.-abs(p.y)/max(w,.004))*1.1+(n-.5)*1.5; b*=ss(uP2-.14,uP2+.16,x+(n-.5)*.4+lick*.3-p.y*p.y*.12)*dn(.82,1.,length(vec2(max(0.,(x-.55)/.45),p.y))); float q=clamp(b,0.,1.); c.rgb=ramp(q*(1.05-.3*x))*1.1; c.a=ss(.1,.5,q)*.55;
  } else if(uK==24){ // โซ่ ตามแนว x uP1=ยืดออก uP2=จำนวนข้อ
    float u=p.x*uP2, f=fract(u)-.5; float d=mod(floor(u),2.)<.5?abs(length(vec2(max(abs(f)-.24,0.),p.y*.42))-.22)-.075:max(abs(p.y*.42)-.075,abs(f)-.58); float rv=dn(uP1*2.-1.05,uP1*2.-1.,p.x); float m=dn(0.,.05,d)*rv; c.a=m; c.rgb=(uC2*.55+.3)*(.45+.75*dn(-.7,.7,p.y))*m+uC1*exp(-max(d,0.)*9.)*.7*rv*dn(.8,1.,abs(p.y));
  } else if(uK==25){ // ขากรรไกร uP1=งับ
    float g=mix(.8,.1,uP1), m=0., e=0.; vec3 k=vec3(0.); for(int s=0;s<2;s++){ float sg=s==0?-1.:1.; float x=p.x, arc=g*sqrt(max(0.,1.-x*x*1.15))+.04; float y=arc-p.y*sg; // ระยะจากเหงือกเข้าหากลางปาก
      float cell=x*3.4+(s==0?.5:0.); float id=floor(cell), f=abs(fract(cell)-.5)*2.; float len=(abs(id+.5-(s==0?.5:0.))>1.2&&abs(id+.5)<2.6?.62:.4)*dn(.72,.98,abs(x)); float w=pow(clamp(1.-y/max(len,.01),0.,1.),.7); float t=dn(w*.86,w*.86+.09,f)*ss(-.02,.03,y)*step(y,len); float gum=dn(0.,.07,abs(y+.045))*dn(.8,.93,abs(x));
      k+=(mix(uC2*1.1+.22,uC1*.6,clamp(y/max(len,.01),0.,1.)*.75)*(.75+.35*f))*t+uC1*1.1*gum; m=max(m,max(t,gum*.8)); e=max(e,dn(0.,.42,abs(y))*dn(.6,1.,abs(x))); }
    c.a=m*.96; c.rgb=k+uC1*e*.38*(1.-m);
  } else if(uK==26){ // รอยข่วน uP1=ลากลง uP2=ทิศ
    float b=0.; for(int i=0;i<4;i++){ float j=float(i)-1.5, len=.95-abs(j)*.13; vec2 q=vec2(p.x-j*.42-(.2*p.y*p.y+p.y*.24)*uP2,p.y); float w=.13*max(0.,1.-q.y*q.y/(len*len)); b=max(b,dn(0.,w+.002,abs(q.x))*dn(uP1*2.6-1.2,uP1*2.6-1.,q.y)*step(abs(q.y),len)); } c.rgb=ramp(b)*1.1; c.a=b*.25;
  } else if(uK==27){ // ม่านแสงเหนือ
    float n=n1(vec2(p.x*.35+uT*.04,uSeed)); float v=p.y-(n-.5)*.9; float s=n2(vec2(p.x*1.4+uT*.09,.3)); float b=ss(-1.1,.1,v)*dn(.05,.3,v)*(.3+.95*s)*dn(.55,1.,abs(p.x))*ss(-1.,-.7,p.y); c.rgb=mix(uC2,uC1,ss(-.6,.2,v))*b*.95;
  } else if(uK==28){ // โดมคลื่นระเบิด uP1=อายุ
    float z=sqrt(max(0.,1.-r*r)), fr=pow(1.-z,2.)*dn(.96,1.,r); float n=n1(p*.8+uT*.12+uSeed); c.rgb=(uC1*fr*1.25+uC2*pow(fr,3.)*1.3+uC2*ss(.58,.78,n)*fr*1.1)*(1.-uP1)*step(r,1.);
  } else if(uK==29){ // เส้นตัดคมกริบ แนว x uP1=อายุ
    float k=1.-p.x*p.x, w=.06*k*(1.-uP1*.75)+.004, b=dn(0.,w,abs(p.y)), g=exp(-abs(p.y)/(.03+.13*k))*k; float rv=dn(uP1*5.-1.2,uP1*5.-.9,p.x)*(1.-ss(.5,1.,uP1))*dn(.9,1.,abs(p.x))*dn(.7,1.,abs(p.y)); c.rgb=(vec3(1.)*b*1.9+uC2*(b+g*g*1.2)+uC1*g*.85)*rv;
  } else if(uK==30){ // เปลวไฟลุกจากพื้น uP1=ความแรง
    float y=(1.-p.y)*.5; float n=n1(vec2(p.x*.32+uSeed,y*.5-uT*.7))*.55+n2(vec2(p.x*.75+uSeed*2.,y*.9-uT*1.25))*.45; float w=.66*pow(max(0.,1.-y),.7)*(.4+.6*ss(0.,.14,y)), xx=p.x+(n-.5)*.85*y; float b=((1.-abs(xx)/max(w,.02))*.95+(n-.5)*1.35-y*.3)*uP1; float v=clamp(b,0.,1.)*ss(0.,.06,y)*dn(.86,1.,y)*dn(.8,1.,abs(p.x)); c.rgb=ramp(v*(1.3-.5*y))*1.15; c.a=ss(.1,.5,v)*.55;
  } else if(uK==31){ // ลูกพลังเวท ผิวพลาสมาหมุน
    float R=.72, z=sqrt(max(0.,1.-r*r/(R*R))); vec2 q=p/(.5+z); float a1=abs(n1(q*.5+vec2(uT*.22,uSeed))-.5),a2=abs(n2(q*.8-vec2(uT*.28,uSeed))-.5); float f=dn(0.,.07,a1)+dn(0.,.055,a2)*.8, ins=dn(R-.05,R,r), rim=pow(clamp(r/R,0.,1.),5.)*ins; c.rgb=(uC1*.6*z+uC2*f*(.35+.8*z)+uC2*rim*1.5+ramp(dn(0.,.42,r))*.9)*ins+uC1*exp(-max(0.,r-R)*8.)*dn(.75,1.,r)*.95; c.a=ins*.5;
  } else if(uK==32){ // หลุมดำ: แกนมืดสนิท วงแหวนแสง และจานมวลสารเอียงที่หมุนวน
    float R=.34, a1=atan(p.y,p.x)/(2.*PI); vec2 q=vec2(p.x,p.y*3.3); float rd=length(q), an=atan(q.y,q.x)/(2.*PI);
    float sw=n1(vec2(an*2.+uT*.55+.5/max(rd,.2),rd*.8+uSeed))*.65+n2(vec2(an*5.+uT*1.1+.9/max(rd,.2),rd*1.7))*.5;
    float disk=ss(.4,.52,rd)*dn(.55,1.,rd)*(.2+1.5*sw)*(1.-.55*p.x/max(rd,.3)), front=ss(-.015,.03,p.y), core=dn(R-.02,R+.012,r);
    float ph=ring(r,R+.02,.028)*1.5+ring(r,R+.05,.13)*.45, arc=dn(0.,.13,abs(r-R-.12))*(.35+1.1*n1(vec2(a1*3.+uT*.7,uSeed)))*ss(.25,-.75,p.y/max(r,.01));
    float seen=mix(1.-core,1.,front); vec3 dc=ramp(clamp(disk*.85,0.,1.))*1.25*seen; c.rgb=dc+(uC2*1.2+.25)*ph*(1.-core*.7)+ramp(clamp(arc*.8,0.,1.))*(1.-core)*.9; c.a=max(core*(1.-front*clamp(disk,0.,1.)*.8),clamp(disk*seen,0.,1.)*.55);
  } else if(uK==33){ // สุริยคราส: จานดำทึบ โคโรนาพลิ้ว และแสงแหวนเพชร uP1=แสงแหวนเพชร uP2=มุมของแหวนเพชร
    float R=.42, a1=atan(p.y,p.x)/(2.*PI), core=dn(R-.012,R+.01,r);
    float fl=n1(vec2(a1*3.+uSeed,r*.55-uT*.12))*.6+n2(vec2(a1*7.+uT*.05,r*1.1-uT*.25))*.5; float ray=pow(clamp(n1(vec2(a1*5.+uSeed*.3,.37+uT*.02))*1.5-.2,0.,1.),2.2);
    float cor=exp(-max(0.,r-R)*(9.-5.*ray))*(.25+1.35*fl)*dn(.82,1.,r), ph=ring(r,R+.012,.026);
    vec2 q=p-R*vec2(cos(uP2),sin(uP2)); float dia=exp(-length(q)*13.)*1.6+exp(-abs(q.y)*60.-abs(q.x)*4.5)*.8;
    c.rgb=ramp(clamp(cor*1.05,0.,1.))*1.15*(1.-core)+(uC2*1.1+.2)*ph*(1.-core*.6)+vec3(1.)*dia*uP1; c.a=max(core*.98,clamp(cor,0.,1.)*.3);
  } else if(uK==34){ // รอยแยกมิติแนวตั้ง uP1=กางออก: ข้างในมืดมีดาว ขอบคมเรืองแสง
    float j=(n1(vec2(p.y*.7+uSeed,uT*.12))-.5)*.34+(n2(vec2(p.y*2.1,uSeed))-.5)*.14, w=uP1*.46*pow(max(0.,1.-p.y*p.y),.85), d=abs(p.x+j*uP1)-w;
    float ins=dn(-.02,.012,d)*ss(0.,.05,w), st=pow(clamp(n2(p*1.6+vec2(uSeed,uT*.03))*1.6-.62,0.,1.),3.)*2., sw=n1(vec2(p.x*.6+uSeed,p.y*.4-uT*.22))*.5+n2(p*.8-vec2(0.,uT*.4))*.4;
    float e=exp(-abs(d)*34.)*ss(0.,.1,w), gl=exp(-max(0.,d)*8.)*ss(0.,.16,w)*dn(.72,1.,abs(p.x))*dn(.86,1.,abs(p.y)); c.rgb=(uC1*.05+uC1*sw*sw*sw*.8+uC2*st)*ins+(uC2*1.2+.2)*e+uC1*gl*.5*(1.-ins); c.a=max(ins*.94,gl*.2);
  } else if(uK==35){ // หอกพลัง ปลายชี้ +x: ใบหอกมีเงี่ยง ก้านเรียว และเกลียวพลังพันรอบ
    float x=p.x,y=abs(p.y); float hd=x>.28?.5*pow(max(0.,(.95-x)/.67),1.25)*ss(.28,.34,x):0., bb=(x<=.34&&x>.06)?.44*(x-.06)/.28:0., w=max(max(hd,bb*step(.05,x)*ss(.06,.2,x)),.06*ss(-.98,-.55,x)*step(x,.5)); float d=y-w, ins=dn(0.,.02,d)*ss(.0,.02,w);
    float sp=y<.6?dn(0.,.05,abs(p.y-.24*sin(x*13.-uT*17.)*dn(.0,.6,x+.2)))+dn(0.,.05,abs(p.y+.24*sin(x*13.-uT*17.)*dn(.0,.6,x+.2))):0.; float fade=ss(-1.,-.5,x)*dn(.95,1.,x);
    float gl=exp(-max(0.,d)*7.5)*fade*dn(.7,1.,y); c.rgb=(uC1*.16+uC2*exp(-y*16.)*.9)*ins+(uC2*1.25+.25)*exp(-abs(d)*34.)*ss(.0,.03,w)*fade+uC1*gl*.85+uC2*sp*.75*ss(-1.,-.4,x)*dn(.1,.5,x); c.a=max(ins*.7,gl*.22);
  }
  o=c*uA; }`;

  // ภาพวัตถุจากเกม (objects.webp) พร้อมขอบเรืองแสงตามธาตุ
  const FOBJ = HEAD + `
in vec2 vq,vw; out vec4 o; uniform sampler2D uO; uniform vec4 uRc; uniform vec2 uPx; uniform vec3 uC1,uC2; uniform float uA,uGl,uBr,uP1;
vec4 at(vec2 u){ return (u.x<0.||u.y<0.||u.x>1.||u.y>1.)?vec4(0.):texture(uO,uRc.xy+u*uRc.zw); }
void main(){ vec2 u=vq*.5*1.24+.5; vec4 t=at(u); float g=0.,h=0.; for(int i=0;i<8;i++){ float a=float(i)*.7854; vec2 d=vec2(cos(a),sin(a))*uPx; g+=at(u+d).a; h+=at(u+d*2.4).a; } g/=8.; h/=8.; float rim=t.a*(1.-g); vec3 c=t.rgb*uBr+(uC2*rim*.55+uC1*.05*t.a)*uGl+(uC1*h*.7+uC2*g*.45)*(1.-t.a)*uGl; float rv=step(1.-uP1,1.-u.y+.001); o=vec4(c,max(t.a,0.))*uA*mix(1.,rv,step(uP1,.999)); }`;

  // ภาพลำดับเฟรม 8x4: เกลี่ยระหว่างสองเฟรมให้เคลื่อนไหวเนียน  uTi ย้อมสีสกิล  uGl เร่งแสง
  const FFLIP = HEAD + `
in vec2 vq,vw; out vec4 o; uniform sampler2D uO; uniform float uF,uA,uTi,uBr,uGl; uniform vec2 uGr; uniform vec3 uC1,uC2;
vec4 fr(float i,vec2 u){ i=clamp(floor(i),0.,uGr.x*uGr.y-1.); return texture(uO,(vec2(mod(i,uGr.x),floor(i/uGr.x))+clamp(u,.006,.994))/uGr); }
void main(){ vec2 u=vq*.5+.5; vec4 t=mix(fr(uF,u),fr(uF+1.,u),fract(uF)); float l=dot(t.rgb,vec3(.3,.5,.2)); vec3 c=mix(t.rgb,uC1*l*1.5,uTi)*uBr+uC2*l*l*uGl; o=vec4(c,min(1.,t.a*1.06))*uA; }`;

  // ตราสัญลักษณ์ประจำสกิล วาดด้วยสูตรระยะ (SDF) uE=แบบ uFi=0 เส้นเรืองแสง 1 วัตถุทึบ
  const FEMB = HEAD + `
in vec2 vq,vw; out vec4 o; uniform sampler2D uN; uniform int uE; uniform float uT,uP1,uFi,uA,uSeed,uNp; uniform vec3 uC1,uC2;
const float PI=3.14159265;
float C(vec2 p,float r){ return length(p)-r; }
float S(vec2 p,vec2 a,vec2 b,float r){ vec2 e=b-a,w=p-a; return length(w-e*clamp(dot(w,e)/dot(e,e),0.,1.))-r; }
float B(vec2 p,vec2 b){ vec2 d=abs(p)-b; return length(max(d,0.))+min(max(d.x,d.y),0.); }
float Tr(vec2 p,float w,float h){ return max(p.y-h,(abs(p.x)-w*(p.y+h)/(2.*h))*.9); }
float Fo(float a,float n){ float s=2.*PI/n; return mod(a+s*.5,s)-s*.5; }
float drop(vec2 p){ float t=(p.y+.95)/1.75; float hw=1.35*max(t,0.)*sqrt(max(0.,1.-t)); return max(abs(p.x+.1*sin(p.y*5.+uT*3.))-hw,abs(p.y+.07)-.88)*.8; }
float em(vec2 p){ float r=length(p),a=atan(p.y,p.x); vec2 q=vec2(abs(p.x),p.y); float d=9.;
  if(uE==1){ d=max(q.x-min(.11,(p.y+.95)*.3),p.y-.45); d=min(d,min(B(p-vec2(0.,.5),vec2(.32,.05)),min(B(p-vec2(0.,.72),vec2(.045,.18)),C(p-vec2(0.,.92),.075)))); }
  else if(uE==2){ d=S(p,vec2(0.,-.85),vec2(0.,.92),.05); vec2 k=vec2(q.x,p.y+.38); d=min(d,max(C(k,.66),max(abs(k.y)-.14-k.x*.62,.04-k.x))); }
  else if(uE==3){ d=min(S(p,vec2(0.,-.3),vec2(0.,.92),.075),max(max(q.x-.66,abs(p.y+.5)-.2-.13*smoothstep(.28,.62,q.x)),-(abs(q.x-.3)-.028))); d=min(d,B(p+vec2(0.,.5),vec2(.17,.31))); }
  else if(uE==4){ d=min(S(p,vec2(0.,-.6),vec2(0.,.85),.035),Tr(p+vec2(0.,.72),.19,.22)); d=min(d,min(S(q,vec2(0.,.55),vec2(.2,.82),.035),S(q,vec2(0.,.7),vec2(.2,.96),.035))); }
  else if(uE==5){ for(int i=-1;i<2;i++){ vec2 k=vec2(p.x-float(i)*.46-.2*p.y*p.y+.1,p.y); d=min(d,abs(k.x)-.12*(1.-k.y*k.y)); } }
  else if(uE==6){ d=S(q,vec2(0.,-.66),vec2(.74,-.5),.1); float y=clamp((p.y+.5)/1.35,0.,1.); d=min(d,max(abs(q.x-.42+.2*y*y)-.21*sqrt(1.-y),max(-.55-p.y,p.y-.85))*.8); d=min(d,Tr(vec2(p.x,-p.y-.32),.13,.24)); }
  else if(uE==7){ d=max(C(p,.82),-C(p-vec2(.36,-.16),.7)); }
  else if(uE==8){ float n=8.+uNp; d=min(C(p,.44),max(abs(Fo(a+uT*.3,n))*r-(.98-r)*.24,.52-r)); }
  else if(uE==9){ d=max(C(p-vec2(0.,.52),.95),C(p+vec2(0.,.52),.95)); d=min(abs(d)-.045,min(C(p,.24),abs(r-.36)-.02)); }
  else if(uE==10){ d=max((r-(.3+.62*abs(cos((a+uT*.2)*uNp*.5))))*.6,-(abs(r-.24)-.03)); }
  else if(uE==11){ float f=Fo(a,6.); vec2 k=vec2(r*cos(f),abs(r*sin(f))); d=min(S(k,vec2(0.),vec2(.92,0.),.035),min(S(k,vec2(.45,0.),vec2(.66,.2),.03),S(k,vec2(.68,0.),vec2(.84,.15),.03))); }
  else if(uE==12){ d=min(S(p,vec2(.22,-.92),vec2(-.28,.06),.1),min(S(p,vec2(-.28,.06),vec2(.25,-.04),.085),S(p,vec2(.25,-.04),vec2(-.18,.93),.07))); }
  else if(uE==13){ d=max(drop(p),-drop((p-vec2(0.,.32))*2.)*.5); }
  else if(uE==14){ for(int i=-1;i<2;i++) d=min(d,abs(p.y-float(i)*.42-.15*sin(p.x*7.+uT*3.+float(i)))-.075); d=max(d,r-.92); }
  else if(uE==15){ d=min(S(p,vec2(0.,-.92),vec2(0.,.95),.05),max(abs(C(p+vec2(0.,.35),.42))-.05,-.35-p.y)); d=min(d,min(S(q,vec2(.42,-.78),vec2(.42,-.32),.05),Tr(vec2(q.x-.42,p.y+.82),.1,.12))); d=min(d,Tr(p+vec2(0.,.86),.12,.13)); }
  else if(uE==16){ float hw=.68*sqrt(max(0.,1.-pow(max(0.,p.y+.1),2.)/.95)); d=max(q.x-hw,max(-.76-p.y,p.y-.88)); d=min(abs(d+.05)-.05,max(d+.2,min(q.x-.05,abs(p.y+.15)-.05))); }
  else if(uE==17){ for(int i=0;i<5;i++){ float f=float(i); d=min(d,S(q,vec2(.08,.22+f*.04),vec2(.97-.13*f,-.62+.32*f+.06*sin(uT*4.)),.075-.006*f)); } }
  else if(uE==18){ float t=abs(fract(p.x*1.34)-.5)*2.; d=max(q.x-.76,max(p.y-.5,-.62+(1.-t)*.6-p.y)); d=min(d,min(C(vec2(q.x-.74,p.y+.62),.09),C(p+vec2(0.,.62),.1))); }
  else if(uE==19){ float n=9.,f=Fo(a+uT*.6,n); d=abs(length(vec2(max(abs(f*.78)-.09,0.),r-.78))-.11)-.045; }
  else if(uE==20){ d=min(C(p+vec2(0.,.2),.6),B(p-vec2(0.,.45),vec2(.32,.24))); d=max(d,-C(vec2(q.x-.25,p.y+.14),.17)); d=max(d,-Tr(p-vec2(0.,.2),.08,.09)); d=max(d,-(abs(Fo(p.x*9.,6.)*.11)-.022+max(0.,.42-p.y))); }
  else if(uE==21){ d=max(drop(p),-C(vec2(q.x-.2,(p.y-.3)*.7),.1)); }
  else if(uE==22){ d=length((p-vec2(0.,.36))*vec2(1.,1.2))-.42; d=min(d,min(C(vec2(q.x-.24,p.y+.42),.2),C(vec2(q.x-.64,p.y+.05),.18))); }
  else if(uE==23){ d=min(Tr(p,.28,.88),min(Tr(p-vec2(.48,.32),.2,.52),Tr(p-vec2(-.5,.42),.22,.44))); }
  else if(uE==24){ vec2 k=vec2(p.x+p.y,p.y-p.x)*.7071; d=max(C(k-vec2(.62,0.),1.05),C(k+vec2(.62,0.),1.05)); d=max(d,-(S(k,vec2(0.,-.7),vec2(0.,.9),.025))); d=min(d,S(k,vec2(0.,.7),vec2(0.,1.05),.03)); }
  else if(uE==25){ d=min(length((p-vec2(-.36,.6))*vec2(1.,1.3))-.23,length((p-vec2(.42,.44))*vec2(1.,1.3))-.23); d=min(d,min(S(p,vec2(-.16,.55),vec2(-.16,-.6),.045),min(S(p,vec2(.62,.4),vec2(.62,-.76),.045),S(p,vec2(-.16,-.55),vec2(.62,-.72),.11)))); }
  else if(uE==26){ d=min(abs(r-.78)-.09,min(abs(r-.56)-.02,abs(B(p,vec2(.2)))-.045)); }
  else if(uE==27){ d=max(q.x-(.05+.6*abs(p.y)),abs(p.y)-.78); d=min(abs(d+.04)-.045,max(d,.42-p.y)); d=min(d,B(vec2(p.x,abs(p.y)-.86),vec2(.62,.06))); }
  else if(uE==28){ float f=Fo(a,8.); d=min(abs(r*sin(f))-.018,1.); float w=r*cos(f)*(1.+.12*cos(f*8.)); d=min(d,abs(fract(w*3.6)-.5)/3.6-.016); d=max(d,r-.94); }
  else if(uE==29){ float s=fract(r*2.3-a/(2.*PI)-uT*.35); d=max(abs(s-.5)/2.3-.085*(1.1-r*.5),r-.92); d=min(d,C(p,.14)); }
  else if(uE==30){ float n=uNp,f=abs(Fo(a+PI*.5,n))*n/PI; d=(r-mix(.95,.4,f))*.6; }
  else if(uE==31){ d=(sqrt(q.x)+sqrt(abs(p.y))-.96)*.45; d=min(d,abs(r-.55)-.022); }
  else if(uE==32){ d=min(abs(r-.7)-.04,min(abs(r-.34)-.025,C(p,.06))); d=min(d,min(max(abs(p.x)-.025,abs(abs(p.y)-.7)-.25),max(abs(p.y)-.025,abs(q.x-.7)-.25))); }
  else if(uE==33){ vec2 k=vec2(q.x,.35-p.y); d=(k.x+k.y>1.?length(k-vec2(.25,.75))-.3536:sqrt(min(dot(k-vec2(0.,1.),k-vec2(0.,1.)),dot(k-.5*max(k.x+k.y,0.),k-.5*max(k.x+k.y,0.))))*sign(k.x-k.y)); }
  else if(uE==34){ d=min(C(p-vec2(-.05,.22),.58),B(p-vec2(.28,-.36),vec2(.14,.1))); d=min(d,S(p,vec2(.3,-.45),vec2(.55,-.75),.035)); d=min(d,(sqrt(abs(p.x-.62))+sqrt(abs(p.y+.8))-.42)*.4); }
  else if(uE==35){ float s=Fo(a*3.+r*5.5-uT*3.,1.0)+0.; s=fract((a/(2.*PI))*3.+r*1.25-uT*.7); d=max(abs(s-.5)*r*.7-.09*(1.-r*.4),r-.93); }
  else if(uE==36){ d=min(S(p,vec2(0.,-.3),vec2(0.,.96),.045),min(abs(C(p+vec2(0.,.56),.3))-.045,C(p+vec2(0.,.56),.14))); }
  else if(uE==37){ float f=Fo(a+uT*.8,9.); d=max(r-mix(.66,.88,smoothstep(.2,.14,abs(f))),.3-r); }
  else if(uE==38){ d=min(max(Tr(p-vec2(0.,.3),.95,.75),-.2-p.y),B(p+vec2(0.,.48),vec2(.15,.36))); d=min(max(abs(d)-.04,-9.),max(d,.35-p.y+.05*sin(p.x*9.+uT*4.))); }
  else if(uE==39){ d=max(abs(length(p*vec2(1.,.86)+vec2(0.,.05))-.62)-.13,p.y-.62+q.x*.1); }
  else if(uE==40){ d=min(C(p,.44),min(abs(r-.66)-.025,abs(r-.86)-.045*(.5+.5*cos(a*3.+uT*2.)))); }
  else if(uE==42){ d=max(C((p-vec2(.02,.16))*vec2(1.,1.12),.66),-.05-p.y); for(int i=0;i<4;i++){ float f=float(i); d=max(d,-(B(p-vec2(-.5+.34*f,-.3+.07*abs(f-1.3)),vec2(.03,.2))-.165)); } for(int i=0;i<4;i++){ float f=float(i); d=min(d,B(p-vec2(-.5+.34*f,-.3+.07*abs(f-1.3)),vec2(.03,.2))-.125); }
    float th=S(p,vec2(-.52,.3),vec2(.24,.14),.13); d=min(max(d,-(th-.045)),th); d=min(d,B(p-vec2(.02,.9),vec2(.27,.12))-.05); }
  else { d=max(q.x-.62*sqrt(max(0.,1.-pow(max(0.,p.y),2.)/.8)),-.6-p.y); d=max(d,-(length(vec2(q.x-.27,p.y+.12)*vec2(1.,2.1))-.17)); d=max(d,-(max(abs(p.y-.42+q.x*q.x*.9)-.04,q.x-.3))); }
  return d; }
void main(){ vec2 p=vq*1.12; float d=em(p); float n=texture(uN,p*.4+uSeed).r; float rv=smoothstep(n*.55-.02,n*.55+.12,uP1*.72);
  float edge=1.-smoothstep(1.,1.12,max(abs(p.x),abs(p.y))); float f=1.-smoothstep(-.012,.018,d); float ln=exp(-abs(d)*26.); float gl=exp(-max(d,0.)*7.5)*(1.-smoothstep(.75,1.1,length(p)));
  vec4 c; if(uFi>.5){ float li=clamp(.62-p.x*.45-p.y*.25+(texture(uN,p*.7).g-.5)*.5,0.,1.); c=vec4((mix(uC1*.55,uC2*1.05+.18,li)+ln*uC2*.7)*f+uC1*gl*(1.-f)*.45,f); }
  if(uFi>.5&&uE==42) c=vec4(mix(uC1*.2,uC1*.8,smoothstep(-.16,0.,d))*f+uC2*ln*1.05+uC1*gl*(1.-f)*.7,f*.9);
  if(uFi<.5) c=vec4(uC2*ln*1.25+uC1*f*.42+uC1*gl*.42+vec3(1.)*ln*.3,f*.16);
  o=c*rv*edge*uA; }`;

  const VBOLT = HEAD + CAM + `
layout(location=0) in vec4 a; out float v,b; void main(){ v=a.z; b=a.w; gl_Position=proj(a.xy); }`;
  const FBOLT = HEAD + `
in float v,b; out vec4 o; uniform vec3 uC1,uC2; uniform float uA;
void main(){ float x=abs(v); float core=1.-smoothstep(.04,.2,x); float g=exp(-x*x*9.)-.0002; o=vec4((vec3(1.)*core*3.2+uC2*exp(-x*x*30.)*1.6+uC1*g*.85)*b*uA,0.); }`;

  const VPART = HEAD + CAM + `
layout(location=0) in vec2 q; layout(location=1) in vec4 aS; layout(location=2) in vec4 aT;
uniform int uM; uniform vec2 uO,uG2,uAng,uE; uniform float uFk,uTm,uLife,uSpread,uSpd,uGr,uDr,uSz,uStr,uFloor; out vec2 vq; out float va,vr;
vec2 at(float t,float a,float st){
  if(uM==1){ float an=aS.z*6.2832+a*a*2.2; float R=uSpd*mix(.45,1.,aS.w); return uO+vec2(cos(an),sin(an))*R*(1.-pow(a,2.4)); }
  if(uM==3){ float an=aS.z*6.2832+pow(a,1.7)*8.; float R=uSpd*mix(.4,1.,aS.w)*(1.-pow(a,1.5)); return uO+vec2(cos(an),sin(an)*mix(.3,.62,aT.x))*R; }
  vec2 o=uO; if(uM==2) o=mix(uO,uG2,pow(clamp(st/uSpread,0.,1.),1.6));
  float an=uAng.x+(aS.z-.5)*uAng.y; float v=uSpd*mix(.12,1.,aS.w*aS.w);
  vec2 p=o+(aT.xy-.5)*uE+vec2(cos(an),sin(an))*v*(1.-exp(-uDr*t))/uDr+vec2(0.,uGr*t*t*.5);
  p.x+=sin(t*3.+aT.x*30.)*uE.y*.06; p.y=min(p.y,uFloor+aT.z*50.*uFk); return p; }
void main(){ float st=aS.x*uSpread; float L=uLife*mix(.45,1.,aS.y); float a=(uTm-st)/L; vq=q; va=a; vr=aT.w;
  if(a<=0.||a>=1.){ gl_Position=vec4(2.,2.,2.,1.); return; }
  float t=uTm-st; vec2 p=at(t,a,st); vec2 d=p-at(max(0.,t-.016),max(0.,a-.016/L),st); float sp=length(d)/.016; vec2 u=sp>1.?normalize(d):vec2(1.,0.);
  float s=uSz*mix(.35,1.,aT.w*aT.w); vec2 l;
  if(uStr>0.){ l=q*vec2(s+sp*uStr,s); gl_Position=proj(p+u*l.x+vec2(-u.y,u.x)*l.y); }
  else { float an=aT.z*6.28+t*(aT.x-.5)*(uStr<-1.5?14.:1.2); s*=uStr<-1.5?1.:mix(.45,1.5,sqrt(a)); l=q*s; gl_Position=proj(p+vec2(l.x*cos(an)-l.y*sin(an),l.x*sin(an)+l.y*cos(an))); } }`;
  const FPART = HEAD + `
in vec2 vq; in float va,vr; out vec4 o; uniform sampler2D uN; uniform int uPk; uniform vec3 uC1,uC2; uniform float uA;
void main(){ float r=length(vq); float f=clamp(1.-va,0.,1.);
  if(uPk==0){ float b=pow(max(0.,1.-r),1.7); vec3 c=mix(uC1,uC2+vec3(.35),f*f); o=vec4(c*b*(1.2+3.2*f*f)*smoothstep(0.,.25,f),0.); }
  else if(uPk==1){ float n=texture(uN,vq*.22+vr*7.).r*.6+texture(uN,vq*.5+vr*3.).g*.4; float b=(1.-smoothstep(.15,1.,r+(n-.5)*1.1))*(1.-smoothstep(.8,1.,r)); float a=b*smoothstep(0.,.18,va)*f*.55; vec3 c=mix(vec3(.10,.09,.09),vec3(.42,.39,.37),n)*.75+uC1*pow(f,5.)*.9; o=vec4(c*a,a); }
  else if(uPk>=4){ float ph=va*18.+vr*40.; vec2 q=vq; float m=0.; vec3 k=mix(uC1,uC2,.6);
    if(uPk==4){ float sx=abs(cos(ph))+.12; float d=length(vec2(q.x/sx,q.y)); m=1.-smoothstep(.7,.8,d); k=mix(uC2*1.25,uC1*.8,smoothstep(.45,.5,d)*(1.-smoothstep(.6,.65,d)))+.25*sx; }
    else if(uPk==5){ q.x/=.35+.65*abs(cos(ph*.4)); float d=length(vec2(q.x*1.7+.25*q.y*q.y,q.y)); m=1.-smoothstep(.75,.85,d); k=mix(uC2*1.1+.1,uC1,smoothstep(-.6,.9,q.y)); }
    else if(uPk==6){ float w=.3*sqrt(max(0.,1.-q.y*q.y))*(1.+.22*sin(q.y*26.)); m=1.-smoothstep(w-.05,w,abs(q.x+.12*q.y*q.y)); k=mix(uC2*1.05+.12,uC1,abs(q.x)*2.); }
    else if(uPk==7){ float a=mod(atan(q.y,q.x)+.5236,1.0472)-.5236,rr=length(q); vec2 z=vec2(rr*cos(a),abs(rr*sin(a))); m=(1.-smoothstep(.03,.1,min(z.y,abs(z.y-(z.x-.45))+step(z.x,.45)+step(.75,z.x))))*step(rr,.95); k=uC2*1.1+.15; }
    else if(uPk==9){ float d=length(q); m=(smoothstep(.62,.78,d)*(1.-smoothstep(.8,.9,d))*.9+(1.-smoothstep(.8,.9,d))*.16+(1.-smoothstep(.08,.16,length(q+vec2(.3,.35)))))*.9; k=uC2*1.1; }
    else if(uPk==10){ float d=sqrt(abs(q.x))+sqrt(abs(q.y)); m=1.-smoothstep(.72,.95,d); k=uC2*1.3+.3; }
    else { float d=min(length((q-vec2(-.15,.5))*vec2(1.,1.35))-.3,max(abs(q.x-.12)-.05,abs(q.y+.1)-.62)); d=min(d,max(abs(q.y+.6-q.x*.5)-.09,abs(q.x-.32)-.24)); m=1.-smoothstep(0.,.08,d); k=uC2*1.15+.1; }
    float a=m*smoothstep(0.,.2,f)*smoothstep(0.,.05,va); o=vec4(k*a*1.1,a*.9); }
  else if(uPk==3){ float d=abs(vq.x)*2.3+abs(vq.y); float m=1.-smoothstep(.86,1.,d); float l=step(0.,vq.x)*.55+.45; vec3 c=(mix(uC1,uC2,l)*(.45+l)+vec3(.25)*l)*1.15; float a=m*smoothstep(0.,.25,f); o=vec4(c*a,a); }
  else { float an=atan(vq.y,vq.x); float R=.62+.2*sin(an*3.+vr*20.)+.12*sin(an*5.+vr*50.); float m=1.-smoothstep(R-.12,R,r); float l=.5+.5*dot(normalize(vq+.001),vec2(-.5,-.8)); vec3 c=vec3(.13,.11,.1)*(.35+l)+uC1*pow(f,4.)*1.4*(1.-l*.4); float a=m*smoothstep(0.,.15,f); o=vec4(c*a,a); }
  o*=uA; }`;

  const VSCR = HEAD + `layout(location=0) in vec2 q; out vec2 uv; void main(){ uv=q*.5+.5; gl_Position=vec4(q,0.,1.); }`;
  const FDOWN = HEAD + `
in vec2 uv; out vec4 o; uniform sampler2D uT; uniform vec2 uX; uniform float uTh;
void main(){ vec3 c=(texture(uT,uv+uX).rgb+texture(uT,uv+uX*vec2(-1.,1.)).rgb+texture(uT,uv+uX*vec2(1.,-1.)).rgb+texture(uT,uv-uX).rgb)*.25;
  if(uTh>0.){ float m=max(c.r,max(c.g,c.b)); c*=max(0.,m-uTh)/max(m,.001); c=min(c,vec3(6.)); } o=vec4(c,1.); }`;
  const FUP = HEAD + `
in vec2 uv; out vec4 o; uniform sampler2D uT; uniform vec2 uX; uniform float uA;
void main(){ vec3 c=texture(uT,uv).rgb*4.;
  c+=(texture(uT,uv+vec2(uX.x,0.)).rgb+texture(uT,uv-vec2(uX.x,0.)).rgb+texture(uT,uv+vec2(0.,uX.y)).rgb+texture(uT,uv-vec2(0.,uX.y)).rgb)*2.;
  c+=texture(uT,uv+uX).rgb+texture(uT,uv-uX).rgb+texture(uT,uv+uX*vec2(1.,-1.)).rgb+texture(uT,uv+uX*vec2(-1.,1.)).rgb; o=vec4(c/16.*uA,1.); }`;
  // ออกเป็นภาพโปร่งใส เพื่อนำไปวางทับ canvas ของเกม
  const FCOMP = HEAD + `
in vec2 uv; out vec4 o; uniform sampler2D uT,uB; uniform float uBl;
void main(){ vec4 s=texture(uT,uv); vec3 c=s.rgb+texture(uB,uv).rgb*uBl; float m=max(c.r,max(c.g,c.b)); if(m>1.) c=mix(c/m,min(c,vec3(1.)),.62); m=min(m,1.); float a=clamp(max(s.a,m),0.,1.); o=vec4(min(c,vec3(a)),a); }`;

  function noiseData(N) {
    const R = rng(7), out = new Uint8Array(N * N * 4);
    for (let ch = 0; ch < 2; ch++) {
      const f = new Float32Array(N * N); let amp = 1;
      for (let o = 0, P = 4 << ch; o < 5; o++, P *= 2, amp *= .52) {
        const g = Float32Array.from({ length: P * P }, R);
        for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) {
          const u = x / N * P, v = y / N * P, i = u | 0, j = v | 0; let a = u - i, b = v - j; a = a * a * (3 - 2 * a); b = b * b * (3 - 2 * b);
          const i1 = (i + 1) % P, j1 = (j + 1) % P;
          f[y * N + x] += amp * mix(mix(g[j * P + i], g[j * P + i1], a), mix(g[j1 * P + i], g[j1 * P + i1], a), b);
        }
      }
      let lo = 9, hi = -9; for (const v of f) { lo = Math.min(lo, v); hi = Math.max(hi, v); }
      for (let i = 0; i < f.length; i++) out[i * 4 + ch] = (f[i] - lo) / (hi - lo) * 255;
    }
    return out;
  }

  const clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x));
  const sm = (a, b, x) => { x = clamp((x - a) / (b - a)); return x * x * (3 - 2 * x); };
  const env = (t, a, b, c, d) => sm(a, b, t) * (1 - sm(c, d, t));
  const mix = (a, b, k) => a + (b - a) * k;
  const out3 = k => 1 - Math.pow(1 - clamp(k), 3);
  const rng = s => () => { s = (s + 0x6D2B79F5) | 0; let t = Math.imul(s ^ (s >>> 15), 1 | s); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };

  // ---------- สูตรเอกลักษณ์ของแต่ละสกิล ----------
  // ระดับ 1-8 มาจาก skillVfx() ของเกม (อาชีพ/ความหายากก่อน แล้วจึงเลเวลปลดล็อก) ส่วน detail มาจาก MP
  const COL = {
    fire: [[1, .23, .035], [1, .6, .14]], volt: [[.16, .5, 1], [.6, .9, 1]], ice: [[.2, .62, 1], [.76, .95, 1]],
    water: [[.04, .36, .95], [.35, .84, 1]], leaf: [[.14, .68, .12], [.7, 1, .34]], poison: [[.38, .72, .04], [.8, .96, .25]],
    dark: [[.46, .13, 1], [.88, .5, 1]], star: [[1, .32, .68], [1, .78, .92]], dragon: [[.38, .22, 1], [.42, .88, 1]],
    earth: [[.8, .4, .1], [1, .76, .38]], steel: [[1, .56, .2], [1, .88, .66]], wind: [[.24, .78, .72], [.8, 1, .95]],
    heal: [[.12, .78, .32], [.72, 1, .58]], gold: [[1, .5, .06], [1, .85, .4]], shield: [[.2, .5, 1], [.72, .88, 1]],
    blood: [[1, .035, .09], [1, .42, .36]], jade: [[.03, .82, .42], [.6, 1, .76]], moon: [[.34, .48, 1], [.88, .93, 1]], holy: [[1, .66, .2], [1, .95, .7]]
  };
  const BY_EL = { fire: 'fire', electric: 'volt', ice: 'ice', water: 'water', grass: 'leaf', bug: 'leaf', poison: 'poison', dark: 'dark', ghost: 'dark', fairy: 'star', psychic: 'star', dragon: 'dragon', ground: 'earth', rock: 'earth', steel: 'steel', fighting: 'steel', flying: 'wind' };
  const BY_ARCH = [[/fire|explosion|cannon|bomb|bombard|meteor|barrage|foxFire/i, 'fire'], [/lightning|thunder/i, 'volt'], [/blizzard|^ice/i, 'ice'], [/water|tidal/i, 'water'], [/leaf|roots/i, 'leaf'], [/poison|web|flask/i, 'poison'], [/dark|curse|ghost|drain|bind|summon/i, 'dark'], [/holy/i, 'holy'], [/arcane|psychic|illusion|omni/i, 'star'], [/dragon/i, 'dragon'], [/quake|rock|petrify/i, 'earth'], [/wind|sonic|dive/i, 'wind']];
  // ชื่อสกิล -> ชุดสี เรียงจากคำที่เจาะจงกว่า
  const BY_NAME = [[/มรกต|หยก/, 'jade'], [/โลหิต|เลือด|ทับทิม|แวมไพร์|จุมพิต/, 'blood'], [/ทอง|เหรียญ|สมบัติ|อาณาจักร/, 'gold'], [/จันทร/, 'moon'], [/เพลิง|ไฟ|อัคคี|เผา|เตา|ถ่าน|เถ้า|ลาวา|เมเทออร์|ระเบิด/, 'fire'], [/อัสนี|อสนี|สายฟ้า|ไฟฟ้า|ประจุ|ฟ้าผ่า/, 'volt'], [/หิมะ|น้ำแข็ง|เหมันต์|เยือก|ผลึก/, 'ice'], [/น้ำ|สมุทร|ตรีศูล|คลื่น|วารี|ธาร|บาดาล|มุก|บึง/, 'water'], [/ใบ|พฤกษา|พงไพร|เมล็ด|หนาม|สวน|บุปผา|ราก|เถาวัลย์|ต้นไม้|ป่า/, 'leaf'], [/พิษ|อสรพิษ|กรด|กอร์กอน/, 'poison'], [/สุริย|ตะวัน|อรุณ|ศักดิ์สิทธิ์|สวรรค์|พิพากษา|เทพ/, 'holy'], [/เงา|วิญญาณ|ผี|รัตติ|ราตรี|มรณะ|ปรโลก|ฝันร้าย|อเวจี|ดำ|คราส|สุสาน|คำสาป/, 'dark'], [/ปฐพี|ศิลา|แผ่นดิน|พสุธา|พิภพ|หิน|ภูเขา|ข้ามเขา|ทราย/, 'earth'], [/ภูต|ภูติ|แสง|ฝัน|ดาว|ดารา|จิต|ลวง/, 'star'], [/ลม|วายุ|พายุ|โฉบ|ปีก|เวหา|เมฆ|นภา|ฟ้า/, 'wind'], [/มังกร|นาค/, 'dragon'], [/ดาบ|ขวาน|ค้อน|เหล็ก|คม|มีด|กระบอง/, 'steel']];
  // ชื่อสกิล -> ตราสัญลักษณ์ (เลขตรงกับ uE ใน FEMB)
  const E = { sword: 1, axe: 2, hammer: 3, arrow: 4, claw: 5, fang: 6, moon: 7, sun: 8, eye: 9, flower: 10, snow: 11, bolt: 12, flame: 13, wave: 14, trident: 15, shield: 16, wings: 17, crown: 18, chain: 19, skull: 20, soul: 21, paw: 22, rock: 23, leaf: 24, note: 25, coin: 26, glass: 27, web: 28, serpent: 29, star: 30, holy: 31, aim: 32, heart: 33, bomb: 34, swirl: 35, staff: 36, gear: 37, flask: 38, shoe: 39, pearl: 40, mask: 41, fist: 42 };
  const SIGN = [[/ตรีศูล/, 'trident'], [/กระบอง|คทา|ไม้เท้า/, 'staff'], [/ขวาน/, 'axe'], [/หมัด|ฝ่ามือ/, 'fist'], [/ค้อน|ทุบ/, 'hammer'], [/ศร|ธนู|หอก|เหล็กใน|เข็ม|หนาม/, 'arrow'], [/กรงเล็บ|ตะปบ|ข่วน|เล็บ/, 'claw'], [/เขี้ยว|กัด|งับ|กลืน|กิน/, 'fang'], [/ระฆัง|เพลง|กล่อม|เสียง|คำราม|กรีดร้อง|กระซิบ|หอน/, 'note'], [/มุก/, 'pearl'], [/จันทร/, 'moon'], [/สุริย|ตะวัน|อรุณ|คราส|แสงตะวัน/, 'sun'], [/เนตร|ดวงตา|ตาวัว|ตาเทพ|ตาคู่|จ้อง/, 'eye'], [/ดาบ|คม|มีด|อิไอ|ฟัน/, 'sword'], [/บุปผา|ดอก|กลีบ|สวน/, 'flower'], [/หิมะ|น้ำแข็ง|เหมันต์|เยือก/, 'snow'], [/อัสนี|อสนี|สายฟ้า|ไฟฟ้า|ฟ้าผ่า|ประจุ/, 'bolt'], [/ระเบิด|ปืนใหญ่|คลัง/, 'bomb'], [/เพลิง|ไฟ|อัคคี|ลาวา|เถ้า|ถ่าน|เผา|เตา/, 'flame'], [/กีบ|อาชา|ม้า|ควบ/, 'shoe'], [/คลื่น|สมุทร|น้ำ|วารี|ธาร|บึง|ทะเลสาบ/, 'wave'], [/ปราการ|เกราะ|กำแพง|ป้อม|ม่าน|โล่|พิทักษ์|คุ้มกัน|ต้าน/, 'shield'], [/ปีก|ครุฑ|เหยี่ยว|โฉบ|ขน|เวหา|หงส์|แพน/, 'wings'], [/มงกุฎ|บัลลังก์|ราชัน|ราชโองการ|จักรพรรดิ|ราช|คำสั่ง|บัญชา/, 'crown'], [/โซ่|ตรึง|พันธนาการ|ผนึก|รัด|ผูก|จับ/, 'chain'], [/มรณะ|สังหาร|สุสาน|อเวจี|ฆาต|ปลิดชีพ|สิ้น|ผีดิบ/, 'skull'], [/โลหิต|เลือด|หัวใจ|จุมพิต|ชีพ|ชีวิต|รักษา|เยียวยา/, 'heart'], [/วิญญาณ|ผี|ภูต|ปรโลก/, 'soul'], [/พยัคฆ์|เสือ|หมาป่า|หมี|อสูร|ฝูง|สัตว์|แมว|จิ้งจอก|สิงห์|สีห์/, 'paw'], [/ยา|ขวด|พิษ|กรด/, 'flask'], [/มังกร|งู|นาค|อสรพิษ|ขนด|วงแหวน/, 'serpent'], [/ดาว|ดารา|จักรวาล|วงโคจร|อุกกาบาต|เมเทออร์/, 'star'], [/กระสุน|ยิง|เล็ง|แม่น|ปืน/, 'aim'], [/เหรียญ|ทอง|สมบัติ|ค่าหัว|ปล้น|พ่อค้า|จ้าง|อาณาจักร|ทุ่ม/, 'coin'], [/นิรันดร์|กาล|เวลา|ช้า/, 'glass'], [/ใย|แมงมุม/, 'web'], [/ศิลา|หิน|ปฐพี|แผ่นดิน|พสุธา|พิภพ|เขา|ทราย|ผลึก/, 'rock'], [/ใบ|พฤกษา|พงไพร|ราก|เถาวัลย์|ต้นไม้|ป่า|เมล็ด/, 'leaf'], [/ลวง|หน้า|มายา|แปลง|กลลวง|เงา/, 'mask'], [/พายุ|ลม|วายุ|หมุน|เมฆ|หมอก/, 'swirl'], [/ไอน้ำ|กล|จักร/, 'gear'], [/ศักดิ์สิทธิ์|พร|แสง|พิพากษา|สวรรค์|เทพ|ปาฏิหาริย์/, 'holy']];
  const SIGN_FAM = { fire: ['flame', 'sun'], volt: ['bolt', 'star'], ice: ['snow', 'rock'], water: ['wave', 'pearl'], leaf: ['leaf', 'flower'], poison: ['flask', 'skull'], dark: ['eye', 'soul'], star: ['star', 'moon'], dragon: ['serpent', 'claw'], earth: ['rock', 'hammer'], steel: ['sword', 'gear'], wind: ['swirl', 'wings'], heal: ['heart', 'flower'], gold: ['crown', 'star'], shield: ['shield', 'holy'], blood: ['heart', 'fang'], jade: ['flame', 'serpent'], moon: ['moon', 'star'], holy: ['holy', 'sun'] };
  // ลักษณะท่าในข้อมูลเกม -> ท่าเคลื่อนไหวของเอฟเฟกต์
  const MOVE = [[/bladeRain|arrowRain|leafStorm|shuriken|barrage|bombard|scatter/i, 'rain'], [/meteor|fallingRock/i, 'meteor'], [/thunderstorm|lightning/i, 'storm'], [/tornado|windstorm|^wind|firestorm|blizzard/i, 'whirl'], [/breath/i, 'breath'], [/beam/i, 'beam'], [/tidal|^water$/i, 'wave'], [/bind|web|roots/i, 'bind'], [/bite/i, 'bite'], [/claw/i, 'claw'], [/slash|cleave|crescent/i, 'blade'], [/pierce|arrow|bullet|precision|charge|dive/i, 'pierce'], [/slam|hammer|quake|petrify/i, 'slam'], [/nova|omni|arcane|psychic/i, 'nova'], [/ghost|foxFire|curse|drain|summon|illusion/i, 'soul'], [/holy/i, 'holy'], [/sonic/i, 'sonic'], [/explosion|fireball|bomb|flask|cannon|poison|ice/i, 'burst']];
  const MOVE_NAME = [[/ฝน|พัน|ร้อย|ระดม|โปรย/, 'rain'], [/อุกกาบาต|ดาวตก/, 'meteor'], [/กรงเล็บ|ตะปบ/, 'claw'], [/เขี้ยว|กัด|กลืน|กิน/, 'bite'], [/ลมหายใจ|พ่น/, 'breath'], [/ลำแสง/, 'beam'], [/ดาบ|ขวาน|ฟัน|คม/, 'blade'], [/โซ่|ตรึง|ผนึก|ผูก|รัด|ล้อม|โลง|หนาม|อสรพิษ|ขนด/, 'bind'], [/อัสนี|สายฟ้า|ประจุ/, 'storm'], [/หอก|ศร|อาชา|กีบ|พุ่ง|จู่โจม|เหล็กใน|โฉบ|ตรีศูล/, 'pierce'], [/กระบอง|หมัด|ทลาย|ถล่ม|กระแทก|แผ่นดินไหว|คทา|ค้อน/, 'slam'], [/ระฆัง|เพลง|กระซิบ|คำราม|คำภาวนา/, 'sonic'], [/คลื่น|น้ำ|สมุทร|มุก/, 'wave'], [/ลม|พายุ|ปีก|หมุน|หมอก|เมฆ/, 'whirl'], [/วิญญาณ|เงา|ฝัน|จุมพิต|โลหิต/, 'soul'], [/แสง|เทพ|พิพากษา/, 'holy'], [/เพลิง|ระเบิด|เผา/, 'burst'], [/ราชโองการ|สุริย|บัลลังก์/, 'nova']];
  const MOVE_FAM = { fire: 'burst', volt: 'storm', ice: 'burst', water: 'wave', leaf: 'rain', poison: 'burst', dark: 'nova', star: 'nova', dragon: 'nova', earth: 'slam', steel: 'blade', wind: 'whirl', holy: 'holy', blood: 'soul', jade: 'burst', moon: 'holy', gold: 'burst' };
  // ชิ้นที่ปลิวในอากาศ (uPk)
  const BIT_FAM = { fire: 3, volt: 10, ice: 7, water: 9, leaf: 3, poison: 9, dark: 3, star: 10, dragon: 3, earth: 3, steel: 3, wind: 6, heal: 5, gold: 10, shield: 10, blood: 5, jade: 3, moon: 10, holy: 6 };
  const BIT_SIGN = { coin: 4, flower: 5, wings: 6, snow: 7, pearl: 9, note: 11, star: 10, leaf: 3, heart: 5 };
  const ST_FAM = { burn: 'fire', brn: 'fire', freeze: 'ice', frz: 'ice', slow: 'ice', para: 'volt', par: 'volt', stun: 'volt', shock: 'volt', poison: 'poison', psn: 'poison', tox: 'poison', bleed: 'blood', curse: 'dark', blind: 'dark', fear: 'dark', confuse: 'star', sleep: 'star', charm: 'star', silence: 'dark', root: 'leaf', bind: 'leaf', petrify: 'earth' };
  const PAIR = { fire: ['gold', 'blood', 'earth'], volt: ['star', 'moon', 'wind'], ice: ['moon', 'water', 'wind'], water: ['ice', 'moon', 'jade'], leaf: ['gold', 'jade', 'earth'], poison: ['dark', 'jade', 'blood'], dark: ['blood', 'star', 'moon'], star: ['moon', 'gold', 'holy'], dragon: ['volt', 'fire', 'star'], earth: ['fire', 'gold', 'leaf'], steel: ['volt', 'fire', 'holy'], wind: ['volt', 'ice', 'star'], heal: ['gold', 'star', 'moon'], gold: ['holy', 'fire', 'star'], shield: ['gold', 'moon', 'volt'], blood: ['dark', 'fire', 'gold'], jade: ['dark', 'gold', 'leaf'], moon: ['star', 'ice', 'dark'], holy: ['star', 'gold', 'volt'] };
  const find = (table, s) => s && table.find(([r]) => r.test(s))?.[1];
  const all = (table, s) => s ? [...new Set(table.filter(([r]) => r.test(s)).map(v => v[1]))] : [];
  const hash = s => { let h = 2166136261; for (const c of s) h = Math.imul(h ^ c.charCodeAt(0), 16777619); return (h ^ (h >>> 15)) >>> 0; };
  const hue = (c, a) => { const m = (c[0] + c[1] + c[2]) / 3, k = Math.cos(a), s = Math.sin(a) * .57735; return [0, 1, 2].map(i => Math.max(.02, m + (c[i] - m) * k + (c[(i + 2) % 3] - c[(i + 1) % 3]) * s)); };

  // จดจากเอฟเฟกต์เดิมรายสกิล: [สีที่ตั้งไว้, วัตถุที่เก็บไว้, ลักษณะ B ลำแสง L ลมหายใจ W แส้ R คำราม P เสาแสง F ทะเลเพลิง M หมอก C ยุบตัว D ดูดพลัง O ลูกพลัง T ฟ้าผ่า G พื้นแตก]
  const NOTE = {"gn_rapid":["f1c997","bullet",""],
    "wl_split":["e9ac72","",""],
    "ms_druid50":["e9ac72","",""],
    "ground_aoe":["e2bd85","","G"],
    "su_mend":["f5bdda","",""],
    "su_weaken":["c4a2ee","","W"],
    "dr_leaf":["b8ec8d","",""],
    "fire_m1":["ffab6b","",""],
    "flying_m1":["b2ece6","",""],
    "gl_shield":["f8ce8c","",""],
    "ground_p1":["e7bf83","mound","G"],
    "ar_fire":["ffc579","arrow",""],
    "mg_ice":["8ddefb","",""],
    "at_grenade":["","bomb",""],
    "ar_rain":["","arrow",""],
    "sh_army":["ffd285","",""],
    "rock_aoe":["d2b38c","stone",""],
    "gl_taunt":["","duel",""],
    "protect":["","shield",""],
    "focus_p":["f0c588","",""],
    "heal_self":["adeda0","",""],
    "teamheal":["f1bcda","",""],
    "normal_p1":["dacead","",""],
    "normal_p2":["e9c49e","",""],
    "normal_aoe":["ddc398","",""],
    "normal_st":["bdaf9f","","R"],
    "fire_p1":["ff9b61","",""],
    "fire_p2":["ffa06b","",""],
    "fire_m2":["ff9b53","","L"],
    "fire_aoe":["f6a469","","F"],
    "fire_st":["ffa47a","",""],
    "water_p1":["86d9f6","",""],
    "water_p2":["83dfed","",""],
    "water_m1":["82d8ff","",""],
    "water_m2":["87e5fb","","B"],
    "water_aoe":["91e3f4","",""],
    "water_st":["a9e8f2","",""],
    "grass_p1":["b7ec87","","D"],
    "grass_p2":["c2e78a","","D"],
    "grass_m1":["a7db7c","",""],
    "grass_m2":["daf58c","",""],
    "grass_aoe":["acd57d","",""],
    "grass_st":["c4de99","",""],
    "electric_p1":["c6bdff","",""],
    "electric_p2":["a4ceff","",""],
    "electric_m1":["a7c9ff","","T"],
    "electric_m2":["91b9ff","","T"],
    "electric_aoe":["a6c2ff","","T"],
    "electric_st":["c0b8ff","",""],
    "ice_p1":["a6e8ff","",""],
    "ice_p2":["aee4ff","",""],
    "ice_m1":["a1e1ff","",""],
    "ice_m2":["afe8ff","","B"],
    "ice_aoe":["aedfff","",""],
    "ice_st":["b4e4ff","",""],
    "fighting_p1":["eab883","",""],
    "fighting_p2":["ebbe89","",""],
    "fighting_m1":["ace6ec","",""],
    "fighting_m2":["ffdda3","",""],
    "fighting_st":["9fe3dc","",""],
    "poison_p1":["a8ce71","",""],
    "poison_p2":["a6cf72","",""],
    "poison_m1":["9ac877","",""],
    "poison_m2":["b0c57d","",""],
    "poison_aoe":["bcda78","","M"],
    "poison_st":["9ed16f","",""],
    "ground_p2":["e4b27d","",""],
    "ground_m1":["d69765","",""],
    "ground_m2":["e1b27e","","G"],
    "ground_st":["dcc39b","",""],
    "flying_p1":["c9e4e8","",""],
    "flying_m2":["abdce1","",""],
    "flying_aoe":["bdedf3","",""],
    "flying_st":["a4e4cd","",""],
    "psychic_p1":["dea5e7","",""],
    "psychic_p2":["dea8ff","",""],
    "psychic_m1":["df9df3","",""],
    "psychic_m2":["cda5ff","",""],
    "psychic_aoe":["e4b2f7","",""],
    "psychic_st":["d3a2ef","",""],
    "bug_p1":["dfce8c","",""],
    "bug_p2":["d8e3a5","",""],
    "bug_m1":["def59a","",""],
    "bug_m2":["d8efa0","","B"],
    "bug_aoe":["dede9d","",""],
    "bug_st":["e8dfcc","",""],
    "rock_p1":["d7b182","",""],
    "rock_p2":["dcb689","",""],
    "rock_m1":["e6c796","",""],
    "rock_m2":["e1b783","stone","G"],
    "rock_st":["dcc39d","stone",""],
    "ghost_p1":["9eeedb","",""],
    "ghost_p2":["cf9bfa","",""],
    "ghost_m1":["baabfa","",""],
    "ghost_m2":["a9daff","",""],
    "ghost_aoe":["c0a0ef","",""],
    "ghost_st":["98e3d5","",""],
    "dragon_p1":["ddacfc","",""],
    "dragon_p2":["e2a6ea","",""],
    "dragon_m1":["ffbd78","",""],
    "dragon_m2":["d8aeff","stone",""],
    "dragon_aoe":["d2aee8","","B"],
    "dragon_st":["ffd490","",""],
    "dark_p1":["c69be5","",""],
    "dark_p2":["c18ada","",""],
    "dark_m2":["bb85ef","","C"],
    "dark_aoe":["ba8fee","","C"],
    "dark_st":["c4a2ee","",""],
    "steel_p1":["cde5f7","",""],
    "steel_p2":["d1e5f4","",""],
    "steel_m1":["d4e5fa","",""],
    "steel_m2":["cfecff","","B"],
    "steel_st":["c6deef","",""],
    "fairy_p1":["ffc4dd","",""],
    "fairy_p2":["ffd8b7","",""],
    "fairy_m1":["e9efaf","",""],
    "fairy_m2":["d9cdff","",""],
    "fairy_aoe":["fbd6ee","",""],
    "fairy_st":["f6b9df","",""],
    "sw_endure":["ffbf75","",""],
    "sw_twin":["f1c997","",""],
    "sw_break":["efc9a4","",""],
    "sa_iai":["f1c997","",""],
    "sa_zanshin":["ffe0a2","",""],
    "ke_thousand":["ccdff5","",""],
    "sb_thunder":["a4caff","",""],
    "sb_frost":["92e2ff","",""],
    "sbs_unite":["e0c6ff","",""],
    "sbw_doom":["ffad68","",""],
    "gl_wall":["b6cfe2","",""],
    "gl_counter":["e6ca9c","",""],
    "gl_roar":["f5c794","","R"],
    "pa_holy":["aee7a0","shield",""],
    "pa_hammer":["ffe2a3","",""],
    "te_judge":["ffe5a6","","P"],
    "et_bastion":["a8e6ff","shield",""],
    "be_frenzy":["ffe0a2","",""],
    "be_storm":["f4ba8e","",""],
    "bw_drain":["c68af5","",""],
    "ar_double":["f1c997","arrow",""],
    "ar_hawk":["dfdda6","",""],
    "ar_ice":["ace4ff","arrow",""],
    "ar_pierce":["","arrow",""],
    "ra_falcon":["a9e6dc","arrow",""],
    "ra_trap":["b0ed77","",""],
    "sn_heart":["ed9d87","arrow",""],
    "wd_storm":["b0ed77","",""],
    "bd_rally":["ffe0a2","",""],
    "bd_lullaby":["d6affa","",""],
    "ma_heal":["ffd0f0","",""],
    "di_requiem":["c1a4ff","",""],
    "mg_bolt":["9d9bff","","T"],
    "mg_rock":["d4af84","stone","G"],
    "sg_barrier":["b8dbf3","",""],
    "sg_holy":["ffe5a6","","B"],
    "el_omni":["c2b5ff","",""],
    "wk_curse":["c093eb","",""],
    "wk_plague":["b7df7d","",""],
    "ne_spirit":["c3a1ff","",""],
    "ne_soul":["c4a7ff","","D"],
    "en_mind":["c9a1ff","","O"],
    "me_mammon":["ffd387","coin",""],
    "me_cart":["cfab83","",""],
    "me_potion":["b6e8a8","flask",""],
    "me_shout":["f0d493","","R"],
    "me_coinbomb":["","coin",""],
    "me_insure":["e9bb75","shield",""],
    "bs_hammer":["e9ac72","",""],
    "bs_sharpen":["ffe0a2","",""],
    "ms_godhammer":["ffc589","",""],
    "al_acid":["b3e68a","flask",""],
    "al_brew":["aee7a0","",""],
    "bc_elixir":["aee7a0","",""],
    "ga_transmute":["ffdb7e","",""],
    "gn_fire":["ff9b53","bullet",""],
    "gn_aim":["f9cf8e","",""],
    "gn_spread":["f0d0a3","bullet",""],
    "gn_shock":["","bullet",""],
    "gn_execute":["fff0c3","bullet",""],
    "mk_bullseye":["f1c997","bullet",""],
    "mk_ap":["ccdff5","bullet",""],
    "gs_infinite":["ccdff5","bullet",""],
    "bh_bounty":["c68af5","bullet",""],
    "at_flash":["fff0bb","bomb",""],
    "cn_barrage":["ccdff5","bomb",""],
    "dm_blast":["ffaa5f","",""],
    "dr_wolf":["bdc4f4","",""],
    "dr_bear":["d9bd94","",""],
    "dr_thorn":["add484","",""],
    "dr_hawk":["c0eae0","",""],
    "dr_treant":["b2dc81","",""],
    "fe_saber":["ffe0a2","",""],
    "fe_instinct":["aee7a0","",""],
    "wg_dragon":["b6efa0","",""],
    "pk_howl":["e7b886","",""],
    "gv_rain":["aee7a0","",""],
    "gv_storm":["a8e29e","",""],
    "ad_moon":["c4bcf5","",""],
    "sc_tempest":["a3bbff","","T"],
    "f_wolfbite":["d7a290","",""],
    "f_howl":["edca89","","R"],
    "f_maul":["e6b687","",""],
    "f_bearroar":["dcb098","","R"],
    "f_hibernate":["b3e79c","",""],
    "f_hawkeye":["edce8c","",""],
    "f_roots":["b6d18e","",""],
    "f_bloom":["a8ddb1","",""],
    "f_saberpounce":["f4cb88","",""],
    "f_saberleap":["e0b483","",""],
    "f_dragonbreath":["a8d794","","L"],
    "f_dragonroar":["f7ce82","","R"],
    "f_moonbeam":["c7d6ff","","B"],
    "f_moonbless":["f7beda","",""],
    "th_double":["f1c997","",""],
    "th_venom":["b2e27f","",""],
    "th_steal":["e3bd86","coin",""],
    "th_back":["bb8abf","",""],
    "th_smoke":["bfc9d1","","M"],
    "ro_mug":["c68af5","",""],
    "ro_dirty":["f4ba8e","",""],
    "mt_plunder":["c68af5","",""],
    "tr_trick":["dbadfe","","O"],
    "as_sonic":["c68af5","",""],
    "as_venomblade":["ffe0a2","",""],
    "nj_shuriken":["","shuriken",""],
    "nj_clone":["bc9bea","",""],
    "rn_wander":["d6e7f5","",""],
    "rn_masterless":["ffe0a2","",""],
    "su_empower":["ffcf7a","",""],
    "su_ward":["a8d9ff","shield",""],
    "su_link":["b9e3f9","",""],
    "su_command":["ffcb82","",""],
    "su_revive":["f2b5db","",""],
    "tm_double":["ffe0a2","",""],
    "tm_instinct":["ffe0a2","",""],
    "bk_order":["ffe0a2","",""],
    "sm_bind":["b294ff","","O"],
    "sl_share":["aee7a0","",""],
    "sl_spirit":["ffe0a2","",""],
    "ss_rebirth":["f4c5ff","",""],
    "sp_storm":["e1b8fb","",""],
    "s_kappa":["f4ba8e","",""],
    "s_wisp":["c1a4ff","",""],
    "s_mandrake":["b0ed77","",""],
    "s_tanuki":["f5a7e7","",""],
    "s_raiju":["a3bbff","","BT"],
    "s_pixie":["aee7a0","",""],
    "s_kodama":["aee7a0","",""],
    "s_griffin":["a9e6dc","",""],
    "s_kitsune":["ffaa5f","",""],
    "s_tengu":["a9e6dc","",""],
    "s_nil":["ffa07b","",""],
    "s_kelpie":["77dbff","",""],
    "s_nue":["a3bbff","","T"],
    "s_joro":["e5e5a1","",""],
    "s_basilisk":["d5b0e8","",""],
    "s_cerberus":["c68af5","",""],
    "s_yeti":["92e2ff","",""],
    "s_golem":["ccdff5","",""],
    "s_scarab":["e5e5a1","",""],
    "s_dragon":["ffaa5f","","L"],
    "s_naga":["77dbff","",""],
    "s_tbird":["a3bbff","","T"],
    "s_gargoyle":["f1c997","",""],
    "s_jiangshi":["c1a4ff","",""],
    "s_qilin":["f5c9e2","",""],
    "s_unicorn":["ffe7b1","","D"],
    "s_pegasus":["bfceff","","T"],
    "s_erawan":["fff1bc","",""],
    "s_baihu":["d5eeff","",""],
    "s_lamassu":["f5d39d","shield",""],
    "s_fenrir":["a58de0","","C"],
    "s_kraken":["77dbff","",""],
    "s_phoenix":["ffc0bb","",""],
    "s_garuda":["e5f8f5","",""],
    "ws_sword1":["ff9959","",""],
    "ws_sword2":["8de1f8","",""],
    "ws_sword3":["adcbff","","T"],
    "ws_sword4":["efac93","",""],
    "ws_sword5":["a9e5de","",""],
    "ws_axe2":["d8dff5","",""],
    "ws_axe3":["e5b27d","","G"],
    "ws_axe4":["c29ae5","","C"],
    "ws_axe5":["ffd391","","G"],
    "ws_bow1":["a9ebda","arrow",""],
    "ws_bow2":["a9e6ff","arrow",""],
    "ws_bow3":["b2e781","arrow",""],
    "ws_bow4":["","arrow",""],
    "ws_bow5":["","arrow",""],
    "ws_staff1":["ffab6a","",""],
    "ws_staff2":["a5e8ff","",""],
    "ws_staff3":["adc9ff","","T"],
    "ws_staff4":["efa6ed","",""],
    "ws_staff5":["c496ff","","C"],
    "ws_mace2":["e7be93","","G"],
    "ws_mace3":["ffd17d","coin",""],
    "ws_mace4":["bbcfff","",""],
    "ws_mace5":["ffd882","coin","G"],
    "ws_gun1":["d4e2ef","bullet",""],
    "ws_gun2":["ffac67","bullet",""],
    "ws_gun3":["ffc890","bullet",""],
    "ws_gun4":["a6d5ff","bullet",""],
    "ws_gun5":["efb0df","bullet",""],
    "ws_dagger2":["c598eb","",""],
    "ws_dagger3":["c4eee9","",""],
    "ws_dagger4":["e2c8ff","","C"],
    "ws_dagger5":["85e7f0","",""],
    "ws_whip1":["b4e684","","W"],
    "ws_whip2":["ffb36f","","W"],
    "ws_whip3":["ffe3cf","","W"],
    "ws_whip4":["ccb3ff","","WC"],
    "ws_whip5":["f4aeed","","W"],
    "heavy_stance":["dfbc95","",""],
    "sw_quick":["a8e0de","",""],
    "gl_crush":["e9c59c","",""],
    "gl_stance":["d2b795","",""],
    "ar_pin":["bf9ce5","arrow",""],
    "ar_charge":["","arrow",""],
    "mg_slow":["c193e7","",""],
    "mg_chant":["f6d999","",""],
    "me_bribe":["f7d68d","coin",""],
    "me_bigdeal":["","coin",""],
    "gn_leg":["eec59e","bullet",""],
    "gn_snipe":["","bullet",""],
    "dr_wind":["b2e4a5","",""],
    "dr_chant":["bede92","",""],
    "th_cripple":["ceabed","",""],
    "th_ambush":["ad8fce","",""],
    "su_focus":["b5a6fa","",""],
    "s_neko":["c1a4ff","",""],
    "s_amabie":["b2e6ae","shield",""],
    "s_kinnaree":["f4d897","",""],
    "s_wendigo":["92e2ff","",""],
    "s_bunyip":["77dbff","",""],
    "s_roc":["acede7","",""],
    "s_rajasi":["ffd19a","",""],
    "lgs1_sword":["c9e6ff","",""],
    "lgs1_axe":["e8d6ff","",""],
    "lgs1_bow":["cbebff","arrow",""],
    "lgs1_staff":["dfdcff","",""],
    "lgs1_mace":["fae5c0","",""],
    "lgs1_gun":["e8e7ff","bullet",""],
    "lgs1_dagger":["d1d9ff","",""],
    "lgs1_whip":["e0dcff","","W"],
    "lgs2_sword":["ffc184","",""],
    "lgs2_axe":["ffab62","",""],
    "lgs2_bow":["ffb477","arrow",""],
    "lgs2_staff":["ffad68","",""],
    "lgs2_mace":["ffc47c","","G"],
    "lgs2_gun":["ffc793","bullet",""],
    "lgs2_dagger":["ffb46d","",""],
    "lgs2_whip":["ffb467","","W"],
    "lgs3_sword":["edc597","","G"],
    "lgs3_axe":["e1b07e","","G"],
    "lgs3_bow":["e5bb86","arrow","G"],
    "lgs3_staff":["e7b781","","G"],
    "lgs3_mace":["edb37d","","G"],
    "lgs3_gun":["edbc87","bullet","G"],
    "lgs3_dagger":["e8c6a0","","G"],
    "lgs3_whip":["eec696","","WG"],
    "lgs4_sword":["e0b0ef","",""],
    "lgs4_axe":["e7a6cf","",""],
    "lgs4_bow":["d9b0f4","arrow",""],
    "lgs4_staff":["e3b6ff","",""],
    "lgs4_mace":["efaecc","","G"],
    "lgs4_gun":["ebb2eb","bullet",""],
    "lgs4_dagger":["e0a8ef","",""],
    "lgs4_whip":["f5afe4","","W"],
    "lgs5_sword":["c29afb","",""],
    "lgs5_axe":["c29afb","",""],
    "lgs5_bow":["b6a5fb","arrow",""],
    "lgs5_staff":["c4a0ff","",""],
    "lgs5_mace":["c1a6ef","","G"],
    "lgs5_gun":["c6afff","bullet",""],
    "lgs5_dagger":["d1a7ff","",""],
    "lgs5_whip":["c49bff","","W"],
    "s_demon":["b878e1","","C"],
    "lgs6_sword":["dd94e7","","C"],
    "lgs6_axe":["dd94e7","","C"],
    "lgs6_bow":["ed9bdf","arrow","C"],
    "lgs6_staff":["efa9ec","","C"],
    "lgs6_mace":["e5a1dc","","CG"],
    "lgs6_gun":["f0a0d8","bullet","C"],
    "lgs6_dagger":["e7a0f4","","C"],
    "lgs6_whip":["f0a5e9","","WC"],
    "ms_swordsman10":["a9e6dc","",""],
    "ms_swordsman20":["bce3a4","shield",""],
    "ms_swordsman30":["f1c997","",""],
    "ms_swordsman50":["ffe0a2","",""],
    "ms_gladiator10":["dbedff","shield",""],
    "ms_gladiator30":["b8dbf3","",""],
    "ms_gladiator40":["f4ba8e","",""],
    "ms_gladiator50":["aee7a0","shield",""],
    "ms_archer10":["b7df7d","arrow",""],
    "ms_archer20":["","arrow",""],
    "ms_archer30":["ffe0a2","",""],
    "ms_archer40":["a6c9ff","arrow",""],
    "ms_archer50":["f1c997","arrow",""],
    "ms_archer60":["","arrow",""],
    "ms_mage10":["ffaa5f","",""],
    "ms_mage20":["a4e3ff","",""],
    "ms_mage30":["b8dbf3","",""],
    "ms_mage40":["ffaa5f","stone",""],
    "ms_mage50":["a3bbff","","BT"],
    "ms_merchant10":["eaca80","bag",""],
    "ms_merchant20":["f3c8e1","",""],
    "ms_merchant30":["ccdff5","",""],
    "ms_merchant40":["ffe0a2","",""],
    "ms_merchant50":["ffd280","chest",""],
    "ms_merchant60":["","coin",""],
    "ms_gunner10":["a2ddfb","bullet",""],
    "ms_gunner20":["ffd391","bullet",""],
    "ms_gunner30":["b7df7d","bullet",""],
    "ms_gunner40":["ccdff5","bullet",""],
    "ms_gunner50":["ffe0a2","",""],
    "ms_gunner60":["","bullet",""],
    "ms_druid10":["ace7a2","",""],
    "ms_druid20":["9ed579","",""],
    "ms_druid40":["a6e697","",""],
    "ms_druid60":["a0e9a6","",""],
    "ms_thief10":["c68af5","",""],
    "ms_thief20":["bba5e9","",""],
    "ms_thief30":["b7df7d","",""],
    "ms_thief40":["ccdff5","",""],
    "ms_thief50":["c68af5","",""],
    "ms_summoner10":["c5b5f5","",""],
    "ms_summoner20":["ffbe7e","",""],
    "ms_summoner30":["b8dbf3","",""],
    "ms_summoner40":["ffc9f4","",""],
    "ms_summoner50":["ffe7ad","",""],
    "guard_taunt":["b3d8ee","",""],
    "guard_physical":["c4d9f3","shield",""],
    "guard_magic":["cab4f9","shield",""],
    "firestorm_dot":["ff9b53","","F"],
    "constrict_dot":["adcc95","dragon",""],
    "bow_true":["eac1ec","arrow",""],
    "gun_true":["dbf0ff","bullet",""],
    "hire_merc":["eac280","coin",""],
    "summon_golem":["d9bf95","",""],
    "enchant_fire":["ffad69","",""],
    "enchant_water":["8de4f7","",""],
    "enchant_flying":["a7ebdf","",""],
    "mist_sig_jade_moon_hare":["c9edae","",""],
    "mist_sig_tempest_lynx":["b5c7ff","","T"],
    "mist_sig_bloom_jade_mare":["b4e3a0","shield",""],
    "mist_sig_obsidian_scarab":["d8af84","","G"],
    "mist_sig_aurora_whale":["9deed1","",""],
    "mist_sig_ember_jackal":["ff9c62","","D"],
    "mist_sig_prism_owl":["d1b2fa","",""],
    "mist_sig_dusk_panther":["c68af5","",""],
    "mist_sig_primordial_ouroboros":["bb87e2","","C"],
    "mist_sig_dawn_valkyrie":["e9dca3","",""],
    "mist_sig_astral_dragon":["c8b7ff","",""],
    "mist_sig_cosmic_tortoise":["b8d1ff","shield",""],
    "mist_sig_solar_sovereign":["ffc27e","","P"],
    "mist_sig_infinite_sea_serpent":["77dbff","",""],
    "mist_sig_void_phoenix":["bba0fc","","D"],
    "mist_sig_legend2_aegis_dragon":["f3d58d","shield",""],
    "mist_sig_legend2_tricephalos":["ffb276","",""],
    "mist_sig_legend2_aurorion":["a8e6ff","",""],
    "mist_sig_legend2_abyssarch":["ff805c","","F"],
    "mist_sig_legend2_selestia":["e9bcf5","",""],
    "mist_sig_legend2_aerelion":["d2b9ff","","C"],
    "mist_sig_legend2_myriapod":["c3bd83","","MG"],
    "mist_sig_legend2_yggwarden":["c3ecaa","shield",""],
    "aegis_challenge":["f4d89b","duel","R"],
    "tricephal_breath":["ffa07b","","L"],
    "aurora_spear":["9cddff","",""],
    "abyss_rend":["bc90f4","","CD"],
    "selestia_blessing":["f2c7ed","",""],
    "aerelion_rune":["e2d7ff","",""],
    "myriapod_venom":["b7df7d","",""],
    "ygg_rootguard":["b9df8c","duel",""],
    "class10_parry":["e4d5ac","",""],
    "solar_pentadrake_s1":["ffb975","",""],
    "solar_pentadrake_s2":["f7aa71","","L"],
    "solar_pentadrake_s3":["efb08c","",""],
    "solar_pentadrake_s4":["ffb881","shield",""],
    "solar_pentadrake_s5":["ffaa5f","","L"],
    "solar_pentadrake_s6":["ffaa5f","","L"],
    "solar_mortivar_s1":["bc9cf5","arrow","C"],
    "solar_mortivar_s2":["b4e771","","B"],
    "solar_mortivar_s3":["9bd183","","M"],
    "solar_mortivar_s4":["c0a1ef","shield",""],
    "solar_mortivar_s5":["b2de86","",""],
    "solar_mortivar_s6":["c68af5","",""],
    "solar_aureolith_s1":["f4d39e","","G"],
    "solar_aureolith_s2":["e9cd8e","duel","R"],
    "solar_aureolith_s3":["a9caff","","T"],
    "solar_aureolith_s4":["efcc8e","shield",""],
    "solar_aureolith_s5":["aee7a0","",""],
    "solar_aureolith_s6":["c5deff","",""],
    "solar_heliotheon_s1":["f9d991","",""],
    "solar_heliotheon_s2":["ffeead","","P"],
    "solar_heliotheon_s3":["ffe2a0","wings",""],
    "solar_heliotheon_s4":["ffe1a2","","P"],
    "solar_heliotheon_s5":["aee7a0","",""],
    "solar_heliotheon_s6":["ffe5a6","",""],
    "solar_ferroth_s1":["c6d6ef","",""],
    "solar_ferroth_s2":["bda2f0","bullet","C"],
    "solar_ferroth_s3":["c3a8e9","shield",""],
    "solar_ferroth_s4":["cbd9f6","",""],
    "solar_ferroth_s5":["c68af5","",""],
    "solar_cryostag_s1":["afe6ee","",""],
    "solar_cryostag_s2":["b2e7ff","",""],
    "solar_cryostag_s3":["b4e6f5","",""],
    "solar_cryostag_s4":["a4deee","roots",""],
    "solar_cryostag_s5":["a1e1ff","",""],
    "solar_cryostag_s6":["b3e8ff","",""],
    "solar_raijaku_s1":["a3ceff","arrow","T"],
    "solar_raijaku_s2":["bfe8e9","",""],
    "solar_raijaku_s3":["cbecf1","",""],
    "solar_raijaku_s4":["b5d4ff","","T"],
    "solar_raijaku_s5":["a7e1ef","",""],
    "solar_raijaku_s6":["a3bbff","","T"],
    "solar_thalassyr_s1":["83dcf7","",""],
    "solar_thalassyr_s2":["8cdbff","","B"],
    "solar_thalassyr_s3":["a9e5d4","",""],
    "solar_thalassyr_s4":["8ddff4","",""],
    "solar_thalassyr_s5":["ffa07b","","B"],
    "solar_thalassyr_s6":["77dbff","","B"],
    "s_lunar_stag":["cedbff","",""],
    "s_thorn_queen":["b7db87","vines",""],
    "s_mist_serpent":["a7d8da","","O"],
    "s_crow_emperor":["a9e6dc","",""],
    "s_sand_colossus":["e7c18d","","G"],
    "s_scorpion_pharaoh":["c7d881","",""],
    "s_storm_wyvern":["b9d2ff","",""],
    "s_frost_lich":["a9e8ff","",""],
    "s_fallen_seraph":["f6c3e0","shield",""],
    "s_sun_devourer":["ff9c58","","FO"],
    "s_vampire_queen":["f476a5","","DO"],
    "s_abyss_emperor":["c994ef","",""],
    "valsaroth_axe_seal":["a7e470","",""],
    "valsaroth_shadowbite":["b2ec7e","",""],
    "valsaroth_cinder_wings":["ffc08b","",""],
    "valsaroth_ash_throne":["dc966f","shield",""],
    "valsaroth_shadow_chain":["d78bf8","",""],
    "valsaroth_burning_decree":["ffaa5f","",""],
    "sinthurin_returning_trident":["77dafa","","D"],
    "sinthurin_soul_pearl":["f2bfea","","O"],
    "sinthurin_tidal_coil":["a1e0ed","shield",""],
    "sinthurin_ebb_bell":["a1e5cf","",""],
    "sinthurin_mind_reflection":["bda9ee","","D"],
    "velkar_rearguard_blade":["bca2f6","","C"],
    "velkar_gate_challenge":["bea0ee","duel","R"],
    "velkar_phantom_hooves":["c1a5f4","","C"],
    "velkar_survivor_banner":["ceb2f2","shield",""],
    "velkar_oath_reckoning":["c68af5","",""],
    "velkar_otherworld_charge":["b7a2f4","",""],
    "astier_ruby_thorn":["ff8296","",""],
    "astier_night_lullaby":["c5acef","",""],
    "astier_borrowed_kiss":["f18bac","","D"],
    "astier_dream_step":["d1b1f2","",""],
    "astier_nightmare_whisper":["c68af5","",""],
    "astier_night_reclaims":["c68af5","","DO"],
    "yuria_crown_fangs":["b7e375","",""],
    "yuria_marble_scales":["f0e2c9","shield",""],
    "yuria_stonebreaker_staff":["e2bd86","stone","G"],
    "yuria_gorgon_gaze":["c8dd9e","eye",""],
    "yuria_garden_serpents":["b4d578","serpent",""],
    "wukong_ruyi_staff":["ffd07d","",""],
    "wukong_cloud_somersault":["d4f2e7","",""],
    "wukong_mountain_spanning_staff":["ffce78","ruyi","G"],
    "wukong_hair_clone":["f4ce87","",""],
    "wukong_heaven_gate_strikes":["f4ba8e","",""],
    "wukong_seventy_two_forms":["f4ba8e","",""]};

  // เกมเลือกท่า sprite ด้วยกติกานี้ (phaseFor): ใกล้ = melee  ไกล = ranged  ที่เหลือ = ร่าย/บัฟ
  const FORCE_MELEE = /^(ws_sword5|sb_thunder|sbw_doom|pa_hammer|lgs[56]_(sword|axe))$/;
  const phaseOf = (id, sk) => FORCE_MELEE.test(id) ? 'melee' : sk.heal || sk.command || !sk.power ? 'buff' : sk.range === 'near' || sk.shape === 'ring' ? 'melee' : 'ranged';
  const ARM_ROW = { fire: 1, gold: 2, holy: 2, earth: 2, heal: 3, leaf: 3, jade: 3, poison: 3, wind: 3, dark: 4, blood: 5, moon: 0, steel: 0, ice: 0, volt: 0, shield: 0, star: 6, dragon: 6, water: 6 };
  const ARM_NAME = [[/กระบอง/, 'mace'], [/แส้/, 'whip'], [/ขวาน/, 'axe'], [/ค้อน/, 'mace'], [/มีด|แทงข้างหลัง|กริช/, 'dagger'], [/ดาบ|อิไอ|ร้อยคม|พันคม/, 'sword'], [/คทา/, 'staff'], [/ปืน|กระสุน|ยิง/, 'gun'], [/ศร|ธนู/, 'bow']];
  const ARM_CLASS = [[/^(swordsman|samurai|spellblade|paladin|kensei|shogun|sbwar|templar|ronin|eternal)/, 'sword'], [/^(gladiator|berserker|warlord|bloodwar)/, 'axe'], [/^(blacksmith|mastersmith|merchant)/, 'mace'], [/^(thief|assassin|rogue|ninja|masterthief|trickster)/, 'dagger'], [/^(archer|ranger|sniper|wildlord|bard|maestro|dirge)/, 'bow'], [/^(gunner|artillery|marksman|cannoneer|demolisher|gunsaint|bounty|mechanic)/, 'gun']];
  const tintOf = hex => { if (!hex) return null; const c = [0, 2, 4].map(i => parseInt(hex.slice(i, i + 2), 16) / 255), hi = Math.max(...c), lo = Math.min(...c); return hi - lo < .13 ? null : { pale: c, pure: c.map(v => Math.max(.03, (v - lo) / (hi - lo))) }; };

  const book = new Map();
  // ---------- แก้รายสกิลตามความเห็นของเจ้าของเกม ----------
  const FAM_FIX = { valsaroth_burning_decree: 'jade', valsaroth_axe_seal: 'jade', valsaroth_cinder_wings: 'jade', valsaroth_ash_throne: 'jade', yuria_stonebreaker_staff: 'earth' }; // เปลวไฟเขียวเป็นเอกลักษณ์ของวัลซรอธ
  const MOVE_FIX = { tricephal_breath: 'burst', solar_mortivar_s5: 'nova', mist_sig_astral_dragon: 'airburst' }, OBJ_FIX = { ms_druid20: 'vines' };
  const NO_FLASK = new Set(['solar_mortivar_s2', 'al_acid', 'wukong_mountain_spanning_staff']); // เอารูปขวดออก
  const WAVE = new Set(['sb_thunder']); // ฟันใกล้แล้วยิงคลื่นดาบออกไป
  const AIR = new Set(['mist_sig_astral_dragon']); // พุ่งขึ้นฟ้า แตก แล้วโปรยลูกย่อยลงมา
  function classify(id, sk, vfx, ctx = {}) {
    const phase = ctx.phase || phaseOf(id, sk), note = NOTE[id] || ['', '', ''], key = id + '|' + phase + '|' + (ctx.char || '') + '|' + (vfx?.tier || 0) + '|' + Math.round((vfx?.detail || 0) * 20); if (book.has(key)) return book.get(key);
    const raw = sk.raw || {}, arch = raw.arch || '', name = sk.name || raw.n || '', power = sk.power || 0, r = rng(hash(id + name));
    const hostile = !sk.heal && !sk.helpful && (sk.debuff || /^(status|debuff)$/.test(raw.t || ''));
    const kind = phase !== 'buff' || hostile ? 'hit' : sk.heal || /heal|revive/.test(arch) ? 'heal' : /shield/.test(arch) || /ปราการ|กำแพง|เกราะ|โล่|ม่าน/.test(name) ? 'shield' : 'buff', near = phase === 'melee', soft = kind === 'hit' && phase === 'buff';
    // ระดับจากเกม ถ้าไม่มีข้อมูลจึงประมาณจาก rank ของสกิล
    const T = Math.max(1, Math.min(8, vfx?.tier || (id === 'slash' || id === 'attack' ? 1 : raw.rank >= 7 ? 5 : raw.rank >= 5 ? 3 : 2))), mp = sk.mp ?? raw.mp ?? 0, det = vfx?.detail ?? Math.min(.99, mp / (mp + 16));
    const names = all(BY_NAME, name), el = BY_EL[raw.el], special = names.find(f => /jade|blood|moon|gold/.test(f)) || (el === 'star' && names.includes('holy') ? 'holy' : '');
    let fam = (/meteor|firestorm|fireball/i.test(arch) && !el ? 'fire' : '') || special || (el === 'steel' && names[0] && names[0] !== 'steel' && !/ปืน|กระสุน/.test(name) ? names[0] : el) || find(BY_ARCH, arch) || names[0] || (sk.physical ? 'steel' : kind === 'hit' ? 'star' : 'gold');
    if (id === 'am_meteor' || fam === 'steel' && (/bomb/.test(note[1]) || /ปืนใหญ่/.test(name))) fam = 'fire';
    if (kind === 'heal' && !special && !names[0]) fam = 'heal'; if (kind === 'shield' && !names[0]) fam = 'shield'; if (kind === 'buff' && fam === 'steel') fam = 'gold';
    if (FAM_FIX[id]) fam = FAM_FIX[id];
    const st = Object.keys(raw.st || {}).map(k => ST_FAM[k]).find(f => f && f !== fam), fam2 = [el, ...names, st].find(f => f && f !== fam) || PAIR[fam][Math.floor(r() * 3)];
    const signs = all(SIGN, name); for (const x of [...SIGN_FAM[fam], ...SIGN_FAM[fam2]]) if (!signs.includes(x)) signs.push(x);
    let move = kind !== 'hit' ? kind === 'buff' && /transform/.test(arch) ? 'form' : /revive/.test(arch) || /คืนชีพ/.test(name) ? 'revive' : kind : id === 'slash' ? 'blade' : /ฝนดาว|ดาวตก/.test(name) ? 'meteor' : /^ฝน|ระดมยิง|โปรย/.test(name) ? 'rain' : find(MOVE, arch) || find(MOVE_NAME, name) || MOVE_FAM[fam];
    // เอฟเฟกต์เดิมบอกชนิดท่าไว้ชัดกว่าชื่อ
    if (kind === 'hit') {
      const h = note[2], sky = sk.delivery === 'sky', shot = sk.delivery === 'projectile'; if (/B/.test(h) && !sky) move = 'beam'; else if (/L/.test(h)) move = 'breath'; else if (/R/.test(h)) move = 'sonic'; else if (/P/.test(h)) move = 'holy'; else if (/T/.test(h)) move = 'storm'; else if (/D/.test(h) && /burst|nova/.test(move)) move = 'soul'; else if (/C/.test(h)) move = 'nova';
      if (/^(vines|roots|dragon|serpent)$/.test(note[1])) move = 'bind'; if (/^(eye)$/.test(note[1])) move = 'soul'; if (/^(chest|bag|bomb|flask|coin)$/.test(note[1]) && !/rain/.test(move) && !near) move = 'burst'; if (/^(arrow|bullet)$/.test(note[1]) && move !== 'rain') move = 'pierce'; if (note[1] === 'ruyi') move = 'slam'; if (note[1] === 'stone' && move !== 'meteor') move = 'meteor';
      // โจมตีใกล้ต้องเกิดที่ปลายอาวุธ ไม่ยิงและไม่ตกจากฟ้า
      if (near) move = { rain: 'flurry', beam: 'pierce', meteor: 'slam' }[move] || move;
      // จุดกำเนิดต้องตรงกับเกม: ตกจากฟ้า / ยิงจากตัว / เกิดที่เป้าหมาย
      if (!near && !soft) {
        if (sky && /beam|breath|pierce|sonic|blade|bite|claw/.test(move)) move = fam === 'volt' ? 'storm' : /earth|fire|dragon/.test(fam) ? 'meteor' : /holy|star|moon/.test(fam) ? 'holy' : 'rain';
        if (shot && /storm|meteor|holy|wave/.test(move)) move = /volt|water/.test(fam) ? 'beam' : /holy|star|moon/.test(fam) ? 'beam' : 'burst';
        if (!sky && !shot && /beam|breath/.test(move)) move = 'nova';
      }
      if (near && sk.shape === 'ring' && /blade|flurry|whirl/.test(move)) move = 'spin';
      if (soft && !/bind|soul|sonic|nova|whirl/.test(move)) move = 'soul';
      if (MOVE_FIX[id]) move = MOVE_FIX[id];
    }
    const armKind = /_(sword|axe|bow|staff|mace|gun|dagger|whip)\d?$/.exec(id)?.[1] || /^ws_([a-z]+)\d/.exec(id)?.[1] || (/arrow/i.test(arch) || /^(ar|bow|ra|sn)_/.test(id) ? 'bow' : /bullet|scatter|precision|barrage/i.test(arch) && !/^cn_/.test(id) ? 'gun' : '') || find(ARM_NAME, name) || (/slash|cleave|pierce|bladeRain|bullet|arrow|precision|scatter|barrage/i.test(arch) && ctx.char ? find(ARM_CLASS, ctx.char) : ''), armRow = /^lgs(\d)_/.exec(id)?.[1] - 1;
    const arm = armKind ? armKind + (armRow >= 0 ? armRow : ARM_ROW[fam] ?? 0) : '';
    let obj = note[1] === 'shield' && kind === 'hit' ? '' : note[1]; if (OBJ_FIX[id]) obj = OBJ_FIX[id];
    if (!obj && kind === 'hit' && phase === 'ranged') obj = /arrow/i.test(arch) || armKind === 'bow' ? 'arrow' : /bullet|scatter|precision|barrage/i.test(arch) || armKind === 'gun' ? 'bullet' : /ศิลา|หินถล่ม/.test(name) ? 'stone' : /shuriken/i.test(arch) ? 'shuriken' : armKind === 'dagger' || armKind === 'sword' ? arm : '';
    if (!obj && move === 'flurry') obj = /^(sword|dagger|axe)/.test(arm) ? arm : 'sword' + (ARM_ROW[fam] ?? 0);
    const n = 3 + Math.floor(r() * 7), step = n < 5 ? 1 : 1 + Math.floor(r() * (Math.ceil(n / 2) - 1)), tw = (r() - .5) * .34;
    const tint = FAM_FIX[id] ? null : /bomb/.test(note[1]) || fam === 'fire' && /ปืนใหญ่/.test(name) ? null : tintOf(note[0]), pale = /fire|blood|dark/.test(fam) ? .14 : .32, C = COL[fam].map(c => hue(c, tw)); if (tint) { const m = Math.max(...C[0]); C[0] = C[0].map((v, i) => mix(v, tint.pure[i] * m, .42)); C[1] = C[1].map((v, i) => mix(v, tint.pale[i], pale)); } const D = COL[fam2].map(c => hue(c, -tw));
    const out = {
      kind, phase, near, soft, obj, arm, note: note[2], hits: Math.min(6, raw.hits || 1), shape: sk.shape || '', kick: soft ? 0 : 1, fam, fam2, move, arch, tier: T, detail: det, C, D, mix: [C[0], D[1]], e1: E[signs[0]], e2: E[signs[1]], signs: signs.slice(0, 2),
      rune: [n, step, T > 6 ? 3 : T > 4 ? 1 + Math.floor(r() * 2) : T > 3 ? 1 : 0, r() < .5 ? -1 : 1], runeSeed: 1 + Math.floor(r() * 9), petals: 3 + Math.floor(r() * 6),
      bit: BIT_SIGN[signs[0]] || BIT_SIGN[signs[1]] || BIT_FAM[fam], bit2: BIT_FAM[fam2], order: Math.floor(r() * 4), lean: (r() - .5) * 1.1, spin: r() < .5 ? -1 : 1, gap: .06 + r() * .05, seed: hash(id) % 9973, sky: Math.floor(r() * 3),
      shot: phase === 'ranged' && sk.delivery === 'projectile', falls: phase === 'ranged' && sk.delivery === 'sky', solid: /earth|leaf|steel/.test(fam) ? .75 : fam === 'fire' ? .55 : 0
    };
    out.wave = WAVE.has(id); if (NO_FLASK.has(id)) { if (out.obj === 'flask') out.obj = ''; const alt = [E.swirl, E.skull, E.star].filter(k => k !== out.e1 && k !== out.e2); if (out.e1 === E.flask) out.e1 = id[0] === 'w' ? E.staff : alt.shift(); if (out.e2 === E.flask) out.e2 = id[0] === 'w' ? E.star : alt.shift(); }
    book.set(key, out); return out;
  }

  // ---------- วัตถุจากภาพเดิมของเกม ----------
  const BASE = (document.currentScript?.src || '').replace(/[^/]*$/, ''), SHEET = [2048, 1152], ARMS = ['sword', 'axe', 'bow', 'staff', 'mace', 'gun', 'dagger', 'whip'];
  const RECT = {"arrow":[1025,92,254,72],"bullet":[1281,58,254,140],"bomb":[1547,1,234,254],"coin":[1796,1,248,254],"bag":[1025,257,253,254],"flask":[1281,265,254,237],"shuriken":[1538,257,252,254],"stone":[1803,257,234,254],"serpent":[1034,513,235,254],"dragon":[1292,513,232,254],"eye":[1537,576,254,128],"vines":[1804,513,232,254],"roots":[1025,835,254,122],"wings":[1281,858,254,76],"shield":[1555,769,218,254],"chest":[1793,792,254,208],"ruyi":[1,1030,1022,52],"crest":[1025,1032,126,111],"mound":[1153,1032,254,111],"duel":[1410,1025,124,126]};
  const file = (n, v = '') => window.GRAND_FX_FILES?.[n] || BASE + n + v; // ไฟล์อยู่โฟลเดอร์เดียวกับสคริปต์นี้
  // ภาพเดิมของเกม: [ไฟล์, จำนวนช่องต่อแถว, จำนวนแถว]
  const FLIP = { ring: ['ba0d747e5e40d659e324e13e.webp', 8, 4], splash: ['9ce564479f2705d1e31f76ee.webp', 8, 4], tide: ['e87bb2383de507673a28b985.webp', 8, 4], iceCircle: ['09f5b661f717552fc00fff2f.webp', 8, 4], waterCircle: ['05575ff7c1055751462c1e71.webp', 8, 4], crystal: ['ffda745b7cc09c4e1547d72e.webp', 8, 4], frost: ['797b15fb82f1477930268b0f.webp', 8, 4], mist: ['0f7cfd479fd325ec527dabc3.webp', 8, 4], boom: ['637d480fa3efccab5ca4aa4c.webp', 8, 4], doom: ['8a246c9e1ab7bf95f4f662a9.webp', 8, 4], rocks: ['c9c71b80d5f17359460fa008.webp', 8, 4], dust: ['523d5f4dcc29457cdd0a5bc2.webp', 8, 4], whack: ['11d6ca4d7b207d4bd7bc3c93.webp', 8, 4], gust: ['dce3eca4008a8730c06cdd37.webp', 8, 4], vortex: ['876a87b7ce94f982eaf4bac2.webp', 8, 8], star: ['80f3471857de98d132d0dee0.webp', 8, 4], slash: ['32acdb18d77018e723d19ef7.webp', 8, 4], sweep: ['9c1a40daf58f46bdcf605e62.webp', 8, 4], leaf: ['21bd819c7a74ba97341bac49.webp', 8, 4], c1: ['09f5b661f717552fc00fff2f.webp', 8, 4], c2: ['44bc62074c6e139d1143999b.webp', 8, 4], c3: ['b293c93f1a40578578d1ab5a.webp', 8, 4], c4: ['52fd47ad217942ed38b7ecac.webp', 8, 4], c5: ['05575ff7c1055751462c1e71.webp', 8, 4], c6: ['f434dc7c36279cf209192674.webp', 8, 4], c7: ['51ac846d102b967e9ff892d9.webp', 8, 4], c8: ['23d71e7c1a708a33bab453a8.webp', 8, 4], c9: ['b442ee6b4b155fca9dc1f92f.webp', 8, 4], c10: ['a5ffa3c46c5ff76130347b78.webp', 8, 4], icehit: ['7f7a1c5f4556a47d6acd48c9.webp', 1, 1], waterhit: ['2545924019090f2c0435951c.webp', 1, 1], blade: ['30ebb9866332fbc6266e6c5a.png', 1, 1], storm: ['faa6924f7834cdb6d0380b0f.png', 1, 1], windStorm: ['ecc94205a13c6e08d70b2bed.png', 1, 1], fireStorm: ['f8f2213b9e31e327b4eceb10.webp', 1, 1], soulStorm: ['d1b40bea827cc2f71ffb4f03.webp', 1, 1], star4: ['c6c139acd2009396a300451b.png', 1, 1], plusGreen: ['e566542246868ed1b3a988db.webp', 1, 1], plusPink: ['8d8b94894d078291a4143586.webp', 1, 1], smoke: ['hq-smoke.webp', 4, 4], meteor: ['hq-meteor.webp', 1, 1] };
  const rect = k => { if (RECT[k]) return RECT[k]; const c = ARMS.indexOf(k.slice(0, -1)); return c < 0 ? null : [c * 128 + 1, +k.slice(-1) * 128 + 1, 126, 126]; };
  const tip = k => /^(sword|axe|bow|staff|mace|gun|dagger)\d$/.test(k) ? -Math.PI / 4 : /flask|bomb/.test(k) ? -Math.PI / 2 : 0;

  // ---------- WebGL หนึ่งชุดใช้ร่วมกันทุกสกิล ----------
  let G = null, dead = false, losses = 0, rebake = null;
  function boot() {
    if (G || dead) return G;
    const canvas = document.createElement('canvas'), gl = canvas.getContext('webgl2', { alpha: true, premultipliedAlpha: true, antialias: false });
    if (!gl) { dead = true; return null; }
    // จอดับหรือสลับแอปนาน ๆ มือถืออาจยึด WebGL คืน: สร้างใหม่ได้สองครั้ง เกินนั้นใช้ภาพเดิมของเกม
    canvas.addEventListener('webglcontextlost', e => { e.preventDefault(); if (G === A) G = null; if (++losses > 2) dead = true; });
    // ออกจากหน้าต่อสู้: คืนหน่วยความจำกราฟิกทันที เล่นหลายศึกติดกันจึงไม่สะสม
    addEventListener('pagehide', e => { if (!e.persisted && G === A) { dead = true; gl.getExtension('WEBGL_lose_context')?.loseContext(); } });
    const hdr = gl.getExtension('EXT_color_buffer_float') || gl.getExtension('EXT_color_buffer_half_float');
    const program = (vs, fs) => {
      const p = gl.createProgram();
      for (const [k, s] of [[gl.VERTEX_SHADER, vs], [gl.FRAGMENT_SHADER, fs]]) { const h = gl.createShader(k); gl.shaderSource(h, s); gl.compileShader(h); if (!gl.getShaderParameter(h, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(h)); gl.attachShader(p, h); }
      gl.linkProgram(p); if (!gl.getProgramParameter(p, gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(p));
      const u = {}, n = gl.getProgramParameter(p, gl.ACTIVE_UNIFORMS); for (let i = 0; i < n; i++) { const a = gl.getActiveUniform(p, i); u[a.name] = [gl.getUniformLocation(p, a.name), a.type]; } return { p, u };
    };
    let cur; const use = g => { cur = g; gl.useProgram(g.p); };
    const set = o => { for (const k in o) { const e = cur.u[k]; if (!e) continue; const v = o[k], l = e[0]; if (e[1] === gl.INT || e[1] === gl.SAMPLER_2D) gl.uniform1i(l, v); else if (e[1] === gl.FLOAT) gl.uniform1f(l, v); else if (e[1] === gl.FLOAT_VEC2) gl.uniform2fv(l, v); else if (e[1] === gl.FLOAT_VEC3) gl.uniform3fv(l, v); else gl.uniform4fv(l, v); } };
    const P = { fx: program(VQ, FFX), emb: program(VQ, FEMB), obj: program(VQ, FOBJ), flip: program(VQ, FFLIP), bolt: program(VBOLT, FBOLT), part: program(VPART, FPART), down: program(VSCR, FDOWN), up: program(VSCR, FUP), comp: program(VSCR, FCOMP) };
    const quad = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, quad); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 1, -1, -1, 1, 1, 1]), gl.STATIC_DRAW);
    const vq = gl.createVertexArray(); gl.bindVertexArray(vq); gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);
    const vp = gl.createVertexArray(); gl.bindVertexArray(vp); gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);
    gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer()); gl.bufferData(gl.ARRAY_BUFFER, Float32Array.from({ length: NP * 8 }, rng(42)), gl.STATIC_DRAW);
    for (const i of [1, 2]) { gl.enableVertexAttribArray(i); gl.vertexAttribPointer(i, 4, gl.FLOAT, false, 32, (i - 1) * 16); gl.vertexAttribDivisor(i, 1); }
    const bb = gl.createBuffer(), vb = gl.createVertexArray(); gl.bindVertexArray(vb); gl.bindBuffer(gl.ARRAY_BUFFER, bb); gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 4, gl.FLOAT, false, 0, 0);
    const tex = wrap => { const t = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, t); for (const [k, v] of [[gl.TEXTURE_MIN_FILTER, gl.LINEAR], [gl.TEXTURE_MAG_FILTER, gl.LINEAR], [gl.TEXTURE_WRAP_S, wrap], [gl.TEXTURE_WRAP_T, wrap]]) gl.texParameteri(gl.TEXTURE_2D, k, v); return t; };
    const noise = tex(gl.REPEAT); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, 256, 256, 0, gl.RGBA, gl.UNSIGNED_BYTE, noiseData(256));
    const rt = (w, h) => { const t = tex(gl.CLAMP_TO_EDGE), f = gl.createFramebuffer(); if (hdr) gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA16F, w, h, 0, gl.RGBA, gl.HALF_FLOAT, null); else gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, w, h, 0, gl.RGBA, gl.UNSIGNED_BYTE, null); gl.bindFramebuffer(gl.FRAMEBUFFER, f); gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, t, 0); return { t, f, w, h }; };
    // แผ่นวัตถุจากเกม โหลดครั้งเดียว ถ้าโหลดไม่ได้จะใช้ตราสัญลักษณ์วาดเองแทน
    // ส่งภาพเข้าการ์ดจอ: ถ้าเบราว์เซอร์ไม่ให้ใช้ภาพ (เช่น ถูกส่งต่อไปโดเมนอื่น) คืน null เพื่อข้ามชิ้นนั้น ห้ามวาดเป็นกล่องดำ
    const upload = im => { while (gl.getError() && !gl.isContextLost()); const t = tex(gl.CLAMP_TO_EDGE); let ok = false; gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, true); try { gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, im); ok = !gl.getError() && !gl.isContextLost(); } catch (e) { console.warn('GrandFX image skipped', e.message); } gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, false); if (ok) return t; gl.deleteTexture(t); return null; };
    const fetchArt = (src, done) => { const im = new Image(); if (!/^data:/.test(src)) im.crossOrigin = 'anonymous'; im.onload = () => { const t = upload(im); if (t) done(t); }; im.src = src; };
    let sheet = null; fetchArt(file('objects.webp', '?v=1'), t => { gl.generateMipmap(gl.TEXTURE_2D); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR); sheet = t; rebake?.(); });
    // ภาพลำดับเฟรมชุดเดิมของเกม โหลดเมื่อมีสกิลที่ใช้ ถ้าโหลดไม่ได้จะเหลือเอฟเฟกต์วาดใหม่ตามปกติ
    const flips = {}, load = k => { if (k in flips) return flips[k]; flips[k] = null; fetchArt(file(FLIP[k][0]), t => { flips[k] = t; }); return null; };
    let rts = [], view = [1, 1, 0, 0], time = 0, thin = 1;
    const bind = t => gl.bindTexture(gl.TEXTURE_2D, t), cam = () => set({ uV: view, uZ: 1 });
    const post = r => { gl.bindFramebuffer(gl.FRAMEBUFFER, r ? r.f : null); gl.viewport(0, 0, r ? r.w : canvas.width, r ? r.h : canvas.height); };
    const A = {
      begin(w, h, W, H, t, thinning) {
        if (canvas.width !== w || canvas.height !== h || !rts.length) { canvas.width = w; canvas.height = h; for (const r of rts) { gl.deleteTexture(r.t); gl.deleteFramebuffer(r.f); } rts = [rt(w, h)]; for (let i = 1; i <= 5; i++) rts.push(rt(Math.max(2, w >> i), Math.max(2, h >> i))); }
        view = [W, H, 0, 0]; time = t; thin = thinning; post(rts[0]); gl.clearColor(0, 0, 0, 0); gl.clear(gl.COLOR_BUFFER_BIT); gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
      },
      // ช่องย่อยในแผ่นเดียว: x y w h เป็นพิกเซลจากมุมบนซ้าย  W H หน่วยกระดานของช่อง  t นาฬิกาของช่อง (ใช้อบออร่าหลายเฟรมในรอบเดียว)
      cell(x, y, w, h, W, H, t) { gl.enable(gl.SCISSOR_TEST); gl.viewport(x, canvas.height - y - h, w, h); gl.scissor(x, canvas.height - y - h, w, h); view = [W, H, 0, 0]; time = t; },
      whole() { gl.disable(gl.SCISSOR_TEST); gl.viewport(0, 0, canvas.width, canvas.height); },
      fx(k, p, s, col, o = {}) { if (o.uA !== undefined && o.uA <= .004) return; use(P.fx); cam(); bind(noise); gl.bindVertexArray(vq); set({ uN: 0, uK: k, uP: p, uS: s, uR: 0, uT: time, uP1: 0, uP2: 0, uA: 1, uSeed: 1, uQ: [6, 2, 0, 1], uC1: col[0], uC2: col[1], ...o }); gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4); },
      emb(e, p, s, col, o = {}) { if (!e || o.uA !== undefined && o.uA <= .004) return; use(P.emb); cam(); bind(noise); gl.bindVertexArray(vq); set({ uN: 0, uE: e, uP: p, uS: s, uR: 0, uT: time, uP1: 1, uFi: 0, uNp: 5, uA: 1, uSeed: 1, uC1: col[0], uC2: col[1], ...o }); gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4); },
      // วัตถุ: size = ครึ่งความยาวด้านยาว  to = ทิศที่ปลายชี้ (เรเดียน)
      get ready() { return !!sheet; },
      obj(key, p, size, col, o = {}) {
        if (!sheet || !key || o.uA !== undefined && o.uA <= .004) return false; const q = rect(key); if (!q) return false; const m = Math.max(q[2], q[3]), sx = size * 1.24 * q[2] / m * (o.flip ? -1 : 1), sy = size * 1.24 * q[3] / m; use(P.obj); cam(); bind(sheet); gl.bindVertexArray(vq);
        set({ uO: 0, uRc: [q[0] / SHEET[0], q[1] / SHEET[1], q[2] / SHEET[0], q[3] / SHEET[1]], uPx: [.022 * Math.min(m, 3 * Math.min(q[2], q[3])) / q[2], .022 * Math.min(m, 3 * Math.min(q[2], q[3])) / q[3]], uP: p, uS: [sx, sy], uGl: 1, uBr: 1.12, uP1: 1, uA: 1, uC1: col[0], uC2: col[1], ...o, uR: o.to !== undefined ? o.to - (o.flip ? Math.PI - tip(key) : tip(key)) : o.uR || 0 }); gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4); return true;
      },
      warm(k) { if (FLIP[k]) load(k); },
      has(k) { return !!flips[k]; },
      flip(k, p, s, f, col, o = {}) { const t = load(k); if (!t || o.uA !== undefined && o.uA <= .004) return false; use(P.flip); cam(); bind(t); gl.bindVertexArray(vq); set({ uO: 0, uP: p, uS: s, uR: 0, uF: Math.max(0, Math.min(FLIP[k][1] * FLIP[k][2] - 1, f)), uGr: [FLIP[k][1], FLIP[k][2]], uA: 1, uTi: 0, uBr: 1, uGl: 0, uC1: col[0], uC2: col[1], ...o }); gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4); return true; },
      // m: 0 พุ่งออก 1 ดูดเข้า 2 ตามเส้นทาง 3 หมุนวนเข้า   pk: 0 ประกาย 1 ควัน 2 เศษหิน 3 เกล็ด/ใบไม้   k: ขนาดเทียบฉาก
      part(n, m, pk, o, tm, col, q, k) { if (tm <= 0 || tm > q.life + (q.spread || .001)) return; use(P.part); cam(); bind(noise); gl.bindVertexArray(vp); set({ uN: 0, uM: m, uPk: pk, uO: o, uG2: q.to || o, uTm: tm, uLife: q.life, uSpread: q.spread || .001, uSpd: (q.spd || 0) * k, uAng: q.ang || [0, 6.2832], uGr: (q.g || 0) * k, uDr: q.drag || 1.5, uSz: (q.sz || 5) * k, uStr: q.str || 0, uE: (q.e || [0, 0]).map(v => v * k), uFloor: q.floor ?? 9999, uFk: k, uC1: col[0], uC2: col[1], uA: q.a ?? 1 }); gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 4, Math.max(4, Math.min(n * thin, NP) | 0)); },
      bolts(verts, col, a = 1) { if (!verts.length) return; use(P.bolt); cam(); set({ uC1: col[0], uC2: col[1], uA: a }); gl.bindVertexArray(vb); gl.bindBuffer(gl.ARRAY_BUFFER, bb); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(verts), gl.DYNAMIC_DRAW); gl.drawArrays(gl.TRIANGLES, 0, verts.length / 4); verts.length = 0; },
      end(glow) {
        gl.disable(gl.BLEND); gl.bindVertexArray(vq); const tri = () => gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
        if (glow) {
          use(P.down); for (let i = 1; i < rts.length; i++) { post(rts[i]); bind(rts[i - 1].t); set({ uT: 0, uX: [.75 / rts[i - 1].w, .75 / rts[i - 1].h], uTh: i === 1 ? .8 : 0 }); tri(); }
          gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE); use(P.up); for (let i = rts.length - 1; i > 1; i--) { post(rts[i - 1]); bind(rts[i].t); set({ uT: 0, uX: [1 / rts[i].w, 1 / rts[i].h], uA: .8 }); tri(); } gl.disable(gl.BLEND);
        }
        post(null); use(P.comp); gl.activeTexture(gl.TEXTURE1); bind(rts[1].t); gl.activeTexture(gl.TEXTURE0); bind(rts[0].t); set({ uT: 0, uB: 1, uBl: glow ? .22 : 0 }); tri(); gl.activeTexture(gl.TEXTURE1); bind(noise); gl.activeTexture(gl.TEXTURE0); return canvas;
      }
    };
    return G = A;
  }

  // ---------- สายฟ้า ----------
  const verts = [];
  const ribbon = (pts, w, b0, b1) => { const n = pts.length; let pv; for (let i = 0; i < n; i++) { const a = pts[Math.max(0, i - 1)], c = pts[Math.min(n - 1, i + 1)], dx = c[0] - a[0], dy = c[1] - a[1], l = Math.hypot(dx, dy) || 1, k = i / (n - 1), hw = w * mix(1, b1 < b0 ? .35 : 1, k), nx = -dy / l * hw, ny = dx / l * hw, b = mix(b0, b1, k), L = [pts[i][0] + nx, pts[i][1] + ny, 1, b], R = [pts[i][0] - nx, pts[i][1] - ny, -1, b]; if (pv) verts.push(...pv[0], ...pv[1], ...L, ...pv[1], ...R, ...L); pv = [L, R]; } };
  const path = (a, b, r, rough, d) => { let p = [a, b], amp = Math.hypot(b[0] - a[0], b[1] - a[1]) * rough; for (let i = 0; i < d; i++) { const q = [p[0]]; for (let j = 1; j < p.length; j++) { const u = p[j - 1], v = p[j], dx = v[0] - u[0], dy = v[1] - u[1], l = Math.hypot(dx, dy) || 1, o = (r() - .5) * amp; q.push([(u[0] + v[0]) / 2 - dy / l * o, (u[1] + v[1]) / 2 + dx / l * o], v); } p = q; amp *= .54; } return p; };
  const bolt = (a, b, seed, w, br = 5, bright = 1) => { const r = rng(seed), p = path(a, b, r, .26, 5); ribbon(p, w, bright, bright); for (let i = 0; i < br; i++) { const s = p[4 + (r() * (p.length - 9) | 0)], L = Math.hypot(b[0] - a[0], b[1] - a[1]) * mix(.14, .4, r()), an = Math.atan2(b[1] - a[1], b[0] - a[0]) + (r() < .5 ? -1 : 1) * mix(.35, .95, r()); ribbon(path(s, [s[0] + Math.cos(an) * L, s[1] + Math.sin(an) * L], r, .3, 4), w * .5, bright * .75, 0); } };

  // ---------- ท่าเคลื่อนไหว ----------
  // S.at พื้น  S.body กลางลำตัว  S.R รัศมีเอฟเฟกต์ (หน่วยกระดาน)  S.z ขนาดอนุภาค  h = วินาทีนับจากเฟรมกระทบ
  const TAU = 6.2832, ease = k => 1 - Math.pow(1 - clamp(k), 3);
  const alive = (h, a, b) => h > a && h < b;
  // จุดลงของการโจมตีหลายครั้ง: กระจายตามช่องในพื้นที่ ลำดับต่างกันตามสกิล
  function spots(S, n) {
    if (S.cache[n]) return S.cache[n]; const r = rng(S.c.seed + n), P = [];
    for (let i = 0; i < n; i++) { if (S.cells.length > 1) { const p = S.cells[(i * (S.c.order > 1 ? 3 : 1) + S.c.seed) % S.cells.length]; P.push([p[0] + (r() - .5) * 34, p[1] + (r() - .5) * 22]); } else { const a = r() * TAU, d = Math.sqrt(r()) * S.R * .8; P.push([S.at[0] + Math.cos(a) * d, S.at[1] + Math.sin(a) * d * .6]); } }
    if (S.c.order === 0) P.sort((a, b) => a[0] - b[0]); if (S.c.order === 1) P.sort((a, b) => Math.hypot(a[0] - S.at[0], a[1] - S.at[1]) - Math.hypot(b[0] - S.at[0], b[1] - S.at[1])); if (P.length) P[Math.min(P.length - 1, 1)] = [...S.at];
    return S.cache[n] = P;
  }
  const pop = (g, S, p, u, C, r) => { // กระทบย่อย
    if (u <= 0 || u > .5) return; g.fx(0, p, [r * 1.5, r * 1.2], C, { uA: 1.1 * Math.exp(-u * 9) }); g.fx(6, [p[0], p[1] + 3], [r * (.3 + ease(u / .4)), r * .6 * (.3 + ease(u / .4))], C, { uP1: u / .5, uSeed: 2 }); g.part(26, 0, 0, p, u, C, { life: .42, spd: 900, ang: [-1.57, 2.8], drag: 3.2, g: 1100, sz: 5, str: .016 }, S.z);
  };
  const boom = (g, S, p, u, L, r, C, smoke = .7, seed = 3) => { if (alive(u, 0, L)) g.fx(2, [p[0], p[1] - u * r * .18], [r, r], C, { uA: Math.min(...C[1]) > .3 ? .72 : 1, uP1: Math.pow(u / L, .75), uP2: smoke, uSeed: seed }); };
  const line = (g, a, b, wd, C, o) => { const dx = b[0] - a[0], dy = b[1] - a[1], l = Math.hypot(dx, dy) || 1; g.fx(o.k || 19, [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2], [l / 2, wd], C, { uR: Math.atan2(dy, dx), ...o }); };

  const HIT = {
    blade(g, S, t, h) {
      const { c, R, body: B } = S, n = Math.max(c.hits, [1, 1, 2, 2, 3, 4, 5, 6][c.tier - 1]), T = c.tier;
      for (let i = 0; i < n; i++) { const u = (h + .05 - i * c.gap) / .32, s = R * ((T < 3 ? 1.55 : 1.22) + .08 * i), an = c.lean + [0, 1.15, -.85, 2.1, -1.7, .5][i % 6] * c.spin + (S.dir < 0 ? Math.PI : 0); if (alive(u, 0, 1)) { g.fx(12, B, [s, s * (i % 2 ? .6 : .78)], i % 2 && T > 4 ? c.D : c.C, { uP1: u, uR: an, uSeed: i + c.runeSeed }); if (T > 5) g.fx(12, B, [s * 1.22, s * .95], c.D, { uP1: clamp(u * 1.12), uR: an + .12, uSeed: i + 7, uA: .5 }); if (T > 2 && c.arm && i < 3) { const a = an + (Math.min(1, u * 1.35) * 1.9 - .95) * 1.55, w = R * (.42 + .04 * T); g.obj(c.arm, [B[0] + Math.cos(a) * s * .52, B[1] + Math.sin(a) * s * .52 * .85], w, c.C, { to: a, uA: (1 - sm(.55, 1, u)) * .95, uGl: 1.5 }); } } }
      cuts(g, S, h - .04, Math.max(0, T - 2)); if (T > 6) { const u = (h - S.finale + .12) / .42; if (alive(u, 0, 1)) { const y = B[1] - R * 2.4 * (1 - Math.pow(Math.min(1, u * 2.4), 2)); g.obj(c.arm || 'sword' + (ARM_ROW[c.fam] ?? 0), [B[0], y - R * .35], R * 1.15, c.mix, { to: Math.PI / 2, uA: Math.min(1, u * 6) * (1 - sm(.7, 1, u)), uGl: 2 }); g.fx(5, [B[0], B[1] - R * 1.4], [R * .3, R * 1.7], c.C, { uP1: 1 - u, uA: .8, uSeed: 2 }); } }
    },
    // รัวฟันหรือแทงระยะประชิด
    flurry(g, S, t, h) {
      const { c, R, body: B } = S, T = c.tier, n = Math.max(c.hits * 2, 4 + T * 2), span = .22 + .07 * T, r = rng(c.seed);
      for (let i = 0; i < n; i++) { const u = h + .06 - i / n * span, a = r() * TAU, q = [B[0] + (r() - .5) * R * .7, B[1] + (r() - .5) * R * .6], C = i % 3 === 2 ? c.D : c.C; if (alive(u, 0, .3)) { g.fx(29, q, [R * (.9 + .5 * r()), R * .3], C, { uR: a, uP1: u / .3 }); if (i % 2 === 0) g.fx(12, q, [R * .72, R * .5], C, { uR: a, uP1: u / .3, uSeed: i }); } else r();
        if (T > 2 && c.obj && alive(u, -.13, .2)) { const k = clamp((u + .13) / .13), d = R * (1.35 - 1.05 * k * k), b = i / n * TAU * 2.4 + c.lean; g.obj(c.obj, [B[0] + Math.cos(b) * d, B[1] + Math.sin(b) * d * .7], 14 + R * .2, C, { to: b + Math.PI, uA: Math.min(1, (u + .13) * 14) * (1 - sm(.08, .2, u)), uGl: 1.4 }); } }
      cuts(g, S, h - span * .8, Math.max(1, T - 3));
    },
    // หมุนฟันรอบตัว
    spin(g, S, t, h) {
      const { c, R, at } = S, T = c.tier, L = .45 + .06 * T, B = [at[0], at[1] - 16];
      for (let i = 0; i < 2 + Math.floor(T / 2); i++) { const u = (h + .1 - i * .07) / L; if (alive(u, 0, 1)) { const a = (i * 2.1 + u * 7) * c.spin; g.fx(12, B, [R * (1.25 - .07 * i), R * (.86 - .05 * i)], i % 2 ? c.D : c.C, { uP1: .25 + u * .7, uR: a, uSeed: i + 2 }); } }
      const u = (h + .12) / L; if (c.arm && alive(u, 0, 1)) for (let i = 0; i < (T > 5 ? 3 : T > 2 ? 2 : 1); i++) { const a = u * 11 * c.spin + i * TAU / 3; g.obj(c.arm, [B[0] + Math.cos(a) * R * .72, B[1] + Math.sin(a) * R * .48], R * .4, c.C, { to: a, uA: env(u, 0, .12, .75, 1), uGl: 1.5 }); }
      if (alive(h, -.1, L)) { g.fx(13, at, [R * 1.4, R * .95], c.C, { uP1: clamp((h + .1) / L) * .85, uSeed: 3 }); if (T > 3) g.fx(16, [at[0], at[1] - R * .8], [R * .95, R * .95], c.C, { uP1: env(h, -.1, .1, L * .6, L) * .7, uSeed: c.runeSeed }); } cuts(g, S, h - .1, T - 4);
    },
    rain(g, S, t, h) {
      const { c, R } = S, T = c.tier, wide = S.cells.length > 9 ? 1.6 : 1, n = Math.round((4 + T * 2.8) * (1 + .4 * c.detail) * wide), span = .3 + .06 * T, P = spots(S, n), sz = 13 + R * .13, obj = c.obj || (/sword|dagger/.test(c.arm) ? c.arm : ''), blast = /bomb|bullet|stone/.test(obj) || /fire|volt/.test(c.fam) || !obj, spinning = /bomb|coin|shuriken|stone|bag/.test(obj);
      const from = c.shot ? S.muzzle : null, single = c.shot && S.hits > 1, quiet = S.q.storm || S.q.noshot || single, lob = from && spinning ? 70 : from && c.obj === 'arrow' && S.cells.length > 1 ? 95 : 0; // ยิงจากตัวต้องออกจากปากกระบอกจริง ไม่ตกจากฟ้า
      for (let i = 0; i < n; i++) {
        const ti = (single ? 0 : -.1) + (i / n) * span, p = P[i], u = h - ti, F = from ? .36 : .24, a0 = from || [p[0] - S.dir * (60 + 90 * Math.abs(c.lean)), p[1] - 230], C = i % 3 === 2 && T > 4 ? c.D : c.C, kk = clamp(1 + u / F), an = Math.atan2(p[1] - a0[1] - lob * Math.PI * Math.cos(kk * Math.PI), p[0] - a0[0]);
        if (!quiet && alive(u, -F, 0)) { const k = kk, q = [mix(a0[0], p[0], k), mix(a0[1], p[1], k) - lob * Math.sin(k * Math.PI)], tl = obj ? sz * .8 : 0; line(g, [q[0] - Math.cos(an) * (64 + tl), q[1] - Math.sin(an) * (64 + tl)], [q[0] + Math.cos(an) * (6 - tl), q[1] + Math.sin(an) * (6 - tl)], sz * .7, C, { k: 18, uP1: .78, uA: obj ? .7 : 1 }); if (!obj || !g.obj(obj, q, sz * (obj === 'arrow' ? 1.25 : 1), C, spinning ? { uR: t * 13 + i } : { to: an })) g.fx(31, q, [sz, sz], C, { uSeed: i }); }
        pop(g, S, p, u, C, 26 + R * .14); if (blast && T > 1) boom(g, S, [p[0], p[1] - 10], u, .55, 20 + R * (obj === 'bomb' ? .42 : .26), C, .55, i);
        if (!quiet && !spinning && obj && obj !== 'bullet' && alive(u, 0, .75)) g.obj(obj, [p[0] - Math.cos(an) * sz * .5, p[1] - Math.sin(an) * sz * .5], sz, C, { to: an, uA: 1 - sm(.4, .75, u), uGl: .7 });
      }
      if (T > 5 && obj === 'coin') g.part(70, 0, 4, S.body, h, c.mix, { life: 1.3, spd: 1500, ang: [-1.57, 3], drag: 1.8, g: 1500, sz: 17, str: -2, floor: S.at[1] }, S.z);
    },
    meteor(g, S, t, h) {
      const { c, R, at } = S, n = Math.max(0, c.tier - 3), P = spots(S, n + 2);
      const fall = (p, u, s, C, seed, big) => { const F = .42, a0 = [p[0] - S.dir * 190, p[1] - 330]; if (alive(u, -F, 0)) { const k = Math.pow(1 + u / F, 1.5), an = Math.atan2(p[1] - a0[1], p[0] - a0[0]), q = [mix(a0[0], p[0], k), mix(a0[1], p[1], k)]; g.fx(0, q, [s * 1.5, s * 1.5], C, { uA: .7 }); g.fx(20, [q[0] - Math.cos(an) * s * .55, q[1] - Math.sin(an) * s * .55], [s * 1.25, s * .5], C, { uR: an + Math.PI, uP1: 1.2, uP2: -.3, uSeed: seed }); g.fx(3, [q[0] - Math.cos(an) * s * .62, q[1] - Math.sin(an) * s * .62], [s * 1.15, s * .42], C, { uR: an, uSeed: seed }); if (!(big && S.q.meteor && g.flip('meteor', [q[0] - Math.cos(an) * s * .52, q[1] - Math.sin(an) * s * .52], [s * .98, s * .98], 0, C, { uR: an - .785, uBr: 1.12, uGl: .25 }))) g.obj('stone', [q[0] + Math.cos(an) * s * .02, q[1] + Math.sin(an) * s * .02], s * .24, C, { uR: t * 5 + seed, uGl: 2.2, uBr: .95 }); g.part(40, 0, 0, q, .06 + (u + F) * .5, C, { life: .5, spread: .3, spd: 260, sz: 5, str: .014 }, S.z); } };
      for (let i = 0; i < n; i++) { const u = h - (-.34 + i * .09 + (i > 3 ? .5 : 0)), p = P[i]; fall(p, u, R * .5, i % 2 ? c.D : c.C, i + 2); boom(g, S, [p[0], p[1] - 14], u, .6, R * .4, i % 2 ? c.D : c.C, .5, i + 5); pop(g, S, p, u, c.C, R * .35); }
      fall([at[0], at[1] - 8], h, R * (S.q.meteor ? 1.4 : 1.25), c.C, 1, true); burn(g, S, h);
    },
    burst(g, S, t, h) {
      const { c, R, body: B, at } = S, n = Math.floor(c.tier / 1.6), P = spots(S, n + 1); burn(g, S, h);
      if (/chest|bag/.test(c.obj) && !c.shot && alive(h, -.34, .12)) { const k = clamp((h + .34) / .34), w = R * (c.obj === 'chest' ? .62 : .42) * (1 + .12 * Math.sin(h * 60) * sm(-.05, .05, h)); g.obj(c.obj, [at[0], at[1] - w * .6 - 230 * (1 - k * k)], w, c.C, { uR: (1 - k) * .5, uA: 1 - sm(.04, .12, h), uGl: 1.4 }); }
      for (let i = 0; i < n; i++) { const u = h - .06 - i * c.gap, p = P[i]; boom(g, S, [p[0], p[1] - 22], u, .65, R * (.42 + .04 * (i % 3)), i % 2 ? c.D : c.C, c.fam === 'ice' ? 0 : .6, i * 3 + 1); }
      if (c.fam === 'ice' || c.fam2 === 'ice') spikes(g, S, h, 5 + c.tier, c.fam === 'ice' ? c.C : c.D, 0);
      g.part(20 + c.tier * 12, 0, /coin|chest|bag/.test(c.obj) ? 4 : c.bit, B, h, /coin|chest|bag/.test(c.obj) ? COL.gold : c.mix, { life: 1.2, spd: 1500, ang: [-1.57, 3.6], drag: 2, g: 1300, sz: 17, str: -2, floor: S.at[1] }, S.z);
    },
    nova(g, S, t, h) {
      const { c, R, body: B } = S, L = .3 + .04 * c.tier, pre = clamp((h + L) / L), hole = c.tier > 4 && /dark|blood|star|dragon|moon/.test(c.fam);
      if (h < 0 && pre > 0) { g.part(120 + 50 * c.tier, 3, 0, B, h + L, c.C, { life: L * 1.05, spread: L * .4, spd: 780, sz: 5.5, str: .013 }, S.z); hole ? g.fx(7, B, [R * .95 * pre, R * .95 * pre], c.mix, { uR: c.lean * .4 }) : g.fx(0, B, [R * 1.3 * pre, R * 1.3 * pre], c.C, { uA: pre }); }
      burn(g, S, h); for (let i = 0; i < 1 + c.tier / 3; i++) { const u = h - i * .1; if (alive(u, 0, .6)) g.fx(6, B, [R * (.3 + 1.4 * ease(u / .55)), R * (.3 + 1.4 * ease(u / .55)) * (i % 2 ? .45 : 1)], i % 2 ? c.D : c.C, { uP1: u / .6, uR: c.lean * i, uSeed: i }); }
      const m = 3 + Math.floor(c.tier * .8); if (alive(h, 0, .95)) for (let i = 0; i < m; i++) { const a = i / m * TAU + h * 5 * c.spin, d = R * (.35 + .75 * ease(h / .5)); g.emb(c.e2, [B[0] + Math.cos(a) * d, B[1] + Math.sin(a) * d * .62], [R * .17 + 5, R * .17 + 5], c.D, { uA: 1 - sm(.5, .95, h), uNp: c.petals }); }
    },
    storm(g, S, t, h) {
      const { c, R, at } = S, n = [1, 1, 2, 3, 4, 6, 8, 10][c.tier - 1], P = spots(S, n + 1), top = c.tier > 3 ? 300 : 170, tick = Math.floor(t * 18);
      for (let i = 0; i < n; i++) { const u = h - (i ? (i - 1) * .055 + .04 : 0), p = i ? P[i] : at, main = !i; if (alive(u, 0, .3)) bolt([p[0] + (i % 2 ? 40 : -26) * c.spin, p[1] - top], p, c.seed + i * 13 + (u * 14 | 0), (main ? 5.5 + c.tier * .8 : 4) , main ? 3 + c.tier : 3, (main ? 1.15 : .9) * (1 - sm(.16, .3, u))); pop(g, S, p, u, i % 2 ? c.D : c.C, 24 + R * .12); }
      g.bolts(verts, c.C); const L = .35 + .07 * c.tier; if (alive(h, 0, L)) { for (let i = 0; i < 2 + c.tier; i++) { const q = rng(tick * 31 + i + c.seed), a = q() * TAU, l = mix(.4, 1.15, q()) * R; bolt(at, [at[0] + Math.cos(a) * l, at[1] + Math.sin(a) * l * .62], tick * 9 + i, 2.2, 1, 1 - h / L); } g.bolts(verts, c.tier > 4 ? c.D : c.C); }
    },
    whirl(g, S, t, h) {
      const { c, R, at } = S, L = .75 + .1 * c.tier, a = env(h, -.2, .05, L * .55, L), H = R * 1.25; if (a <= 0) return;
      const n = c.tier > 6 ? 3 : c.tier > 4 ? 2 : 1; for (let i = n - 1; i >= 0; i--) { const q = i ? i * 2.4 + h * 2.4 * c.spin : 0, d = i ? R * .72 : 0, s = i ? .62 : 1; g.fx(16, [at[0] + Math.cos(q) * d, at[1] + Math.sin(q) * d * .6 - H * s], [R * .75 * s, H * s], i ? c.D : c.C, { uP1: a, uSeed: i + c.runeSeed }); }
      g.fx(13, at, [R * 1.25, R * .8], c.C, { uP1: 1 - a * .85, uSeed: 3 }); for (let i = 0; i < 2 + c.tier; i++) { const q = i * 2.1 + h * (5 + i % 3) * c.spin, y = ((i * .37 + h * .55) % 1), d = R * (.3 + y * .75); g.emb(i % 2 ? c.e2 : c.e1, [at[0] + Math.cos(q) * d, at[1] - y * H * 1.7 + Math.sin(q) * d * .3], [9 + R * .06, 9 + R * .06], i % 2 ? c.D : c.C, { uFi: 1, uR: q * 1.7, uA: a, uNp: c.petals }); }
      g.part(60 + 30 * c.tier, 3, c.bit, [at[0], at[1] - H * .4], h + .2, c.mix, { life: L * .8, spread: L * .4, spd: 640, sz: 13, str: -2 }, S.z);
    },
    beam(g, S, t, h) {
      const { c, R: R0, body: B, muzzle: m } = S, R = Math.max(R0, 44), L = .4 + .06 * c.tier, a = env(h, -.12, .02, L * .7, L), dx = B[0] - m[0], dy = B[1] - m[1], l = Math.hypot(dx, dy) || 1, e = [B[0] + dx / l * R * .7, B[1] + dy / l * R * .7];
      if (a > 0) { g.fx(31, m, [R * .55 * a, R * .55 * a], c.C, { uSeed: 2 }); line(g, m, e, R * .62, c.C, { uP1: a * (.9 + .1 * Math.sin(t * 40)) }); if (c.tier > 4) for (const q of [-1, 1]) line(g, [m[0], m[1] + q * 5], [e[0], e[1] + q * Math.sin(t * 16) * R * .35], R * .12, c.D, { uP1: a * .8, uSeed: q + 3 }); g.fx(10, m, [R * .8 * a, R * .8 * a], c.C, {}); for (let i = 0; i < c.tier / 2; i++) { const k = ((t * 2.2 + i * .27) % 1), p = [mix(m[0], B[0], k), mix(m[1], B[1], k)]; g.fx(6, p, [R * .16, R * .5], c.D, { uP1: .25, uA: a * (1 - k), uR: Math.atan2(dy, dx) }); } }
      burn(g, S, h, .85);
    },
    breath(g, S, t, h) {
      const { c, R, body: B, muzzle: m } = S, heads = /สาม/.test(S.name) ? 3 : /ห้า/.test(S.name) ? 5 : 1, L = .55 + .07 * c.tier, d = (Math.hypot(B[0] - m[0], B[1] - m[1]) + R * .95) / .8, a0 = Math.atan2(B[1] - m[1], B[0] - m[0]);
      for (let i = 0; i < heads; i++) { const a = a0 + (i - (heads - 1) / 2) * .2, hd = clamp((h + .22) / .28), tl = clamp((h - L * .55) / (L * .45)) * 1.15 - .12; if (alive(h, -.22, L)) g.fx(20, [m[0] + Math.cos(a) * d / 2, m[1] + Math.sin(a) * d / 2], [d / 2, R * (heads > 1 ? .8 : 1.24)], i % 2 ? c.D : c.C, { uR: a, uP1: hd, uP2: tl, uSeed: i * 2 + 1 }); }
      burn(g, S, h - .04, .8); g.part(70 + 24 * c.tier, 2, 0, m, h + .2, c.C, { to: B, spread: L * .6, life: .5, spd: 300, drag: 2, g: -200, sz: 6, str: .012, e: [90, 90] }, S.z);
    },
    wave(g, S, t, h) {
      const { c, R, at, body: B } = S, n = 1 + Math.floor(c.tier / 3);
      for (let i = 0; i < n; i++) { const u = (h + .26 - i * .15) / .8, x = at[0] + S.dir * R * (ease(u) * 1.3 - .95), w = R * (1.05 - .1 * i); if (alive(u, 0, 1)) g.fx(17, [x, at[1] - w * .5 + 14 * i], [w * 1.3 * S.dir, w * .74], i % 2 ? c.D : c.C, { uP1: Math.sin(Math.min(1, u * 1.15) * Math.PI) * 1.05, uSeed: i * 2 + c.runeSeed, uA: 1 - sm(.75, 1, u) }); }
      if (c.tier > 4 && alive(h, 0, .7)) g.fx(5, [at[0], at[1] - R * 1.1], [R * .42, R * 1.3], c.C, { uP1: Math.sin(h / .7 * Math.PI), uA: .8, uSeed: 4 });
      for (let i = 0; i < 2 + c.tier / 3; i++) { const u = h - i * .1; if (alive(u, 0, .7)) g.fx(6, at, [R * 1.3 * ease(u / .6), R * .85 * ease(u / .6)], i % 2 ? c.D : c.C, { uP1: u / .7, uSeed: i }); }
      g.part(110 + 60 * c.tier, 0, 0, B, h + .04, c.C, { life: .9, spd: 1700, ang: [-1.57, 2.4], drag: 2, g: 2300, sz: 8, str: .013, e: [220, 40], floor: at[1] }, S.z); g.part(10 + 6 * c.tier, 0, 9, at, h, c.C, { life: 1.3, spread: .4, spd: 380, ang: [-1.57, 1.6], drag: 1.2, g: -240, sz: 15, str: -2, e: [420, 160] }, S.z);
    },
    bind(g, S, t, h) {
      const { c, R, at, body: B } = S, n = 2 + Math.ceil(c.tier * .6), L = .6 + .11 * c.tier, a = env(h, -.34, -.2, L * .7, L), live = /vines|roots|dragon|serpent/.test(c.obj) && g.ready && !S.q.vines;
      if (live && a > 0) { const gw = ease((h + .3) / .35), one = c.obj === 'dragon', m = one ? 1 : c.obj === 'roots' ? 2 : 3; for (let i = 0; i < m; i++) { const w = R * (one ? 1.05 : c.obj === 'serpent' ? .72 : .78) * (.35 + .65 * gw), x = at[0] + (one ? 0 : (i - (m - 1) / 2) * R * .85), y = at[1] + (one ? 0 : (i % 2 ? 8 : -5)); g.obj(c.obj, [x + Math.sin(t * 5 + i) * 2, y - w * (c.obj === 'roots' ? .3 : .78)], w, c.C, { uA: a, uR: Math.sin(t * 4 + i * 2) * .05, flip: c.obj === 'serpent' ? i > (m - 1) / 2 : i % 2 === 1, uP1: gw < 1 ? gw : 1, uGl: .7 }); } }
      if (a > 0) { const pull = 1 - .55 * ease((h + .3) / .3); if (!live) for (let i = 0; i < n; i++) { const q = i / n * TAU + c.lean, p = [at[0] + Math.cos(q) * R * 1.25, at[1] + Math.sin(q) * R * .8], C = i % 2 && c.tier > 4 ? c.D : c.C; if (/W/.test(c.note)) { g.obj('whip' + (ARM_ROW[c.fam] ?? 0), [mix(p[0], B[0], .55), mix(p[1], B[1], .55)], R * .5, C, { uR: q + t * 6, uA: a }); } if (/leaf|jade/.test(c.fam)) line(g, p, B, R * .1, C, { k: 18, uP1: .72 + .05 * Math.sin(t * 7 + i), uA: a }); else line(g, p, B, 6.5 + R * .03, C, { k: 24, uP1: ease((h + .34) / .26), uP2: 7 + (i % 3), uA: a }); pop(g, S, p, h + .3, C, 20); }
        for (let i = 0; i < 1 + c.tier / 3; i++) g.emb(E.chain, [B[0], B[1] + (i - .5) * 15], [R * (.55 + .2 * pull), R * (.2 + .08 * pull)], i % 2 ? c.D : c.C, { uA: a, uFi: c.tier > 4 ? 1 : 0, uR: (i % 2 ? .22 : -.18) }); }
      if (/leaf|ice|earth|jade/.test(c.fam)) spikes(g, S, h, 4 + c.tier, c.C, c.solid); if (h > L * .62) pop(g, S, B, h - L * .62, c.D, R * .5);
    },
    bite(g, S, t, h) {
      const { c, R, body: B } = S, n = /สาม|tripleBite/.test(S.name + c.arch) ? 3 : c.tier > 6 ? 2 : 1;
      for (let i = 0; i < n; i++) { const u = h - i * .13, a = env(u, -.28, -.16, .16, .45), s = R * (n > 1 ? .82 : 1), p = [B[0] + (n > 2 ? (i - 1) * R * .5 : 0), B[1] - (n > 2 && i === 1 ? R * .22 : 0)]; if (a > 0) g.fx(25, p, [s * 1.05, s * .95], i % 2 ? c.D : c.C, { uP1: Math.pow(clamp((u + .13) / .13), 2), uA: a, uR: n === 2 ? (i ? 1.2 : -.2) : c.lean * .25 }); pop(g, S, p, u, c.C, R * .5); }
      burn(g, S, h - .02, .62);
    },
    claw(g, S, t, h) {
      const { c, R, body: B } = S, n = c.tier > 6 ? 3 : c.tier > 3 ? 2 : 1;
      for (let i = 0; i < n; i++) { const u = h + .06 - i * .14; if (alive(u, 0, .6)) g.fx(26, B, [R * (1 + .08 * i), R * (1 + .08 * i)], i % 2 ? c.D : c.C, { uP1: clamp(u / .16), uP2: i % 2 ? -1 : 1, uA: 1 - sm(.25, .6, u), uR: (i === 2 ? 1.45 : 0) + c.lean * .3 }); }
      if (c.tier > 4) burn(g, S, h - .16, .55);
    },
    pierce(g, S, t, h) {
      const { c, R, body: B, muzzle: m } = S, n = Math.max(c.hits, /triple/.test(c.arch) || /สาม/.test(S.name) ? 3 : /double/.test(c.arch) ? 2 : c.tier > 6 ? 3 : 1), far = !c.near, a0 = far && !c.falls ? Math.atan2(B[1] - m[1], B[0] - m[0]) : c.falls ? 1.57 - .5 * S.dir : (S.dir < 0 ? Math.PI : 0) + c.lean * .25;
      for (let i = 0; i < n; i++) { const u = (h + .06 - i * .1) / .38, a = a0 + (i ? (i % 2 ? .3 : -.3) : 0), len = R * 1.9; if (alive(u, 0, 1)) { g.fx(18, [B[0] + Math.cos(a) * R * .25, B[1] + Math.sin(a) * R * .25], [len, R * .3], i ? c.D : c.C, { uR: a, uP1: u, uSeed: i }); for (let j = 0; j < 1 + c.tier / 3; j++) { const k = u - j * .1; if (k > 0) g.fx(6, [B[0] + Math.cos(a) * R * (j * .45 - .2), B[1] + Math.sin(a) * R * (j * .45 - .2)], [R * .2 * ease(k * 1.6), R * .62 * ease(k * 1.6)], j % 2 ? c.D : c.C, { uR: a, uP1: k, uSeed: j }); } } }
      const u = h + .1; if (alive(u, 0, .32) && c.tier > 1) { const k = u / .32, p = [B[0] + Math.cos(a0) * R * (k * 2.3 - .75), B[1] + Math.sin(a0) * R * (k * 2.3 - .75)]; const w = 16 + R * .3, thing = c.near ? c.arm : c.obj; if (!thing || !g.obj(thing, p, w, c.C, { to: a0, uA: 1 - sm(.7, 1, k), uGl: 1.6 })) { if (c.near) g.fx(29, p, [w * 2.4, w * .6], c.C, { uR: a0, uP1: .3 }); else g.fx(31, p, [w * .7, w * .7], c.C, { uA: 1 - sm(.7, 1, k) }); } }
      cuts(g, S, h - .06, c.near ? c.tier - 3 : 0); if (c.tier > 4 || /fire|poison/.test(c.fam)) burn(g, S, h - .03, .68);
    },
    slam(g, S, t, h) {
      const { c, R, at, body: B } = S, thing = c.obj === 'ruyi' || /^wukong/.test(S.id) ? 'ruyi' : /^(mace|axe|staff)/.test(c.arm) ? c.arm : c.obj === 'stone' ? 'stone' : '', tool = !thing && /hammer|staff|axe/.test(c.signs[0]) ? c.e1 : 0, fist = !thing && c.signs[0] === 'fist';
      if (thing === 'ruyi' && S.q.noruyi) { } else if (thing === 'ruyi' && !c.near) { const u = h + .42; if (alive(u, 0, .85)) { const m = S.muzzle, k = ease(u / .3), far = [mix(m[0], B[0] + S.dir * R * .8, k), mix(m[1], at[1] - 8, k)], a = Math.atan2(far[1] - m[1], far[0] - m[0]), l = Math.hypot(far[0] - m[0], far[1] - m[1]) / 2, dz = (1 - sm(.3, .42, u)) * -46; g.obj('ruyi', [(m[0] + far[0]) / 2, (m[1] + far[1]) / 2 + dz], l, c.C, { to: a, uA: 1 - sm(.62, .85, u), uGl: 2 }); } }
      else if (thing && alive(h, -.32, .34)) { const k = clamp((h + .32) / .32), w = R * (thing === 'ruyi' ? .95 : .62), a = S.dir * (-2.1 + 2.75 * k * k) - (S.dir < 0 ? 0 : 0); g.obj(thing, thing === 'stone' ? [B[0], B[1] - R * 2.2 * (1 - k * k)] : [B[0] - S.dir * R * .62 + Math.cos(a - 1.57 * 0) * 0 + S.dir * R * .3 * k, B[1] - R * (1.15 - .95 * k * k)], w, c.C, { to: S.dir > 0 ? -1.75 + 2.5 * k * k : -1.39 - 2.5 * k * k, uA: Math.min(1, (h + .32) * 9) * (1 - sm(.12, .34, h)), uGl: 1.7 }); }
      if (fist && alive(h, -.26, .34)) { const k = clamp((h + .26) / .26), s = R * (.62 + .05 * c.tier), d = S.dir * R * (1 - k * k) * -1.5, C = c.C; if (h < .12) g.fx(20, [B[0] + d - S.dir * s * 1.5, B[1] - 6], [s * 1.7, s * .8], C, { uR: S.dir > 0 ? Math.PI : 0, uP1: .8, uP2: -.1, uA: .7 * (1 - sm(0, .12, h)), uSeed: 5 }); g.emb(E.fist, [B[0] + d - S.dir * s * .15, B[1] - 6], [s, s], C, { uFi: 1, uR: S.dir * Math.PI / 2, uA: Math.min(1, (h + .26) * 9) * (1 - sm(.12, .34, h)) }); }
      if (tool && alive(h, -.3, .3)) { const k = clamp((h + .3) / .3), s = R * .62; g.emb(tool, [B[0] - S.dir * R * .5 * (1 - k * k), B[1] - R * 2 * (1 - k * k) - s * .25], [s, s], c.C, { uFi: 1, uR: S.dir * (-1.5 + 1.9 * k * k) + (tool === E.rock ? 0 : 1.2 * S.dir), uA: 1 - sm(.08, .3, h) }); }
      for (let i = 0; i < 1 + c.tier / 2.5; i++) { const u = h - i * .11; if (alive(u, 0, .6)) g.fx(6, at, [R * (.35 + (1 + .16 * i) * ease(u / .5)), R * .68 * (.35 + (1 + .16 * i) * ease(u / .5))], i % 2 ? c.D : c.C, { uP1: u / .6, uSeed: i + 3 }); }
      spikes(g, S, h, 4 + Math.round(c.tier * 1.5), c.C, c.fam === 'ice' ? 0 : c.solid || .5); if (c.tier > 5) burn(g, S, h - .12, .6);
      g.part(12 + 7 * c.tier, 0, 2, at, h, c.C, { life: 1.3, spd: 1500, ang: [-1.57, 2.5], drag: 1.2, g: 2400, sz: 21, str: -2, e: [160, 20], floor: at[1] }, S.z); g.part(6 + 3 * c.tier, 0, 1, at, h, c.C, { life: 1.3, spread: .12, spd: 480, ang: [-1.57, 2.8], drag: 2.4, g: -50, sz: 100, e: [220, 30], a: .5 }, S.z);
    },
    soul(g, S, t, h) {
      const { c, R, at, body: B, muzzle: m } = S, n = 3 + Math.round(c.tier * .9), drain = !S.back && /drain|โลหิต|สูบ|ดูด|ยืม|กิน|ชิง/.test(c.arch + S.name);
      for (let i = 0; i < n; i++) {
        const q = i / n * TAU, u = h + .5 - i * .03, s = 9 + R * .13, C = i % 2 ? c.D : c.C;
        if (alive(u, 0, .5)) { const k = u / .5, d = R * 1.35 * (1 - k * k), a = q + k * 4.5 * c.spin, p = [B[0] + Math.cos(a) * d, B[1] + Math.sin(a) * d * .6]; g.fx(0, p, [s * 1.7, s * 1.7], C, { uA: k }); g.fx(31, p, [s * 1.25, s * 1.25], C, { uA: Math.min(1, k * 3), uSeed: i }); g.fx(18, [p[0] - Math.cos(a + 1.57 * c.spin) * s * 1.4, p[1] - Math.sin(a + 1.57 * c.spin) * s], [s * 2, s * .7], C, { uR: a + 1.57 * c.spin, uP1: .75, uA: k }); }
        if (drain && alive(h, .12 + i * .05, .62 + i * .05)) { const k = (h - .12 - i * .05) / .5, p = [mix(B[0], m[0], k), mix(B[1], m[1], k) - Math.sin(k * 3.14) * (30 + 9 * (i % 4))]; g.fx(0, p, [s * 1.5, s * 1.5], C, { uA: 1.3 }); g.emb(E.heart, p, [s * .6, s * .6], C, { uFi: 1 }); }
      }
      if (c.obj === 'eye' && alive(h, -.45, 1.1)) { const o = env(h, -.45, -.2, .75, 1.1); g.fx(0, [B[0], B[1] - R * .75], [R * 1.3, R * .9], c.C, { uA: o }); g.obj('eye', [B[0], B[1] - R * .75], R * .72 * (.7 + .3 * o), c.C, { uA: o, uGl: 2 }); line(g, [B[0], B[1] - R * .7], at, R * .4, c.C, { uP1: env(h, -.12, 0, .3, .55) }); }
      if (!c.soft) burn(g, S, h, .8); if (c.tier > 5 && c.obj !== 'eye' && alive(h, -.1, 1)) g.emb(c.e2, [B[0], B[1] - R * .5], [R * .85, R * .85], c.D, { uA: env(h, -.1, .1, .5, 1) * .8, uNp: c.petals });
    },
    holy(g, S, t, h) {
      const { c, R, at, body: B } = S, n = [1, 1, 1, 2, 3, 5, 6, 7][c.tier - 1], P = spots(S, n + 1);
      for (let i = 0; i < n; i++) { const u = h - (i ? .05 + i * .075 : 0), p = i ? P[i] : at, L = .55, H = i ? R * 1 : R * 1.6; if (alive(u, -.08, L)) g.fx(5, [p[0], p[1] - H + 6], [R * (i ? .2 : .36), H], i % 2 ? c.D : c.C, { uP1: u < 0 ? .25 : Math.pow(1 - u / L, .8), uA: .85, uSeed: i + 1 }); pop(g, S, p, u, i % 2 ? c.D : c.C, 22 + R * .15); }
      if (alive(h, 0, .8)) { g.fx(10, B, [R * 1.5 * (1 - h / .8), R * 1.5 * (1 - h / .8)], c.C, { uA: 1 }); }
      g.part(12 + 9 * c.tier, 0, c.bit, [at[0], at[1] - R], h + .05, c.mix, { life: 1.5, spread: .45, spd: 420, drag: 1.2, g: 330, sz: 17, str: -2, e: [520, 260], floor: at[1] }, S.z);
    },
    sonic(g, S, t, h) {
      const { c, R, body: B, muzzle: m } = S, n = 3 + Math.round(c.tier * .8), a = Math.atan2(B[1] - m[1], B[0] - m[0]);
      for (let i = 0; i < n; i++) { const u = (h + .42 - i * .075) / .5; if (alive(u, 0, 1)) { const p = [mix(m[0], B[0], u * 1.1), mix(m[1], B[1], u * 1.1)], s = R * (.2 + .8 * u); g.fx(6, p, [s * .38, s], i % 2 ? c.D : c.C, { uR: a, uP1: u * .7, uSeed: i }); if (i % 2 === 0) g.emb(c.e1, [p[0], p[1] - Math.sin(u * 6 + i) * R * .4], [8 + R * .1, 8 + R * .1], c.D, { uFi: 1, uA: 1 - u * u, uR: Math.sin(u * 7) * .4, uNp: c.petals }); } }
      for (let i = 0; i < 2 + c.tier / 3; i++) { const u = h - i * .13; if (alive(u, 0, .5)) g.fx(6, B, [R * 1.25 * ease(u / .45), R * 1.25 * ease(u / .45)], i % 2 ? c.D : c.C, { uP1: u / .5, uSeed: i + 2 }); }
      g.part(10 + 5 * c.tier, 0, c.bit, B, h, c.mix, { life: 1.2, spd: 900, drag: 2, g: -120, sz: 17, str: -2 }, S.z);
    }
  };

  // เส้นตัดคมกริบ ใช้กับท่าฟันระดับสูง
  function cuts(g, S, h, n) {
    if (n <= 0 || h < -.02) return; const { c, R, body: B } = S, r = rng(c.seed + 77);
    for (let i = 0; i < n; i++) { const u = (h - i * .045) / .34, a = c.lean + (i % 2 ? 1 : -1) * (.35 + r() * 1.1), q = [B[0] + (r() - .5) * R * .5, B[1] + (r() - .5) * R * .4], l = R * (1.7 + r() * .9); if (alive(u, 0, 1)) g.fx(29, q, [l, l * .24], i % 2 ? c.D : c.C, { uR: a, uP1: u }); }
  }
  // แกนระเบิดตามธาตุ: ลูกไฟหลายชั้น โดมคลื่น และเปลวที่ยังลุกต่อ
  function burn(g, S, h, f = 1) {
    if (h < 0 || S.q.mute) return; const { c, R, body: B, at } = S, T = c.tier, r = R * (.74 + .05 * T) * f, F = c.fam, hot = /fire|dark|dragon|poison|jade|blood/.test(F);
    if (T > 2 && h < .5) g.fx(28, B, [R * 1.5 * f * ease(h / .4), R * 1.5 * f * ease(h / .4)], c.C, { uP1: h / .5, uSeed: c.runeSeed });
    if (hot) { boom(g, S, B, h, .6 + .09 * T, r * 1.18, c.C, F === 'poison' || F === 'dark' ? .6 : .85, c.runeSeed * 2); if (T > 3) for (const [x, d] of [[-.6, .06], [.62, .1], [.1, .17]]) boom(g, S, [B[0] + x * R, at[1] - R * .28 - (x === .1 ? R * .7 : 0)], h - d, .62, r * .55, c.C, .6, c.runeSeed + x * 9 + 6); }
    else if (h < .5) boom(g, S, B, h, .46 + .04 * T, r * .95, c.C, F === 'earth' ? .8 : .08, c.runeSeed * 2 + 1);
    if (T > 5) boom(g, S, [B[0], B[1] - R * .1], h - .1, .7, r * .8, c.D, .2, c.runeSeed + 9);
    if (/fire|jade|blood|dark/.test(F) && T > 1) flames(g, S, h - .1, 2 + T);
  }
  // เปลวไฟลุกบนพื้นต่อหลังระเบิด
  function flames(g, S, h, n) {
    const { c, R } = S, L = .55 + .13 * c.tier; if (h < 0 || h > L) return; const P = [...spots(S, n)].sort((a, b) => a[1] - b[1]);
    P.forEach((p, i) => { const u = h - (i % 4) * .04, k = env(u, 0, .14, L * .55, L - .05), w = (13 + R * .2) * (.75 + .35 * ((i * 37) % 10) / 10); if (k > 0) g.fx(30, [p[0], p[1] - w * 1.15 + 4], [w, w * 1.35], i % 3 === 2 && c.tier > 4 ? c.D : c.C, { uP1: k, uSeed: i * 1.7 + 1 }); });
  }
  function spikes(g, S, h, n, C, solid) {
    if (S.q.nospike) return;
    const { R, at, c } = S, L = .75 + .09 * c.tier; if (h < 0 || h > L) return; const r = rng(c.seed + 5), A = [];
    for (let i = 0; i < n; i++) { const a = i / n * TAU + r() * .5, d = R * mix(.18, .95, Math.pow(r(), .7)), s = R * mix(.3, .62, r()) * (1.1 - d / R * .35); A.push([at[0] + Math.cos(a) * d, at[1] + Math.sin(a) * d * .62, s, d / R * .16, r() * 9, Math.cos(a) * .32]); }
    A.sort((a, b) => a[1] - b[1]); for (const [x, y, s, w, sd, tilt] of A) { const u = h - w; if (u > 0) g.fx(15, [x + tilt * s, y - s * .92], [s * .36, s], C, { uP1: ease(u / .16) * (1 - sm(L - .3, L, h) * .9), uP2: solid, uSeed: sd, uR: tilt, uA: 1 - sm(L - .22, L, h) }); }
  }
  // เอฟเฟกต์ธาตุที่สองซ้อนเข้ามาตั้งแต่ระดับ 5
  function second(g, S, h) {
    const { c, R, at, body: B } = S, u = h - .16, F = c.fam2, C = c.D, s = .5 + .06 * c.tier; if (u < 0) return;
    if (F === 'volt') { const tick = Math.floor(u * 18); if (u < .55) { for (let i = 0; i < c.tier; i++) { const q = rng(tick * 7 + i * 3), a = q() * TAU; bolt([B[0] + Math.cos(a) * R * .25, B[1] + Math.sin(a) * R * .2], [B[0] + Math.cos(a) * R * 1.1, B[1] + Math.sin(a) * R * .85], tick * 5 + i, 2.6, 2, 1 - u / .55); } g.bolts(verts, C); } }
    else if (/ice|earth/.test(F)) spikes(g, { ...S, R: R * .8, c: { ...c, seed: c.seed + 40 } }, u, 3 + c.tier, C, F === 'earth' ? .7 : 0);
    else if (/wind|water/.test(F)) { if (u < .7) g.fx(13, [B[0], B[1] + 10], [R * 1.25, R * .7], C, { uP1: u / .7, uSeed: 5 }); }
    else if (/star|moon|holy|gold|heal/.test(F)) { if (u < .7) { g.fx(10, B, [R * 1.35 * (1 - u / .7), R * 1.35 * (1 - u / .7)], C, { uA: .9, uR: .78 }); g.fx(5, [at[0], at[1] - R], [R * .2, R * 1.15], C, { uP1: 1 - u / .7, uA: .55, uSeed: 6 }); } }
    else boom(g, S, [B[0], B[1] - 6], u, .7, R * s, C, .35, c.runeSeed + 4);
    g.part(8 + 5 * c.tier, 0, c.bit2, B, u, [C[0], C[1]], { life: 1.2, spd: 1250, drag: 2.1, g: 420, sz: 16, str: -2 }, S.z);
  }

  // พื้น: วงเวทเฉพาะสกิล รอยแตก และวงคลื่น
  function floor(g, S, t, h) {
    const { c, at, R, rune: rr } = S, T = c.tier, hit = c.kind === 'hit';
    if (T > 1 && !(S.q.ring && !hit && Math.hypot(at[0] - S.foot[0], at[1] - S.foot[1]) < 20)) { const a = hit ? env(t, 0, S.contact * .3, S.contact + .1 + .04 * T + (S.hits - 1) * S.gap, S.contact + .3 + .07 * T + (S.hits - 1) * S.gap) : env(t, 0, S.contact * .35, S.contact + .5, S.contact + 1); if (a > 0) { const o = { uP1: sm(0, Math.max(.2, S.contact * .7), t), uA: a * (.75 + .05 * T), uSeed: c.runeSeed, uQ: c.rune }; g.fx(1, at, [rr, rr * .7071], T > 4 ? c.mix : c.C, o); if (T > 2) g.emb(c.e1, at, [rr * .46, rr * .325], c.C, { uA: a * .9, uP1: o.uP1, uNp: c.petals }); if (T > 6) g.fx(1, at, [rr * .62, rr * .438], c.D, { ...o, uQ: [c.rune[0] + 1, 1, 0, -c.rune[3]], uSeed: c.runeSeed + 2, uA: a * .7 }); } }
    if (T > 5 && !S.q.ring) { const a = env(t, 0, S.contact * .3, S.contact, S.contact + .35), f = S.foot; if (hit) g.fx(1, f, [40, 28], c.D, { uP1: sm(0, S.contact * .5, t), uA: a * .8, uQ: [c.rune[0], 1, 0, -1], uSeed: 4 }); }
    if (!hit || h < 0) return;
    if (h < .55) g.fx(6, at, [R * (.2 + 1.05 * ease(h / .5)), R * .7 * (.2 + 1.05 * ease(h / .5))], c.C, { uP1: h / .55, uSeed: 4 });
    if (T > 3 && !/star|wind|water|moon|holy|heal/.test(c.fam)) g.fx(4, at, [R * 1.12, R * .8], c.C, { uP1: Math.exp(-h * .95), uP2: ease(h / .22), uA: 1 - sm(S.tail - .6, S.tail, h), uSeed: c.runeSeed });
  }
  // ท้องฟ้า: ระดับ 6 ขึ้นไป
  function sky(g, S, t, h) {
    const { c, at, R } = S, T = c.tier; if (T < 6) return; const a = env(t, S.contact * .15, S.contact * .7, S.contact + .55, S.contact + 1.15), y = Math.max(44, at[1] - 235), F = c.fam; if (a <= 0) return;
    if (/volt|wind|water|poison/.test(F) || c.sky === 2 && F !== 'holy') g.fx(8, [at[0], y - 6], [R * 2.7, 66], /volt|wind|water/.test(F) ? c.C : c.D, { uP1: h >= 0 ? .8 * Math.exp(-h * 2.5) : .25, uA: a * .92 });
    if (/ice|moon|heal|star|leaf/.test(F)) g.fx(27, [at[0], y + 34], [R * 2.3, 92], c.mix, { uA: a * .85, uSeed: c.runeSeed * .37 });
    if (/dark|blood/.test(F) && T > 6) g.fx(7, [at[0], y + 8], [58 + T * 3, 58 + T * 3], c.mix, { uR: .25, uA: a }); else if (T > 6 || /fire|dragon|holy|gold|steel|earth|jade/.test(F)) { g.fx(1, [at[0], y + 10], [R * 1.05, R * .36], c.mix, { uP1: sm(0, S.contact * .8, t), uA: a, uQ: [c.rune[0], c.rune[1], 2, -c.rune[3]], uSeed: c.runeSeed + 1 }); if (T > 6) g.emb(c.e1, [at[0], y + 10], [R * .5, R * .18], c.C, { uA: a, uNp: c.petals }); }
  }
  function charge(g, S, t) {
    if (S.leap) return;
    const { c, muzzle: m } = S, T = c.tier, end = c.shot || S.q.storm || S.q.force ? S.contact - S.fly : S.contact, ch = env(t, 0, end * .45, end * .85, end + .08), s = 15 + 5.5 * T;
    if (c.near) { // ใกล้: พลังไหลเข้าตัว แล้วคมอาวุธวาบก่อนฟัน ไม่มีลูกพลังพุ่งออก
      const b = [S.foot[0], S.foot[1] - 30], w = env(t, S.contact - .3, S.contact - .1, S.contact - .04, S.contact + .06); if (w > 0) { g.fx(10, m, [s * 1.5 * w, s * .8 * w], c.C, { uA: w * 1.2, uR: c.lean }); g.fx(0, m, [s * w, s * w], c.C, { uA: w * .7 }); }
      if (T > 3 && ch > 0) { g.fx(0, b, [34 + T * 3, 42 + T * 3], c.C, { uA: ch * .5 }); g.part(14 + 12 * T, 0, 0, S.foot, t, c.C, { life: end * .8, spread: end * .6, spd: 240, ang: [-1.57, .7], drag: .8, g: -320, sz: 5, str: .014, e: [230, 60] }, .2); if (T > 5) g.fx(30, [b[0], b[1] - 4], [30 + T * 2, 48 + T * 3], c.mix, { uP1: ch * .85, uA: ch * .7, uSeed: c.runeSeed }); }
      return;
    }
    if (ch <= 0) return;
    g.part(24 + 22 * T, 1, 0, m, t, T > 4 ? c.mix : c.C, { life: end * .55, spread: end * .5, spd: 170 + 28 * T, sz: 5, str: .018 }, .2); g.fx(0, m, [s * 1.2, s * 1.2], c.C, { uA: ch * .9 });
    const gun = /^(gun|bow)/.test(c.arm);
    if (gun && T > 5) { // อาวุธวิญญาณเรียงกันรอบผู้ยิง
      const n = c.arm[0] === 'b' && T < 8 ? 1 : T - 3, a = Math.atan2(S.body[1] - m[1], S.body[0] - m[0]); for (let i = 0; i < n; i++) { const q = (i - (n - 1) / 2), p = [m[0] - S.dir * (10 + Math.abs(q) * 7) , m[1] - 20 + q * 17]; g.obj(c.arm, p, n === 1 ? 40 : 21, i % 2 ? c.D : c.C, { to: a, uA: ch * .95, uGl: 1.8, flip: false }); }
    } else if (!c.obj || T > 4) g.fx(31, m, [s * .62 * ch, s * .62 * ch], c.C, { uSeed: c.runeSeed });
    if (T > 1) g.fx(10, m, [s * ch, s * ch], c.C, { uA: ch * .8 });
    if (T > 3 && !gun && !S.q.nomark) g.emb(c.e2, m, [s * .8, s * .8], c.D, { uA: ch * .8, uR: t * 1.4 * c.spin, uNp: c.petals });
    const f = t - end; if (/bullet/.test(c.obj) && alive(f, 0, .12)) { const a = Math.atan2(S.body[1] - m[1], S.body[0] - m[0]); g.fx(18, [m[0] + Math.cos(a) * 16, m[1] + Math.sin(a) * 16], [30, 11], COL.fire, { uR: a, uP1: .5 + f * 4 }); g.fx(10, m, [34, 34], COL.gold, { uA: 1 - f / .12 }); }
  }
  // ของที่พุ่งจากผู้ใช้ไปหาเป้าหมาย จำนวนเท่ากับจำนวนครั้งที่โจมตีจริง
  function travel(g, S, t) {
    const { c, muzzle: a, body: b } = S, T = c.tier, s = t - (S.contact - S.fly), d = Math.hypot(b[0] - a[0], b[1] - a[1]); if (S.air || S.q.noshot) return; if (c.wave) { bladeWave(g, S, t); return; } if (S.q.storm) { stormShot(g, S, t); return; } if (d < 24 || s < 0 || /rain|beam|breath|sonic|storm/.test(c.move) && S.hits < 2 && !S.q.force) return;
    g.part(40 + 24 * T, 2, 0, a, s, c.C, { to: b, spread: S.fly, life: .5, spd: 90, drag: 1.6, g: /fire|star|dark/.test(c.fam) ? -60 : 80, sz: 6, str: .014, e: [34, 34] }, .2);
    const many = S.hits > 1, G2 = many ? S.gap : .055; if (t >= S.contact + .3 + (S.hits - 1) * S.gap) return; const n = many ? S.hits : T > 6 ? 3 : T > 4 && !c.obj ? 2 : 1, z = ((c.obj === 'chest' ? 30 : c.obj === 'bag' ? 22 : c.obj ? 15 : 11) + 2.6 * T) * (S.q.size || 1), spinning = /bomb|coin|shuriken|stone|bag|flask|chest/.test(c.obj);
    for (let i = 0; i < n; i++) {
      const s2 = s - i * G2, b = many ? S.strikes[i % S.strikes.length] : S.body; if (many && alive(s2, 0, .13)) { const q = Math.atan2(b[1] - a[1], b[0] - a[0]); g.fx(10, a, [36, 36], c.obj === 'bullet' ? COL.gold : c.C, { uA: 1 - s2 / .13 }); g.fx(18, [a[0] + Math.cos(q) * 18, a[1] + Math.sin(q) * 18], [32, 12], c.obj === 'bullet' ? COL.fire : c.C, { uR: q, uP1: .5 + s2 * 4 }); }
      const k = Math.pow(clamp(s2 / S.fly), 1.4); if (k <= 0 || k >= 1) continue; const lob = spinning && c.obj !== 'shuriken' ? 46 : 0, off = i ? (i % 2 ? 1 : -1) * (10 + 5 * i) : c.lean * 12, at = q => [mix(a[0], b[0], q), mix(a[1], b[1], q) + Math.sin(q * Math.PI) * (off - lob)], p = at(k), p2 = at(Math.min(1, k + .03)), an = Math.atan2(p2[1] - p[1], p2[0] - p[0]), C = i % 2 && T > 4 ? c.D : c.C;
      if (c.move === 'blade') { g.fx(12, p, [z * 2.1, z * 2.5], C, { uP1: .42, uR: an, uSeed: i }); g.fx(18, [p[0] - Math.cos(an) * z * 2, p[1] - Math.sin(an) * z * 2], [z * 3, z * 1.3], C, { uR: an, uP1: .75, uA: .7 }); continue; }
      g.fx(0, p, [z * 2.1, z * 2.1], C, { uA: c.obj ? .45 : .9 }); const bk = c.obj ? z * .9 : 0; g.fx(/fire|dark|jade|blood|dragon|poison/.test(c.fam) ? 20 : 18, [p[0] - Math.cos(an) * (z * 1.9 + bk), p[1] - Math.sin(an) * (z * 1.9 + bk)], [z * 2.5, z * (c.obj ? .8 : 1.05)], C, /fire|dark|jade|blood|dragon|poison/.test(c.fam) ? { uR: an + Math.PI, uP1: 1.2, uP2: -.3, uSeed: i } : { uR: an, uP1: .78 });
      if (S.q.star && g.flip('star4', p, [z * 1.7, z * 1.7], 0, C, { uR: t * 22 + i, uGl: .3, uBr: 1.2 })) continue; if (S.q.force) { const tk = Math.floor(t * 20); for (let q = 0; q < 4; q++) { const w = rng(tk * 7 + q + i * 13), e = w() * TAU, l = z * (1.6 + w() * 1.6); bolt(p, [p[0] + Math.cos(e) * l, p[1] + Math.sin(e) * l], tk * 5 + q, 2.4, 2, .9); } g.bolts(verts, c.C); }
      if (!c.obj || !g.obj(c.obj, p, z * (c.obj === 'arrow' ? 1.5 : 1.05), C, spinning ? { uR: t * (c.obj === 'shuriken' ? 24 : 9) + i, uGl: 1.4 } : { to: an, uGl: 1.4 })) g.fx(31, p, [z * 1.15, z * 1.15], C, { uSeed: i });
      if (T > 5) for (const q of [-1, 1]) { const w = at(Math.max(0, k - .04)); g.fx(31, [w[0], w[1] + q * Math.sin(k * 26 + i) * z * 1.5], [z * .36, z * .36], c.D, { uSeed: q + 3 }); }
    }
  }

  function impact(g, S, t, h) {
    const { c, R, at, body: B } = S, T = c.tier;
    if (S.hits > 1) { volley(g, S, t, h); h -= (S.hits - 1) * S.gap; } if (S.q.mute) { if (h > 0 && h < .6) for (let i = 0; i < 2; i++) g.fx(6, at, [R * (1.2 + .4 * i) * ease(h / .5), R * (.8 + .28 * i) * ease(h / .5)], i ? c.D : c.C, { uP1: h / .6, uSeed: i }); } else HIT[c.move](g, S, t, h); if (h < 0) return;
    if (c.soft) { g.fx(0, B, [R * 1.3, R * 1.3], c.C, { uA: .5 * Math.exp(-h * 3) }); g.part(20 + 18 * T, 0, c.bit, B, h, c.mix, { life: 1.1, spd: 520, drag: 2, g: -60, sz: 14, str: -2 }, S.z); const a = env(h, .02, .16, .6, 1), s = 15 + T * 3; if (/duel/.test(c.obj)) g.obj('duel', [B[0], Math.max(24, B[1] - 46)], s * 1.1, c.C, { uA: a }); else if (T > 1) g.emb(c.e1, [B[0], Math.max(24, B[1] - 46)], [s, s], c.mix, { uA: a, uNp: c.petals }); return; }
    g.fx(0, B, [R * 1.5, R * 1.35], c.C, { uA: (.55 + .06 * T) * Math.exp(-h * 6.5) }); g.fx(10, B, [R * 1.15 * Math.exp(-h * 3), R * 1.15 * Math.exp(-h * 3)], c.C, { uA: 1.2 * Math.exp(-h * 6) });
    g.part(50 + 62 * T, 0, 0, B, h, c.C, { life: .5 + .07 * T, spd: 1150 + 130 * T, ang: /water|earth|volt/.test(c.fam) ? [-1.57, 2.6] : [0, TAU], drag: 3.1, g: 850, sz: 6, str: .018, floor: at[1] }, S.z);
    if (T > 2) g.part(6 + 6 * T, 0, c.bit, B, h, c.mix, { life: 1.1, spd: 1100, drag: 2.3, g: 520, sz: 15, str: -2, e: [80, 80], floor: at[1] }, S.z);
    if (T > 4 && !S.q.mute) second(g, S, h);
    if (T > 3) { // ตราประจำสกิลลอยเหนือเป้าหมาย
      const a = env(h, .02, .16, .4 + .05 * T, .8 + .07 * T), s = (17 + R * .3) * (1 + .15 * ease(h / .3)), y = Math.max(40, B[1] - 40 - R * .42); g.fx(0, [B[0], y], [s * 1.4, s * 1.4], c.D, { uA: a * .5 }); g.emb(c.e1, [B[0], y], [s, s], c.mix, { uA: a * 1.1, uP1: clamp(h / .3), uNp: c.petals });
      if (T > 5) for (let i = 0, n = T - 2; i < n; i++) { const q = i / n * TAU + h * 2.6 * c.spin, p = [at[0] + Math.cos(q) * R * 1.02, at[1] - 16 + Math.sin(q) * R * .62]; g.emb(c.e2, p, [7 + T, 7 + T], c.D, { uA: a, uNp: c.petals }); }
    }
    if (T > 4 && !S.q.mute && !/meteor|rain/.test(c.move)) g.fx(28, B, [R * 1.9 * ease(h / .5), R * 1.9 * ease(h / .5)], c.D, { uP1: Math.min(1, h / .55), uSeed: 4 });
    if (T > 6) { // จังหวะปิดท้าย
      const u = S.q.mute ? -1 : h - S.finale; if (u > 0) { g.fx(0, B, [R * 1.7, R * 1.5], c.D, { uA: 1 * Math.exp(-u * 6) }); if (u < .6) { g.fx(28, B, [R * 2.3 * ease(u / .5), R * 2.3 * ease(u / .5)], c.mix, { uP1: u / .6, uSeed: 8 }); g.fx(6, at, [R * 1.9 * ease(u / .5), R * 1.3 * ease(u / .5)], c.D, { uP1: .2 + u, uA: .7, uSeed: 8 }); for (const q of [c.lean, c.lean + 1.57]) g.fx(29, B, [R * 2.6, R * .5], c.mix, { uR: q, uP1: u / .6 }); g.fx(10, B, [R * 2 * (1 - u / .6), R * 1.2 * (1 - u / .6)], c.mix, { uA: 1.1 }); g.emb(c.e1, B, [R * (.7 + u), R * (.7 + u)], c.C, { uA: (1 - u / .6) * 1.2, uNp: c.petals }); } boom(g, S, B, u, .8, R * (T > 7 ? 1.05 : .85), T > 7 ? c.mix : c.D, .4, c.runeSeed + 20); g.part(T > 7 ? 520 : 320, 0, 0, B, u, c.D, { life: 1.1, spd: 2000, drag: 2.8, g: 500, sz: 6.5, str: .018, floor: at[1] }, S.z); }
      g.part(40 + 14 * T, 0, 0, at, h - .15, c.mix, { life: 1.6, spread: .8, spd: 170, ang: [-1.57, 1.8], drag: .8, g: -150, sz: 5.5, str: .006, e: [520, 200] }, S.z);
    }
    for (const p of S.others) { g.fx(0, p, [48, 48], c.C, { uA: .9 * Math.exp(-h * 7) }); g.part(26 + 5 * T, 0, 0, p, h, c.C, { life: .6, spd: 1100, drag: 3.2, g: 700, sz: 5.5, str: .018 }, .2); }
  }

  // ฟื้นฟู โล่ เสริมพลัง แปลงร่าง คืนชีพ
  function aura(g, S, t, h) {
    const { c } = S, T = c.tier, v = c.move, a = env(t, S.contact * .4, S.contact, S.contact + .4 + .04 * T, S.contact + .95 + .05 * T);
    for (const p of S.targets) {
      const s = 30 + T * 3.4, ft = [p[0], p[1] + 32], H = 40 + T * 9;
      g.fx(5, [p[0], ft[1] - H], [s * .75, H], c.C, { uP1: a, uA: a * (v === 'revive' || v === 'form' ? .5 : .26), uSeed: 3 }); g.fx(0, p, [s * 1.6, s * 1.7], c.C, { uA: a * .5 });
      if (v === 'shield' && T > 1 && !S.q.shield) g.obj('shield', [p[0] + S.dir * 4, p[1] + 2], (25 + T * 2.6) * (.7 + .3 * ease((t - S.contact * .55) / .3)), T > 4 ? c.mix : c.C, { uA: env(t, S.contact * .55, S.contact * .9, S.contact + .55, S.contact + 1) * .8, uGl: 1.6 });
      if (v === 'shield') { const up = clamp((t - S.contact * .5) / .6), q = 34 + T * 4.5; g.fx(14, [p[0], p[1] - 2], [q, q * 1.12], T > 4 ? c.mix : c.C, { uP1: up, uA: a }); for (let i = 0; i < T - 2; i++) { const o = i / (T - 2) * TAU + t * 1.7 * c.spin; g.emb(i % 2 ? c.e2 : c.e1, [p[0] + Math.cos(o) * q * 1.12, p[1] + 6 + Math.sin(o) * q * .42], [8 + T, 8 + T], i % 2 ? c.D : c.C, { uFi: 1, uA: a, uNp: c.petals }); } }
      if (v === 'buff' || v === 'form') { for (let i = 0; i < 2 + T / 2; i++) { const u = (t * 1.1 + i / (2 + T / 2)) % 1; g.fx(6, [p[0], ft[1] - u * H * 1.5], [s * (1.05 - .35 * u), s * .42 * (1.05 - .35 * u)], i % 2 ? c.D : c.C, { uP1: .2 + u * .5, uA: a, uSeed: i }); } if (T > 2) g.fx(30, [p[0], p[1] - 14], [s * 1.15, s * 1.5], c.mix, { uP1: a, uA: a * .75, uSeed: c.runeSeed }); }
      if (v === 'form') { boom(g, S, p, h, .8, 40 + T * 7, c.C, .7, c.runeSeed); boom(g, S, p, h - .12, .8, 32 + T * 6, c.D, .3, c.runeSeed + 3); }
      if (v === 'revive') { g.emb(E.wings, [p[0], p[1] - 12], [s * 1.7, s * 1.35], c.mix, { uA: a, uP1: clamp(h / .3 + .5), uFi: T > 6 ? 1 : 0 }); }
      if (h > 0) { g.fx(10, p, [s * 1.6 * Math.exp(-h * 2), s * 1.6 * Math.exp(-h * 2)], c.C, { uA: Math.exp(-h * 4) }); if (h < .6) g.fx(6, ft, [s * 1.7 * ease(h / .5), s * 1.1 * ease(h / .5)], c.D, { uP1: h / .6, uSeed: 7 }); }
      if (c.obj === 'wings') g.obj('wings', [p[0], p[1] - 14], s * 2.1, c.C, { uA: a, uGl: 1.8 }); const y = Math.max(26, p[1] - 44 - T * 3), e = 13 + T * 2.6, thing = c.obj === 'wings' ? 'crest' : /duel|coin|flask|bag|stone/.test(c.obj) ? c.obj : ''; if (!thing || !g.obj(thing, [p[0], y - 5 * ease(h)], e * 1.1, c.C, { uA: a, uR: thing === 'flask' ? Math.sin(t * 5) * .35 : 0, uGl: 1.5 })) g.emb(c.e1, [p[0], y - 5 * ease(h)], [e, e], c.mix, { uA: a * 1.1, uP1: clamp((t - S.contact * .6) / .35), uNp: c.petals });
      if (T > 4 && v !== 'shield') for (let i = 0; i < T - 1; i++) { const o = i / (T - 1) * TAU + t * 2 * c.spin; g.emb(c.e2, [p[0] + Math.cos(o) * s * 1.35, p[1] + 14 + Math.sin(o) * s * .5], [6 + T * .8, 6 + T * .8], c.D, { uA: a, uNp: c.petals }); }
      g.part(40 + 16 * T, 0, 0, ft, t - S.contact * .35, c.C, { life: .95, spread: .7, spd: 260, ang: [-1.57, .7], drag: .7, g: -260, sz: 6, str: .012, e: [260, 70] }, .2);
      g.part(6 + 4 * T, 0, c.bit, v === 'heal' || v === 'revive' ? [p[0], p[1] - 40] : ft, t - S.contact * .4, c.mix, v === 'heal' || v === 'revive' ? { life: 1.4, spread: .5, spd: 160, drag: 1, g: 190, sz: 16, str: -2, e: [420, 160], floor: ft[1] } : { life: 1.1, spread: .5, spd: 210, ang: [-1.57, 1], drag: .8, g: -170, sz: 15, str: -2, e: [230, 60] }, .2);
    }
    if (T > 5) second(g, { ...S, body: S.targets[0], R: 26 + T * 4 }, h - .05);
  }

  // ---------- เสริมภาพลำดับเฟรมชุด Unity ของเกม เฉพาะสกิลน้ำ/น้ำแข็งในตารางนี้ ----------
  // สกิลที่ไม่อยู่ในตารางใช้เอฟเฟกต์วาดใหม่ล้วน  เพิ่ม/ลบได้: crystal ผลึก  frost ระเบิดน้ำแข็ง  mist หมอกหิมะ  ring วงน้ำวน  splash น้ำแตก  tide วงแหวนน้ำ  circle วงเวท
  const UNITY = {
    mg_ice: 'frost', ice_p2: 'frost', ice_m1: 'mist', ice_st: 'mist', ice_aoe: 'mist frost', mg_blizzard: 'mist frost circle', s_yeti: 'mist crystal', s_wendigo: 'crystal mist', ms_mage20: 'crystal mist circle', s_frost_lich: 'crystal circle',
    aurora_spear: 'crystal frost', solar_cryostag_s2: 'crystal frost', solar_cryostag_s4: 'mist circle', solar_cryostag_s5: 'crystal mist', solar_cryostag_s6: 'circle mist',
    water_p2: 'splash', water_m2: 'splash', whirlpool_dot: 'ring splash', s_kappa: 'splash', s_kelpie: 'ring splash', s_naga: 'splash circle', s_kraken: 'ring splash', s_bunyip: 'ring', mist_sig_infinite_sea_serpent: 'ring splash tide',
    solar_thalassyr_s1: 'splash', solar_thalassyr_s3: 'tide circle', solar_thalassyr_s4: 'ring tide', solar_thalassyr_s6: 'splash circle', sinthurin_returning_trident: 'splash ring', sinthurin_ebb_bell: 'tide', sinthurin_mind_reflection: 'ring'
  };
  const uses = (id, k) => (' ' + (UNITY[id] || '') + ' ').includes(' ' + k + ' ');
  // บนพื้น: วงเวท วงน้ำวน และวงแหวนน้ำ แบนตามมุมกล้องของสนาม
  function unityFloor(g, S, t, h) {
    const { c, at, R, rune: rr } = S, id = S.id, hit = c.kind === 'hit', T = c.tier; if (!UNITY[id]) return;
    if (uses(id, 'circle')) { const e = S.contact + .75, k = t / e, s = Math.max(rr, R) * 1.18; if (k < 1) g.flip(/ice/.test(c.fam) ? 'iceCircle' : 'waterCircle', at, [s, s], k * 27, c.C, { uBr: 1.1, uGl: .35 }); }
    if (uses(id, 'ring')) { const n = T > 5 ? 3 : 2; for (let i = 0; i < n; i++) { const u = h + .3 - i * .13, L = 1.15 + .05 * T, s = R * (.55 + .42 * i) * (.6 + .4 * ease(u / .4)); if (alive(u, 0, L)) g.flip('ring', at, [s * 1.35, s * .86], u / L * 31 + i * 5, c.C, { uA: env(u, 0, .16, L * .6, L), uR: 0, uTi: .25, uBr: 1.5, uGl: .8 }); } }
    if (uses(id, 'tide')) for (let i = 0; i < 2 + (T > 6); i++) { const u = h - i * .2 + (hit ? 0 : .25), L = .95; if (alive(u, 0, L)) { const s = Math.max(R, 46) * (.4 + 1.05 * ease(u / L)); g.flip('tide', at, [s * 1.25, s * .8], u / L * 31, c.C, { uA: env(u, 0, .08, L * .5, L), uBr: 1.2, uGl: .5, uTi: .15 }); } }
  }
  // ด้านหน้า: ผลึกงอกตามช่องที่โดน น้ำแตก ระเบิดน้ำแข็ง และหมอกที่ค้างหลังกระทบ
  function unityFront(g, S, h) {
    const { c, at, R, body: B } = S, id = S.id, T = c.tier; if (!UNITY[id] || h < -.05) return;
    if (uses(id, 'mist')) { const n = 2 + Math.round(T * .6), P = spots(S, n), L = 1.15 + .08 * T; for (let i = 0; i < n; i++) { const u = h - (i % 4) * .06, p = P[i], s = (24 + R * .42) * (.7 + .5 * clamp(u / L)); if (alive(u, 0, L)) g.flip('mist', [p[0] + (p[0] - at[0]) * .25 * clamp(u / L), p[1] - s * .32 - u * 9], [s * (i % 2 ? -1 : 1), s], 3 + u / L * 27, c.C, { uA: .62 * env(u, 0, .12, L * .35, L), uTi: .12, uGl: .1 }); } }
    if (uses(id, 'frost')) { const L = .55, n = Math.min(S.cells.length, T > 3 ? 4 : 2), P = n > 1 ? spots(S, n) : [at]; P.forEach((p, i) => { const u = h - i * .06, s = i || n < 2 ? R * 1.25 : R * 1.4; if (alive(u, 0, L)) g.flip('frost', [p[0], p[1] - s * .34], [s * (i % 2 ? -1 : 1), s], 1 + u / L * 21, c.C, { uBr: 1.15, uGl: .4 }); }); }
    if (uses(id, 'splash')) { const L = .44 + .02 * T, s = R * 1.12 * (.72 + .4 * ease(h / .3)); if (alive(h, 0, L)) g.flip('splash', [B[0], B[1] - R * .06], [s * S.dir, s], h / L * 15, c.C, { uA: .82 * env(h, -.01, .02, L * .3, L), uTi: .5, uBr: 1.05, uGl: .3 }); }
    if (uses(id, 'crystal')) { // กลุ่มผลึก: ก้อนใหญ่กลางเป้า ก้อนรองล้อมตามพื้นที่
      const n = Math.max(1, T - 3), L = 1.25 + .07 * T, r = rng(c.seed + 21), Q = [[at[0], at[1] + 6, R * 1.02, 0]]; for (let i = 1; i < n; i++) { const a = (i / (n - 1)) * TAU + c.lean, d = R * .74; Q.push([at[0] + Math.cos(a) * d, at[1] + Math.sin(a) * d * .6 + 4, R * (.42 + r() * .22), .05 + r() * .12]); }
      Q.sort((a, b) => a[1] - b[1]).forEach(([x, y, s, w], i) => { const u = h - w; if (alive(u, 0, L)) g.flip('crystal', [x, y - s * .3], [s * (i % 2 ? -1 : 1), s], 1 + u / L * 28, c.C, { uBr: .92, uGl: .06, uTi: .06 }); });
    }
  }
  // ---------- ท่าที่ต้องรักษาเอกลักษณ์เดิม ----------
  // โจมตีหลายครั้ง: แต่ละครั้งมาคนละทิศ เว้นจังหวะให้ตัวเลขความเสียหายขึ้นทีละตัว ครั้งสุดท้ายปิดด้วยท่าเต็ม
  const slashGap = n => n > 6 ? Math.max(110, 1560 / n) : n > 4 ? 260 : 300; // มิลลิวินาทีจริง
  // ท่าที่ยิงหรือตกจากฟ้า: ปล่อยนัดละ 0.5 วินาที แต่ละนัดบินด้วยความเร็วเดิมของมัน เลขขึ้นตรงนัดนั้น (หน่วยเวลาเอฟเฟกต์ เดินเร็ว 1.4 เท่าของเวลาจริง)
  const SHOT = .5 * 1.4, flies = sk => /projectile|sky/.test(sk?.delivery || ''), shotGap = sk => flies(sk) && sk.raw?.hits > 1 ? SHOT : 0; let shown = { gap: 0, span: 0 };
  const hitGap = (n, sk) => flies(sk) ? SHOT / 1.4 * 1000 : slashGap(n); // จังหวะของตัวเลข ใช้ร่วมกับหน้าเกม
  function volley(g, S, t, h) {
    const { c, R } = S, T = c.tier, n = S.hits;
    for (let i = 0; i < n - 1; i++) {
      const u = h - i * S.gap, p = S.strikes[i % S.strikes.length], a = c.lean + i * 2.399 * c.spin, C = i % 2 ? c.D : c.C, r = R * .92; if (u < -.2 || u > .75) continue;
      if (c.near) {
        const k = (u + .05) / .46; if (alive(k, 0, 1)) { g.fx(12, p, [r * 1.25, r * (i % 2 ? .72 : .95)], C, { uP1: k, uR: a, uSeed: i + c.runeSeed }); g.fx(29, p, [r * 2.1, r * .5], C, { uR: a + .5, uP1: k }); }
        if (/claw|bite/.test(c.move) && alive(u, -.02, .5)) g.fx(26, p, [r, r], C, { uP1: clamp((u + .02) / .15), uP2: i % 2 ? -1 : 1, uA: 1 - sm(.2, .5, u), uR: a * .3 });
        const th = c.obj && !/duel|shield/.test(c.obj) ? c.obj : c.arm; if (th && alive(u, -.14, .2)) { const d = R * mix(-1.7, 1.5, ease((u + .14) / .34)), q = [p[0] + Math.cos(a) * d, p[1] + Math.sin(a) * d * .75]; g.fx(18, [q[0] - Math.cos(a) * 22, q[1] - Math.sin(a) * 22], [44, 13], C, { uR: a, uP1: .72, uA: .8 }); g.obj(th, q, 17 + R * .2, C, { to: a, uA: env(u, -.14, -.08, .08, .2), uGl: 1 }); }
      }
      pop(g, S, p, u, C, 26 + r * .45); if (u > 0) { g.fx(0, p, [r * 1.2, r * 1.1], C, { uA: (c.near ? .22 : .55) * Math.exp(-u * 9) }); g.fx(10, p, [r * .95 * Math.exp(-u * 5), r * .95 * Math.exp(-u * 5)], C, { uA: 1.1 * Math.exp(-u * 8) }); if (T > 4) g.part(60 + 14 * T, 0, 0, p, u, C, { life: .5, spd: 1300, drag: 3, g: 700, sz: 6, str: .018, floor: S.at[1] }, S.z); if (!c.near) boom(g, S, p, u, .5, r * .55, C, .5, i * 3 + 2); if (!c.near && alive(u, 0, .45)) g.fx(28, p, [r * 1.15 * ease(u / .4), r * 1.15 * ease(u / .4)], C, { uP1: u / .45, uSeed: i }); }
    }
  }

  // พุ่งขึ้นฟ้า แตกกลางอากาศ แล้วลูกย่อยโปรยลงทุกช่อง (จังหวะขึ้น แตก ตก ใช้ค่าเดิมของเกม)
  const airPath = (sky, at, p) => { const w = 74.5, dx = p[0] - at[0], dy = p[1] - at[1], back = dy < -w * .25, front = dy > w * .25, ax = sky[0] + dx * (back ? 1.94 : front ? .6 : 1.71), ay = sky[1] + w * (back ? -.52 : front ? .41 : dx ? -.24 : .28), bx = sky[0] + dx * (back ? 1.53 : front ? .86 : 1.66), by = sky[1] + w * (back ? .58 : front ? 1.17 : .85); return q => { const u = 1 - q, a = u * u * u, b = 3 * u * u * q, c = 3 * u * q * q, d = q * q * q; return [a * sky[0] + b * ax + c * bx + d * p[0], a * sky[1] + b * ay + c * by + d * (p[1] - 11)]; }; };
  function airburst(g, S, t, h) {
    const { c, R, at, muzzle: m, air } = S, T = c.tier, { rise, split, fall, gap } = air, sky = S.sky ||= [at[0], Math.max(68, Math.min(at[1] - 172, S.foot[1] - 118))], flame = /fire|dragon|dark|jade|blood|poison/.test(c.fam), C = c.C, thing = c.obj && !/chest|bag/.test(c.obj) ? c.obj : /chest|bag/.test(c.obj) ? 'coin' : '';
    const up = h + rise + split + fall; // ช่วงขึ้น: หัวพลังใหญ่ มีหางยาวและดาวหมุนนำหน้า
    if (alive(up, 0, rise)) { const k = up / rise, f = q => [mix(m[0], sky[0], q), mix(m[1], sky[1], Math.pow(q, .8))], p = f(k), p2 = f(Math.min(1, k + .03)), an = Math.atan2(p2[1] - p[1], p2[0] - p[0]), z = 15 + 3 * T; g.fx(0, p, [z * 2.8, z * 2.8], C, { uA: 1 }); g.fx(flame ? 20 : 18, [p[0] - Math.cos(an) * z * 3, p[1] - Math.sin(an) * z * 3], [z * 4, z * 1.35], C, flame ? { uR: an + Math.PI, uP1: 1.2, uP2: -.3, uSeed: 2 } : { uR: an, uP1: .8 }); if (!c.obj || !g.obj(c.obj === 'coin' ? 'chest' : c.obj, p, z * 1.7, C, c.obj === 'arrow' ? { to: an } : { uR: t * 9 })) g.fx(31, p, [z * 1.7, z * 1.7], C, { uSeed: 3 }); g.fx(10, p, [z * 3.4, z * 2.6], C, { uR: k * 5, uA: 1 }); g.emb(E.star, p, [z * 1.9, z * 1.9], c.D, { uR: t * 6, uNp: 5, uA: .8 }); g.part(90, 0, 0, p, .1 + up * .4, c.mix, { life: .5, spread: .3, spd: 260, g: 260, sz: 6, str: .014 }, S.z); }
    const b = h + split + fall; // แตกกลางฟ้า
    if (b > 0) { const s = 58 + 9 * T; g.fx(0, sky, [s * 2.2, s * 2], c.mix, { uA: 1.5 * Math.exp(-b * 6) }); if (b < .6) { g.fx(28, sky, [s * 1.9 * ease(b / .5), s * 1.5 * ease(b / .5)], C, { uP1: b / .6, uSeed: 3 }); for (let i = 0; i < 2; i++) g.fx(6, sky, [s * (1.4 + .5 * i) * ease(b / .45), s * (i ? .5 : 1.2) * ease(b / .45)], i ? c.D : C, { uP1: b / .6, uSeed: i }); g.fx(10, sky, [s * 2.4 * (1 - b / .6), s * 1.6 * (1 - b / .6)], c.mix, { uA: 1.3 }); } boom(g, S, sky, b, .7, s * .95, C, .4, 5); g.part(180 + 40 * T, 0, 0, sky, b, c.mix, { life: .9, spd: 1500, drag: 2.8, g: 600, sz: 6.5, str: .017 }, S.z); g.emb(c.e1, sky, [s * (.6 + b * .5), s * (.6 + b * .5)], C, { uA: 1 - sm(.15, .6, b), uNp: c.petals }); }
    const n = S.cells.length, waves = thing === 'arrow' ? 4 : T > 5 ? 3 : 2; // ลูกย่อย: ช่องละหลายลูก ลงไล่กัน
    for (let i = 0; i < n; i++) for (let w = 0; w < waves; w++) {
      const e = i * gap + w * .13, q = S.cells[i], r = rng(c.seed + i * 7 + w), p = [q[0] + (w ? (r() - .5) * 44 : 0), q[1] + (w ? (r() - .5) * 26 : 0)], u = h - e, C2 = (i + w) % 3 === 2 ? c.D : C, z = (w ? 9 : 13) + T;
      if (alive(u, -fall, 0)) { const path = (S.air.paths ||= {})[i * 9 + w] ||= airPath(sky, at, p), k = Math.pow(1 + u / fall, 1.15), a = path(k), a2 = path(Math.min(1, k + .025)), b0 = path(Math.max(0, k - .2)), an = Math.atan2(a2[1] - a[1], a2[0] - a[0]); g.fx(0, a, [z * 2.1, z * 2.1], C2, { uA: .9 }); line(g, b0, a, z * 1.05, C2, { k: 18, uP1: .82 }); if (flame) g.fx(20, [a[0] - Math.cos(an) * z * 1.8, a[1] - Math.sin(an) * z * 1.8], [z * 2.4, z * .95], C2, { uR: an + Math.PI, uP1: 1.2, uP2: -.3, uSeed: i + w }); if (!thing || !g.obj(thing, a, z * (thing === 'arrow' ? 1.7 : 1.25), C2, thing === 'arrow' ? { to: an } : { uR: t * 11 + i })) g.fx(31, a, [z * 1.2, z * 1.2], C2, { uSeed: i + w }); }
      if (u > 0 && u < .7) { if (!w || (i + w) % 3 === 0) { pop(g, S, p, u, C2, 22 + R * .1); boom(g, S, [p[0], p[1] - 14], u, .5, (w ? 17 : 27) + T * 2.6, C2, .5, i * 3 + w); } else g.fx(10, p, [26 * (1 - u / .7), 18 * (1 - u / .7)], C2, { uA: .8 }); if (!w) g.flip('dust', [p[0], p[1] - 4], [46, 30], 2 + u / .7 * 28, C2, { uA: .5 * (1 - u / .7) }); }
    }
  }
  HIT.airburst = (g, S, t, h) => { airburst(g, S, t, h); burn(g, S, h - .1, .7); };

  // คลื่นดาบที่ยิงออกจากอาวุธหลังท่าฟันใกล้ (ขวาน ดาบ ค้อน มีด) ใช้ภาพใบมีดเดิมซ้อนชั้นแสงใหม่
  function bladeWave(g, S, t) {
    const { c, muzzle: a, body: b } = S, T = c.tier, s = t - (S.contact - S.fly); if (s < -.12 || t > S.contact + .16) return;
    const an = Math.atan2(b[1] - a[1], b[0] - a[0]), far = [b[0] + Math.cos(an) * S.R * .5, b[1] + Math.sin(an) * S.R * .5], z0 = 34 + S.R * .38, n = T > 6 ? 3 : 2; g.fx(10, a, [40 + 5 * T, 24 + 3 * T], c.C, { uA: env(s, -.12, 0, .05, .25) * 1.2, uR: an }); g.part(70 + 20 * T, 2, 0, a, s, c.C, { to: b, spread: S.fly, life: .5, spd: 120, drag: 1.6, g: 0, sz: 6, str: .015, e: [40, 60] }, .2);
    for (let i = n - 1; i >= 0; i--) { const k = Math.pow(clamp((s - i * .06) / (S.fly + .12)), 1.15); if (k <= 0 || k >= 1) continue; const p = [mix(a[0], far[0], k), mix(a[1], far[1], k)], z = z0 * (.6 + .55 * k) * (1 - i * .16), C = i ? c.mix : c.C, o = (1 - sm(.86, 1, k)) * (i ? .7 : 1); g.fx(0, p, [z * 1.7, z * 1.7], C, { uA: .7 * o }); g.fx(18, [p[0] - Math.cos(an) * z * 1.5, p[1] - Math.sin(an) * z * 1.5], [z * 2.3, z * .95], C, { uR: an, uP1: .78, uA: (i ? .3 : .5) * o }); g.fx(12, p, [z * 1.12, z * 1.35], C, { uP1: .45, uR: an, uSeed: i + 1, uA: o }); g.flip('blade', [p[0] - Math.cos(an) * z * .18, p[1] - Math.sin(an) * z * .18], [z * 1.3, z * 1.45], 0, C, { uR: an, uTi: .4, uBr: 1.3, uGl: .6, uA: o }); }
  }

  // ดูดเลือด: ดวงพลังชีวิตลอยจากเป้าหมายกลับเข้าตัวผู้ใช้ แล้วเครื่องหมายฟื้นฟูลอยขึ้น
  function drainBack(g, S, h) {
    const { c } = S, T = c.tier, u0 = h - (S.hits - 1) * S.gap - (T > 6 ? .6 : .3), echo = S.back === 'echo', to = [S.foot[0], S.foot[1] - 34], from = (S.others.length ? S.others : [S.body]).slice(0, 5), n = Math.max(1, Math.round((3 + T) / from.length)), F = .62, C = echo ? c.C : /leaf|jade/.test(c.fam) ? COL.heal : /ice|water|star/.test(c.fam) ? c.C : COL.blood; if (u0 < 0) return;
    from.forEach((f, j) => { for (let i = 0; i < n; i++) { const u = u0 - j * .05 - i * .07; if (!alive(u, 0, F)) continue; const k = Math.pow(u / F, 1.35), side = (i % 2 ? 1 : -1) * (26 + 11 * (i % 4)), at = q => [mix(f[0], to[0], q), mix(f[1], to[1], q) - Math.sin(q * Math.PI) * (46 + Math.abs(side) * .5) + Math.sin(q * Math.PI) * (i % 3 - 1) * 26 + Math.sin(q * 9 + i) * 3], p = at(k), p0 = at(Math.max(0, k - .16)), z = 9 + T * .9; g.fx(0, p, [z * 2.2, z * 2.2], C, { uA: .95 }); line(g, p0, p, z * .95, C, { k: 18, uP1: .8 }); g.fx(31, p, [z * 1.1, z * 1.1], C, { uSeed: i }); if (echo && /ตรีศูล/.test(S.name) && !i) g.emb(E.trident, p, [z * 2.4, z * 2.4], c.mix, { uFi: 1, uR: Math.atan2(p[1] - p0[1], p[0] - p0[0]) + 1.57 }); if (!echo && i % 2 === 0) g.emb(E.heart, p, [z * .55, z * .55], C, { uFi: 1 }); } });
    const e = u0 - F * .8; if (e > 0 && e < 1.1) { g.fx(0, to, [52 + T * 3, 60 + T * 3], C, { uA: .9 * env(e, 0, .1, .4, 1.1) }); g.fx(6, [S.foot[0], S.foot[1]], [46 * ease(e / .5), 30 * ease(e / .5)], C, { uP1: Math.min(1, e / .7), uSeed: 2 }); if (!echo) for (let i = 0; i < 3 + T / 2; i++) { const v = e - i * .09; if (alive(v, 0, .8)) g.flip(/leaf|jade/.test(c.fam) ? 'plusGreen' : 'plusPink', [to[0] + ((i * 37) % 50) - 25, to[1] + 14 - v * 62], [8, 8], 0, C, { uA: env(v, 0, .1, .45, .8), uGl: .3 }); } }
  }

  // ร้อยดาบสะท้านภพ: ถอยกระโดดขึ้นฟ้า กวาดดาบ ยิงคลื่นดาบลงมาทุกช่อง แล้วจึงระเบิด (ลำดับและจังหวะเดิมของเกม)
  // up = เวลากระโดดก่อนเริ่มท่าฟัน  fly = จากจังหวะฟันถึงคลื่นดาบลงพื้น (หน่วยเวลาของเอฟเฟกต์ เร็วกว่าจริง 1.4 เท่า)
  const LEAPS = new Set(['ms_swordsman40']), LEAP = { up: .46, fly: .46, flight: .34, hold: .36 }; // hold = เว้นให้เห็นคลื่นดาบลงครบก่อนระเบิด
  const leapOf = (from, face) => { const dx = -(face < 0 ? -1 : 1) * 74.5, x = from.x + dx; return { dx: x < 26 || x > 584 ? 0 : dx, dy: -46 }; };
  function leapSlash(g, S, t, h) {
    const { c, R, at, muzzle: a, foot } = S, T = c.tier, C = c.C, D = c.D, F = LEAP.flight, b0 = [foot[0], foot[1] - 30], up = ease(clamp((t - .07) / .39)), p = [mix(b0[0], a[0], up), mix(b0[1], a[1], up)], s = h + LEAP.fly, aim = Math.atan2(at[1] - 14 - a[1], at[0] - a[0]);
    if (alive(t, .04, .7)) { const k = (t - .04) / .66; g.flip('dust', [foot[0], foot[1] - 8], [66, 42], 2 + k * 28, C, { uA: .75 * (1 - k) }); for (let i = 0; i < 3; i++) { const o = env(t, .07, .16, .36, .62); g.fx(29, [mix(b0[0], p[0], .5) + (i - 1) * 9, mix(b0[1], p[1], .5) + (i - 1) * 7], [Math.hypot(p[0] - b0[0], p[1] - b0[1]) * .55 + 6, 7], i === 1 ? C : D, { uR: Math.atan2(p[1] - b0[1], p[0] - b0[0]), uP1: .5, uA: o * .8 }); } }
    const ch = env(s, -.34, -.08, .02, .12); // รวมพลังที่ใบดาบกลางอากาศ
    if (ch > 0) { g.part(150, 1, 0, a, s + .42, c.mix, { life: .42, spread: .34, spd: 340, sz: 5, str: .016 }, S.z); g.fx(0, a, [40, 40], C, { uA: ch }); g.fx(10, a, [70 * ch, 44 * ch], C, { uA: ch * 1.2, uR: aim }); }
    for (let i = 0; i < 3; i++) { const u = (s + .06 - i * .06) / .36, z = R * (.92 - .1 * i); if (alive(u, 0, 1)) { g.fx(12, a, [z, z * .86], i === 1 ? D : C, { uP1: u, uR: aim + (i - 1) * .55 * c.spin, uSeed: i + 1 }); if (i < 2) g.flip('sweep', a, [z * 1.1, z * 1.1 * (i ? -1 : 1) * S.face], 1 + u * 26, C, { uR: S.face < 0 ? Math.PI : 0, uA: 1 - u, uGl: .3 }); } }
    // คลื่นดาบ: ลูกใหญ่ลงกลาง ตามด้วยคลื่นย่อยลงทีละช่อง เห็นเป็นเสี้ยวดาบแยกกันก่อนระเบิด
    const shot = (to, w, z, C2, big) => {
      const u = h - w; if (alive(u, -F, 0)) { const q = 1 + u / F, k = q * (.72 + .28 * q), e = [to[0], to[1] - 10], x = [mix(a[0], e[0], k), mix(a[1], e[1], k)], an = Math.atan2(e[1] - a[1], e[0] - a[0]), o = clamp(q * 9), m = z * (.75 + .4 * q); g.fx(18, [x[0] - Math.cos(an) * m * 1.1, x[1] - Math.sin(an) * m * 1.1], [m * 1.6, m * .34], C2, { uR: an, uP1: .8, uA: .55 * o }); g.fx(12, x, [m * .95, m * 1.1], C2, { uP1: .4, uR: an, uSeed: w * 9 + 1, uA: .45 * o }); g.flip('slash', x, [m * 1.5, m * 1.16], 7 + q * 11, C2, { uR: an + Math.PI / 2, uA: o, uBr: 1.1, uGl: .2, uTi: big ? .15 : 0 }); }
      if (alive(u, 0, .5)) { const y = [to[0], to[1] - 22], l = u / .5, n = clamp(u / .34), tilt = (w * 37 % 1 - .5) * .9; g.flip('whack', [to[0], to[1] - 6], [z * 1.7, z * 1.15], 3 + l * 25, C2, { uA: .6 * (1 - l) }); if (n < 1) g.flip('slash', y, [z * 1.75, z * 1.45], 2 + n * 21, C2, { uR: Math.PI / 2 + tilt, uA: Math.min(1, (1 - n) * 2.4), uBr: 1.1, uGl: .22 }); g.fx(29, y, [z * 1.9, z * .3], C2, { uR: aim + tilt, uP1: l, uA: .8 }); g.fx(10, y, [z * .7 * (1 - l), z * .7 * (1 - l)], C2, { uA: 1 - l }); }
    };
    if (h > -F - .02 && h < 1.1) { shot(at, 0, 34 + R * .2, D, true); S.cells.forEach((q, i) => shot(q, .06 + i * .045, 27 + T, i % 3 === 2 ? C : D, false)); }
  }
  // ---------- ตั้งค่ารายสกิลตามความเห็นของเจ้าของเกม ----------
  // ART  ชิ้นภาพเดิมที่เลือกมาเสริม วาดด้วยตำแหน่งและจังหวะเดิมของเกม   OLD  สกิลที่เลือกใช้ของเดิมทั้งหมด (เพิ่มแค่จอสั่น)
  const ART = {
    bw_drain: 'bash-sweep',
    ms_godhammer: 'bash-sweep',
    mc_cannon: 'steam-cannon-impact',
    astier_night_reclaims: 'circle-10',
    solar_cryostag_s2: 'ice-explosion-13',
    solar_cryostag_s6: 'healing-pink-plus',
    solar_mortivar_s2: 'stealth-puff',
    solar_mortivar_s5: 'leaf-gust',
    valsaroth_shadow_chain: 'circle-10',
    nj_shuriken: 'shot-assets/vfx/projectiles/v3/shuriken.png.webp shuriken-shadow-bolt',
    solar_aureolith_s5: 'healing-green-plus',
    solar_raijaku_s5: 'force-gust',
    et_bastion: 'classic-shield-hit healing-green-plus',
    astier_borrowed_kiss: 'circle-10',
    wukong_ruyi_staff: 'quake-rocks',
    solar_heliotheon_s5: 'healing-pink-plus',
    solar_cryostag_s3: 'circle-01 healing-pink-plus healing-pink-ring',
    solar_thalassyr_s3: 'healing-green-plus',
    wukong_mountain_spanning_staff: 'wukong-extending-staff',
    valsaroth_cinder_wings: 'firestorm-explosion',
    wukong_heaven_gate_strikes: 'blade-rain-slash charge-gold',
    ne_spirit: 'circle-10',
    rn_masterless: 'circle-09',
    sm_bind: 'circle-10',
    solar_pentadrake_s4: 'classic-shield-hit',
    solar_raijaku_s3: 'circle-09',
    astier_dream_step: 'circle-10',
    wk_curse: 'area-dark',
    mist_sig_dawn_valkyrie: 'healing-green-plus divine-shaft',
    mist_sig_legend2_selestia: 'circle-08 healing-pink-plus',
    mist_sig_void_phoenix: 'circle-10',
    mist_sig_legend2_aurorion: 'ice-explosion-13',
    mist_sig_legend2_myriapod: 'earthsplit-rocks quake-rocks',
    aurora_spear: 'circle-01',
    al_acid: 'stealth-puff shot-assets/skill-vfx-v1/flask.webp',
    yuria_stonebreaker_staff: 'earthsplit-dust shot-assets/tier-eight-v1/ancient-stone.png',
    sl_share: 'healing-pink-plus',
    sinthurin_returning_trident: 'classic-water-hit',
    sinthurin_soul_pearl: 'healing-pink-plus',
    pa_holy: 'circle-09',
    sinthurin_tidal_coil: 'classic-shield-hit',
    yuria_marble_scales: 'classic-shield-hit',
    ms_merchant60: 'charge-coin whirl-hit',
    ms_swordsman60: 'blade-rain-slash',
    ms_mage60: 'apocalypse-wave apocalypse-burst',
    ms_mage50: 'sword-lightning-beam',
    ms_archer40: 'thunder-arc',
    s_phoenix: 'fireball-flame',
    s_fallen_seraph: 'healing-pink-plus classic-shield-hit',
    s_storm_wyvern: 'thunder-arc',
    sw_whirl: 'bash-sweep whirl-hit',
    me_coinbomb: 'charge-coin',
    s_qilin: 'healing-pink-plus',
    ms_summoner40: 'healing-pink-plus',
    s_mist_serpent: 'stealth-puff blizzard-mist',
    ground_p1: 'classic-burrow-mound',
    ms_druid30: 'leaf-blade',
    mist_sig_jade_moon_hare: 'healing-green-plus',
    mist_sig_aurora_whale: 'healing-green-plus',
    ms_merchant20: 'healing-pink-plus',
    s_kraken: 'blade-rain-slash',
    tricephal_breath: 'holy-beam-ray fireball-flame shadow-clone-puff tricephal-smoke ?',
    mist_sig_astral_dragon: 'charge-star',
    gv_storm: 'grove-storm-ribbon grove-storm-leaf force-gust',
    s_dragon: 'firestorm-explosion',
    s_mandrake: 'leaf-gust',
    dark_m2: 'circle-10 area-dark',
    ws_axe1: 'classic-gladiator-male',
    ghost_m1: 'circle-10 stealth-puff',
    dark_aoe: 'shadow-clone-puff charge-shadow',
    ws_sword3: 'bash-sweep',
    ws_axe3: 'classic-earth-hit',
    ws_mace3: 'classic-earth-hit',
    me_cart: 'classic-earth-hit',
    th_smoke: 'stealth-puff',
    s_raiju: 'thunder-arc'
  };
  const OLD = new Set('solar_pentadrake_s3 nj_clone velkar_survivor_banner wukong_hair_clone gv_rain ms_gunner60 ms_archer60 ms_gladiator60 ms_thief50 ms_thief20 ms_gladiator20 s_frost_lich s_abyss_emperor gl_roar ms_thief30 s_nil s_tengu s_yeti ground_aoe s_rajasi ws_sword5 ws_gun5 ws_dagger5 ws_bow5 ws_staff5 ws_mace5 ws_whip5 sg_holy ws_whip4 pa_hammer ro_dirty be_storm gv_storm al_brew wk_plague at_flash sl_spirit me_bigdeal sw_charge ar_charge lgs3_staff lgs3_mace lgs3_gun lgs3_dagger lgs2_sword lgs2_axe lgs2_dagger lgs2_whip bow_true fire_m2 water_m2 grass_m2 ground_m2 flying_m2 rock_m2 ghost_m2 steel_m2 fairy_m2 me_mammon lgs1_sword lgs1_axe lgs1_bow lgs1_staff lgs1_mace lgs1_gun lgs1_dagger lgs1_whip lgs4_sword lgs4_axe lgs4_bow lgs4_staff lgs4_mace lgs4_gun lgs4_dagger lgs4_whip fire_p2 water_p2 electric_p2 ice_p2 poison_p2 ground_p2 bug_p2 ghost_p2 dragon_p2 su_revive ws_staff2 ws_mace2 ws_dagger2 ws_whip2 sw_break mg_rock gn_shock f_maul lgs6_sword lgs6_axe lgs6_staff lgs6_dagger lgs6_whip mg_ice gl_shield lgs5_axe lgs5_bow lgs5_staff lgs5_mace lgs5_gun lgs5_dagger lgs5_whip constrict_dot mg_fire gn_fire ws_bow1 ws_staff1 ws_dagger1 gl_quake fire_m1 flying_m1 water_m1 grass_m1 electric_m1 ground_m1 dragon_m1 dark_m1 fairy_m1 fire_p1 original_ground_p1 flying_p1 psychic_aoe bug_p1 dragon_p1 steel_p1 th_steal ws_gun3 rock_aoe me_potion gn_spread normal_aoe electric_aoe poison_aoe original_ground_aoe dragon_aoe whirlpool_dot sw_twin ms_mage10 ms_archer10 teleport force_wave normal_st fire_st grass_st electric_st ice_st poison_st bug_st fairy_st f_howl f_dragonroar heavy_stance mg_chant me_bribe hire_merc slash'.split(' '));
  // LOCK  สกิลที่บอกว่าสวยแล้ว ไม่ต้องปรับ: ไม่ใส่อะไรเพิ่ม
  const LOCK = new Set(['wl_split', 'sn_heart', 'sbw_doom']);
  // mute = ไม่วาดระเบิดของใหม่  fx = ภาพเดิมที่วาดขยายเต็มพื้นที่แทน  nospike = ไม่มีหนามที่พื้น  noshot = ไม่ยิงของใหม่ ใช้ของพุ่งเดิม
  // nomark = ไม่มีตราหน้าผู้ใช้  behind = ภาพเดิมที่ย้ายไปอยู่หลังตัวละคร  hole = หลุมดำที่ทำให้สนามบิดเบี้ยว  size = ขนาดของพุ่ง  canvas = [ความทึบ, ขนาด] ของอนุภาค canvas เดิม  force = เพิ่มของพุ่งสายฟ้า
  const TUNE = {
    am_meteor: { meteor: 1 }, at_grenade: { size: .5 }, nj_shuriken: { star: 1 }, ms_mage50: { force: 1 }, solar_raijaku_s5: { gale: 'field' }, wd_storm: { gale: 'hit' },
    dm_blast: { mute: 1, fx: 'boom' }, s_sun_devourer: { mute: 1, fx: 'boom' }, ms_mage60: { mute: 1 }, yuria_stonebreaker_staff: { mute: 1, mono: 1, fx: 'dust rocks', noshot: 1 }, ms_merchant60: { fx: 'whack' },
    et_bastion: { nospike: 1 }, solar_pentadrake_s4: { nospike: 1 }, solar_raijaku_s3: { nospike: 1 }, ms_druid60: { nospike: 1 }, s_phoenix: { nospike: 1 }, ms_druid20: { nospike: 1, vines: 1 },
    valsaroth_shadowbite: { jade: 1 }, valsaroth_burning_decree: { jade: 1 }, valsaroth_axe_seal: { jade: 1 }, valsaroth_cinder_wings: { jade: 1 }, valsaroth_ash_throne: { jade: 1 }, solar_pentadrake_s6: { nomark: 1 }, solar_mortivar_s2: { smoke: 1 }, al_acid: { noshot: 1, smoke: 1 }, tricephal_breath: { noshot: 1, glow: 1 }, wukong_mountain_spanning_staff: { nomark: 1, noruyi: 1 }, mist_sig_legend2_tricephalos: { canvas: [.5, .6] },
    s_raiju: { mouth: 1 }, s_demon: { hole: 1 }, hire_merc: { coins: 1 },
    ws_axe3: { nospike: 1, behind: 'classic-earth-hit' }, ws_mace3: { nospike: 1, behind: 'classic-earth-hit' }, me_cart: { nospike: 1, behind: 'classic-earth-hit' }, normal_aoe: { behind: 'classic-earth-hit' }, original_ground_aoe: { behind: 'classic-earth-hit' }
  };
  const HEALS = /^healing-(green|pink)-plus$/;
  // รวมกติกาทั้งหมดของสกิลหนึ่ง: วงเวทใต้เท้าธาตุมืดและน้ำแข็งระดับ 6+  โล่  เครื่องหมายฟื้นฟู  พายุหมุน  ดูดเลือด  หินกระจาย
  function tuneOf(id, c, name, sk, media = [], fx = {}) {
    if (LOCK.has(id)) return { lock: 1, art: new Set(), fx: [] }; const own = TUNE[id] || {}, T = c.tier, el = sk.raw?.el, st = fx.style || {}, hit = c.kind === 'hit', art = new Set((ART[id] || '').split(' ').filter(Boolean)), q = { ...own, art, fx: (own.fx || '').split(' ').filter(Boolean), old: OLD.has(id), tuck: own.behind ? new Set(own.behind.split(' ')) : null };
    const circle = [...art].map(k => /^circle-(\d+)$/.exec(k)?.[1]).find(Boolean); for (const k of [...art]) if (/^circle-/.test(k)) art.delete(k);
    if (circle) q.ring = 'c' + +circle; else if (T > 5 && !q.old) q.ring = el === 'dark' || !el && c.fam === 'dark' ? 'c10' : el === 'ice' || !el && c.fam === 'ice' ? 'c1' : '';
    if (media.includes('classic-shield-hit')) { art.add('classic-shield-hit'); q.shield = 1; }
    const heal = !hit && (sk.heal || /heal|revive/.test(c.move) || media.some(k => /^healing-/.test(k))); for (const k of [...art]) if (HEALS.test(k)) art.delete(k); if (heal) { const has = [ART[id] || '', media.join(' ')].map(k => /healing-(green|pink)-plus/.exec(k)?.[1]).find(Boolean); q.plus = has ? 'plus' + (has === 'pink' ? 'Pink' : 'Green') : /holy|star|blood|fire|gold|moon/.test(c.fam) ? 'plusPink' : 'plusGreen'; }
    if (hit && !q.old && (/พายุ/.test(name) && c.phase === 'ranged' && id !== 'wd_storm' || id === 'solar_cryostag_s1')) { if (id === 'gv_storm') q.noshot = 1; else q.storm = 1; }
    if (hit && !q.old) q.back = sk.raw?.ls || fx.drain || st.lifeStealGlow || /^astier_(borrowed|night_rec)/.test(id) ? 'life' : st.returnTheme || /^sinthurin_(mind_r|returning)/.test(id) ? 'echo' : '';
    if (hit && T > 5 && c.move === 'slam' && !q.old && !art.has('quake-rocks') && !q.fx.includes('rocks')) q.fx.push('rocks');
    if (id === 'wukong_ruyi_staff') { art.delete('quake-rocks'); if (!q.fx.includes('rocks')) q.fx.push('rocks'); }
    return q;
  }
  const TWO = new Set(['ground_p1', 'flying_p2', 'me_trap']); // ท่าที่เล่นสองจังหวะ: ออกตัว แล้วโจมตีในเทิร์นถัดไป

  // วงเวทเดิมใต้เท้าผู้ใช้
  function footRing(g, S, t) { const e = S.contact + 1, k = t / e, s = (78 + 5 * S.c.tier) * ({ c9: 1.35, c8: 1.25, c1: 1.2 }[S.q.ring] || 1); if (k < 1 && t > 0) g.flip(S.q.ring, [S.foot[0], S.foot[1] - s * .06], [s * (.7 + .3 * ease(t / .3)), s * (.7 + .3 * ease(t / .3))], k * 27, S.c.C, { uBr: 1.15, uGl: .35, uA: env(t, 0, .16, e - .3, e) }); }
  // เครื่องหมายฟื้นฟูเล็ก ๆ ลอยขึ้นแบบเดิม
  function plusUp(g, S, h) { S.targets.forEach((p, j) => { for (let i = 0; i < 7; i++) { const v = h + .15 - i * .1 - j * .04; if (alive(v, 0, 1)) g.flip(S.q.plus, [p[0] + ((i * 41 + j * 17) % 64) - 32 + Math.sin(v * 5 + i) * 3, p[1] + 26 - v * 74], [9 + i % 3 * 2.4, 9 + i % 3 * 2.4], 0, S.c.C, { uA: env(v, 0, .12, .6, 1), uGl: 0, uBr: .95 }); } }); }

  // พายุหมุนหนึ่งลูก: ภาพพายุเดิมซ้อนชั้นหมุนของใหม่  p = พื้น  H = ครึ่งความสูง  a = ความทึบ
  const galeKind = S => { const F = S.c.fam; return F === 'fire' ? /วิญญาณ/.test(S.name) ? 'soulStorm' : 'fireStorm' : /wind|leaf|jade/.test(F) ? 'windStorm' : 'storm'; };
  function twister(g, S, p, H, a, t, seed = 0) {
    if (a <= 0) return; const { c } = S, k = galeKind(S), wide = k === 'windStorm' ? .72 : k === 'soulStorm' ? .82 : 1, w = Math.sin(t * 9 + seed), side = Math.sin(t * 11 + seed) > 0 ? 1 : -1;
    const W = H * wide * (.9 + .1 * Math.cos(t * 15 + seed)), tint = k === 'fireStorm' || k === 'soulStorm' ? .08 : k === 'windStorm' ? .4 : /ice|steel/.test(c.fam) ? .15 : /volt/.test(c.fam) ? .35 : .7;
    g.fx(13, p, [H * .8, H * .42], c.C, { uP1: .3, uSeed: 3 + seed, uA: a * .6 }); g.fx(0, [p[0], p[1] - H * .95], [H * .8, H * 1.05], c.C, { uA: a * .35 });
    g.flip(k, [p[0] + w * 3, p[1] - H * .88], [W, H], 0, c.C, { uA: a, uR: w * .05, uTi: tint, uBr: 1.12, uGl: .22 });
    for (let i = 0; i < 5; i++) { const y = (i + .5) / 5, u = (t * 2.6 + i * .37 + seed * .1) % 1, r = H * wide * (.16 + .74 * y); g.fx(12, [p[0] + w * 3 * y, p[1] - H * (.12 + 1.5 * y)], [r, r * .34], i % 2 ? c.D : c.C, { uP1: u, uR: -.08, uSeed: i, uA: a * .55 * Math.sin(u * Math.PI) }); }
    for (let i = 0; i < 4 + c.tier / 2; i++) { const q = i * 2.2 + t * (6 + i % 3) * c.spin, y = (i * .31 + t * .9) % 1, d = H * (.14 + .4 * y), at = [p[0] + Math.cos(q) * d, p[1] - y * H * 1.7 + Math.sin(q) * d * .3]; if (/leaf/.test(c.fam)) g.flip('leaf', at, [15, 12], 8 + (i * 5 + t * 20) % 14, c.C, { uR: q, uA: a * .95 }); else g.emb(i % 2 ? c.e2 : c.e1, at, [7 + H * .05, 7 + H * .05], i % 2 ? c.D : c.C, { uFi: 1, uR: q * 1.7, uA: a * .9, uNp: c.petals }); }
  }
  // ของพุ่งเป็นพายุ: ก่อตัวข้างผู้ใช้ หมุนเคลื่อนไปหาเป้า แล้วสลายตอนกระทบ
  function stormShot(g, S, t) {
    const { c, foot, at, R } = S, F = Math.min(.66, S.contact * .6), s = t - (S.contact - F), out = c.move === 'whirl' ? .12 : .5; if (s < -.16 || t > S.contact + out) return; const k = Math.pow(clamp(s / F), 1.25), a0 = [foot[0] + S.dir * 26, foot[1] + 2], p = [mix(a0[0], at[0], k), mix(a0[1], at[1], k) + Math.sin(k * 9) * 5 * (1 - k)], H = Math.min(R, 96) * (.5 + .62 * k) * (.55 + .45 * clamp((s + .16) / .2)), a = env(s, -.16, .02, F, F + out);
    twister(g, S, p, H, a, t); if (/volt/.test(c.fam)) { const tk = Math.floor(t * 18); for (let i = 0; i < 3; i++) { const w = rng(tk * 9 + i), y = .7 + w() * .9, e = i % 2 ? 1 : -1; bolt([p[0], p[1] - H * y], [p[0] + e * H * (.7 + w() * .5), p[1] - H * (y + .3 * (w() - .5))], tk + i * 7, 2, 2, a * .8); } g.bolts(verts, c.C); }
    g.part(60 + 14 * c.tier, 0, 0, p, .12 + (s + .16) % .5, c.C, { life: .5, spread: .4, spd: 420, ang: [-1.57, 2.6], drag: 2, g: 500, sz: 5, str: .014, e: [90, 30] }, .2);
  }
  // พายุหมุนตอนระเบิดที่เป้าหมาย / สายลมกวาดทั้งสนาม
  function gale(g, S, t, h) {
    const { c, at, R } = S; if (S.q.gale === 'hit') { const a = env(h, -.05, .15, .8, 1.3); if (a > 0) { for (const i of [2, 1, 0]) { const q = i * 2.2 + h * 2.2 * c.spin, d = i ? R * .7 : 0; twister(g, S, [at[0] + Math.cos(q) * d, at[1] + Math.sin(q) * d * .6], R * (i ? .62 : 1.02), a, t, i * 3); } } return; }
    const L = 1.5; for (let i = 0; i < 7; i++) { const u = h + .45 - i * .13, k = u / L; if (!alive(k, 0, 1)) continue; const row = [150, 300, 215, 390, 120, 345, 260, 420, 180][i], x = mix(S.dir > 0 ? -60 : 670, S.dir > 0 ? 670 : -60, k), s = 118 + (i % 3) * 22; g.flip('gust', [x, row], [s * S.dir, s * .8], k * 31, c.C, { uA: .5 * env(k, 0, .15, .75, 1), uTi: .3, uGl: .1 }); g.fx(18, [x - S.dir * 90, row + 6], [150, 13], i % 2 ? c.D : c.C, { uR: S.dir > 0 ? 0 : Math.PI, uP1: .7, uA: .3 * env(k, 0, .15, .75, 1) }); }
  }
  // ภาพเดิมที่ขยายเต็มพื้นที่: ระเบิดไฟ หินกระจาย ฝุ่นวง ฝุ่นฟาดพื้น ควันเขียว
  function bigFloor(g, S, h) {
    const { c, at, R } = S, T = c.tier, K = S.q.fx; if (h <= 0) return;
    if (K.includes('dust')) { const L = 1.05 + .05 * T, k = h / L, n = 8 + T; if (k < 1) for (let i = 0; i < n; i++) { const a = i / n * TAU + c.lean, d = R * (.3 + .85 * ease(k * 1.5)), s = R * (.34 + .24 * k); g.flip('dust', [at[0] + Math.cos(a) * d, at[1] + Math.sin(a) * d * .6 - s * .22], [s * (i % 2 ? -1 : 1), s * .8], 2 + k * 28, c.C, { uA: .72 * env(k, 0, .08, .5, 1), uTi: .06 }); } }
    if (K.includes('rocks')) { const L = .9, k = h / L, s = R * 1.3; if (k < 1) { g.flip('rocks', [at[0], at[1] - s * .06], [s * 1.12, s * .74], 1 + k * 30, c.C, { uBr: 1.15, uGl: .1 }); if (T > 6) g.flip('rocks', [at[0], at[1] - s * .1], [-s * .74, s * .5], 1 + clamp(k * 1.25) * 30, c.C, { uBr: 1.05, uA: .9 }); } }
  }
  function bigFront(g, S, h) {
    const { c, at, R, body: B } = S, K = S.q.fx, T = c.tier; if (h <= -.02) return;
    if (K.includes('boom')) { const L = 1, P = [[B[0], B[1] - R * .16, 2.15, 0], [B[0] - R * .8, at[1] - R * .2, 1, .16], [B[0] + R * .82, at[1] - R * .26, 1, .26], [B[0], B[1] - R * .34, 1.7, .5]].slice(0, T > 6 ? 4 : 3); for (const [x, y, z, w] of P) { const u = h - w; if (alive(u, 0, L)) g.flip('boom', [x, y], [R * z, R * z], 1 + u / L * 25, c.C, { uBr: 1.08, uGl: .3, uA: 1 - sm(.72, 1, u / L) }); } }
    if (K.includes('dust') && S.q.mute) { const L = .9; for (let i = 0; i < 3; i++) { const u = h - i * .08, s = R * (1.15 - i * .25); if (alive(u, 0, L)) g.flip('dust', [at[0] + (i ? (i > 1 ? .45 : -.45) * R : 0), at[1] - s * .42], [s * (i % 2 ? -1 : 1), s * .9], 1 + u / L * 29, c.C, { uBr: 1.05 }); } }
    if (K.includes('whack')) { const L = .7, s = R * 1.25; if (alive(h, 0, L)) g.flip('whack', [at[0], at[1] - s * .16], [s * S.dir, s * .8], 1 + h / L * 30, c.C, { uBr: 1.05, uGl: .15, uA: 1 - sm(.7, 1, h / L) }); }
    if (S.q.smoke) { const n = 5 + Math.floor(T / 2), P = spots(S, n), L = 1.35; for (let i = 0; i < n; i++) { const u = h - .05 - i * .07, s = R * (.5 + .3 * clamp(u)); if (alive(u, 0, L)) g.flip('smoke', [P[i][0], P[i][1] - s * .5 - u * 24], [s * (i % 2 ? -1 : 1), s], 2 + u / L * 13, COL.poison, { uA: .7 * env(u, 0, .12, .6, L), uBr: .8, uTi: .85 }); } }
    if (S.q.vines) for (const [i, q] of (S.others.length ? S.others : [B]).entries()) { // เถาวัลย์เลื้อยพันรอบตัวเป้าหมายแล้วรัดแน่น
      const u = h - i * .06, a = env(u, -.12, .1, 1.05, 1.45), k = ease((u + .12) / .5), r = 27 - 8 * ease((u - .3) / .35) + Math.sin(u * 9) * .8; if (a <= 0) continue;
      for (const back of [1, 0]) { for (let n = 0; n < 3; n++) { let run = []; const N = Math.ceil(34 * k), put = () => { if (run.length > 1) ribbon(run, n > 1 ? 2.6 : 4.2, back ? .4 : 1, back ? .4 : 1); run = []; }; for (let m = 0; m <= N; m++) { const v = m / 34, e = v * TAU * 2.1 * (n % 2 ? -1 : 1) + n * 2.1 + i, p = [q[0] + Math.cos(e) * r * (1.15 - .4 * v), q[1] + 32 - v * 68 + Math.sin(e) * r * .34]; if ((Math.sin(e) < 0) === !!back) run.push(p); else put(); if (!back && m % 6 === 3 && Math.sin(e) > .1) g.flip('leaf', p, [11, 9], 10 + (m + n) % 9, COL.leaf, { uR: e, uA: a }); } put(); } g.bolts(verts, back ? COL.earth : COL.leaf, a * (back ? .45 : 1)); }
    }
  }

  // ---------- ขุดดินจู่โจม: เทิร์นแรกมุดลงดิน เทิร์นโจมตีพุ่งทะลุขึ้นใต้เป้าหมาย ----------
  const DIRT = [[.62, .36, .16], [.95, .74, .46]];
  const puff = (g, p, u, L, s, a = .8) => { if (alive(u, 0, L)) g.flip('dust', p, [s, s * .72], 2 + u / L * 28, DIRT, { uA: a * (1 - sm(.6, 1, u / L)) }); };
  function digDown(g, S, t) {
    const f = S.foot, n = 9; if (alive(t, 0, 1.25)) g.fx(4, f, [64 * ease(t / .3), 46 * ease(t / .3)], DIRT, { uP1: .25 * Math.exp(-t * 2), uP2: ease(t / .25), uA: 1 - sm(.8, 1.25, t), uSeed: 3 });
    for (let i = 0; i < n; i++) { const a = i / n * TAU, d = 14 + 34 * ease((t - .05) / .5); puff(g, [f[0] + Math.cos(a) * d, f[1] - 6 + Math.sin(a) * d * .55], t - .03 - (i % 3) * .05, .9, 34); }
    if (alive(t, .06, .9)) g.flip('rocks', [f[0], f[1] - 6], [62, 42], 1 + (t - .06) / .84 * 30, DIRT, { uBr: 1.05 }); g.part(34, 0, 2, f, t - .08, DIRT, { life: 1, spread: .45, spd: 900, ang: [-1.57, 1.7], drag: 1.2, g: 2300, sz: 17, str: -2, e: [90, 20], floor: f[1] + 4 }, .3); g.part(16, 0, 1, f, t - .1, DIRT, { life: 1.1, spread: .2, spd: 260, ang: [-1.57, 2.6], drag: 2.2, g: -50, sz: 70, e: [120, 20], a: .4 }, .3);
  }
  function digUp(g, S, t, h) {
    const { at, foot: f } = S, end = S.contact, R = 62; // รอยนูนวิ่งใต้ดินจากผู้ใช้ไปหาเป้า
    for (let i = 0; i < 7; i++) { const k = i / 6, u = t - k * end * .9, p = [mix(f[0], at[0], k), mix(f[1], at[1], k)]; puff(g, [p[0], p[1] - 7], u, .55, 24, .9); if (alive(u, 0, .5)) g.fx(4, p, [22, 15], DIRT, { uP1: .1, uP2: 1, uA: 1 - u / .5, uSeed: i + 1 }); }
    if (h < 0) return; g.fx(4, at, [R * 1.25, R * .9], DIRT, { uP1: .5 * Math.exp(-h * 2), uP2: ease(h / .16), uA: 1 - sm(1, 1.6, h), uSeed: 6 });
    if (h < .9) { g.flip('rocks', [at[0], at[1] - 8], [R * 1.75, R * 1.2], 1 + h / .9 * 30, DIRT, { uBr: 1.15 }); if (h > .06) g.flip('rocks', [at[0], at[1] - 16], [-R * 1.15, R * .85], 1 + (h - .06) / .84 * 30, DIRT, { uBr: 1.05 }); }
    for (let i = 0; i < 10; i++) { const a = i / 10 * TAU, d = R * (.3 + .95 * ease(h / .6)); puff(g, [at[0] + Math.cos(a) * d, at[1] - 8 + Math.sin(a) * d * .58], h - (i % 2) * .04, 1.05, 46, .85); } puff(g, [at[0], at[1] - 34], h, .8, 74, 1);
    for (let i = 0; i < 7; i++) { const a = -1.57 + (i - 3) * .42, v = 210 + (i * 53 % 90), u = h, x = at[0] + Math.cos(a) * v * u, y = at[1] - 14 + Math.sin(a) * v * 1.35 * u + 620 * u * u; if (alive(u, 0, .85) && y < at[1] + 14) g.obj('stone', [x, y], 7 + i * 3 % 8, DIRT, { uR: u * 9 + i, uGl: 0 }); }
    for (let i = 0; i < 2; i++) { const u = h - i * .1; if (alive(u, 0, .5)) g.fx(6, at, [R * 1.7 * ease(u / .45), R * 1.15 * ease(u / .45)], DIRT, { uP1: u / .5, uSeed: i + 2 }); }
    g.part(70, 0, 2, at, h, DIRT, { life: 1.2, spd: 1650, ang: [-1.57, 1.8], drag: 1.1, g: 2600, sz: 20, str: -2, e: [130, 20], floor: at[1] + 6 }, .3); g.part(26, 0, 1, at, h, DIRT, { life: 1.2, spread: .15, spd: 420, ang: [-1.57, 2.6], drag: 2.2, g: -60, sz: 96, e: [170, 30], a: .5 }, .3); g.fx(10, S.body, [70 * Math.exp(-h * 5), 60 * Math.exp(-h * 5)], DIRT, { uA: Math.exp(-h * 7) });
  }
  // ---------- โฉบจู่โจม: เทิร์นแรกพุ่งขึ้นฟ้า เทิร์นโจมตีดิ่งลงมากระแทก ----------
  const AIRC = [[.3, .74, .74], [.86, 1, .97]];
  function flyUp(g, S, t) {
    const f = S.foot, rise = Math.pow(clamp(t / 1.3), 1.7), y = mix(f[1] - 30, -40, rise); if (alive(t, 0, 1.2)) { g.fx(13, f, [70, 40], AIRC, { uP1: clamp(t / 1.2) * .8, uSeed: 4, uA: 1 - t / 1.2 }); for (let i = 0; i < 3; i++) { const u = t - .05 - i * .22; if (alive(u, 0, .6)) g.fx(6, f, [84 * ease(u / .5), 52 * ease(u / .5)], AIRC, { uP1: u / .6, uSeed: i }); } }
    for (let i = 0; i < 10; i++) { const a = i / 10 * TAU, d = 18 + 52 * ease((t - .04) / .6); puff(g, [f[0] + Math.cos(a) * d, f[1] - 5 + Math.sin(a) * d * .55], t - .04 - (i % 2) * .1, .95, 32, .6); }
    for (let i = 0; i < 6; i++) { const x = f[0] + (i - 2.5) * 13, u = env(t, .1 + i * .03, .3, 1, 1.35), y0 = y + 26 + (i % 3) * 12, y1 = Math.min(f[1], y0 + 60 + 90 * rise); if (u > 0 && y1 > y0 + 6) g.fx(18, [x, (y0 + y1) / 2], [(y1 - y0) / 2, 5 + i % 2 * 3], AIRC, { uR: -1.57, uP1: .8, uA: u * .8 }); }
    if (alive(t, .08, 1)) g.flip('gust', [f[0], mix(f[1] - 20, y + 40, .4)], [58, 74], (t - .08) / .92 * 31, AIRC, { uR: -1.57, uA: .7 * env(t, .08, .2, .7, 1), uTi: .3 });
  }
  const flyShade = (cv, S, h) => { const a = env(h, -.5, -.05, .06, .3); if (a <= 0) return; const x = cv.getContext('2d'), z = cv.width / 610, k = clamp((h + .5) / .45); x.save(); x.setTransform(z, 0, 0, z, 0, 0); x.fillStyle = `rgba(4,8,12,${(.55 * a).toFixed(3)})`; x.beginPath(); x.ellipse(S.at[0], S.at[1], 16 + 26 * k, 9 + 14 * k, 0, 0, TAU); x.fill(); x.restore(); };
  function flyDown(g, S, t, h) {
    const { at, body: B, dir } = S, R = 58, F = .34, a0 = [at[0] - dir * 150, at[1] - 330], an = Math.atan2(B[1] - a0[1], B[0] - a0[0]);
    if (alive(h, -F, .1)) { const k = Math.pow(clamp((h + F) / F), 1.5), p = [mix(a0[0], B[0], k), mix(a0[1], B[1], k)], o = 1 - sm(0, .1, h); g.fx(18, [p[0] - Math.cos(an) * 74, p[1] - Math.sin(an) * 74], [108, 24], AIRC, { uR: an, uP1: .8, uA: o }); for (const q of [-1, 1]) g.fx(18, [p[0] - Math.cos(an) * 90 - Math.sin(an) * 17 * q, p[1] - Math.sin(an) * 90 + Math.cos(an) * 17 * q], [80, 7], AIRC, { uR: an, uP1: .75, uA: o * .8 }); g.flip('gust', [p[0] - Math.cos(an) * 20, p[1] - Math.sin(an) * 20], [56, 46], 6 + k * 14, AIRC, { uR: an, uA: o * .9, uTi: .3 }); g.fx(12, p, [34, 40], AIRC, { uP1: .42, uR: an, uSeed: 2, uA: o }); }
    if (h < 0) return; for (let i = 0; i < 3; i++) { const u = h - i * .08; if (alive(u, 0, .5)) g.fx(6, i > 1 ? B : at, [R * (1.9 - .3 * i) * ease(u / .45), R * (i > 1 ? 1.3 : 1.2) * ease(u / .45)], AIRC, { uP1: u / .5, uSeed: i }); }
    if (alive(h, 0, .8)) g.fx(13, at, [R * 1.6, R], AIRC, { uP1: h / .8, uSeed: 5 }); if (alive(h, 0, .55)) g.fx(26, B, [R * .95, R * .95], AIRC, { uP1: clamp(h / .12), uP2: dir, uA: 1 - sm(.22, .55, h), uR: .15 * dir });
    for (const [i, q] of [0, Math.PI, -1.57].entries()) { const u = h - i * .05, d = 26 + 60 * ease(u / .5); if (alive(u, 0, .7)) g.flip('gust', [B[0] + Math.cos(q) * d, B[1] + 14 + Math.sin(q) * d * .7], [62, 46], u / .7 * 31, AIRC, { uR: q, uA: .85 * (1 - sm(.5, 1, u / .7)), uTi: .3 }); }
    for (let i = 0; i < 9; i++) { const a = i / 9 * TAU, d = R * (.35 + ease(h / .6)); puff(g, [at[0] + Math.cos(a) * d, at[1] - 6 + Math.sin(a) * d * .58], h - (i % 2) * .05, .95, 38, .6); }
    g.part(110, 0, 0, B, h, AIRC, { life: .6, spd: 1500, drag: 3.2, g: 300, sz: 6, str: .02 }, .3); g.fx(10, B, [80 * Math.exp(-h * 5), 70 * Math.exp(-h * 5)], AIRC, { uA: 1.1 * Math.exp(-h * 7) });
  }
  // ---------- หีบกลลวง: แอบวางหีบ แล้วระเบิดเมื่อมีคนเหยียบ ----------
  function trapSet(g, S, t) {
    const p = S.at, m = S.muzzle, k = clamp((t - .12) / .36), land = t - .48, x = mix(m[0], p[0], k), y = mix(m[1], p[1] - 17, k) - Math.sin(k * Math.PI) * 46, bounce = land > 0 ? -Math.abs(Math.sin(land * 13)) * 9 * Math.exp(-land * 7) : 0, hide = sm(.85, 1.3, t);
    if (t > .1 && hide < 1) g.obj('chest', [x, y + bounce + hide * 10], 25, COL.gold, { uR: (1 - k) * -5 * S.dir, uA: 1 - hide, uGl: .35 }); if (land > 0) { puff(g, [p[0] - 12, p[1] - 5], land, .6, 26, .7); puff(g, [p[0] + 14, p[1] - 4], land - .05, .6, 24, .7); if (land < .4) g.fx(6, p, [46 * ease(land / .35), 30 * ease(land / .35)], COL.gold, { uP1: land / .4, uSeed: 1 }); g.fx(10, [p[0] + 10, p[1] - 26], [26 * env(land, .08, .16, .2, .42), 26 * env(land, .08, .16, .2, .42)], COL.gold, { uA: 1 }); const a = env(land, .15, .4, .8, 1.15); if (a > 0) { g.fx(1, p, [36, 25], COL.fire, { uP1: 1, uA: a * .8, uQ: [6, 1, 0, 1], uSeed: 3 }); g.emb(E.bomb, p, [15, 11], COL.fire, { uA: a * .7 }); } }
  }
  function trapBoom(g, S, t, h) {
    const p = S.at, B = S.body, R = S.R, u = h + .42; if (alive(u, 0, .46)) { const w = 27 * (1 + .22 * ease(u / .15) + .08 * Math.sin(u * 70) * sm(.2, .4, u)); g.obj('chest', [p[0], p[1] - 16 - 7 * ease(u / .15)], w, COL.gold, { uA: 1 - sm(.4, .46, u), uGl: .4 + 2 * sm(.15, .42, u) }); g.fx(5, [p[0], p[1] - 54], [18, 54], COL.gold, { uP1: sm(.12, .4, u), uA: .9, uSeed: 2 }); g.fx(0, [p[0], p[1] - 18], [44, 40], COL.fire, { uA: sm(.1, .42, u) }); }
    if (h < 0) return; burn(g, { ...S, c: { ...S.c, C: COL.fire, D: COL.gold, fam: 'fire' } }, h, 1.15); boom(g, S, [B[0], B[1] - 26], h - .12, .8, R * .75, COL.fire, .8, 9); for (let i = 0; i < 2; i++) { const v = h - i * .1; if (alive(v, 0, .5)) g.fx(6, p, [R * 1.7 * ease(v / .45), R * 1.15 * ease(v / .45)], i ? COL.gold : COL.fire, { uP1: v / .5, uSeed: i }); }
    g.part(46, 0, 4, B, h, COL.gold, { life: 1.3, spd: 1600, ang: [-1.57, 3.1], drag: 1.6, g: 1700, sz: 18, str: -2, floor: p[1] }, .3); g.part(170, 0, 0, B, h, COL.fire, { life: .8, spd: 1700, drag: 2.8, g: 700, sz: 6, str: .018, floor: p[1] }, .3); g.fx(0, B, [R * 1.7, R * 1.5], COL.gold, { uA: 1.1 * Math.exp(-h * 7) }); for (let i = 0; i < 4; i++) { const v = h - .22 - i * .06; if (alive(v, 0, 1.1)) g.flip('smoke', [p[0] + (i - 1.5) * 26, p[1] - 34 - v * 30], [40 * (i % 2 ? -1 : 1), 40], 2 + v / 1.1 * 13, COL.fire, { uA: .45 * env(v, 0, .15, .5, 1.1), uBr: .5 }); }
  }

  // ---------- ลำแสงสายฟ้าสีเหลืองจากปาก ยิงถึงเป้าก่อนระเบิด ----------
  const AMBER = [[1, .66, .08], [1, .95, .5]];
  function mouthBeam(g, S, t, h) {
    const { muzzle: m, body: B, R } = S, a = env(h, -.4, -.34, .04, .26); if (a <= 0) return; const k = ease((h + .4) / .26), e = [mix(m[0], B[0], k), mix(m[1], B[1], k)], tk = Math.floor(t * 22);
    line(g, m, e, 17, AMBER, { uP1: a * (.85 + .15 * Math.sin(t * 60)) }); for (let i = 0; i < 3; i++) bolt(m, e, tk * 5 + i * 3, 3.4 - i * .7, 3, a); g.bolts(verts, AMBER);
    g.fx(10, m, [34 * a, 34 * a], AMBER, { uA: 1.1 }); g.fx(0, m, [30, 30], AMBER, { uA: a * .8 }); g.fx(10, e, [R * .7 * a, R * .7 * a], AMBER, { uA: a }); g.fx(0, e, [R * .55, R * .55], AMBER, { uA: a * .7 });
    g.part(80, 0, 0, e, h + .14, AMBER, { life: .4, spread: .2, spd: 900, drag: 3, g: 200, sz: 5, str: .02 }, .2);
  }
  // ---------- โยนเหรียญจ้างทหารไปยังช่องที่ทหารจะโผล่ ----------
  function coinToss(g, S, t) {
    const m = S.muzzle, p = S.spawn, n = 7; for (let i = 0; i < n; i++) {
      const u = (t - .16 - i * .055) / .42, x1 = p[0] + ((i * 37) % 30) - 15, y1 = p[1] - 2 + ((i * 23) % 12) - 6; if (u <= 0) continue; const k = clamp(u), b = Math.max(0, u - 1), hop = b > 0 ? Math.abs(Math.sin(Math.min(b * 4.4, Math.PI * 2))) * 15 * Math.exp(-b * 2.4) : 0, a = 1 - sm(1.5, 2, u); if (a <= 0) continue;
      const q = [mix(m[0], x1, k), mix(m[1], y1, k) - Math.sin(k * Math.PI) * (58 + i % 3 * 12) - hop]; if (u < 1) g.fx(18, [q[0] - (x1 - m[0]) * .05, q[1] + (k < .5 ? 5 : -5)], [15, 4], COL.gold, { uR: Math.atan2(y1 - m[1] - Math.cos(k * Math.PI) * 190, x1 - m[0]), uP1: .7, uA: .6 }); g.obj('coin', q, 9.5 + i % 3 * 1.5, COL.gold, { uR: u < 1 ? u * 11 + i : i, uA: a, uGl: .5 });
      if (alive(u - 1, 0, .5)) g.fx(10, [x1, y1], [15 * (1 - (u - 1) * 2), 15 * (1 - (u - 1) * 2)], COL.gold, { uA: 1 });
    }
    const L = t - .72, a = env(L, 0, .16, .5, .95); if (L > 0) { if (L < .55) for (let i = 0; i < 2; i++) { const v = L - i * .1; if (v > 0) g.fx(6, p, [58 * ease(v / .45), 38 * ease(v / .45)], COL.gold, { uP1: v / .55, uSeed: i }); } g.fx(5, [p[0], p[1] - 40], [30, 46], COL.gold, { uP1: a * .8, uA: a * .45, uSeed: 5 }); g.fx(0, [p[0], p[1] - 24], [46, 46], COL.gold, { uA: a * .5 }); g.part(40, 0, 0, [p[0], p[1] - 4], L, COL.gold, { life: .9, spd: 620, ang: [-1.57, 2], drag: 2, g: 500, sz: 6, str: .012, floor: p[1] + 4 }, .2); }
  }
  // ---------- หลุมดำ: ก่อตัว ดูดทุกอย่างเข้าหา บีบตัว แล้วระเบิดปิดท้าย ----------
  const HOLE = { open: .1, full: .5, shut: 1.95, gone: 2.2 }, holeAt = S => [S.at[0], S.at[1] - 34], holeSize = h => h < 0 ? .34 * sm(-.42, -.05, h) : mix(.34, 1, ease((h - HOLE.open) / (HOLE.full - HOLE.open))) * (1 - Math.pow(clamp((h - HOLE.shut + .18) / (HOLE.gone - HOLE.shut + .18)), 2.2));
  function holeBack(g, S, t, h) { const k = holeSize(h), R = Math.min(S.R, 118); if (k <= .01 || h > HOLE.gone) return; for (let i = 0; i < 3; i++) g.fx(13, S.at, [R * (1.9 - i * .4) * k, R * (1.2 - i * .26) * k], i % 2 ? S.c.D : S.c.C, { uP1: .25, uSeed: 3 + i, uA: k * (.75 - i * .1) }); }
  function holeFront(g, S, t, h) {
    const { c } = S, p = holeAt(S), k = holeSize(h), R = Math.min(S.R, 118), V = [[.42, .12, .95], [.95, .72, 1]];
    if (k > .01 && h < HOLE.gone) {
      const s = R * .95 * k, wob = 1 + .025 * Math.sin(t * 23); g.fx(0, p, [s * 1.5, s * 1.5], V, { uA: .4 * k }); g.fx(32, p, [s * wob, s * wob], V, { uR: -.22 + .05 * Math.sin(t * 2), uSeed: 2 });
      for (let i = 0; i < 30; i++) { const u = (t * (.85 + i % 4 * .12) + i * .137) % 1, q = i * 2.399 + u * u * 4.2, d = R * 2 * Math.pow(1 - u, .75) + s * .34, y = .62, x = [p[0] + Math.cos(q) * d, p[1] + Math.sin(q) * d * y], dq = [-Math.sin(q) * d * 8.4 * u - Math.cos(q) * R * 1.6, (Math.cos(q) * d * 8.4 * u - Math.sin(q) * R * 1.6) * y]; g.fx(18, x, [13 + 22 * u, 2.4 + i % 3], i % 3 ? V : c.D, { uR: Math.atan2(dq[1], dq[0]), uP1: .72, uA: env(u, 0, .2, .8, 1) * k }); }
      for (let i = 0; i < 9; i++) { const u = (t * .62 + i * .171) % 1, q = i * 1.9 + u * u * 5, d = R * 1.8 * Math.pow(1 - u, .7) + s * .2, z = (4 + i % 4 * 2.4) * (1 - u * .75); g.obj('stone', [p[0] + Math.cos(q) * d, p[1] + Math.sin(q) * d * .62 + (1 - u) * 14], z, V, { uR: q * 2, uA: env(u, 0, .15, .85, 1) * k, uGl: .5 }); }
      for (const [i, o] of S.others.entries()) { const e = [mix(o[0], p[0], .8), mix(o[1], p[1], .8)]; line(g, e, o, 9, V, { uP1: k * (.55 + .2 * Math.sin(t * 17 + i * 2)), uA: .45 * k, uSeed: i }); }
    }
    const u = h - HOLE.gone + .06; if (u > 0) { g.fx(10, p, [R * 1.5 * Math.exp(-u * 4), R * Math.exp(-u * 4)], V, { uA: 1.3 * Math.exp(-u * 5) }); g.fx(0, p, [R * 1.5, R * 1.4], V, { uA: Math.exp(-u * 6) }); if (u < .6) { g.fx(28, p, [R * 2 * ease(u / .5), R * 2 * ease(u / .5)], V, { uP1: u / .6, uSeed: 5 }); g.fx(6, S.at, [R * 2 * ease(u / .5), R * 1.3 * ease(u / .5)], c.D, { uP1: u / .6, uSeed: 6 }); } boom(g, S, p, u, .75, R * .8, V, .5, c.runeSeed + 31); g.part(240, 0, 0, p, u, V, { life: 1, spd: 1900, drag: 2.8, g: 400, sz: 6, str: .018, floor: S.at[1] }, S.z); }
  }
  // เลนส์แรงโน้มถ่วง: สำเนาพื้นสนามเฉพาะรอบหลุมดำ แล้วบิดเข้าหาศูนย์กลาง  อยู่ใต้ตัวละคร และลบตัวเองเมื่อเอฟเฟกต์จบ
  let lensPic = '', lensNo = 0, lensNow = null;
  const lensMap = () => { if (lensPic) return lensPic; const N = 192, cv = document.createElement('canvas'); cv.width = cv.height = N; const x = cv.getContext('2d'), d = x.createImageData(N, N); for (let i = 0; i < N * N; i++) { const u = (i % N + .5) / N * 2 - 1, v = ((i / N | 0) + .5) / N * 2 - 1, r = Math.hypot(u, v) || 1, f = r < 1 ? Math.pow(1 - r, 1.35) * Math.min(1, r * 4) * 1.75 : 0, px = (u - v * .85) / r * f, py = (v + u * .85) / r * f; d.data.set([128 + 127 * Math.max(-1, Math.min(1, px * .76)), 128 + 127 * Math.max(-1, Math.min(1, py * .76)), 128, 255], i * 4); } x.putImageData(d, 0, 0); return lensPic = cv.toDataURL(); };
  function lens(S, scene) {
    const NS = 'http://www.w3.org/2000/svg', el = (n, a, ...kids) => { const e = document.createElementNS(NS, n); for (const k in a) e.setAttribute(k, a[k]); e.append(...kids); return e; };
    const id = 'gfx-lens-' + ++lensNo, L = Math.min(S.R, 118) * 1.95, box = { x: S.at[0] - L, y: S.at[1] - 14 - L * .78, width: L * 2, height: L * 1.56 }, bend = el('feDisplacementMap', { in: 'SourceGraphic', in2: 'm', scale: 0, xChannelSelector: 'R', yChannelSelector: 'G' });
    const stops = [[0, 1], [.45, .92], [.8, .5], [1, 0]].map(([o, a]) => el('stop', { offset: o, 'stop-color': '#07040f', 'stop-opacity': a }));
    const veil = [[0, 1], [.7, 1], [1, 0]].map(([o, a]) => el('stop', { offset: o, 'stop-color': '#fff', 'stop-opacity': a })); // ขอบนอกจางหาย ไม่เห็นรอยต่อกับสนามจริง
    const node = el('g', { 'pointer-events': 'none', 'aria-hidden': 'true', opacity: 0, mask: `url(#${id}m)` }, el('defs', {}, el('radialGradient', { id: id + 'v' }, ...veil), el('mask', { id: id + 'm', maskUnits: 'userSpaceOnUse', ...box }, el('ellipse', { cx: S.at[0], cy: S.at[1] - 14, rx: L, ry: L * .78, fill: `url(#${id}v)` })), el('filter', { id, filterUnits: 'userSpaceOnUse', ...box, 'color-interpolation-filters': 'sRGB' }, el('feImage', { href: lensMap(), ...box, preserveAspectRatio: 'none', result: 'm' }), bend), el('radialGradient', { id: id + 'g' }, ...stops)), el('ellipse', { cx: S.at[0], cy: S.at[1] - 14, rx: L * .98, ry: L * .76, fill: `url(#${id}g)` }), el('g', { filter: `url(#${id})` }, ...scene.copy(el)));
    lensNow?.remove(); lensNow = node; scene.host.insertBefore(node, scene.before || null); let timer = 0;
    return k => { if (k <= .01) { node.setAttribute('opacity', 0); return; } if (!node.isConnected) return; node.setAttribute('opacity', Math.min(1, k * 4)); bend.setAttribute('scale', (L * .78 * k).toFixed(1)); clearTimeout(timer); timer = setTimeout(() => node.remove(), 1500); };
  }

  // ================= สกิลบอสโลก บอสป่า และแรงกระตุ้นของอสูรตำนาน =================
  // tier = ความอลังการ  contact = เวลากระทบ (เฉพาะท่าที่หน้าเกมรอเวลานี้ได้)  tail = เวลาหลังกระทบ  art = ภาพเดิมที่เก็บไว้
  const ABYSS = [[.44, .1, 1], [.92, .62, 1]], VOLT = [[.42, .3, 1], [.86, .86, 1]], IRON = [[.62, .3, .95], [1, .82, .96]], GHOST = [[.2, .55, .62], [.7, 1, .94]], EMBER = [[1, .26, .03], [1, .74, .24]], RUBY = [[1, .05, .3], [1, .6, .76]], SEA = [[.03, .42, .95], [.6, .95, 1]], AUREATE = [[1, .56, .06], [1, .9, .5]], GORGON = [[.2, .72, .2], [.82, 1, .55]], EMERALD = [[.05, .82, .3], [.72, 1, .6]];
  const shock = (g, p, u, r, C, L = .55, seed = 1, y = .66) => { if (alive(u, 0, L)) g.fx(6, p, [r * ease(u / (L * .9)), r * y * ease(u / (L * .9))], C, { uP1: u / L, uSeed: seed }); };
  const eclipse = (g, p, r, C, a, dia, ang, seed = 2) => g.fx(33, p, [r, r], C, { uA: a, uP1: dia, uP2: ang, uSeed: seed });

  const BOSS = {
    // มหาพายุอเวจี: เมฆดำปิดสนาม พายุหมุนยักษ์โผล่จากรอยแยกกลางสนาม ดูดหินและลมรอบสนาม แล้วฟ้าผ่าใส่ทุกเป้าพร้อมกัน
    wb_storm: {
      tier: 8, contact: 1.72, tail: 2.1, shake: [0, .3],
      C: ABYSS, D: VOLT, art: 'thunder-strike',
      back(g, S, t, h) {
        const p = S.mid, k = env(h, -1.5, -.2, 1.35, 1.9); if (k <= 0) return;
        g.fx(4, p, [190 * ease((h + 1.4) / 1.1), 122 * ease((h + 1.4) / 1.1)], S.C, { uP1: .55 + .3 * Math.sin(t * 7), uP2: ease((h + 1.4) / 1), uA: k * .95, uSeed: 3 });
        for (let i = 0; i < 4; i++) g.fx(13, p, [(330 - i * 66) * (.6 + .4 * k), (205 - i * 42) * (.6 + .4 * k)], i % 2 ? S.D : S.C, { uP1: .28, uSeed: 3 + i, uA: k * (.5 + i * .12) });
        g.fx(0, p, [150, 88], S.C, { uA: k * .8 });
      },
      front(g, S, t, h) {
        const p = S.mid, C = S.C, D = S.D, k = env(h, -1.25, -.15, 1.25, 1.85), H = 330 * (.35 + .65 * ease((h + 1.25) / 1.05)) * (1 + .22 * sm(1.25, 1.85, h)), top = p[1] - H; if (h < -1.72 || h > 2.1) return;
        const flash = Math.max(Math.exp(-Math.max(0, h) * 5) * (h >= 0 ? 1 : 0), Math.pow(Math.max(0, Math.sin(t * 13) * Math.sin(t * 7.3)), 6) * .6), cloud = env(h, -1.7, -.9, 1.3, 2);
        for (let i = 0; i < 7; i++) g.fx(8, [p[0] + (i - 3) * 92 + Math.sin(t * .8 + i) * 14, 26 + (i % 2) * 20], [118, 56], C, { uA: cloud * .92, uP1: flash, uSeed: i * 1.7 });
        // แกนพายุ: กรวยหมุนสองชั้น แถบลมคมรอบกรวย และภาพพายุเดิมของเกม
        if (k > 0) {
          const sway = y => Math.sin(t * 2.6 - y * 2.4) * 16 * y, w = y => 26 + 150 * Math.pow(y, 1.35);
          g.fx(0, [p[0], p[1] - H * .5], [170, H * .62], C, { uA: k * .42 }); g.fx(16, [p[0] + sway(.5), p[1] - H * .5], [178, H * .54], C, { uP1: 1, uA: k, uSeed: 2 }); g.fx(16, [p[0] + sway(.5), p[1] - H * .47], [112, H * .5], D, { uP1: 1, uA: k * .7, uSeed: 6 });
          g.flip('storm', [p[0] + sway(.3), p[1] - H * .4], [128, H * .44], 0, C, { uA: k * .5, uR: Math.sin(t * 9) * .04, uTi: .85, uBr: .95, uGl: .2 });
          for (let i = 0; i < 11; i++) { const y = (i + .5) / 11, u = (t * (1.9 + (i % 3) * .35) + i * .37) % 1, r = w(y); g.fx(12, [p[0] + sway(y), p[1] - H * y], [r * 1.12, r * .3], i % 3 === 1 ? D : C, { uP1: u, uR: -.06, uSeed: i, uA: k * .85 * Math.sin(u * Math.PI) }); }
          // เศษหินและซากอาวุธถูกดูดขึ้นไปหมุนรอบพายุ
          for (let i = 0; i < 20; i++) { const y = (i * .137 + t * (.34 + i % 4 * .05)) % 1, q = i * 2.399 + t * (5.4 - 2.4 * y), r = w(y) * 1.05 + 12, x = [p[0] + sway(y) + Math.cos(q) * r, p[1] - H * y * .96 + Math.sin(q) * r * .26], near = Math.sin(q) > 0; g.obj(i % 7 === 3 ? 'sword4' : i % 7 === 5 ? 'axe4' : 'stone', x, (i % 7 === 3 || i % 7 === 5 ? 17 : 6 + i % 5 * 2.2), C, { uR: q * 1.6, uA: k * (near ? 1 : .38) * env(y, 0, .08, .86, 1), uGl: .55 }); }
        }
        // ลมรอบสนามพัดวนเข้าหาแกน
        const wind = env(h, -1.4, -.5, 1.1, 1.7); if (wind > 0) for (let i = 0; i < 22; i++) { const u = (t * (.62 + i % 5 * .06) + i * .181) % 1, q = i * 2.399 + u * 2.6, d = 330 * Math.pow(1 - u, .8) + 38, x = [p[0] + Math.cos(q) * d, p[1] + Math.sin(q) * d * .6 - 14], vx = -Math.sin(q) * d * 2.6 - Math.cos(q) * 260, vy = (Math.cos(q) * d * 2.6 - Math.sin(q) * 260) * .6; g.fx(18, x, [44 + 36 * (1 - u), 4 + i % 3 * 2], i % 4 ? C : D, { uR: Math.atan2(vy, vx), uP1: .74, uA: wind * .75 * env(u, 0, .2, .75, 1) }); }
        // สายฟ้าแล่นรอบกรวยระหว่างก่อตัว
        if (alive(h, -.95, 1.5)) { const tk = Math.floor(t * 15); for (let i = 0; i < 3; i++) { const r = rng(tk * 11 + i * 5); if (r() < .45) continue; const y0 = .35 + r() * .6, y1 = Math.max(.04, y0 - .3 - r() * .3), e = r() < .5 ? -1 : 1; bolt([p[0] + e * 120 * y0, p[1] - H * y0], [p[0] - e * 90 * y1 * r(), p[1] - H * y1], tk * 7 + i, 2.8, 3, k * .9); } g.bolts(verts, D); }
        // จังหวะกระทบ: ฟ้าผ่าลงทุกเป้า ผ่าซ้ำอีกครั้งแบบเหลื่อมกัน
        S.targets.forEach((b, i) => { for (const [n, w0] of [[0, 0], [1, .3 + i * .06]]) { const u = h - w0; if (!alive(u, -.02, .75)) continue; const a = Math.exp(-Math.max(0, u) * (n ? 9 : 6)), tk = Math.floor(u * 24), g0 = [b[0], b[1] + 30]; if (u < .34) { bolt([b[0] + (i % 2 ? 46 : -46) * (n ? -1 : 1), -6], g0, tk * 7 + i * 3 + n * 31, n ? 5 : 8, 6, a); bolt([b[0] + (n ? 20 : 74), -6], g0, tk * 5 + i + 40, 3.4, 4, a * .8); g.bolts(verts, D); g.fx(5, [b[0], b[1] - 90], [n ? 20 : 32, 150], D, { uP1: 1 - u / .34, uA: a * .9, uSeed: i }); } g.fx(0, b, [92, 82], C, { uA: a * (n ? .7 : 1.1) }); g.fx(10, b, [78 * a, 78 * a], D, { uA: a * 1.1 }); shock(g, g0, u, n ? 76 : 104, n ? D : C, .55, i); if (!n) { boom(g, S, b, u - .02, .7, 46, C, .7, i * 3 + 4); g.part(70, 0, 0, b, u, D, { life: .7, spd: 1300, drag: 3, g: 800, sz: 6, str: .02, floor: g0[1] }, .24); } } });
        // พายุแตกตัว: คลื่นลมกวาดออกทั้งสนาม
        const e = h - 1.35; if (e > 0) { shock(g, p, e, 420, C, .75, 7, .62); shock(g, p, e - .1, 320, D, .65, 9, .62); g.part(150, 0, 0, [p[0], p[1] - 60], e, S.mix, { life: .9, spd: 2300, drag: 2.6, g: 200, sz: 7, str: .02, e: [120, 200] }, .34); }
      }
    },
    // กรงเล็บสุริยคราส: ดวงอาทิตย์ดับเหนือเป้า แล้วกรงเล็บยักษ์สองข้างฉีกไขว้ เปลวดำลุกตามรอยแผล
    wb_claw: {
      tier: 7, tail: 1.75, shake: [0, .13], C: [[.52, .1, 1], [1, .5, .92]], D: [[1, .3, .1], [1, .76, .4]], art: 'classic-demonlord',
      back(g, S, t, h) { const a = sm(-.05, .12, h) * (1 - sm(1.1, 1.7, h)); if (a > 0) { g.fx(4, S.at, [118 * ease(h / .2), 82 * ease(h / .2)], S.C, { uP1: Math.exp(-h * .8), uP2: ease(h / .2), uA: a, uSeed: 5 }); shock(g, S.at, h, 170, S.C, .6, 2); shock(g, S.at, h - .14, 130, S.D, .55, 4); } },
      front(g, S, t, h) {
        const B = S.body, p = [B[0], Math.max(66, B[1] - 74)], r = 74 * ease((h + .5) / .42) * (1 - Math.pow(sm(.95, 1.4, h), 2)), a = env(h, -.52, -.25, 1.05, 1.42), C = S.C, D = S.D;
        if (a > 0 && r > 2) { g.fx(0, p, [r * 2.1, r * 2.1], C, { uA: a * .5 }); eclipse(g, p, r * 1.55, D, a, env(h, -.12, 0, .1, .5), -.7 + h); for (let i = 0; i < 8; i++) { const q = i / 8 * TAU + .3; g.fx(29, [p[0] + Math.cos(q) * r * 1.35, p[1] + Math.sin(q) * r * 1.35], [r * .7, r * .09], D, { uR: q, uP1: .35, uA: a * (.35 + .2 * Math.sin(t * 5 + i * 2)) }); } }
        for (const [i, w, dir, s] of [[0, 0, 1, 1.5], [1, .13, -1, 1.62]]) { const u = h - w + .05, L = .8; if (!alive(u, 0, L)) continue; const f = 1 - sm(.26, L, u), z = 78 * s; g.fx(26, [B[0], B[1] + 4], [z * .92, z], i ? D : C, { uP1: clamp(u / .11), uP2: dir, uA: f, uR: dir * .5 }); if (u < .26) { g.fx(12, B, [z * 1.08, z * .9], i ? D : C, { uP1: u / .26, uR: dir > 0 ? .9 : 2.3, uSeed: i }); g.fx(12, B, [z * .82, z * .7], C, { uP1: clamp(u / .22), uR: dir > 0 ? 1 : 2.2, uSeed: i + 4 }); } }
        if (h < 0) return; g.fx(0, B, [140, 126], C, { uA: 1.1 * Math.exp(-h * 6) }); g.fx(10, B, [120 * Math.exp(-h * 4), 120 * Math.exp(-h * 4)], D, { uA: 1.2 * Math.exp(-h * 6) }); boom(g, S, B, h - .1, .8, 62, C, .9, 5); flames(g, S, h - .16, 8);
        g.part(150, 0, 0, B, h, S.mix, { life: .8, spd: 1700, drag: 3, g: 700, sz: 6, str: .02, floor: S.at[1] }, .28); g.part(26, 0, 1, B, h - .1, C, { life: 1.1, spd: 420, drag: 2.2, g: -90, sz: 70, a: .4 }, .28);
      }
    },
    // เปลวเพลิงดับดารา: ดูดแสงดาวรอบเป้าเข้ามาทีละดวงจนดับ แล้วระเบิดเป็นซูเปอร์โนวาสีเพลิง
    wb_flame: {
      tier: 7, tail: 1.8, late: 1, shake: [0, .24], C: EMBER, D: [[.95, .1, .22], [1, .56, .3]], fly: .47,
      back(g, S, t, h) { const a = sm(0, .1, h) * (1 - sm(1.1, 1.75, h)); if (a > 0) { g.fx(4, S.at, [132 * ease(h / .22), 92 * ease(h / .22)], S.C, { uP1: Math.exp(-h * .6), uP2: ease(h / .22), uA: a, uSeed: 7 }); shock(g, S.at, h, 190, S.C, .6, 3); shock(g, S.at, h - .16, 150, S.D, .55, 6); } },
      front(g, S, t, h) {
        const { muzzle: m, body: B, C, D } = S, ch = env(h, -1.1, -.7, -.5, -.42);
        if (ch > 0) { g.fx(3, [m[0], m[1]], [46 * ch, 30 * ch], C, { uR: S.dir > 0 ? 0 : Math.PI, uSeed: 2, uA: ch }); g.part(70, 1, 0, m, h + 1.1, C, { life: .45, spread: .3, spd: 260, sz: 6, str: .02 }, .24); g.fx(0, m, [70 * ch, 70 * ch], C, { uA: ch }); }
        // ดาวรอบเป้า: ส่องแสง แล้วถูกดูดเข้าหาจุดกระทบจนมอด
        for (let i = 0; i < 16; i++) { const u = clamp((h + 1.05 - i * .025) / .95), q = i * 2.399, d = mix(150 + i % 4 * 18, 10, Math.pow(u, 2.6)), p = [B[0] + Math.cos(q + u * 1.3) * d, B[1] - 12 + Math.sin(q + u * 1.3) * d * .72], a = env(u, 0, .12, .82, 1); if (a > 0) { const z = (13 + i % 3 * 5) * (1 - .5 * u) * (.85 + .15 * Math.sin(t * 19 + i)); g.fx(10, p, [z, z], u > .62 ? D : COL.moon, { uA: a * 1.1, uR: i }); if (u > .3) g.fx(18, [p[0] + Math.cos(q + u * 1.3) * 16, p[1] + Math.sin(q + u * 1.3) * 12], [17, 3], u > .62 ? D : COL.moon, { uR: q + u * 1.3 + Math.PI, uP1: .75, uA: a * .7 }); } }
        const k = clamp((h + .47) / .47); if (k > 0 && h < .02) { const e = Math.pow(k, 1.25), p = [mix(m[0], B[0], e), mix(m[1], B[1], e) - Math.sin(e * Math.PI) * 22], an = Math.atan2(B[1] - m[1] - Math.cos(e * Math.PI) * 60, B[0] - m[0]), z = 40 + 14 * k; g.fx(0, p, [z * 2.2, z * 2], C, { uA: .8 }); g.fx(3, [p[0] - Math.cos(an) * z * .8, p[1] - Math.sin(an) * z * .8], [z * 2.3, z * 1.25], C, { uR: an, uSeed: 4 }); eclipse(g, p, z * .72, D, .95, .2, t * 9, 5); for (const q of [0, 2.1, 4.2]) { const w = q + t * 15; g.fx(31, [p[0] + Math.cos(w) * z * .95, p[1] + Math.sin(w) * z * .6], [9, 9], D, { uSeed: q }); } g.part(90, 0, 0, p, .1 + (h + .47) % .3, C, { life: .4, spread: .25, spd: 420, drag: 2, g: -90, sz: 7, str: .016, e: [30, 24] }, .24); }
        if (h < 0) return; const r = 88; g.fx(0, B, [r * 2.3, r * 2], C, { uA: 1.25 * Math.exp(-h * 5) }); boom(g, S, [B[0], B[1] - 10], h, 1.05, r * 1.35, C, .9, 3); for (const [x, y, w, z] of [[-.75, .12, .08, .8], [.8, .06, .14, .78], [.05, -.75, .22, .95], [-.35, -.5, .3, .6]]) boom(g, S, [B[0] + x * r, B[1] + y * r], h - w, .8, r * z, w > .2 ? D : C, .85, w * 50 + 2);
        if (h < .6) g.fx(28, B, [r * 2.1 * ease(h / .5), r * 2.1 * ease(h / .5)], C, { uP1: h / .6, uSeed: 3 }); for (let i = 0; i < 12; i++) { const q = i / 12 * TAU + .2, u = h - .02, d = r * (.5 + 1.5 * ease(u / .4)); if (alive(u, 0, .55)) g.fx(18, [B[0] + Math.cos(q) * d, B[1] + Math.sin(q) * d * .75], [46 * (1 - u / .55) + 12, 7], i % 2 ? C : D, { uR: Math.atan2(Math.sin(q) * .75, Math.cos(q)), uP1: .8, uA: 1 - u / .55 }); }
        flames(g, S, h - .12, 11); g.part(200, 0, 0, B, h, C, { life: 1, spd: 2000, drag: 2.7, g: 700, sz: 7, str: .02, floor: S.at[1] }, .3); g.part(70, 0, 0, S.at, h - .3, C, { life: 1.5, spread: .7, spd: 150, ang: [-1.57, 1.6], drag: .8, g: -140, sz: 6, str: .006, e: [420, 160] }, .3);
      }
    },
    // หอกห้วงอเวจี: รอยแยกมิติเปิดข้างบอส หอกยักษ์พุ่งออกมาแทงทะลุ แล้วรอยแยกอีกบานเปิดหลังเป้ากลืนหอกหายไป
    wb_lance: {
      tier: 7, tail: 1.7, shake: [0, .5], C: [[.3, .14, 1], [.62, .78, 1]], D: ABYSS, fly: .56, late: 1, small: .7,
      back(g, S, t, h) { const a = sm(0, .1, h) * (1 - sm(.9, 1.5, h)); if (a > 0) { g.fx(4, S.at, [112 * ease(h / .2), 76 * ease(h / .2)], S.C, { uP1: Math.exp(-h), uP2: ease(h / .2), uA: a, uSeed: 9 }); shock(g, S.at, h, 160, S.C, .55, 5); } },
      front(g, S, t, h) {
        const { muzzle: m, body: B, C, D } = S, an = Math.atan2(B[1] - m[1], B[0] - m[0]), ux = Math.cos(an), uy = Math.sin(an), F = .3, k = clamp((h + F) / F), a = env(h, -1.2, -.85, -.05, .3), P = [m[0] - ux * 18, m[1] - uy * 18];
        if (a > 0) { g.fx(0, P, [62, 92], D, { uA: a * .7 }); g.fx(34, P, [54, 88], D, { uP1: a, uSeed: 3 }); g.part(60, 1, 0, P, h + 1.2, C, { life: .5, spread: .5, spd: 280, sz: 5, str: .02 }, .24); }
        // หอกโผล่ช้า ๆ ออกจากรอยแยก แล้วพุ่งทะลุเลยเป้าไป
        const out = clamp((h + 1.02) / .6), L = 98, go = Math.pow(k, 1.6), reach = Math.hypot(B[0] - m[0], B[1] - m[1]), d = h < -F ? mix(-60, 6, ease(out)) - 8 * sm(-.5, -F, h) : mix(-2, reach + 24 + 95 * sm(0, .34, h), go), o = env(h, -1.02, -.7, .3, .55), q = [m[0] + ux * d, m[1] + uy * d];
        if (o > 0) { if (k > 0 && h < .3) { g.fx(18, [q[0] - ux * 120, q[1] - uy * 120], [130, 24], C, { uR: an, uP1: .8, uA: o }); g.fx(18, [q[0] - ux * 95, q[1] - uy * 95], [110, 52], D, { uR: an, uP1: .74, uA: o * .7 }); } g.fx(35, q, [L, 34], C, { uR: an, uA: o * 1.15 }); g.fx(0, [q[0] + ux * L * .7, q[1] + uy * L * .7], [44, 34], C, { uA: o * .8 }); for (let i = 0; i < 3; i++) { const v = (t * 2.4 + i / 3) % 1, e = [q[0] + ux * L * (.9 - 1.7 * v), q[1] + uy * L * (.9 - 1.7 * v)]; g.fx(6, e, [8 + 12 * v, 30 + 16 * v], i % 2 ? D : C, { uR: an, uP1: .25 + v * .6, uA: o * .8, uSeed: i }); } }
        if (h < 0) return; const E2 = [B[0] + ux * 74, B[1] + uy * 74 - 6], w = env(h, .02, .16, .7, 1.1); if (w > 0) { g.fx(0, E2, [70, 104], D, { uA: w * .6 }); g.fx(34, E2, [58, 98], D, { uP1: w, uSeed: 8 }); g.part(80, 1, 0, E2, h, C, { life: .5, spread: .4, spd: 420, sz: 5, str: .022 }, .26); }
        g.fx(0, B, [130, 112], C, { uA: 1.1 * Math.exp(-h * 6) }); g.fx(10, B, [125 * Math.exp(-h * 4), 100 * Math.exp(-h * 4)], C, { uA: 1.2 * Math.exp(-h * 6), uR: an }); if (h < .5) { g.fx(28, B, [120 * ease(h / .42), 120 * ease(h / .42)], C, { uP1: h / .5, uSeed: 6 }); for (const [i, z] of [1, .7, .45].entries()) { const u = h - i * .06; if (alive(u, 0, .42)) g.fx(6, [B[0] + ux * i * 16, B[1] + uy * i * 16], [34 * z + 60 * ease(u / .4) * .5, 92 * z + 80 * ease(u / .4) * .5], i % 2 ? D : C, { uR: an, uP1: u / .42, uSeed: i }); } }
        g.part(170, 0, 0, B, h, C, { life: .7, spd: 2100, ang: [an, 1.1], drag: 2.8, g: 260, sz: 6, str: .024 }, .3); g.part(60, 0, 0, B, h, D, { life: .7, spd: 1300, drag: 3, g: 600, sz: 6, str: .018, floor: S.at[1] }, .28); const x = h - .98; if (x > 0) { g.fx(10, E2, [120 * Math.exp(-x * 7), 60 * Math.exp(-x * 7)], D, { uA: 1.2 * Math.exp(-x * 6) }); shock(g, [E2[0], E2[1] + 20], x, 90, D, .4, 3); }
      }
    },
    // พันธสัญญาอสูรตำนาน: วงสัญญาใต้เท้าบอส โซ่พุ่งไปยังจุดอัญเชิญ เสาแสงเปิดทางให้อสูรแต่ละตัว
    boss_legend_call: {
      tier: 7, contact: .95, tail: 1.9, shake: [.25], C: ABYSS, D: AUREATE, ring: 'c10',
      back(g, S, t, h) {
        const a = env(h, -.9, -.4, 1.1, 1.7), f = S.foot; if (a > 0) { g.fx(1, f, [104, 72], S.C, { uP1: sm(-.9, -.2, h), uA: a, uSeed: 2, uQ: [7, 3, 3, 1] }); g.emb(E.dragon || E.serpent, f, [50, 34], S.D, { uA: a * .8 }); }
        for (const [i, p] of S.spots.entries()) { const u = h - i * .16, k = env(u, -.25, .15, 1.1, 1.6); if (k > 0) { g.fx(1, p, [74, 52], i % 2 ? S.D : S.C, { uP1: sm(-.25, .2, u), uA: k, uSeed: 4 + i, uQ: [6, 2, 2, -1] }); g.flip('c10', [p[0], p[1] - 4], [92, 92], clamp((u + .25) / 1.8) * 30, S.C, { uA: k, uBr: 1.1, uGl: .3 }); shock(g, p, u - .2, 120, S.C, .55, i); } }
      },
      front(g, S, t, h) {
        const f = S.foot, C = S.C, D = S.D; for (const [i, p] of S.spots.entries()) {
          const u = h - i * .16, e = ease((u + .5) / .45), c = env(u, -.5, -.3, .5, .85), z = [mix(f[0], p[0], e), mix(f[1] - 26, p[1] - 6, e)]; if (c > 0) for (const o of [-1, 1]) line(g, [f[0] + o * 12, f[1] - 26], [z[0] + o * 8, z[1]], 9, o > 0 ? C : D, { k: 24, uP1: 1, uP2: Math.max(3, Math.round(Math.hypot(z[0] - f[0], z[1] - f[1]) / 17)), uA: c });
          const b = env(u, 0, .16, .7, 1.25); if (b > 0) { g.fx(5, [p[0], p[1] - 120], [44, 130], C, { uP1: b, uA: b, uSeed: i }); g.fx(5, [p[0], p[1] - 120], [20, 130], D, { uP1: b, uA: b * .9, uSeed: i + 3 }); g.fx(0, [p[0], p[1] - 30], [80, 74], C, { uA: b * .7 }); } if (alive(u, .1, 1.4)) { const y = p[1] - 98 - 14 * ease(u); const a = env(u, .1, .35, .8, 1.4); g.emb(i % 2 ? E.paw : E.crown, [p[0], y], [21, 21], D, { uA: a, uP1: clamp((u - .1) / .3) }); }
          for (let n = 0; n < 5; n++) { const v = u - .05 - n * .05, q = n / 5 * TAU; if (alive(v, 0, 1.2)) g.flip('smoke', [p[0] + Math.cos(q) * 26 * (1 + v), p[1] - 14 + Math.sin(q) * 14 - v * 16], [42 * (n % 2 ? -1 : 1), 40], 2 + v / 1.2 * 13, C, { uA: .7 * env(v, 0, .12, .5, 1.2), uBr: .7, uTi: .8 }); } g.part(80, 0, 0, p, u, S.mix, { life: 1.1, spread: .4, spd: 620, ang: [-1.57, .9], drag: 1.5, g: -120, sz: 6, str: .014, e: [130, 30] }, .26);
        }
        const a = env(h, -.9, -.4, .1, .5); if (a > 0) { g.fx(0, [f[0], f[1] - 60], [80, 100], C, { uA: a * .6 }); g.part(90, 1, 0, [f[0], f[1] - 60], h + .9, S.mix, { life: .5, spread: .4, spd: 300, sz: 6, str: .02 }, .28); }
      }
    },
    // เตรียมท่าใหญ่ (เฟอร์รอธ / มอร์ทิวาร์): วงเตือนสีเลือดใต้เท้า พลังไหลเข้าตัว หัวกะโหลกลอยเหนือหัว
    audit_warn: {
      tier: 6, contact: .94, tail: 1.2, shake: [0], C: [[1, .05, .12], [1, .5, .36]], D: ABYSS, ring: 'c10',
      back(g, S, t, h) { const a = env(h, -.85, -.4, .8, 1.2), f = S.foot; if (a > 0) { g.fx(1, f, [98, 68], S.C, { uP1: sm(-.85, -.2, h), uA: a, uSeed: 3, uQ: [5, 2, 3, -1] }); g.fx(13, f, [120, 78], S.D, { uP1: .3, uA: a * .7, uSeed: 3 }); } for (let i = 0; i < 3; i++) shock(g, f, h - i * .24, 150, i % 2 ? S.D : S.C, .55, i); },
      front(g, S, t, h) {
        const f = S.foot, z = S.big, b = [f[0], f[1] - 32 * z], C = S.C, D = S.D, a = env(h, -.85, -.35, .75, 1.2), p = [f[0], Math.max(34, f[1] - 82 * z)]; if (a <= 0) return;
        g.fx(0, b, [64 * z, 66 * z], C, { uA: a * .5 }); g.part(130, 3, 0, b, h + .85, S.mix, { life: .6, spread: .9, spd: 330, sz: 6, str: .018 }, .3); for (let i = 0; i < 6; i++) { const q = i / 6 * TAU; g.fx(30, [f[0] + Math.cos(q) * 44 * z, f[1] + Math.sin(q) * 20 * z - 24], [17, 30], i % 2 ? D : C, { uP1: a, uSeed: i * 2 }); }
        const s = (20 + 8 * z) * (1 + .1 * Math.sin(t * 11)) * ease((h + .3) / .35); if (h > -.3) { g.fx(0, p, [s * 2, s * 2], C, { uA: a * .8 }); g.emb(E.skull, p, [s, s], C, { uA: a * 1.2 }); g.fx(29, p, [s * 3.4, s * .3], D, { uP1: clamp((h + .3) / 1.2), uA: a }); }
      }
    },
    // กินอสูร: ขากรรไกรเหล็กงับอสูรพวกเดียวกัน แล้วดูดวิญญาณกลับมาฟื้นพลัง
    audit_ferro_devour: {
      tier: 6, contact: .94, tail: 1.9, shake: [0], C: [[.86, .05, .22], [1, .46, .42]], D: ABYSS, life: 1,
      back(g, S, t, h) { const a = env(h, -.6, -.3, .5, 1.1); if (a > 0) { g.fx(13, S.at, [92, 60], S.D, { uP1: .3, uA: a, uSeed: 2 }); g.fx(1, S.at, [70, 49], S.C, { uP1: 1, uA: a * .8, uSeed: 6, uQ: [3, 1, 1, -1] }); } shock(g, S.at, h, 120, S.C, .5, 3); },
      front(g, S, t, h) {
        const B = S.body, k = clamp((h + .5) / .5), a = env(h, -.55, -.35, .3, .6), C = S.C, D = S.D; if (a > 0) { g.fx(0, B, [96, 92], D, { uA: a * .6 }); g.fx(25, B, [94, 94], C, { uP1: h < 0 ? .12 + .2 * Math.sin(k * Math.PI) : Math.min(1, .3 + h * 14), uA: a * 1.1 }); }
        for (let i = 0; i < 4; i++) { const q = i / 4 * TAU + .8, l = env(h, -.6, -.3, .1, .4); if (l > 0) line(g, [B[0] + Math.cos(q) * 120 * (1 - .4 * k), B[1] + Math.sin(q) * 80 * (1 - .4 * k)], B, 8, D, { k: 24, uP1: 1, uP2: 6, uA: l }); }
        if (h >= 0) { g.fx(10, B, [100 * Math.exp(-h * 5), 100 * Math.exp(-h * 5)], C, { uA: 1.2 * Math.exp(-h * 6) }); boom(g, S, B, h, .6, 50, C, .6, 4); g.part(90, 0, 0, B, h, C, { life: .7, spd: 1200, drag: 3, g: 900, sz: 7, str: .016, floor: S.at[1] }, .26); drainBack(g, S, h - .12); }
      }
    },
    // ซ่อมเกราะพันธนาการ: โซ่วิญญาณพุ่งจากมอร์ทิวาร์ไปหาเฟอร์รอธ แผ่นเกราะลอยเข้าประกอบเป็นโล่ แล้วล็อกปิด
    audit_repair: {
      tier: 6, contact: .94, tail: 1.5, C: IRON, D: AUREATE,
      back(g, S, t, h) { const a = env(h, -.6, -.2, .8, 1.3); if (a > 0) g.fx(1, S.at, [92, 64], S.C, { uP1: sm(-.6, 0, h), uA: a, uSeed: 5, uQ: [6, 1, 2, 1] }); shock(g, S.at, h, 140, S.D, .55, 2); },
      front(g, S, t, h) {
        const f = S.foot, m = [f[0], f[1] - 34 * S.big], B = [S.at[0], S.at[1] - 40], C = S.C, D = S.D, far = Math.hypot(m[0] - B[0], m[1] - B[1]) > 40, e = ease((h + .75) / .5), a = env(h, -.75, -.55, .35, .75), z = [mix(m[0], B[0], e), mix(m[1], B[1], e)];
        if (a > 0 && far) { for (const o of [-1, 0, 1]) line(g, [m[0], m[1] + o * 12], [z[0], z[1] + o * 20], 9, o ? C : D, { k: 24, uP1: 1, uP2: Math.max(3, Math.round(Math.hypot(z[0] - m[0], z[1] - m[1]) / 17)), uA: a }); g.part(110, 2, 0, m, h + .7, S.mix, { to: B, spread: .6, life: .5, spd: 90, drag: 1.4, g: 0, sz: 6, str: .014, e: [30, 40] }, .24); }
        for (let i = 0; i < 6; i++) { const q = i / 6 * TAU + .52, u = clamp((h + .35 - i * .03) / .35), d = mix(150, 46, ease(u)), k = env(h, -.4 + i * .03, -.2, .7, 1.15); if (k > 0) { const p = [B[0] + Math.cos(q) * d, B[1] + Math.sin(q) * d * 1.02]; g.obj('shield', p, 20, C, { uR: (1 - ease(u)) * (i % 2 ? 5 : -5), uA: k, uGl: 1 + 2 * Math.exp(-Math.max(0, h) * 5) }); } }
        const s = env(h, -.05, .12, .75, 1.3); if (s > 0) { g.fx(14, B, [72, 80], C, { uP1: ease((h + .05) / .3), uA: s * 1.1 }); g.emb(E.shield, B, [30, 30], D, { uA: env(h, 0, .1, .4, .8), uP1: clamp(h / .2) }); } if (h > 0) { g.fx(10, B, [120 * Math.exp(-h * 5), 100 * Math.exp(-h * 5)], D, { uA: 1.2 * Math.exp(-h * 6) }); g.part(90, 0, 0, B, h, D, { life: .8, spd: 1100, drag: 2.8, g: 900, sz: 6, str: .018, floor: S.at[1] }, .26); }
      }
    },
    // ม่านวิญญาณบางเบา: ม่านแสงผีล้อมรอบตัว วิญญาณลอยวน
    audit_morti_veil: {
      tier: 5, contact: .94, tail: 1.4, C: GHOST, D: ABYSS,
      back(g, S, t, h) { const a = env(h, -.6, -.1, .8, 1.35); if (a > 0) { g.fx(1, S.foot, [80, 56], S.C, { uP1: sm(-.6, 0, h), uA: a, uSeed: 7, uQ: [8, 3, 1, 1] }); g.fx(27, [S.foot[0], S.foot[1] - 44 * S.big], [60 * S.big, 58 * S.big], S.C, { uA: a * .75, uSeed: 2 }); } shock(g, S.foot, h, 120, S.C, .6, 1); },
      front(g, S, t, h) { const f = S.foot, z = S.big, a = env(h, -.4, .05, .8, 1.35); if (a <= 0) return; g.fx(27, [f[0], f[1] - 34 * z], [66 * z, 48 * z], S.D, { uA: a * .5, uSeed: 6 }); g.fx(14, [f[0], f[1] - 32 * z], [48 * z, 50 * z], S.C, { uP1: ease((h + .4) / .5), uA: a * .5 }); for (let i = 0; i < 6; i++) { const q = i / 6 * TAU + t * 1.7, p = [f[0] + Math.cos(q) * 50 * z, f[1] - 30 * z + Math.sin(q) * 18 * z - 10 * Math.sin(t * 3 + i)]; g.fx(0, p, [17, 17], S.C, { uA: a * .8 }); g.emb(E.soul, p, [11, 12], S.C, { uA: a * (Math.sin(q) > 0 ? 1 : .45) }); } g.part(60, 0, 0, f, h + .3, S.C, { life: 1.3, spread: .6, spd: 150, ang: [-1.57, .8], drag: .8, g: -120, sz: 6, str: .006, e: [200, 60] }, .26); }
    },
    // ปกป้อง (เฟอร์รอธ) และตั้งรับ (บอสโลก): กำแพงโล่เหล็กตั้งขึ้นหน้าตัว
    audit_ferro_protect: {
      tier: 5, contact: .5, tail: 1.2, shake: [0], C: IRON, D: AUREATE,
      back(g, S, t, h) { const a = env(h, -.4, 0, .7, 1.1); if (a > 0) g.fx(1, S.foot, [84, 59], S.C, { uP1: sm(-.4, 0, h), uA: a, uSeed: 4, uQ: [4, 1, 2, 1] }); shock(g, S.foot, h, 130, S.C, .55, 2); if (alive(h, 0, .9)) g.flip('dust', [S.foot[0], S.foot[1] - 8], [70, 46], 2 + h / .9 * 28, DIRT, { uA: .7 * (1 - h / .9) }); },
      front(g, S, t, h) { const f = S.foot, z = S.big, a = env(h, -.25, -.02, .7, 1.15), y = f[1] - 28 * z - 60 * (1 - ease((h + .25) / .25)); if (a <= 0) return; for (const [i, x] of [-1, 1, 0].entries()) g.obj('shield', [f[0] + x * 30 * z, y + (x ? 2 : 6) * z], (x ? 21 : 27) * z, S.C, { uA: a * (x ? .85 : 1), uGl: 1 + 2 * Math.exp(-Math.max(0, h) * 6) }); if (h > 0) { g.fx(14, [f[0], f[1] - 32 * z], [50 * z, 52 * z], S.C, { uP1: ease(h / .25), uA: a * .38 }); g.fx(10, [f[0], f[1] - 28 * z], [100 * Math.exp(-h * 6), 90 * Math.exp(-h * 6)], S.D, { uA: Math.exp(-h * 6) }); g.part(50, 0, 0, [f[0], f[1] - 6], h, S.D, { life: .6, spd: 900, ang: [-1.57, 2.6], drag: 3, g: 1100, sz: 6, str: .016, floor: f[1] + 4 }, .26); } }
    },
    // ---------- พาสซีฟอสูรตำนานตอนทำงาน ----------
    valsaroth_dying_furnace: { tier: 6, contact: .94, tail: 1.5, shake: [0], C: EMERALD, D: AUREATE,
      back(g, S, t, h) { const f = S.foot, a = sm(-.5, .1, h) * (1 - sm(.9, 1.5, h)); if (a > 0) g.fx(4, f, [130 * ease((h + .5) / .7), 92 * ease((h + .5) / .7)], S.C, { uP1: .8 * Math.exp(-Math.max(0, h)), uP2: ease((h + .5) / .7), uA: a, uSeed: 2 }); shock(g, f, h, 190, S.C, .6, 2); shock(g, f, h - .15, 150, S.D, .55, 4); },
      front(g, S, t, h) { const f = S.foot, b = [f[0], f[1] - 30], a = env(h, -.8, -.2, -.02, .06), C = S.C; if (a > 0) { g.fx(31, b, [34 * a, 34 * a], C, { uSeed: 3, uA: a }); g.fx(0, b, [80 * a, 80 * a], C, { uA: a * (.7 + .3 * Math.sin(t * 40)) }); g.part(100, 1, 0, b, h + .8, C, { life: .4, spread: .4, spd: 330, sz: 6, str: .02 }, .28); } if (h < 0) return; g.fx(0, b, [200, 170], C, { uA: 1.2 * Math.exp(-h * 5) }); boom(g, S, b, h, 1, 100, C, .8, 5); for (let i = 0; i < 6; i++) { const q = i / 6 * TAU + .4; boom(g, S, [f[0] + Math.cos(q) * 78, f[1] - 16 + Math.sin(q) * 48], h - .1 - i * .03, .75, 46, i % 2 ? S.D : C, .6, i * 4 + 2); } if (h < .6) g.fx(28, b, [180 * ease(h / .5), 180 * ease(h / .5)], C, { uP1: h / .6, uSeed: 5 }); flames(g, { ...S, at: f, R: 100, cells: [f] }, h - .1, 11); g.part(190, 0, 0, b, h, S.mix, { life: 1, spd: 1900, drag: 2.7, g: 700, sz: 7, str: .02, floor: f[1] }, .3); } },
    sinthurin_life_pearl: { tier: 5, contact: .94, tail: 1.3, C: SEA, D: COL.moon,
      back(g, S, t, h) { const a = env(h, -.6, -.1, .7, 1.2); if (a > 0) { g.fx(1, S.foot, [72, 50], S.C, { uP1: sm(-.6, 0, h), uA: a, uSeed: 6, uQ: [12, 5, 1, 1] }); g.fx(13, S.foot, [86, 54], S.C, { uP1: .3, uA: a * .7, uSeed: 4 }); } shock(g, S.foot, h, 120, S.C, .6, 1); },
      front(g, S, t, h) { const f = S.foot, y = f[1] - 34 - 52 * ease((h + .5) / .6), a = env(h, -.5, -.25, .8, 1.25), s = 17 * (1 + .06 * Math.sin(t * 9)); if (a <= 0) return; g.fx(14, [f[0], f[1] - 32], [50, 54], S.C, { uP1: ease((h + .2) / .4), uA: a * .85 }); g.fx(0, [f[0], y], [s * 3, s * 3], S.D, { uA: a * .8 }); g.fx(31, [f[0], y], [s, s], S.D, { uA: a, uSeed: 2 }); g.emb(E.pearl, [f[0], y], [s * 1.6, s * 1.6], S.C, { uA: a * .8 }); g.fx(10, [f[0], y], [s * 3.4, s * 3.4], S.D, { uA: a * env(h, -.05, .05, .1, .5) }); for (let i = 0; i < 9; i++) { const u = (t * .8 + i / 9) % 1, q = i * 2.4 + u * 3; g.fx(31, [f[0] + Math.cos(q) * 44, f[1] - u * 92], [4 + i % 3 * 1.6, 4 + i % 3 * 1.6], S.C, { uA: a * Math.sin(u * Math.PI), uSeed: i }); } } },
    velkar_undying_oath: { tier: 6, contact: .94, tail: 1.5, shake: [0], C: ABYSS, D: [[1, .06, .2], [1, .5, .5]], ring: 'c10',
      back(g, S, t, h) { const a = env(h, -.6, -.2, .9, 1.4); if (a > 0) g.fx(1, S.foot, [88, 62], S.C, { uP1: sm(-.6, 0, h), uA: a, uSeed: 8, uQ: [5, 2, 3, -1] }); shock(g, S.foot, h, 150, S.C, .6, 1); shock(g, S.foot, h - .18, 120, S.D, .55, 2); },
      front(g, S, t, h) { const f = S.foot, b = [f[0], f[1] - 32], a = env(h, -.5, -.05, .8, 1.4); for (let i = 0; i < 4; i++) { const q = i / 4 * TAU + .78, l = env(h, -.7, -.45, -.02, .08); if (l > 0) line(g, [b[0] + Math.cos(q) * 100, b[1] + Math.sin(q) * 72], b, 8, S.D, { k: 24, uP1: 1, uP2: 6, uA: l }); } if (a > 0) { for (let i = 0; i < 8; i++) { const q = i / 8 * TAU; g.fx(30, [f[0] + Math.cos(q) * 36, f[1] + Math.sin(q) * 16 - 30], [19, 40], i % 2 ? S.D : S.C, { uP1: a, uSeed: i * 1.7 }); } const p = [f[0], f[1] - 92]; g.fx(0, p, [46, 46], S.C, { uA: a * .7 }); g.emb(E.skull, p, [22, 22], S.C, { uA: a * 1.1, uP1: clamp((h + .2) / .4) }); } if (h > 0) { g.fx(5, [f[0], f[1] - 100], [30, 120], S.C, { uP1: 1 - sm(.1, .7, h), uA: 1 - sm(.3, .8, h), uSeed: 3 }); g.fx(10, b, [120 * Math.exp(-h * 5), 120 * Math.exp(-h * 5)], S.D, { uA: 1.2 * Math.exp(-h * 6) }); g.part(110, 0, 0, b, h, S.mix, { life: .9, spd: 1300, drag: 2.8, g: 500, sz: 6, str: .018 }, .28); } } },
    astier_dream_ruby: { tier: 5, contact: .94, tail: 1.3, C: RUBY, D: COL.star,
      back(g, S, t, h) { const a = env(h, -.6, -.1, .7, 1.25); if (a > 0) g.fx(1, S.foot, [74, 52], S.C, { uP1: sm(-.6, 0, h), uA: a, uSeed: 9, uQ: [6, 2, 1, 1] }); shock(g, S.foot, h, 118, S.C, .6, 4); },
      front(g, S, t, h) { const f = S.foot, a = env(h, -.5, -.1, .75, 1.25), p = [f[0], f[1] - 82]; if (a <= 0) return; g.fx(0, p, [52, 52], S.C, { uA: a * .8 }); g.emb(E.heart, p, [22 * (1 + .1 * Math.sin(t * 12)), 22 * (1 + .1 * Math.sin(t * 12))], S.C, { uFi: 1, uA: a * 1.1 }); g.fx(10, p, [60 * env(h, -.05, .05, .1, .5), 60 * env(h, -.05, .05, .1, .5)], S.D, { uA: 1.2 }); for (let i = 0; i < 12; i++) { const u = (t * .55 + i / 12) % 1, q = i * 2.399 + u * 4, d = 22 + 40 * u; g.flip('leaf', [f[0] + Math.cos(q) * d, f[1] - 8 - u * 84 + Math.sin(q) * d * .3], [10, 8], 8 + (i * 5 + t * 16) % 14, S.C, { uR: q, uTi: 1, uA: a * Math.sin(u * Math.PI) }); } g.part(60, 0, 0, p, h, S.C, { life: .9, spd: 700, drag: 2.5, g: 200, sz: 6, str: .012 }, .26); } },
    yuria_gorgon_blood: { tier: 5, contact: .94, tail: 1.3, C: GORGON, D: COL.earth,
      back(g, S, t, h) { const a = env(h, -.6, -.1, .7, 1.25); if (a > 0) { g.fx(1, S.foot, [76, 53], S.C, { uP1: sm(-.6, 0, h), uA: a, uSeed: 2, uQ: [9, 4, 1, -1] }); g.fx(4, S.foot, [70, 49], S.D, { uP1: .1, uP2: ease((h + .3) / .5), uA: a * .8, uSeed: 5 }); } shock(g, S.foot, h, 118, S.C, .6, 4); },
      front(g, S, t, h) { const f = S.foot, a = env(h, -.5, -.1, .75, 1.25), p = [f[0], f[1] - 84]; if (a <= 0) return; g.fx(0, p, [54, 54], S.C, { uA: a * .75 }); g.emb(E.eye, p, [27, 27], S.C, { uA: a * 1.1, uP1: clamp((h + .5) / .4) }); g.fx(29, p, [80, 8], S.C, { uP1: clamp((h + .1) / .9), uA: a }); for (let i = 0; i < 4; i++) { const q = i / 4 * TAU + t * 1.8, x = [f[0] + Math.cos(q) * 46, f[1] - 30 + Math.sin(q) * 16]; g.emb(E.serpent, x, [13, 13], S.C, { uA: a * (Math.sin(q) > 0 ? 1 : .4), uR: .3 * Math.cos(q) }); } for (let i = 0; i < 7; i++) { const u = (t * .7 + i / 7) % 1, q = i * 2.4; g.obj('stone', [f[0] + Math.cos(q) * 38, f[1] - u * 60], 3.5 + i % 3 * 1.6, S.D, { uR: q + u * 4, uA: a * Math.sin(u * Math.PI), uGl: .3 }); } } },
    wukong_magic_hair: { tier: 5, contact: .94, tail: 1.3, C: AUREATE, D: COL.gold,
      back(g, S, t, h) { const a = env(h, -.6, -.1, .7, 1.25); if (a > 0) { g.fx(1, S.foot, [72, 50], S.C, { uP1: sm(-.6, 0, h), uA: a, uSeed: 3, uQ: [8, 3, 1, 1] }); g.fx(13, S.foot, [84, 52], S.C, { uP1: .3, uA: a * .6, uSeed: 8 }); } shock(g, S.foot, h, 116, S.C, .6, 1); },
      front(g, S, t, h) { const f = S.foot, a = env(h, -.5, -.1, .75, 1.25), b = [f[0], f[1] - 34]; if (a <= 0) return; g.fx(0, b, [60, 64], S.C, { uA: a * .5 }); hairs(g, f, t, a, 3); g.fx(10, [f[0], f[1] - 74], [70 * env(h, -.05, .05, .1, .5), 70 * env(h, -.05, .05, .1, .5)], S.D, { uA: 1.2 }); g.part(80, 0, 0, b, h, S.C, { life: .9, spd: 800, drag: 2.4, g: 260, sz: 6, str: .016 }, .26); } }
  };
  // ดาบปะทะตอนปัดป้องสำเร็จ: รอยดาบไขว้ ประกายแตก และวงแรงปะทะหน้าตัว
  BOSS.parry_clash = { tier: 4, contact: .05, tail: .62, C: COL.moon, D: AUREATE, back() { },
    front(g, S, t, h) {
      const d = S.dirc, p = [S.foot[0] + d * 34, S.foot[1] - 36]; if (h < -.05 || h > .62) return; const u = Math.max(0, h), a = 1 - sm(.18, .5, u);
      g.fx(12, [p[0] - d * 14, p[1]], [40, 40], S.C, { uP1: clamp((h + .05) / .24), uR: d > 0 ? -.35 : Math.PI + .35, uSeed: 2, uA: a }); g.fx(29, p, [50, 9], S.D, { uR: d * -.95, uP1: clamp(u / .34) }); g.fx(29, p, [44, 8], S.C, { uR: d * .7, uP1: clamp((u - .03) / .34) });
      g.fx(10, p, [40 * Math.exp(-u * 8), 40 * Math.exp(-u * 8)], S.D, { uA: 1.1 * Math.exp(-u * 8), uR: .5 }); g.fx(0, p, [26, 26], S.C, { uA: .9 * Math.exp(-u * 9) }); if (u < .28) g.fx(6, p, [7 + 13 * ease(u / .26), 18 + 20 * ease(u / .26)], S.D, { uP1: u / .28, uSeed: 3, uA: .8 });
      g.part(56, 0, 0, p, u, S.D, { life: .45, spd: 1150, ang: [d > 0 ? 0 : Math.PI, 2.3], drag: 3.4, g: 1300, sz: 5.5, str: .02 }, .2);
    } };
  BOSS.wb_guard = { ...BOSS.audit_ferro_protect, tier: 6, C: ABYSS, D: AUREATE };
  // เส้นขนทองพันรอบตัวเป็นเกลียว ช่วงหน้าตัวสว่าง ช่วงหลังตัวจาง
  function hairs(g, f, t, a, n, r = 34) { for (let i = 0; i < n; i++) { let run = [], lit = true; const put = () => { if (run.length > 1) { ribbon(run, 1.7, lit ? 1 : .35, lit ? 1 : .35); } run = []; }; for (let m = 0; m <= 26; m++) { const v = m / 26, q = v * 5.4 + t * 3.1 + i * TAU / n, w = Math.sin(q) > 0; if (w !== lit) { put(); lit = w; } run.push([f[0] + Math.cos(q) * r * (1 - .25 * v), f[1] - 4 - v * 68 + Math.sin(q) * r * .3]); } put(); } g.bolts(verts, AUREATE, a); }
  const bossOf = id => BOSS[id] || null;
  // สีตามธาตุของร่างที่บอสโลกแปลงอยู่ (จอมมารเปลี่ยนธาตุได้ 9 ชุด)
  const formTint = (id, el) => { const base = { wb_storm: 'dark', wb_claw: 'dark', wb_flame: 'fire', wb_lance: 'dragon' }[id], f = el && el !== base && BY_EL[el]; return base && f ? COL[f] : null; };
  const hueOf = c => { const M = Math.max(...c), m = Math.min(...c), d = M - m || 1, [r, g, b] = c; return 60 * (M === r ? ((g - b) / d + 6) % 6 : M === g ? (b - r) / d + 2 : (r - g) / d + 4); };

  // ================= จังหวะชาร์จของท่าสองจังหวะ =================
  // hero(g, f, o) วาดสิ่งที่กำลังก่อตัวเหนือผู้ใช้  f = จุดเท้า  o = { t, a ความทึบ, k การเติบโต 0..1, d ทิศที่หัน, C, D, z ขนาด }
  const up = (f, x, y, z) => [f[0] + x * z, f[1] - y * z];
  const orbit = (n, t, sp, fn) => { for (let i = 0; i < n; i++) { const q = i / n * TAU + t * sp; fn(i, Math.cos(q), Math.sin(q), Math.sin(q) > 0 ? 1 : .4, q); } };
  const HERO = {
    moonblade(g, f, o) { const { t, a, k, C, D, z } = o, p = up(f, 0, 86, z), s = 27 * z * k; g.fx(0, p, [s * 2, s * 2], C, { uA: a * .7 }); g.emb(E.moon, p, [s, s], C, { uFi: 1, uA: a, uR: -.35 }); g.obj('sword0', up(f, 0, 80, z), 30 * z * k, C, { to: -Math.PI / 2, uA: a, uGl: 1.5 }); for (let i = 0; i < 2; i++) { const u = (t * .9 + i / 2) % 1; g.fx(12, up(f, 0, 38, z), [38 * z, 16 * z], C, { uP1: u, uSeed: i, uR: i ? Math.PI : 0, uA: a * .8 * Math.sin(u * Math.PI) }); } },
    bow(g, f, o) { const { t, a, k, d, C, D, z } = o, p = up(f, d * 24, 38, z), to = d > 0 ? 0 : Math.PI, dr = 9 * k; g.fx(0, p, [34 * z, 30 * z], C, { uA: a * .6 }); g.obj('arrow', [p[0] - d * dr + d * 6, p[1]], 27 * z * (.6 + .4 * k), D, { to, uA: a, uGl: 1.8 }); for (let i = 0; i < 3; i++) { const u = (t * 1.1 + i / 3) % 1; g.fx(6, [p[0] + d * (30 - 34 * u) * z, p[1]], [(4 + 5 * u) * z, (20 - 12 * u) * z], C, { uP1: .3, uSeed: i, uA: a * Math.sin(u * Math.PI) }); } g.fx(10, [p[0] + d * (27 - dr) * z, p[1]], [18 * z * k, 18 * z * k], D, { uA: a, uR: t * 2 }); },
    coins(g, f, o) { const { t, a, k, C, D, z } = o, p = up(f, 0, 88, z); g.fx(0, p, [46 * z * k, 46 * z * k], C, { uA: a * .8 }); g.obj('bag', p, 27 * z * k, C, { uA: a, uGl: .9, uR: Math.sin(t * 6) * .07 }); for (let i = 0; i < 9; i++) { const u = (t * .7 + i / 9) % 1, q = i * 2.4 + u * 5, r = (40 - 28 * u) * z; g.obj('coin', [f[0] + Math.cos(q) * r, f[1] - 6 - u * 72 * z + Math.sin(q) * r * .3], 6 * z, C, { uR: q, uA: a * env(u, 0, .15, .8, 1), uGl: .7 }); } },
    scope(g, f, o) { const { t, a, k, d, C, D, z } = o, m = up(f, d * 22, 38, z), e = [m[0] + d * (o.wide ? 120 : 24) * z, m[1]], s = mix(34, o.wide ? 17 : 14, k) * z; g.fx(29, [(m[0] + e[0]) / 2, m[1]], [Math.abs(e[0] - m[0]) / 2 * 1.2, 3.4], D, { uP1: .3, uA: a * (.55 + .25 * Math.sin(t * 9)) }); g.emb(E.aim, e, [s, s], C, { uA: a, uR: t * .8 }); g.fx(6, e, [s * 1.5, s * 1.5], C, { uP1: .15, uA: a * .7, uSeed: 1 }); g.fx(10, m, [17 * z * k, 17 * z * k], D, { uA: a, uR: t * 3 }); },
    lava(g, f, o) { const { t, a, k, C, z } = o, p = up(f, 0, 88, z); g.fx(0, p, [52 * z * k, 52 * z * k], C, { uA: a * .8 }); g.fx(31, p, [23 * z * k, 23 * z * k], C, { uSeed: 4, uA: a }); g.obj('stone', p, 13 * z * k, C, { uR: t, uA: a, uGl: 2 }); for (let i = 0; i < 6; i++) { const u = (t * .8 + i / 6) % 1, x = [-34, 26, -12, 38, 8, -24][i] * z; g.fx(31, [f[0] + x, f[1] - 2 - 14 * u * z], [(3 + 5 * u) * z, (3 + 5 * u) * z], C, { uSeed: i, uA: a * env(u, 0, .2, .8, 1) }); } orbit(4, 0, 0, (i, c, s) => g.fx(30, [f[0] + c * 34 * z, f[1] + s * 13 * z - 17 * z], [12 * z, 21 * z], C, { uP1: a * (.6 + .4 * k), uSeed: i * 2 })); },
    hammer(g, f, o) { const { t, a, k, C, D, z } = o, p = up(f, 0, 90, z), tk = Math.floor(t * 12); g.fx(0, p, [56 * z * k, 50 * z * k], C, { uA: a * .75 }); for (let i = 0; i < 3; i++) { const w = rng(tk * 5 + i); if (w() < .3) continue; bolt([p[0] + (w() - .5) * 90 * z, Math.max(-4, p[1] - (o.wide ? 200 : 34) * z)], [p[0] + (w() - .5) * 20 * z, p[1]], tk * 3 + i, 2.6, 3, a); bolt([p[0], p[1] + 8], [f[0] + (w() - .5) * 60 * z, f[1] - 4], tk * 7 + i, 1.8, 2, a * .6); } g.bolts(verts, C); g.obj('mace6', p, 36 * z * k, C, { to: -Math.PI / 2, uA: a, uGl: 1.6 }); },
    gale(g, f, o) { const { t, a, k, C, D, z } = o; g.fx(16, up(f, 0, 44, z), [46 * z, 52 * z], C, { uP1: 1, uA: a * .75 * k, uSeed: 3 }); for (let i = 0; i < 5; i++) { const u = (t * 1.3 + i / 5) % 1, y = (i + .5) / 5; g.fx(12, up(f, 0, 6 + 84 * y, z), [(24 + 24 * y) * z, (8 + 6 * y) * z], i % 2 ? D : C, { uP1: u, uSeed: i, uA: a * .85 * Math.sin(u * Math.PI) }); } g.emb(E.wings, up(f, 0, 92, z), [27 * z * k, 24 * z * k], C, { uA: a }); },
    godsword(g, f, o) { const { t, a, k, C, D, z } = o, p = up(f, 0, 92 + 2 * Math.sin(t * 3), z); g.fx(5, up(f, 0, 66, z), [19 * z, 60 * z], C, { uP1: k, uA: a * .38, uSeed: 2 }); g.emb(E.wings, up(f, 0, 104, z), [36 * z * k, 24 * z * k], D, { uA: a * .85 }); g.fx(1, up(f, 0, 107, z), [27 * z * k, 8 * z * k], C, { uP1: 1, uA: a, uQ: [8, 3, 1, 1], uSeed: 4 }); g.obj('sword2', p, 40 * z * k, C, { to: Math.PI / 2, uA: a, uGl: 1.7 }); },
    rage(g, f, o) { const { t, a, k, C, D, z } = o; orbit(7, 0, 0, (i, c, s, n) => g.fx(30, [f[0] + c * 34 * z, f[1] + s * 13 * z - 25 * z], [15 * z, 31 * z], i % 2 ? D : C, { uP1: a * (.55 + .45 * k), uSeed: i * 1.7, uA: n })); const p = up(f, 0, 90, z); g.fx(0, p, [48 * z * k, 42 * z * k], C, { uA: a * .7 }); for (const s of [-1, 1]) g.obj('axe5', [p[0] + s * 3 * z, p[1]], 27 * z * k, C, { to: -Math.PI / 2 + s * .8, flip: s < 0, uA: a, uGl: 1.2 }); },
    gate(g, f, o) { const { t, a, k, d, C, D, z } = o, p = up(f, 0, 78, z); g.fx(1, p, [40 * z * k, 40 * z * k], C, { uP1: k, uA: a * .9, uQ: [8, 3, 2, 1], uSeed: 5 }); g.fx(34, p, [15 * z, 38 * z * k], D, { uP1: a * k * .8, uSeed: 4 }); g.obj('arrow', [p[0] + d * 6 * z, p[1]], 34 * z * k, D, { to: d > 0 ? 0 : Math.PI, uA: a, uGl: 2 }); g.fx(10, [p[0] + d * 38 * z, p[1]], [22 * z * k, 22 * z * k], D, { uA: a, uR: t * 2 }); },
    // มหาเวทวันสิ้นโลก: วงเวทสามชั้นซ้อนขึ้นฟ้า ลำแสงเชื่อมทุกชั้น และดวงอาทิตย์ดับอยู่บนยอด
    doom(g, f, o) {
      const { t, a, k, C, D, z } = o, L = [[62, 24], [82, 34], [103, 45]]; g.fx(5, up(f, 0, 66, z), [12 * z, 56 * z], C, { uP1: k, uA: a * .42, uSeed: 2 }); L.forEach(([y, r], i) => { const e = clamp(k * 1.6 - i * .28); if (e > 0) { g.fx(0, up(f, 0, y, z), [r * z, r * .34 * z], i % 2 ? D : C, { uA: a * e * .5 }); g.fx(1, up(f, 0, y, z), [r * z * (.7 + .3 * e), r * .32 * z * (.7 + .3 * e)], i % 2 ? D : C, { uP1: e, uA: a * 1.1, uQ: [[5, 2], [7, 3], [9, 4]][i].concat(i, i % 2 ? -1 : 1), uSeed: i + 2 }); } });
      const e = clamp(k * 2 - 1); if (e > 0) eclipse(g, up(f, 0, 106, z), 25 * z * e, D, a, .35 + .3 * Math.sin(t * 4), t * .9, 3); orbit(5, t, 1.9, (i, c, s, n) => { const p = up(f, c * 42, 72 + i % 3 * 12, z); p[1] += s * 11 * z; g.fx(3, p, [15 * z, 8 * z], i % 2 ? D : C, { uR: Math.atan2(c * .3, -s), uSeed: i, uA: a * n * e }); });
    },
    empire(g, f, o) { const { t, a, k, C, D, z } = o, p = up(f, 0, 86, z); g.fx(0, p, [54 * z * k, 50 * z * k], C, { uA: a * .85 }); g.obj('chest', p, 23 * z * k, C, { uA: a, uGl: 1 }); g.emb(E.crown, up(f, 0, 114, z), [17 * z * k, 15 * z * k], D, { uFi: 1, uA: a }); if (!o.wide) orbit(9, t, 2.2, (i, c, s, n) => g.obj('coin', up(f, c * 42, 46 - s * 13, z), 6.5 * z, C, { uR: t * 4 + i, uA: a * n, uGl: .8 })); },
    shell(g, f, o) { const { t, a, k, d, C, D, z } = o, p = up(f, 0, 86, z); g.fx(0, p, [58 * z * k, 40 * z * k], C, { uA: a * .8 }); g.emb(E.gear, p, [32 * z * k, 32 * z * k], D, { uA: a * .8, uR: t * 1.4 }); g.emb(E.gear, up(f, -d * 26, 70, z), [15 * z * k, 15 * z * k], D, { uA: a * .8, uR: -t * 2.2 }); g.obj('bullet', p, 31 * z * k, C, { to: d > 0 ? 0 : Math.PI, uA: a, uGl: 1.8 }); g.fx(10, [p[0] + d * 30 * z, p[1]], [18 * z * k, 18 * z * k], C, { uA: a, uR: t * 3 }); },
    knives(g, f, o) { const { t, a, k, C, D, z } = o; for (let i = 0; i < 4; i++) { const u = (t * .5 + i / 4) % 1; g.fx(0, up(f, [-28, 20, -8, 32][i], 6 + 34 * u, z), [26 * z, 22 * z], C, { uA: a * .55 * Math.sin(u * Math.PI) }); } g.emb(E.eye, up(f, 0, 88, z), [22 * z * k, 20 * z * k], D, { uA: a }); for (let i = 0; i < 7; i++) { const q = -Math.PI / 2 + (i - 3) * .42, e = clamp(k * 2 - i * .12), r = (52 + 2 * Math.sin(t * 4 + i)) * z * e; g.obj('dagger4', [f[0] + Math.cos(q) * r, f[1] - 48 * z + Math.sin(q) * r], 15 * z, i % 2 ? D : C, { to: q, uA: a * e, uGl: 1.5 }); } },
    spirit(g, f, o) { const { t, a, k, C, D, z } = o, p = up(f, 0, 90 + 3 * Math.sin(t * 2.4), z); g.fx(0, p, [64 * z * k, 54 * z * k], C, { uA: a * .7 }); g.emb(E.wings, [p[0], p[1] + 4], [48 * z * k, 34 * z * k], D, { uA: a * .8 }); g.emb(E.serpent, p, [30 * z * k, 30 * z * k], C, { uA: a * 1.1 }); orbit(5, t, 1.6, (i, c, s, n) => { const x = up(f, c * 40, 42 - s * 12, z); g.fx(0, x, [14 * z, 14 * z], i % 2 ? D : C, { uA: a * n }); g.emb(E.soul, x, [8 * z, 9 * z], i % 2 ? D : C, { uA: a * n }); }); },
    orb(g, f, o) { const { t, a, k, C, z } = o, p = up(f, 0, 86, z); g.fx(0, p, [46 * z * k, 46 * z * k], C, { uA: a * .8 }); g.fx(31, p, [19 * z * k, 19 * z * k], C, { uSeed: 2, uA: a }); g.fx(10, p, [34 * z * k, 34 * z * k], C, { uA: a * .8, uR: t }); }
  };
  const FROST = [[.14, .72, .78], [.7, 1, .96]], CH = {
    sw_charge: ['moonblade', COL.moon, COL.volt], ar_charge: ['bow', COL.wind, COL.gold], me_bigdeal: ['coins', COL.gold, EMBER], gn_snipe: ['scope', FROST, EMBER], s_salam: ['lava', EMBER, COL.gold], s_cyclops: ['hammer', COL.volt, COL.gold], s_wyvern: ['gale', COL.wind, COL.moon],
    ms_swordsman60: ['godsword', COL.holy, COL.moon], ms_gladiator60: ['rage', [[1, .1, .05], [1, .55, .3]], EMBER], ms_archer60: ['gate', COL.star, COL.holy], ms_mage60: ['doom', [[.42, .16, 1], [.8, .7, 1]], COL.star], ms_merchant60: ['empire', AUREATE, COL.holy], ms_gunner60: ['shell', EMBER, COL.steel], ms_thief60: ['knives', ABYSS, COL.blood], ms_summoner60: ['spirit', COL.star, AUREATE]
  };
  const chargeOf = (id, c) => { const [h, C, D] = CH[id] || ['orb', c?.C || COL.gold, c?.D || COL.moon]; return { hero: HERO[h], C, D, doom: h === 'doom' }; };
  // เทิร์นชาร์จ: วงเวทกางใต้เท้า พลังไหลเข้าตัวเป็นระลอก ของวิเศษก่อตัวเหนือหัว แล้ววาบล็อกพร้อมปล่อย
  const chargeK = t => ease((t - .22) / .8);
  function chargeFloor(g, S, t, end) {
    const { foot: f } = S, K = S.K, T = S.c.tier, a = env(t, 0, .25, end - .2, end), r = 42 + 6.5 * T; if (a <= 0) return;
    g.fx(1, f, [r, r * .7], K.C, { uP1: sm(0, .7, t), uA: a, uSeed: S.c.runeSeed, uQ: S.c.rune }); g.fx(0, f, [r * 1.1, r * .7], K.C, { uA: a * .4 }); if (T > 4) { g.fx(1, f, [r * 1.24, r * .87], K.D, { uP1: sm(.25, 1, t), uA: a * .5, uSeed: 6, uQ: [S.c.rune[0] + 2, 2, 0, -S.c.rune[3]] }); g.fx(13, f, [r * 1.45, r * .95], K.C, { uP1: .28, uA: a * .45, uSeed: 5 }); }
    if (K.hero === HERO.lava || K.hero === HERO.rage) g.fx(4, f, [r * 1.15 * chargeK(t), r * .8 * chargeK(t)], K.C, { uP1: .9, uP2: 1, uA: a, uSeed: 4 }); shock(g, f, t - 1.02, r * 2.1, K.C, .5, 3);
  }
  function chargeUp(g, S, t, end) {
    const { foot: f } = S, K = S.K, T = S.c.tier, z = (T > 5 ? 1.42 : T > 4 ? 1.25 : 1) * (S.big > 1 ? S.big * .8 : 1), a = env(t, .05, .3, end - .16, end), k = chargeK(t), b = [f[0], f[1] - 32]; if (a <= 0) return;
    if (K.doom) { for (let i = 0; i < 6; i++) g.fx(8, [f[0] + (i - 2.5) * 74, 20 + i % 2 * 16], [96, 42], K.C, { uA: env(t, .1, .6, end - .2, end) * .9, uP1: Math.pow(Math.max(0, Math.sin(t * 15 + i)), 8) * .8, uSeed: i }); }
    g.part(36 + 22 * T, 3, 0, b, t, [K.C[0], K.D[1]], { life: .55, spread: .75, spd: 210 + 30 * T, sz: 5.5, str: .018 }, .26);
    for (let i = 0; i < 10 + T * 2; i++) { const u = (t * 1.25 + i * .139) % 1, q = i * 2.399 + u * 1.6, d = (96 + 9 * T) * Math.pow(1 - u, 1.3) + 10; g.fx(18, [b[0] + Math.cos(q) * d, b[1] + Math.sin(q) * d * .66], [10 + 17 * (1 - u), 3.2], i % 3 ? K.C : K.D, { uR: q + Math.PI + .5, uP1: .75, uA: a * env(u, 0, .25, .85, 1) * (t < 1.1 ? 1 : 0) }); }
    for (let i = 0; i < 3; i++) { const u = (t - .1 - i * .3) / .42; if (alive(u, 0, 1)) g.fx(6, [f[0], f[1] - 4], [78 * (1 - u) + 12, 50 * (1 - u) + 8], K.C, { uP1: .25, uA: Math.sin(u * Math.PI) * .9, uSeed: i }); } g.fx(0, b, [40 + 8 * T, 46 + 8 * T], K.C, { uA: a * (.25 + .4 * k) });
    K.hero(g, f, { t, a, k, d: S.dirc, C: K.C, D: K.D, z, wide: 1 });
    const L = t - 1.02; if (L > 0) { const p = up(f, 0, 88, z); g.fx(10, p, [92 * z * Math.exp(-L * 6), 92 * z * Math.exp(-L * 6)], K.D, { uA: 1.2 * Math.exp(-L * 6) }); g.fx(0, p, [70 * z, 70 * z], K.C, { uA: Math.exp(-L * 7) }); g.part(26 + 12 * T, 0, 0, p, L, [K.C[0], K.D[1]], { life: .5, spd: 800, drag: 3, g: 300, sz: 5.5, str: .018 }, .24); }
  }

  // ================= ออร่าบอกสถานะ: วนต่อเนื่องระหว่างที่พาสซีฟยังทำงาน =================
  // วาดในช่อง 128x144 หน่วย เท้าอยู่ที่ (64,118)  back อยู่หลังตัว  front อยู่หน้าตัว  t วนรอบละ 2 วินาที
  const CELL = { W: 128, H: 144, x: 64, y: 118, L: 2 };
  const rim = (g, f, r, C, t, a = 1, q = [6, 1, 0, 1], seed = 2) => { g.fx(0, f, [r * 1.1, r * .58], C, { uA: a * .36 }); g.fx(1, f, [r * .92, r * .46], C, { uP1: 1, uA: a * .72, uQ: q, uSeed: seed }); };
  const motes = (g, f, C, t, n, r, hgt, a = 1, sz = 6) => { for (let i = 0; i < n; i++) { const u = (t * .5 + i / n) % 1, q = i * 2.399, x = [f[0] + Math.cos(q + u * 1.4) * r * (1 - .3 * u), f[1] - 4 - u * hgt + Math.sin(q) * r * .3]; g.fx(10, x, [sz * (1.2 - .5 * u), sz * (1.2 - .5 * u)], C, { uA: a * Math.sin(u * Math.PI) }); } };
  // ของที่โคจรรอบตัว: ชิ้นที่อยู่หลังตัววาดใน back ชิ้นหน้าตัววาดใน front
  const ring3 = (n, t, turns, front, fn) => { for (let i = 0; i < n; i++) { const q = i / n * TAU + t / CELL.L * TAU * turns, s = Math.sin(q); if (s > 0 === front) fn(i, Math.cos(q), s, q); } };
  const pips = (g, f, n, C) => { for (let i = 0; i < n; i++) { const x = f[0] + (i - (n - 1) / 2) * 17; g.fx(0, [x, f[1] - 92], [15, 15], C, { uA: .8 }); g.emb(E.aim, [x, f[1] - 92], [8.5, 8.5], C, { uFi: .6 }); } };
  const ambush = n => ({ C: FROST, D: COL.wind, n: 'ซุ่มยิง หลบได้อีก ' + n + ' ครั้ง',
    back(g, f, t) { rim(g, f, 43, FROST, t, .95, [4, 1, 0, 1], 3); g.emb(E.aim, f, [28, 14], FROST, { uA: .7, uR: 0 }); for (let i = 0; i < 2; i++) { const u = (t * .5 + i / 2) % 1; g.fx(12, [f[0], f[1] - 24], [45, 15], COL.wind, { uP1: u, uR: i ? 0 : Math.PI, uSeed: i, uA: .7 * Math.sin(u * Math.PI) }); } },
    front(g, f, t) { for (let i = 0; i < 2; i++) { const u = (t * .5 + i / 2 + .25) % 1; g.fx(12, [f[0], f[1] - 38], [43, 14], COL.wind, { uP1: u, uR: i ? Math.PI : 0, uSeed: i + 3, uA: .6 * Math.sin(u * Math.PI) }); } pips(g, f, n, FROST); } });
  const AURA = {
    // ดาบคุ้มกันสามเล่มโคจรรอบตัว พร้อมปัดการโจมตีครั้งถัดไป
    parry: { C: COL.moon, D: COL.gold, n: 'ตั้งสมาธิปัดป้อง', back(g, f, t) { rim(g, f, 45, COL.moon, t, .95, [3, 1, 1, 1], 4); parryBlades(g, f, t, false); }, front(g, f, t) { parryBlades(g, f, t, true); const u = t / CELL.L; g.fx(29, [f[0], f[1] - 34], [38, 5], COL.moon, { uR: -.9, uP1: (u * 2) % 1, uA: .65 }); } },
    ambush1: ambush(1), ambush2: ambush(2),
    // วิชาลับนักฆ่า: เงาซ้อนสองข้าง
    dodge: { C: ABYSS, D: COL.dark, n: 'วิชาลับนักฆ่า พร้อมหลบ', back(g, f, t) { rim(g, f, 42, ABYSS, t, .9, [5, 2, 0, -1], 5); for (const s of [-1, 1]) for (let i = 0; i < 2; i++) { const u = (t * .5 + i / 2 + (s > 0 ? .25 : 0)) % 1; g.fx(0, [f[0] + s * (14 + 24 * u), f[1] - 32], [18, 34], ABYSS, { uA: .75 * Math.sin(u * Math.PI) }); g.fx(12, [f[0] + s * (16 + 20 * u), f[1] - 32], [12, 32], ABYSS, { uP1: .45, uR: s > 0 ? 0 : Math.PI, uA: .7 * Math.sin(u * Math.PI), uSeed: i }); } }, front(g, f, t) { for (let i = 0; i < 4; i++) { const u = (t * .5 + i / 4) % 1; g.fx(0, [f[0] + [-26, 18, -10, 28][i], f[1] - 4 - 20 * u], [19, 13], ABYSS, { uA: .6 * Math.sin(u * Math.PI) }); } g.emb(E.eye, [f[0], f[1] - 92], [11, 10], ABYSS, { uA: .9 }); } },
    // อึดทน: เปลือกหินร้อนกับหัวใจเต้น
    endure: { C: EMBER, D: COL.earth, n: 'อึดทน', back(g, f, t) { g.fx(4, f, [43, 24], EMBER, { uP1: .7 + .2 * Math.sin(t * Math.PI * 2), uP2: 1, uA: 1, uSeed: 2 }); rim(g, f, 43, EMBER, t, .7, [6, 1, 0, 1], 6); }, front(g, f, t) { const b = Math.pow(Math.max(0, Math.sin(t * Math.PI * 2)), 6); g.fx(14, [f[0], f[1] - 32], [34, 41], EMBER, { uP1: 1, uA: .42 + .3 * b }); g.emb(E.heart, [f[0], f[1] - 92], [10 + 2.5 * b, 10 + 2.5 * b], EMBER, { uFi: 1, uA: .95 }); motes(g, f, EMBER, t, 5, 30, 60, .8, 5); } },
    // คำสัตย์เหนือความตาย: เปลวม่วงลุกรอบตัว
    undying: { C: ABYSS, D: COL.blood, n: 'คำสัตย์เหนือความตาย', back(g, f, t) { rim(g, f, 47, ABYSS, t, 1, [5, 2, 1, -1], 8); for (let i = 0; i < 5; i++) { const q = Math.PI + i / 4 * Math.PI; g.fx(30, [f[0] + Math.cos(q) * 33, f[1] + Math.sin(q) * 11 - 30], [16, 34], i % 2 ? COL.blood : ABYSS, { uP1: .95, uSeed: i * 1.9 }); } }, front(g, f, t) { for (let i = 0; i < 3; i++) { const q = (i + .5) / 3 * Math.PI; g.fx(30, [f[0] + Math.cos(q) * 34, f[1] + Math.sin(q) * 9 - 15], [12, 20], i % 2 ? COL.blood : ABYSS, { uP1: .8, uSeed: i * 2.7 + 5, uA: .8 }); } g.emb(E.skull, [f[0], f[1] - 93], [12, 12], ABYSS, { uA: 1 }); } },
    // ไข่มุกค้ำชีพ
    pearl: { C: SEA, D: COL.moon, n: 'ไข่มุกค้ำชีพ', back(g, f, t) { rim(g, f, 43, SEA, t, .9, [12, 5, 0, 1], 6); }, front(g, f, t) { const p = [f[0], f[1] - 90 + 2 * Math.sin(t * Math.PI)]; g.fx(14, [f[0], f[1] - 32], [35, 42], SEA, { uP1: 1, uA: .42 }); g.fx(0, p, [22, 22], COL.moon, { uA: .9 }); g.fx(31, p, [8.5, 8.5], COL.moon, { uSeed: 2 }); motes(g, f, SEA, t, 5, 30, 62, .8, 5); } },
    // ขนวิเศษ: เส้นขนทองพันรอบตัว
    hair: { C: AUREATE, D: COL.gold, n: 'ขนวิเศษ', back(g, f, t) { rim(g, f, 42, AUREATE, t, .85, [8, 3, 0, 1], 3); }, front(g, f, t) { hairs(g, f, t, .85, 2, 30); motes(g, f, AUREATE, t, 4, 28, 60, .8, 6); } },
    // ชาร์จพลัง: ครั้งถัดไปแรงขึ้น
    focus: { C: COL.gold, D: COL.moon, n: 'ชาร์จพลัง', back(g, f, t) { rim(g, f, 43, COL.gold, t, .9, [6, 1, 1, 1], 5); for (let i = 0; i < 3; i++) { const u = (t * .5 + i / 3) % 1; g.fx(6, [f[0], f[1] - 4 - 50 * u], [36 - 12 * u, 13 - 5 * u], COL.gold, { uP1: .2, uA: .7 * Math.sin(u * Math.PI), uSeed: i }); } }, front(g, f, t) { motes(g, f, COL.gold, t, 8, 27, 74, 1, 7.5); motes(g, f, COL.moon, t + .3, 4, 20, 66, .9, 6); } },
    counter: { C: COL.blood, D: EMBER, n: 'ท่าสวนกลับ', back(g, f, t) { rim(g, f, 43, COL.blood, t, .9, [4, 1, 1, -1], 7); ring3(2, t, -1, false, (i, c, s, q) => g.fx(12, [f[0] + c * 26, f[1] - 32 + s * 9], [17, 30], COL.blood, { uP1: .45, uR: c > 0 ? 0 : Math.PI, uSeed: i, uA: .6 })); }, front(g, f, t) { for (const s of [-1, 1]) g.obj('sword5', [f[0] + s * 6, f[1] - 92], 13, COL.blood, { to: -Math.PI / 2 + s * .75, uGl: 1.3 }); ring3(2, t, -1, true, (i, c, s) => g.fx(12, [f[0] + c * 26, f[1] - 32 + s * 9], [17, 30], COL.blood, { uP1: .45, uR: c > 0 ? 0 : Math.PI, uSeed: i, uA: .9 })); } },
    reflect: { C: COL.shield, D: COL.moon, n: 'โล่สะท้อน', back(g, f, t) { rim(g, f, 44, COL.shield, t, .9, [6, 1, 0, 1], 2); mirrors(g, f, t, false); }, front(g, f, t) { mirrors(g, f, t, true); } },
    omni: { C: COL.star, D: COL.gold, n: 'หลอมรวมธาตุ', back(g, f, t) { rim(g, f, 44, COL.holy, t, .8, [4, 1, 1, 1], 5); fourOrbs(g, f, t, false); }, front(g, f, t) { fourOrbs(g, f, t, true); } },
    venom: { C: COL.poison, D: COL.leaf, n: 'เคลือบพิษร้าย', back(g, f, t) { rim(g, f, 42, COL.poison, t, .85, [3, 1, 0, 1], 8); }, front(g, f, t) { for (let i = 0; i < 6; i++) { const u = (t * .5 + i / 6) % 1, x = f[0] + [-28, 24, -14, 32, 8, -34][i]; g.fx(31, [x, f[1] - 2 - 50 * u], [2.6 + 3.4 * u, 2.6 + 3.4 * u], COL.poison, { uSeed: i, uA: env(u, 0, .15, .8, 1) }); } g.emb(E.flask, [f[0], f[1] - 92], [10, 10], COL.poison, { uA: .95 }); } },
    mana: { C: COL.volt, D: COL.moon, n: 'ม่านมานา', back(g, f, t) { rim(g, f, 44, COL.volt, t, .9, [7, 2, 1, 1], 4); g.fx(27, [f[0], f[1] - 38], [43, 34], COL.volt, { uA: .4, uSeed: 2 }); }, front(g, f, t) { motes(g, f, COL.volt, t, 7, 32, 66, .95, 6.5); } },
    regen: { C: COL.heal, D: COL.leaf, n: 'วิญญาณพงไพร', back(g, f, t) { rim(g, f, 42, COL.heal, t, .85, [5, 2, 0, 1], 3); }, front(g, f, t) { for (let i = 0; i < 4; i++) { const u = (t * .5 + i / 4) % 1; g.flip('plusGreen', [f[0] + [-25, 20, -8, 30][i], f[1] - 6 - 60 * u], [7, 7], 0, COL.heal, { uA: env(u, 0, .15, .7, 1), uGl: 0, uBr: .95 }); } } },
    guardian: { C: COL.star, D: COL.moon, n: 'ม่านวิญญาณ', back(g, f, t) { rim(g, f, 43, COL.star, t, .85, [6, 2, 1, 1], 6); wisps(g, f, t, false); }, front(g, f, t) { wisps(g, f, t, true); g.fx(14, [f[0], f[1] - 32], [35, 42], COL.star, { uP1: 1, uA: .3 }); } },
    shell: { C: COL.gold, D: COL.shield, n: 'กันการโจมตี', back(g, f, t) { rim(g, f, 42, COL.gold, t, .7, [6, 1, 0, 1], 2); }, front(g, f, t) { g.fx(14, [f[0], f[1] - 32], [36, 43], COL.gold, { uP1: 1, uA: .5 }); } },
    thorns: { C: COL.leaf, D: COL.earth, n: 'หนามสะท้อน', back(g, f, t) { rim(g, f, 42, COL.leaf, t, .85, [9, 4, 0, 1], 4); }, front(g, f, t) { orbit(7, 0, 0, (i, c, s, n) => s > -.2 && g.fx(15, [f[0] + c * 34, f[1] + s * 12 - 9], [5, 11], COL.leaf, { uP1: 1, uP2: .7, uR: c * .5, uSeed: i, uA: .9 })); } },
    // ลางท่าใหญ่ของบอสป่าทมิฬ: อยู่จนกว่าจะปล่อยท่า
    warned: { C: [[1, .05, .12], [1, .5, .36]], D: ABYSS, n: 'กำลังเตรียมท่าใหญ่', back(g, f, t) { const C = AURA.warned.C; rim(g, f, 51, C, t, 1, [5, 2, 2, -1], 3); for (let i = 0; i < 5; i++) { const q = Math.PI + i / 4 * Math.PI; g.fx(30, [f[0] + Math.cos(q) * 37, f[1] + Math.sin(q) * 12 - 24], [14, 28], i % 2 ? ABYSS : C, { uP1: .95, uSeed: i * 2.1 }); } }, front(g, f, t) { const C = AURA.warned.C, b = .5 + .5 * Math.sin(t * Math.PI * 2); for (let i = 0; i < 9; i++) { const u = (t + i / 9) % 1, q = i * 2.399 + u * 1.5, d = 56 * (1 - u) + 5; g.fx(18, [f[0] + Math.cos(q) * d, f[1] - 34 + Math.sin(q) * d * .8], [11, 2.6], i % 2 ? ABYSS : C, { uR: q + Math.PI + .5, uP1: .75, uA: Math.sin(u * Math.PI) }); } const p = [f[0], f[1] - 97]; g.fx(0, p, [26 + 5 * b, 26 + 5 * b], C, { uA: .9 }); g.emb(E.skull, p, [12.5 + b, 12.5 + b], C, {}); } }
  };
  function parryBlades(g, f, t, front) { ring3(3, t, 1, front, (i, c, s, q) => { const p = [f[0] + c * 37, f[1] - 36 + s * 11]; g.fx(12, [f[0], f[1] - 36], [40, 13], COL.moon, { uP1: .5, uR: q - .9, uSeed: i, uA: front ? .4 : .25 }); g.fx(0, p, [13, 24], COL.moon, { uA: front ? .7 : .4 }); g.obj(i ? 'sword0' : 'sword2', p, 19, i ? COL.moon : COL.gold, { to: -Math.PI / 2 + c * .16, uGl: 1.2, uA: front ? 1 : .6 }); }); }
  function mirrors(g, f, t, front) { ring3(4, t, 1, front, (i, c, s) => { const p = [f[0] + c * 38, f[1] - 34 + s * 11], b = Math.pow(Math.max(0, Math.sin(t * Math.PI + i * 1.57)), 8); g.fx(0, p, [15, 20], COL.shield, { uA: front ? .7 : .35 }); g.obj('shield', p, 11.5, COL.shield, { uGl: 1 + 1.5 * b, uA: front ? 1 : .55 }); if (front && b > .1) g.fx(10, [p[0] + 3, p[1] - 5], [15 * b, 15 * b], COL.moon, { uA: b }); }); }
  function fourOrbs(g, f, t, front) { const K = [COL.fire, COL.ice, COL.volt, COL.leaf], M = [E.flame, E.snow, E.bolt, E.leaf]; ring3(4, t, 1, front, (i, c, s) => { const p = [f[0] + c * 38, f[1] - 38 + s * 11], a = front ? 1 : .5; g.fx(0, p, [18, 18], K[i], { uA: a }); g.fx(31, p, [7, 7], K[i], { uSeed: i, uA: a }); g.emb(M[i], [p[0], p[1] - 14], [6.5, 6.5], K[i], { uA: a }); }); }
  function wisps(g, f, t, front) { ring3(3, t, 1, front, (i, c, s, q) => { const p = [f[0] + c * 37, f[1] - 40 + s * 11 + 3 * Math.sin(q * 2)], a = front ? 1 : .5; g.fx(0, p, [17, 17], COL.star, { uA: a }); g.emb(E.soul, p, [9.5, 10.5], COL.star, { uA: a }); }); }
  // อาวุธเคลือบธาตุ: ลูกธาตุสองดวงโคจรชิดตัว
  const enchantAura = el => { const F = BY_EL[el] || 'gold', C = COL[F]; return { C, D: C, n: 'อาวุธเคลือบธาตุ', back(g, f, t) { rim(g, f, 40, C, t, .75, [5, 1, 0, 1], 2); ring3(2, t, 1, false, (i, c, s) => g.fx(31, [f[0] + c * 33, f[1] - 30 + s * 10], [5, 5], C, { uA: .5, uSeed: i })); }, front(g, f, t) { ring3(2, t, 1, true, (i, c, s) => { const p = [f[0] + c * 33, f[1] - 30 + s * 10]; g.fx(0, p, [15, 15], C, { uA: .9 }); g.fx(31, p, [6, 6], C, { uSeed: i }); }); motes(g, f, C, t, 3, 26, 52, .7, 5); } }; };
  // รอปล่อยท่าสองจังหวะ: ของวิเศษของสกิลนั้นลอยค้างเหนือหัวจนถึงเทิร์นปล่อย
  const castAura = id => { const K = chargeOf(id, null); return { C: K.C, D: K.D, n: 'กำลังชาร์จ', back(g, f, t) { rim(g, f, 48, K.C, t, 1, [7, 3, 1, 1], 4); }, front(g, f, t) { for (let i = 0; i < 9; i++) { const u = (t * .5 + i / 9) % 1, q = i * 2.399 + u * 1.5, d = 54 * Math.pow(1 - u, 1.2) + 6; g.fx(18, [f[0] + Math.cos(q) * d, f[1] - 32 + Math.sin(q) * d * .7], [10, 2.6], i % 3 ? K.C : K.D, { uR: q + Math.PI + .5, uP1: .75, uA: Math.sin(u * Math.PI) * .9 }); } K.hero(g, f, { t: t + 4, a: .95, k: 1, d: 1, C: K.C, D: K.D, z: .92 }); } }; };
  const defs = {}, auraDef = k => defs[k] ||= AURA[k] || (k.startsWith('cast:') ? castAura(k.slice(5)) : k.startsWith('enchant:') ? enchantAura(k.slice(8)) : null);

  // สถานะที่แสดง เรียงตามความสำคัญ ตัวละครหนึ่งตัวแสดงพร้อมกันไม่เกินสองอย่าง (ที่เหลือดูจากไอคอนสถานะเดิม)
  function auraKeys(u, legacyAmbush) {
    const m = u.mods || {}, on = k => m[k]?.turns > 0, L = []; if (!(u.hp > 0)) return L;
    const add = (ok, k) => { if (ok && L.length < 2) L.push(k); };
    add(u.darkWarning, 'warned'); add(u.pendingCast, 'cast:' + u.pendingCast?.id); add(u.undying, 'undying'); add(u.lifePearlActive && u.hp === 1, 'pearl'); add(on('class10_parry'), 'parry'); add(u.enduranceTurns, 'endure'); add(u.assassinDodge?.ready, 'dodge');
    add(u.ambushHits > 0 && !u.temporary && !legacyAmbush, 'ambush' + Math.min(2, u.ambushHits)); add(u.magicHair, 'hair'); add(u.charged, 'focus'); add(on('counter50'), 'counter'); add(on('reflect50'), 'reflect'); add(on('omni'), 'omni'); add(on('poisonTouch2'), 'venom'); add(on('guardian'), 'guardian'); add(on('mpsave'), 'mana'); add(on('regen'), 'regen'); add(on('thorns2'), 'thorns'); add(on('immune_p') || on('immune_m'), 'shell');
    for (const k in m) if (k.startsWith('enchant_') && on(k)) add(1, 'enchant:' + k.slice(8)); return L;
  }

  // อบออร่าหนึ่งแบบเป็นแผ่นเฟรมครั้งเดียว แล้วเล่นวนด้วย canvas 2D ธรรมดา: ระหว่างต่อสู้จึงแทบไม่กินแรงเครื่อง
  const baked = new Map(), queue = []; let baking = 0, lastDraw = 0;
  const auraSpec = () => { const lv = window.BattleGraphics?.level?.() ?? 2; return lv === 1 ? { w: 112, h: 126, n: 20, cols: 5 } : { w: 160, h: 180, n: 30, cols: 6 }; };
  function bakeSheet(def, part, q) {
    const rows = Math.ceil(q.n / q.cols), w = q.w * q.cols, h = q.h * rows, L = CELL.L, dt = L / q.n, tailN = Math.floor(q.n / 4), f = [CELL.x, CELL.y];
    const shoot = (from, shift) => { G.begin(w, h, CELL.W, CELL.H, 0, 1); for (let i = from; i < q.n; i++) { const t = i * dt - shift; G.cell(i % q.cols * q.w, Math.floor(i / q.cols) * q.h, q.w, q.h, CELL.W, CELL.H, t + 40); def[part](G, f, t + L); } G.whole(); return G.end(true); };
    const cv = document.createElement('canvas'); cv.width = w; cv.height = h; const x = cv.getContext('2d'); x.drawImage(shoot(0, 0), 0, 0);
    // เฟรมช่วงท้ายเกลี่ยเข้าหาเฟรมต้น วนแล้วไม่สะดุด
    const im = shoot(q.n - tailN, L), z = document.createElement('canvas'); z.width = q.w; z.height = q.h; const y = z.getContext('2d');
    for (let i = q.n - tailN; i < q.n; i++) { const k = (i - (q.n - tailN) + 1) / (tailN + 1), sx = i % q.cols * q.w, sy = Math.floor(i / q.cols) * q.h; y.globalCompositeOperation = 'copy'; y.globalAlpha = 1 - k; y.drawImage(cv, sx, sy, q.w, q.h, 0, 0, q.w, q.h); y.globalCompositeOperation = 'lighter'; y.globalAlpha = k; y.drawImage(im, sx, sy, q.w, q.h, 0, 0, q.w, q.h); x.clearRect(sx, sy, q.w, q.h); x.drawImage(z, sx, sy); }
    return cv;
  }
  function pump() {
    baking = 0; if (!queue.length || dead) return; if (!G) try { if (!boot()) return; } catch { dead = true; return; } while (queue.length && !baked.has(queue[0][0])) queue.shift(); if (!queue.length) return; const [k, part] = queue[0], b = baked.get(k), art = G.ready && (!/regen/.test(k) || (G.warm('plusGreen'), G.has('plusGreen')));
    // รอให้ภาพวัตถุโหลดเสร็จ และเลี่ยงช่วงที่เอฟเฟกต์สกิลกำลังเล่น เพื่อไม่ให้ภาพสะดุด
    if (!art && b.tries++ < 40 || performance.now() - lastDraw < 160 && b.wait++ < 30) { baking = setTimeout(pump, 60); return; }
    queue.shift(); if (!art) b.plain = true; try { b[part] = bakeSheet(b.def, part, b.q); } catch (e) { b.bad = true; console.warn('Aura skipped', k, e.message); } if (queue.length) baking = setTimeout(pump, 30);
  }
  // ภาพอาวุธมาถึงช้ากว่าออร่า (เน็ตช้า): อบแผ่นที่ขาดภาพใหม่อีกครั้ง
  rebake = () => { for (const [k, b] of baked) if (b.plain) { b.plain = false; b.tries = b.wait = 0; queue.push([k, 'back'], [k, 'front']); } if (queue.length && !baking) baking = setTimeout(pump, 0); };
  function auraSheet(k) {
    let b = baked.get(k); if (!b) { const def = auraDef(k); b = { def, q: auraSpec(), tries: 0, wait: 0, bad: !def }; baked.set(k, b); if (def) { queue.push([k, 'back'], [k, 'front']); if (!baking) baking = setTimeout(pump, 0); } if (baked.size > 8) for (const [j, v] of baked) if (j !== k && v.front && v.back && !v.used) { v.front.width = v.back.width = 0; baked.delete(j); break; } }
    return b.bad || !b.front || !b.back ? null : b;
  }
  // ตัวเล่น: หนึ่งตัวละครมีผืนหลังตัวกับผืนหน้าตัว  mount(ผืน, 'back'|'front') หน้าเกมเป็นคนวางเข้าฉาก
  const live = new Map(); let beat24 = 0, lastTick = 0;
  function auraTick(now) {
    beat24 = 0; if (!live.size) return; if (document.hidden) return; if (now - lastTick < (live.size > 10 ? 66 : 38)) { beat24 = requestAnimationFrame(auraTick); return; } lastTick = now; for (const b of baked.values()) b.used = 0; let moving = false;
    for (const [id, e] of live) {
      if (!e.host.isConnected) { e.drop?.(); live.delete(id); continue; }
      const step = e.seen ? (now - e.seen) / 280 : 0; e.seen = now; const xs = ['back', 'front'].map(p => e[p].getContext('2d')); let any = false;
      for (const [k, v] of e.on) { const b = auraSheet(k); if (b) b.used = 1; v.a = Math.max(0, Math.min(1, v.a + (b && v.want && now >= v.from ? step : v.want ? 0 : -step))); if (!v.want && v.a <= 0) { e.on.delete(k); any = true; } }
      for (const [j, x] of xs.entries()) { const cv = x.canvas; x.setTransform(1, 0, 0, 1, 0, 0); x.globalAlpha = 1; x.clearRect(0, 0, cv.width, cv.height); let first = true; for (const [k, v] of e.on) { const b = baked.get(k); if (!b?.front || !b.back || v.a <= 0) continue; const q = b.q, ph = e.still ? 5.5 : ((now / 1000 + e.seed) % CELL.L) / CELL.L * q.n, i = Math.floor(ph) % q.n, m = e.still ? 0 : ph - Math.floor(ph), im = j ? b.front : b.back; if (!j && !first) continue; first = false; x.globalCompositeOperation = 'lighter'; for (const [n, w] of [[i, 1 - m], [(i + 1) % q.n, m]]) if (w > .01) { x.globalAlpha = w * v.a; x.drawImage(im, n % q.cols * q.w, Math.floor(n / q.cols) * q.h, q.w, q.h, 0, 0, cv.width, cv.height); } } }
      if (!e.on.size) { e.drop?.(); live.delete(id); continue; } if (!e.still || [...e.on.values()].some(v => v.want ? v.a < 1 : v.a > 0)) moving = true;
    }
    if (live.size && moving) beat24 = requestAnimationFrame(auraTick); else if (live.size) beat24 = setTimeout(() => { beat24 = requestAnimationFrame(auraTick); }, 600);
  }
  document.addEventListener('visibilitychange', () => { if (!document.hidden && live.size && !beat24) beat24 = requestAnimationFrame(auraTick); });
  // ขอให้ตัวละคร id แสดงออร่าตามรายการ keys (ว่าง = จางหายแล้วเก็บผืนคืน)
  // เว้นให้เอฟเฟกต์ตอนเริ่มทำงานเล่นก่อน แล้วออร่าค้างค่อยขึ้น จะได้ไม่ซ้อนกัน (มิลลิวินาที)
  const LATER = { undying: 1700, pearl: 1700, hair: 1700, warned: 1100, ambush1: 0, ambush2: 0, dodge: 300 };
  let chargeEnd = 0; const appear = k => { const now = performance.now(); return k.startsWith('cast:') ? chargeEnd > now - 2500 ? Math.max(now, chargeEnd) : now + 1250 : now + (LATER[k] ?? 600); };
  function syncAura(id, keys, make, now0 = false) {
    if (live.size > 10) keys = keys.slice(0, 1); // สนามใหญ่ (โคลอสเซียม) แสดงตัวละแบบเดียว
    let e = live.get(id); if (e && !e.host.isConnected) { e.drop?.(); live.delete(id); e = null; } if (!e && !keys.length || off() || dead) return null;
    try { if (!boot()) return null; } catch { dead = true; return null; }
    if (!e) { const q = auraSpec(), cv = () => { const c = document.createElement('canvas'); c.width = q.w; c.height = q.h; c.style.cssText = 'width:100%;height:100%;display:block;pointer-events:none'; return c; }; e = { back: cv(), front: cv(), on: new Map(), seed: Math.random() * CELL.L, still: matchMedia('(prefers-reduced-motion: reduce)').matches }; const h = make(e.back, e.front); e.host = h.host; e.drop = h.drop; live.set(id, e); }
    for (const [k, v] of e.on) v.want = keys.includes(k); for (const k of keys) if (!e.on.has(k)) { e.on.set(k, { a: 0, want: true, from: now0 ? 0 : appear(k) }); auraSheet(k); }
    if (!beat24) beat24 = requestAnimationFrame(auraTick); return e;
  }
  // เวลาที่เริ่มได้ยิน และเวลาที่ดังสุดของไฟล์เสียงเดิมแต่ละไฟล์ (วินาที)
  const STRIKE = {"a46":[0.04,0.14],"a47":[0.02,0.1],"a49":[0.04,0.16],"a53":[0.04,0.24],"upload_1f566cb08b23":[0.08,0.14],"a50":[0.1,0.18],"a57":[0.12,0.16],"a58":[0.08,0.22],"a62":[0.14,0.2],"a69":[0.1,0.38],"a75":[0.0,0.1],"upload_a072720df2b8":[0.0,0.04],"a31":[0.02,0.14],"a32":[0.0,0.04],"a33":[0.02,0.62],"a43":[0.02,0.08],"a16":[0.3,0.54],"a22":[0.12,0.24],"upload_bdf4191a942e":[0.14,0.2],"upload_288457b2f6f6":[0.0,0.04],"a40":[0.08,0.26],"a7":[0.08,0.18],"a26":[0.38,0.68],"upload_823ca10d36c3":[0.2,0.66],"a30":[0.04,0.28],"a52":[0.18,0.24],"a51":[0.3,0.38],"a5":[0.16,0.68],"a37":[0.66,0.98],"a36":[0.2,0.78],"upload_9677fe5bdb10":[0.26,1.28],"upload_c165d95dadb0":[0.04,0.74],"a78":[0.18,0.24],"upload_c7083078bbdc":[0.06,0.12],"upload_e026bc6d36a0":[0.14,0.2],"a4":[0.02,0.38],"a28":[0.76,1.22],"a76":[0.5,0.54],"upload_8154d63f83ea":[0.28,0.3],"a18":[0.1,0.26],"a15":[0.04,1.38],"a34":[0.16,0.4],"upload_c8a321eff1e5":[0.12,0.24],"upload_57a48271daad":[0.06,0.12],"upload_ca3311db0e99":[0.02,0.16],"upload_45baf4a0d480":[0.1,0.16]};

  const off = () => { try { return new URLSearchParams(location.search).get('fx') === 'classic' || localStorage.getItem('soulbeast-classic-fx') === '1'; } catch { return false; } };
  let quality = 1, slow = 0, due = 0;
  const RUNE = [0, 27, 35, 45, 58, 74, 92, 104], POWER = [26, 37, 43, 50, 58, 70, 84, 98]; // รัศมีวงเวทและเอฟเฟกต์ตามระดับ สูงสุดคลุม 7 ช่อง (112 หน่วย)

  // จังหวะของตัวละครที่ใช้จริง (วินาที): เฟรมที่อาวุธโดน หรือเฟรมที่ปล่อยพลัง
  const beat = (char, phase) => { const L = window.GRAND_FX_SPRITES || (typeof HexMotion !== 'undefined' ? HexMotion.spriteCatalog : null), a = L?.[char]?.actions?.[phase]; return a ? (phase === 'melee' ? a.impactMs || (char === 'aegis-dragon' ? 260 : 840) : a.releaseMs || 700) / 1000 : null; };
  // เวลากระทบ: ท่าใกล้ตรงเฟรมฟันพอดี  ท่าไกลเลื่อนตามเฟรมปล่อยของตัวนั้น (ค่าเดิมคิดจากตัวละครตัวอย่างของสกิล)
  const hitAt = (effect, q, phase) => { const base = effect.contact || .5; if (q.id === 'flying_p2' && q.strike || q.id === 'original_flying_p2') return (beat(q.char, 'melee') || .56) / (effect.fx?.flight ? 1.4 : 1); if (q.charge || !effect.contact) return base; if (LEAPS.has(q.id)) return LEAP.up + (beat(q.char, 'melee') ?? .4) + LEAP.fly; if (phase === 'melee') { const mine = beat(q.char, 'melee'), model = beat(effect.fx?.characterId, 'melee'); return mine === null ? base : WAVE.has(q.id) ? mine + (model !== null && base - model > .2 ? base - model : .47) : mine; } if (phase !== 'ranged') return base; const mine = beat(q.char, 'ranged'), model = beat(effect.fx?.characterId, 'ranged'); return mine && model ? Math.max(mine + .12, base + mine - model) : base; };

  // กระดานวาดส่วนตัวสำหรับชั้นภาพเดิม: ภาพที่ไม่อยู่ในรายการเก็บจะไม่ถูกวาด ส่วนเส้นและอนุภาคที่วาดด้วยโค้ดผ่านหมด
  const blank = cv => { const x = cv.getContext('2d'); x.setTransform(1, 0, 0, 1, 0, 0); x.clearRect(0, 0, cv.width, cv.height); return cv; };
  const LAY = {}; let pass = null;
  // วาดภาพเดียวกันลงกระดานหลังตัวละครแทน ตำแหน่งและความโปร่งใสเท่าเดิม
  const tuck = (x, y, im, a) => { y.save(); y.setTransform(x.getTransform()); y.globalAlpha = x.globalAlpha; y.globalCompositeOperation = 'source-over'; if (x.filter) y.filter = x.filter; CanvasRenderingContext2D.prototype.drawImage.call(y, im, ...a); y.restore(); };
  const lay = (k, like, z) => { let cv = LAY[k]; if (!cv) { cv = LAY[k] = document.createElement('canvas'); const x = cv.getContext('2d'), native = CanvasRenderingContext2D.prototype.drawImage; x.drawImage = function (im, ...a) { if (pass) { const n = pass.name(im); if (n && !pass.has.has(n)) return; if (n && pass.behind?.has(n) && pass.back !== cv) { tuck(x, pass.back.getContext('2d'), im, a); return; } } native.call(x, im, ...a); }; } const w = Math.round(like.width * z), h = Math.round(like.height * z); if (cv.width !== w || cv.height !== h) { cv.width = w; cv.height = h; } return cv; };

  // ห่อเอฟเฟกต์เดิมของเกม: วาดของเดิมก่อน แล้ววาดชั้นใหม่ทับบน canvas เดียวกันด้วยนาฬิกาเดียวกัน
  function wrap(effect, q) {
    const B = q.charge ? null : bossOf(q.id); if (dead || off() || q.passive && !B || !q.sk) return null; if (q.id === 'me_trap') effect = { ...effect, contact: q.strike ? .53 : .48, end: q.strike ? 1.9 : 1.6 };
    effect.tips = true; // ปลายลมหายใจและลำแสงของเดิมโค้งมนด้วย
    try { if (!boot()) return null; } catch (e) { dead = true; console.warn('GrandFX off', e.message); return null; }
    let c = classify(q.id, q.sk, q.vfx, { phase: q.phase, char: q.char }); if (B) { const F = formTint(q.id, q.el), C = F || B.C, D = F ? c.fam && F === COL.dark ? B.D : [B.D[1].map(v => v * .7), F[1]] : B.D; c = { ...c, tier: B.tier, soft: false, C, D, mix: [C[0], D[1]], detail: .5, shot: false, falls: false }; }
    const T = c.tier, d = c.detail, xy = p => [p.x, p.y], lift = 32; // ตัวละครบนกระดานสูงราว 68 หน่วย
    const cells = (q.points?.length ? q.points : [q.at]).map(xy), xs = cells.map(p => p[0]), ys = cells.map(p => p[1]), area = cells.length > 1;
    const at = area ? [(Math.min(...xs) + Math.max(...xs)) / 2, (Math.min(...ys) + Math.max(...ys)) / 2] : xy(q.at), body = p => [p[0], p[1] - lift];
    const reach = area ? Math.min(150, Math.max(Math.max(...xs) - Math.min(...xs), (Math.max(...ys) - Math.min(...ys)) * 1.4) / 2 + 37) : 0;
    const R = Math.max((POWER[T - 1] + d * 13) * (c.soft ? .7 : 1), reach * .72), contact = B?.contact && (q.id === 'wb_storm' || !effect.contact) ? B.contact : Math.max(.05, hitAt(effect, q, c.phase)), tail = B ? B.tail : .6 + .15 * T + .25 * d;
    const tg = (q.targets?.length ? q.targets : [q.at]).map(xy).map(body);
    const S = { c, id: q.id, name: q.sk.name || '', R, z: Math.max(.12, R / 400), rune: Math.min(112, RUNE[T - 1] + d * 9), cells, at, body: body(at), foot: xy(q.from), contact, fly: Math.min(.46, contact * .55), tail, finale: .42 + .03 * T, muzzle: q.muzzle ? xy(q.muzzle) : body(xy(q.from)), dir: Math.sign(at[0] - q.from.x) || 1, targets: tg, others: area ? tg.slice(0, 8) : [], cache: {} };
    const f0 = effect.fx || {}, st0 = f0.style || {}, media = effect.media || [], Q = S.q = tuneOf(q.id, c, S.name, q.sk, media, f0), two = TWO.has(q.id); if (B) { Object.assign(Q, { art: new Set((B.art || '').split(' ').filter(Boolean)), fx: [], old: false, lock: 0, storm: 0, gale: 0, back: B.life ? 'life' : '', ring: B.ring || '', plus: '', canvas: [B.small ? .75 : 1, B.small || 1], tuck: null, tint: formTint(q.id, q.el) ? hueOf(c.C[0]) - hueOf(B.C[0]) : 0 }); S.C = c.C; S.D = c.D; S.mix = c.mix; S.mid = [at[0], at[1] + (area ? 62 : 0)]; S.spots = q.summons?.length ? q.summons.map(xy) : [[S.foot[0] - 96, S.foot[1] + 40], [S.foot[0] + 96, S.foot[1] + 40]]; } if (Q.storm) S.fly = Math.min(.66, contact * .6); if (Q.jade) { c.D = [[.12, .78, .3], [.78, 1, .62]]; c.mix = c.C; } if (Q.mono) { c.D = c.C; c.mix = c.C; c.e2 = c.e1; }
    if (LEAPS.has(q.id) && !q.charge) { const L = leapOf(q.from, q.face || 1); S.leap = L; S.face = q.face < 0 ? -1 : 1; S.muzzle = [q.from.x + L.dx + S.face * 24, q.from.y + L.dy - 28]; }
    S.hits = c.kind === 'hit' && !Q.lock ? Math.max(1, Math.min(24, q.strikes?.length ? q.strikes.length : q.sk.raw?.hits || 1)) : 1; S.gap = slashGap(S.hits) * 1.4 / 1000; const natural = S.hits > 1 && flies(q.sk); if (natural) S.gap = SHOT; if (!q.charge && !q.passive) shown = { gap: S.hits > 1 ? S.gap / 1.4 * 1000 : 0, span: (S.hits - 1) * S.gap / 1.4 * 1000 }; S.back = Q.back;
    S.strikes = q.strikes?.length ? q.strikes.map(xy).map(body) : Array.from({ length: S.hits }, (_, i) => S.others.length ? S.others[i % S.others.length] : [S.body[0] + [0, -13, 14, -8, 9, 0][i % 6], S.body[1] + [0, 7, -8, -11, 9, 0][i % 6]]);
    if (AIR.has(q.id)) { const [rise, split, fall, gap] = [.43, .08, .68, .045]; S.air = { rise, split, fall, gap }; }
    for (const k of [...(UNITY[q.id] || '').split(' ').map(k => k === 'circle' ? /ice/.test(c.fam) ? 'iceCircle' : 'waterCircle' : k), Q.ring, Q.plus, ...Q.fx, Q.smoke && 'smoke', Q.meteor && 'meteor', Q.star && 'star4', c.wave && 'blade', ...(Q.storm || Q.gale === 'hit' ? [galeKind(S), 'leaf'] : []), Q.gale === 'field' && 'gust', ...(S.leap ? ['blade', 'slash', 'sweep', 'whack', 'dust'] : []), S.air && 'dust', ...(S.back === 'life' ? ['plusGreen', 'plusPink'] : []), ...(two ? ['dust', 'rocks', 'gust', 'smoke'] : []), ...(B ? ['storm', 'smoke', 'dust', 'leaf', B.ring, B.life && 'plusGreen'] : [])]) if (k) G.warm(k);
    if (!q.charge && c.kind === 'hit') due = performance.now() + contact / (q.rate || 1.4) * 1000;
    // ภาพเดิมวาดเต็ม: ท่าที่ภาพเดิมสื่อกติกา (กำแพง เทเลพอร์ต บิน แยกร่าง) และสกิลที่เลือกใช้ของเดิม
    const keep = !B && !!(f0.utility || f0.flight || f0.shadow || f0.id === 'th_hide' || q.keep);
    let shaken = 0, old = keep, layer = !keep && !q.charge && !Q.lock && !!effect.name; const last = (S.hits - 1) * S.gap + (S.leap ? LEAP.hold : 0), oldHits = effect.hits || 1, oldGap = effect.gap || 0, [ca, cz] = Q.canvas || [1, 1];
    // เวลาของชั้นภาพเดิม: เลื่อนให้กระทบพร้อมกัน และยืดช่วงหลายครั้งให้ตรงจังหวะใหม่
    const past = t => { const h = t - contact, b = S.leap ? LEAP.up + effect.contact + LEAP.fly : effect.contact || contact; if (!effect.contact || two && !q.strike) return t; if (h <= 0 || S.hits < 2 || oldHits < 2 || !oldGap || natural && Math.abs(S.gap - oldGap) < .001) return b + h; const span = (oldHits - 1) * oldGap; return b + (h < last ? h / last * span : span + h - last); }; const rock = (frame, a, ms) => (q.board || frame.closest('svg'))?.animate?.([0, 1, -.8, .55, -.35, .15, 0].map((v, i) => ({ transform: `translate(${v * a}px,${v * a * (i % 2 ? -.7 : .6)}px)` })), { duration: ms, easing: 'linear' });
    // จอสั่นของสกิลระดับ 6 ขึ้นไป รวมสกิลที่ใช้ภาพเดิมและท่าร่าย (ท่าร่ายสั่นเบากว่า)
    const quake = (frame, t, h) => { const hit = c.kind === 'hit' && !c.soft; if (h < 0 || t < .3) return; if (hit && T > 3 || T > 5) { if (shaken < 1) { shaken = 1; hit ? rock(frame, (T - 1.5) * (c.near ? 1.2 : 1), 200 + 24 * T) : rock(frame, 1.2 + (T - 5) * .8, 340); } if (hit && T > 6 && h >= S.finale + last && shaken < 2) { shaken = 2; rock(frame, T, 420); } } };
    S.spawn = q.spawn ? xy(q.spawn) : at; S.big = q.size || 1; S.dirc = q.face < 0 ? -1 : 1; if (q.charge) { S.K = chargeOf(q.id, c); chargeEnd = performance.now() + (effect.end - .25) / ((q.rate || 1.4) / 1.4) * 1000; } const warp = Q.hole && !q.charge && q.scene && (window.BattleGraphics?.level?.() ?? 2) > 1 ? lens(S, q.scene) : null, linger = Q.hole ? HOLE.gone + .8 : 0;
    // สกิลที่ใช้ของเดิม: วาดของเดิมตรง ๆ ย้ายเฉพาะชิ้นที่สั่งไปหลังตัวละคร
    const classicFull = (frame, u, behind, getFloor) => { if (!Q.tuck || !effect.name) { effect.draw(frame, u, behind, getFloor); return; } const b = behind || getFloor?.(), x = frame.getContext('2d'); if (!b) { effect.draw(frame, u, behind, getFloor); return; } const C2 = blank(lay('tuck', frame, 1)); x.drawImage = function (im, ...a) { if (Q.tuck.has(effect.name(im))) tuck(x, C2.getContext('2d'), im, a); else CanvasRenderingContext2D.prototype.drawImage.call(x, im, ...a); }; try { effect.draw(frame, u, b, () => b); } finally { delete x.drawImage; } const y = b.getContext('2d'); y.save(); y.setTransform(1, 0, 0, 1, 0, 0); y.globalAlpha = 1; y.globalCompositeOperation = 'source-over'; y.drawImage(C2, 0, 0, b.width, b.height); y.restore(); };
    const spill = (S.hits - 1) * S.gap + (S.back ? .9 : 0) + (S.leap ? LEAP.hold : 0);
    // ชั้นภาพเดิม: อนุภาคธาตุที่ canvas เดิมวาดทั้งหมด และชิ้นที่เลือกไว้
    const classic = (frame, back, t) => { try { const u = past(t); if (u < 0 || u > effect.end) return; const level = window.BattleGraphics?.level?.() ?? 2, z = Math.min(1, (level === 1 ? 700 : 1100) / frame.width) * Math.max(.6, quality), A = lay('front', frame, z), B2 = lay('back', frame, z); const C2 = Q.tuck ? blank(lay('tuck', frame, z)) : null; pass = { has: Q.art, name: effect.name, behind: Q.tuck, back: C2 }; effect.draw(A, u, B2, () => B2); const put = (cv, im) => { const x = cv.getContext('2d'), k = cv.width / 610; x.save(); x.setTransform(1, 0, 0, 1, 0, 0); x.globalAlpha = ca; x.globalCompositeOperation = 'source-over'; if (Q.jade) x.filter = 'hue-rotate(95deg)'; else if (Q.tint) x.filter = `hue-rotate(${Q.tint | 0}deg)`; const px = at[0] * k, py = at[1] * k; x.drawImage(im, px * (1 - cz), py * (1 - cz), cv.width * cz, cv.height * cz); x.restore(); }; pass = null; if (back) { put(back, B2); if (C2) put(back, C2); } put(frame, A); if (Q.glow && t - contact < last - .08) { const x = frame.getContext('2d'); x.save(); x.setTransform(1, 0, 0, 1, 0, 0); x.globalCompositeOperation = 'lighter'; for (let n = 0; n < 2; n++) x.drawImage(A, 0, 0, frame.width, frame.height); x.restore(); } } catch (e) { layer = false; console.warn('Classic layer skipped', q.id, e.message); } finally { pass = null; } };
    return {
      ...effect, contact: q.charge || !effect.contact && !(two && q.strike) && q.id !== 'original_flying_p2' ? effect.contact : contact, end: q.charge ? effect.end : Math.max(effect.end, contact + (c.kind === 'hit' ? Math.max(tail + spill, linger) : 1.1 + .06 * T), Q.coins ? 1.75 : 0), beat: contact, grand: c, tune: Q,
      draw(frame, t, behind, getFloor) {
        if (Q.old && !keep && !q.charge) { const u = past(t); if (u >= 0 && u <= effect.end) classicFull(frame, u, behind, getFloor); else for (const cv of [frame, behind]) if (cv) { const x = cv.getContext('2d'); x.setTransform(1, 0, 0, 1, 0, 0); x.clearRect(0, 0, cv.width, cv.height); } quake(frame, t, t - contact); if (Q.coins && !dead && G) try { const w = Math.min(frame.width, 1000); G.begin(w, Math.round(w * frame.height / frame.width), 610, 610 * frame.height / frame.width, t, .8); coinToss(G, S, t); const im = G.end(true), x = frame.getContext('2d'); x.save(); x.setTransform(1, 0, 0, 1, 0, 0); x.globalAlpha = 1; x.globalCompositeOperation = 'source-over'; x.drawImage(im, 0, 0, frame.width, frame.height); x.restore(); } catch (e) { dead = true; console.warn('GrandFX off', e.message); } return; }
        if (old && t <= effect.end) try { effect.draw(frame, t, behind, getFloor); } catch (e) { old = false; console.warn('Classic art skipped', q.id, e.message); } else { const x = frame.getContext('2d'); x.setTransform(1, 0, 0, 1, 0, 0); x.clearRect(0, 0, frame.width, frame.height); if (behind) { const y = behind.getContext('2d'); y.setTransform(1, 0, 0, 1, 0, 0); y.clearRect(0, 0, behind.width, behind.height); } }
        if (dead || !G) return; if (Q.old && !q.charge) { quake(frame, t, t - Math.max(contact, .35)); return; }
        const began = performance.now(), level = window.BattleGraphics?.level?.() ?? 2, W = 610, H = W * frame.height / frame.width, h = t - contact, hit = c.kind === 'hit';
        const w = Math.round(Math.min(frame.width, level === 1 ? 480 : level === 2 ? 800 : 1100) * quality), hh = Math.round(w * frame.height / frame.width), thin = (level === 1 ? .4 : 1) * (quality < 1 ? .6 : 1) * (.8 + .5 * d);
        const paint = (canvas, fn, glow, before) => { G.begin(w, hh, W, H, t, thin); fn(G); const im = G.end(glow), x = canvas.getContext('2d'); x.save(); x.setTransform(1, 0, 0, 1, 0, 0); x.globalAlpha = 1; x.globalCompositeOperation = 'source-over'; before?.(x); x.drawImage(im, 0, 0, canvas.width, canvas.height); x.restore(); };
        try {
          lastDraw = began; if (q.charge) { const e = effect.end, b0 = behind || getFloor?.(); if (b0) paint(b0, g => chargeFloor(g, S, t, e), false, x => { const k = S.K.doom ? .42 * env(t, .1, .6, e - .25, e) : 0; if (k > .01) { x.fillStyle = `rgba(8,4,20,${k})`; x.fillRect(0, 0, x.canvas.width, x.canvas.height); } }); paint(frame, g => chargeUp(g, S, t, e), level > 1); if (effect.name && !keep) { const A = lay('front', frame, .7), B2 = lay('back', frame, .7); pass = null; try { effect.draw(A, t, B2, () => B2); for (const [cv, im] of [[b0, B2], [frame, A]]) if (cv) { const x = cv.getContext('2d'); x.save(); x.setTransform(1, 0, 0, 1, 0, 0); x.globalAlpha = 1; x.globalCompositeOperation = 'source-over'; x.drawImage(im, 0, 0, cv.width, cv.height); x.restore(); } } catch { } } if (T > 5 && t > 1.02 && shaken < 1) { shaken = 1; rock(frame, 1 + (T - 5) * 1.2, 300); } return; }
          const back = behind || getFloor?.(), dim = T > 4 ? (.12 + .06 * (T - 4)) * (hit ? 1 : .6) * env(t, 0, contact * .7, contact + .4, contact + tail * .8) * 1.35 : 0;
          if (B) { // บอสและพาสซีฟอสูรตำนาน
            const shade = q.passive ? 0 : dim; if (back) paint(back, g => { if (Q.ring) footRing(g, S, t); B.back(g, S, t, h); }, T > 5 && level > 1, x => { if (shade > .01) { x.fillStyle = `rgba(6,4,14,${shade})`; x.fillRect(0, 0, x.canvas.width, x.canvas.height); } });
            paint(frame, g => { B.front(g, S, t, h); }, level > 1); if (layer && !q.passive && (!B.late || h > 0)) classic(frame, back, t);
            if (B.shake && shaken < B.shake.length && h >= B.shake[shaken]) { rock(frame, (T - 2.5) * (shaken ? .8 : 1.15), 240 + 24 * T); shaken++; } return;
          }
          if (two) { // ท่าสองจังหวะ: ออกตัว / โจมตี
            const fly = q.id === 'flying_p2', trap = q.id === 'me_trap'; if (back && fly && q.strike) flyShade(back, S, h);
            if (!q.strike) { if (!trap && back) paint(back, g => { if (!fly) digDown(g, S, t); }, false); paint(frame, g => { fly ? flyUp(g, S, t) : trap ? trapSet(g, S, t) : 0; }, level > 1); }
            else { paint(frame, g => { fly ? flyDown(g, S, t, h) : trap ? trapBoom(g, S, t, h) : digUp(g, S, t, h); }, level > 1); if (h >= 0 && shaken < 1) { shaken = 1; rock(frame, trap ? 6 : 5, 320); } }
            if (layer) classic(frame, back, t); return;
          }
          if (back) paint(back, g => { sky(g, S, t, h); if (Q.ring) footRing(g, S, t); const h1 = S.leap ? h - LEAP.hold : h; floor(g, S, t - (h - h1), h1); unityFloor(g, S, t - (h - h1), h1); if (hit) bigFloor(g, S, h1 - (S.hits - 1) * S.gap); if (Q.hole) holeBack(g, S, t, h); }, T > 5 && level > 1, x => { if (dim > .01) { const s = x.canvas.width / W, r = x.createRadialGradient(at[0] * s, at[1] * s, 60 * s, at[0] * s, at[1] * s, 520 * s); r.addColorStop(0, `rgba(6,6,14,${dim * .7})`); r.addColorStop(.35, `rgba(6,6,14,${dim})`); r.addColorStop(1, `rgba(6,6,14,${dim * .55})`); x.fillStyle = r; x.fillRect(0, 0, x.canvas.width, x.canvas.height); } });
          paint(frame, g => { if (hit) { charge(g, S, t); if (S.leap) leapSlash(g, S, t, h); const h1 = S.leap ? h - LEAP.hold : h; if (c.shot || c.wave || Q.storm || Q.force) travel(g, S, t); if (h1 > (S.leap ? -.02 : S.air ? -1.4 : -.6)) impact(g, S, t, h1); bigFront(g, S, h1 - (S.hits - 1) * S.gap); if (Q.gale) gale(g, S, t, h); if (Q.mouth) mouthBeam(g, S, t, h); if (Q.hole) holeFront(g, S, t, h); } else aura(g, S, t, h); if (Q.plus) plusUp(g, S, h); unityFront(g, S, S.leap ? h - LEAP.hold : h - (S.hits - 1) * S.gap); if (S.back) drainBack(g, S, h); }, level > 1);
          if (layer) classic(frame, back, t);
          quake(frame, t, h); warp?.(Math.max(0, holeSize(h))); if (Q.hole && h > HOLE.gone - .06 && shaken < 3) { shaken = 3; rock(frame, 9, 460); }
        } catch (e) { dead = true; console.warn('GrandFX off', e.message); }
        // เครื่องช้า: ลดความละเอียดของชั้นใหม่เองอัตโนมัติ
        slow = slow * .9 + (performance.now() - began) * .1; if (slow > 11 && quality > .5) { quality *= .8; slow = 4; }
      }
    };
  }
  window.GrandFX = {
    wrap, classify, phaseOf, hitGap, flies, shotGap,
    // เวลาจริงจากฮิตแรกถึงฮิตสุดท้ายของภาพล่าสุด (มิลลิวินาที ที่ความเร็ว ×1)
    get span() { return shown.span; },
    // ท่าที่ถอยกระโดดก่อนฟัน: ระยะถอย และเวลาที่หน้าเกมต้องรอก่อนเริ่มท่า กับก่อนขึ้นเลข (มิลลิวินาที)
    // ออร่าสถานะ: รายการที่ต้องแสดงจากสถานะของตัวละคร และตัวซิงก์เข้าฉาก
    auraKeys, syncAura, auraName: k => auraDef(k)?.n || '', auras: Object.keys(AURA), cell: CELL, charged: id => !!CH[id], boss: id => BOSS[id]?.tier || 0,
airborne: id => AIR.has(id), leap: (id, from, face) => LEAPS.has(id) ? { ...leapOf(from, face || 1), wait: LEAP.up / 1.4 * 1000, fly: LEAP.fly / 1.4 * 1000 } : null, tune: (id, c, name, sk, media, fx) => tuneOf(id, c, name, sk, media, fx), two: id => TWO.has(id), unity: id => UNITY[id] || '',
    // จังหวะเสียงเดิม: [รอกี่วินาที, ข้ามช่วงเงียบต้นไฟล์กี่วินาที] เพื่อให้จุดดังสุดตรงกับภาพกระทบ
    // ไม่แก้ไฟล์เสียง และไม่ข้ามส่วนที่ได้ยิน  ธนู ปืน ฮีล โล่ ไม่อยู่ในตาราง จึงดังตอนปล่อยเหมือนเดิม
    strike(key, left = (due - performance.now()) / 1000) {
      const m = STRIKE[key]; if (!m || off() || dead || !(left > 0) || left > 2.5) return [0, 0];
      const wait = left - m[1]; return wait >= 0 ? [Math.min(1.5, wait), 0] : [0, Math.min(Math.max(0, m[0] - .02), -wait)];
    },
    // ชิ้นวาดพื้นฐานให้หน้าอื่นใช้ร่วม (ฉากเดินโคลอสเซียม): คืน null เมื่อเครื่องใช้ไม่ได้ ให้หน้านั้นกลับไปใช้ภาพเดิม
    kit() { if (dead || off()) return null; try { return boot() && { g: G, COL, E, bolt, verts, rng, env, ease, clamp, mix, TAU }; } catch (e) { dead = true; console.warn('GrandFX off', e.message); return null; } },
    get active() { return !dead && !off(); }
  };
})();
