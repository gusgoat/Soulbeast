// Generated from HexBattle.meteorVfx in battle-ui-v1/skill-fx/stage.html.
// Do not edit by hand. Run build-field-meteor.cjs.
export const meteorFiles={"rock":"meteor_rock.webp","atlas":"meteor_atlas.webp","projectile":"meteor_projectile.png","fracture":"meteor_fracture.png"};
export function createMeteorVfx({rock,atlas,projectile,fracture}){
    const hit=1.42,release=.45,end=3.8,tau=Math.PI*2;
    const clamp=x=>Math.min(1,Math.max(0,x));
    const noise=n=>{const k=Math.sin(n*17.31+2.48)*43758.54;return k-Math.floor(k)};
    function drawGround(ctx,aim,points,w,time){
      if(time<hit||time>=end||!points.length||!fracture?.naturalWidth)return;
      const width=w*3.26,height=width*fracture.naturalHeight/fracture.naturalWidth;
      ctx.save();
      ctx.globalAlpha*=clamp((time-hit)/.12)*clamp((end-time)/.39);
      ctx.drawImage(fracture,aim.x-width/2,aim.y-height/2,width,height);ctx.restore();
    }
    function draw(ctx,origin,aim,points,w,time,reduced=false,includeGround=true){
      if(time<0||time>=end||!points.length)return;
      const t=reduced?(time<hit?.36:1.8):time,age=t-hit;
      ctx.save();
      function sprite(row,f,x,y,size,height=size,alpha=1,angle=0){
        if(!atlas?.naturalWidth||f<0||f>=1||alpha<=0)return;
        const i=Math.min(23,Math.floor(f*24)),tile=144;
        ctx.save();ctx.globalAlpha=clamp(alpha);ctx.translate(x,y);ctx.rotate(angle);
        ctx.drawImage(atlas,i%8*tile,(row*3+Math.floor(i/8))*tile,tile,tile,-size/2,-height/2,size,height);ctx.restore();
      }
      function light(x,y,rx,ry,core,edge){
        ctx.save();ctx.translate(x,y);ctx.scale(rx,ry);
        const g=ctx.createRadialGradient(0,0,0,0,0,1);g.addColorStop(0,core);g.addColorStop(.46,edge);g.addColorStop(1,'transparent');
        ctx.fillStyle=g;ctx.fillRect(-1,-1,2,2);ctx.restore();
      }
      function ellipse(x,y,rx,ry,color,width=1){
        ctx.beginPath();ctx.strokeStyle=color;ctx.lineWidth=width;ctx.ellipse(x,y,rx,ry,0,0,tau);ctx.stroke();
      }
      if(age<0){
        const f=clamp((t-release)/(hit-release)),k=.37*f+.63*f*f;
        // The shadow contracts toward the marked cell as the rock approaches it.
        const x=aim.x+(1-k)*w*2.27,y=aim.y-w*.37-(1-k)*w*3.12;
        light(aim.x+(1-k)*w*.44,aim.y,w*(1.33-.45*k),w*(.57-.18*k),'rgba(15,5,4,.78)','rgba(24,6,3,.36)');
        ctx.save();ctx.globalAlpha=clamp(t*4)*(.68+.25*k);
        ellipse(aim.x,aim.y,w*(1.44-k*.30),w*(.62-k*.12),'#ff9654',2);
        for(let i=0;i<6;i++){
          const a=i*tau/6+t*.42,rx=w*(1.32-k*.25);
          ctx.beginPath();ctx.ellipse(aim.x,aim.y,rx,rx*.45,0,a,a+.62);ctx.strokeStyle='#ffe3a0';ctx.stroke();
        }
        ctx.restore();
        if(reduced||t<release)return ctx.restore();
        const scale=w*(.67+.62*k);
        // Local -Y follows the painted tail, with the rock head at the origin.
        ctx.save();ctx.translate(x,y);ctx.rotate(.63);
        const flight=t-release;
        const ignition=clamp(flight/.09);
        for(let i=0;i<6;i++){
          const u=(flight*.95+i/6)%1;
          const bend=Math.sin(i*2.4+u*4)*(.28+.34*u);
          const width=scale*(1.10+1.15*u);
          sprite(2,.27+.46*u,bend*scale,-scale*(.78+2.45*u),
            width,width*.94,ignition*.78*Math.sin(Math.PI*u),bend*.55);
        }
        for(const side of [-1,1]){
          for(let i=0;i<3;i++){
            const u=(flight*1.35+(i+(side+1)*.19)/3)%1;
            const offset=.34+.16*Math.sin(Math.PI*u)+.13*Math.sin(u*6+i);
            const strength=ignition*Math.sin(Math.PI*u);
            sprite(5,.35+.52*u,side*scale*offset,-scale*(.18+1.8*u),
              scale*(.67+.30*u),scale*(.94+.68*u),strength*.92,side*.21);
          }
        }
        ctx.restore();
        if(projectile?.naturalWidth){
          // The original artwork includes its tail. Keep the glowing head on the flight path.
          const size=scale*2.65;
          ctx.save();ctx.translate(x,y);ctx.rotate(-.16);ctx.scale(-1,1);
          ctx.drawImage(projectile,-size*.77,-size*.77,size,size);ctx.restore();
        }
        ctx.restore();return;
      }
      if(includeGround)drawGround(ctx,aim,points,w,time);
      const {x,y}=aim,tail=clamp((end-time)/.39);
      const wave=clamp(age/.68),r=w*(.23+1.70*(1-(1-wave)**2));
      if(wave<1){
        ellipse(x,y,r,r*.49,'rgba(255,211,139,'+(.92*(1-wave))+')',2.8);
        sprite(4,Math.min(.98,.07+wave*.73),x,y,r*2.2,r*1.06,1-wave*.70);
      }
      // The meteor makes one crater. Smoke and debris spread from its center.
      sprite(2,(age-.20)/1.82,x+age*7,y-w*.40-age*12,w*3.25,w*1.80,.73*tail);
      if(age<1.28){
        const u=age/1.28,expansion=.80+.36*Math.sin(u*Math.PI/2);
        sprite(1,(1-u)*.72,x,y-w*(.43+.15*u),w*3.48*expansion,w*2.35*expansion,clamp((1-u)*4));
      }
      light(x,y-8,w*.97,w*.55,'rgba(255,243,199,'+(.9*clamp(1-age/.20))+')','rgba(255,175,44,'+(.45*clamp(1-age/.25))+')');
      if(!reduced)for(let i=0;i<27;i++){
        const length=.50+noise(i+46)*.68,progress=age/length;if(progress>=1)continue;
        const a=i*2.40,reach=w*(.63+noise(i)*1.05),height=w*(.36+noise(i+51)*.64);
        const px=x+Math.cos(a)*reach*progress,py=y+Math.sin(a)*reach*.5*progress-4*height*progress*(1-progress);
        ctx.save();ctx.globalAlpha=clamp((1-progress)*4);ctx.translate(px,py);ctx.rotate(a+progress*4);
        if(i%4===0&&rock?.naturalWidth){
          const sz=w*(.08+noise(i+9)*.09);ctx.drawImage(rock,-sz/2,-sz/2,sz,sz);
        }else{ctx.fillStyle=i%3?'#ffb647':'#ffefbd';ctx.fillRect(-1,-3,2,w*.065)}
        ctx.restore();
      }
      ctx.restore();
    }
    return {drawGround,draw,hit,release,end};
}
