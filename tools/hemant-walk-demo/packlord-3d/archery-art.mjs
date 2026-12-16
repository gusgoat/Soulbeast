import {Group,Vector3} from './vendor/three-gltf-v2.mjs';

// The class palettes share the aged gold used on the Soulbeast frames.
const palettes={
 archer:  [0x14664e,0x53e7ad,0xe0fff0],
 ranger:  [0x934023,0xffad39,0xfff3b5],
 sniper:  [0x991636,0xff4248,0xffd8a3],
 wildlord:[0x205365,0x3fdcd6,0xe2ffff],
 bard:    [0x583592,0xc58aff,0xffeaff],
 maestro: [0x254ea2,0x63cfff,0xecffff],
 dirge:   [0x721437,0xff387b,0xffc1ee]
};
const gold=0xf1ac40,light=0xffecad,bronze=0x8b4619,ink=0x261624;
const TAU=Math.PI*2;

// Reuse the GLTF renderer's own Three.js classes without a second Three build.
export function createArcheryArt(asset,key){
 const palette=palettes[key.split('-')[0]];
 if(!palette)return null;
 let sample;
 asset.traverse(o=>{if(!sample&&o.isSkinnedMesh)sample=o;});
 if(!sample)return null;
 const Mesh=Object.getPrototypeOf(Object.getPrototypeOf(sample)).constructor;
 const Geometry=sample.geometry.constructor,Attribute=sample.geometry.attributes.position.constructor;
 const Material=sample.material.constructor;
 const group=new Group(),pieces=[];
 const [deep,gem,ice]=palette;
 const color=sample.material.color.clone();
 function shape(build,options={}){
  const pts=[],cols=[];
  function vertex(v,tint){
   pts.push(...v);
   color.setHex(tint);cols.push(color.r,color.g,color.b);
  }
  function face(a,b,c,ca,cb=ca,cc=ca){
   vertex(a,ca);vertex(b,cb);vertex(c,cc);
  }
  // Cross-section bands give the ornaments real facets and glints in profile.
  function bands(rows,sides=8,phase=0){
   const point=([x,r],i)=>[x,r*Math.cos(phase+i*TAU/sides),r*Math.sin(phase+i*TAU/sides)];
   for(let j=1;j<rows.length;j++)for(let i=0;i<sides;i++){
    const a=rows[j-1],b=rows[j],c=Array.isArray(a[2])?a[2][i%a[2].length]:a[2];
    const s=point(a,i),t=point(a,i+1),u=point(b,i),v=point(b,i+1);
    face(s,t,u,c);face(t,v,u,c);
   }
  }
  build(bands,face);
  const geom=new Geometry();
  geom.setAttribute('position',new Attribute(new Float32Array(pts),3));
  geom.setAttribute('color',new Attribute(new Float32Array(cols),3));
  geom.computeVertexNormals();
  const mat=new Material({vertexColors:true,side:2,flatShading:true,roughness:.4,metalness:.22,...options});
  const obj=new Mesh(geom,mat);
  obj.frustumCulled=false;
  group.add(obj);pieces.push(obj);
  return obj;
 }
 const strand=()=>shape(bands=>bands([
  [0,.011,bronze],[.011,.012,light],[.024,.011,gold],[.037,.0078,[0xc18646,0xffedbd,0xfff8dc,0xb38559,0xffecc0,0xfff3d7]],
  [.925,.0078,bronze],[.937,.0115,light],[.954,.0105,deep],[.969,.011,gold],[.99,.012,light],[1,.007]
 ],6),{emissive:0x7c5733,emissiveIntensity:.38,metalness:.08});
 const a=strand(),b=strand();
 const dart=shape((bands,face)=>{
  // Lacquered shaft, contrasting gilt bands and faceted jewel.
  bands([[0,0,light],[.012,.017,bronze],[.027,.016,light],[.04,.013,deep],
   [.194,.013,light],[.204,.016,gold],[.22,.015,ink],[.238,.012,[bronze,gold,light,bronze,ink,gold]],
   [.73,.012,deep],[.74,.014,light],[.755,.016,bronze],[.768,.018,gem],
   [.79,.021,light],[.805,.022,gold],[.825,.016,bronze],[.834,0]],6);
  bands([[.785,.008,gold],[.84,.045,[gold,bronze,light,gold]],[.988,0]],4);
  bands([[.805,.014,deep],[.858,.039,[ice,gem,deep,gem]],[.982,0]],4,Math.PI/4);
  for(let k=0;k<4;k++){
   const a=k*TAU/4,cos=Math.cos(a),sin=Math.sin(a);
   const v=(x,y,z=0)=>[x,y*cos-z*sin,y*sin+z*cos];
   // Thin swept wings, a contrasting spine, and stepped feather tips.
   const base=v(.044,.009),tip=v(.219,.009),ridge=v(.118,.033,.009);
   const edge=[v(.023,.05),v(.063,.055),v(.071,.046),v(.075,.052),v(.106,.049),v(.114,.041),v(.117,.046),v(.153,.038),tip];
   face(base,edge[0],ridge,deep,gem,gem);face(base,ridge,tip,deep,gem,deep);
   for(let i=1;i<edge.length;i++){
    const p=edge[i-1],q=edge[i],h=v(q[0],Math.hypot(q[1],q[2])+.005);
    face(ridge,p,q,deep,i%3?gem:ice,gem);
    face(p,q,h,light);
    if(i===2||i===5||i===7){
     const root=v(q[0]+.041,.013,.006);
     face(q,root,v(q[0]+.006,Math.hypot(q[1],q[2]),.002),light,deep,ice);
    }
   }
   const inner=v(.79,.016),peak=v(.854,.053),back=v(.758,.057);
   face(inner,back,peak,bronze,light,gold);
   face(peak,back,v(.837,.033,.012),light,gold,bronze);
   face(peak,v(.837,.033,.012),v(1,0),light,gem,ice);
   face(inner,v(.86,.017,.047),v(1,0),deep,gem,ice);
  }
 },{transparent:true,emissive:0x371a08,emissiveIntensity:.28});
 const jewel=shape(bands=>bands([[.823,.005,gem],[.858,.050,[ice,gem]],[.955,.001]],4,Math.PI/4),
   {transparent:true,emissive:gem,emissiveIntensity:.65,metalness:0});
 // A brief four-point reflection on the gem. Its planes turn with the model.
 const sparkle=shape((bands,face)=>{
  for(let j=0;j<2;j++)for(let i=0;i<4;i++){
   const ray=(n,r)=>[Math.cos(n*TAU/4)*r,j?Math.sin(n*TAU/4)*r:0,j?0:Math.sin(n*TAU/4)*r];
   face(ray(i,i%2?.091:.06),ray(i-1,.012),ray(i+1,.012),ice,light,ice);
  }
 },{transparent:true,depthWrite:false,emissive:ice,emissiveIntensity:1.7,metalness:0});
 const axis=new Vector3(1,0,0),delta=new Vector3();
 function span(mesh,l,r,width=1){
  delta.subVectors(r,l);
  const length=delta.length();
  mesh.position.copy(l);
  mesh.scale.set(length,width,width);
  mesh.quaternion.setFromUnitVectors(axis,delta.normalize());
 }
 return {
  group,
  update(data){
   group.visible=!!data?.world;
   if(!group.visible)return;
   const [bottom,mid,top,tail,tip]=data.world;
   span(a,mid,bottom);span(b,mid,top);
   const alpha=data.arrowOpacity;
   sparkle.visible=alpha>.001&&data.glint>.24;
   dart.visible=jewel.visible=alpha>.001;
   if(!dart.visible)return;
   span(dart,tail,tip,.8+.2*alpha);
   dart.rotateX(.48+.3*data.fly);
   jewel.position.copy(dart.position);jewel.quaternion.copy(dart.quaternion);jewel.scale.copy(dart.scale);
   dart.material.opacity=jewel.material.opacity=alpha;
   jewel.material.emissiveIntensity=.32+data.glint*.72;
   if(sparkle.visible){
    const pulse=(data.glint-.24)/.76;
    sparkle.position.copy(tail).lerp(tip,.84+.035*pulse);
    sparkle.quaternion.copy(dart.quaternion);
    sparkle.rotateX(.7*pulse);
    sparkle.scale.setScalar(.45+.55*pulse);
    sparkle.material.opacity=.84*pulse*alpha;
   }
  },
  dispose(){for(const obj of pieces){obj.geometry.dispose();obj.material.dispose();}}
 };
}