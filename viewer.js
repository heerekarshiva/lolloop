import * as THREE from 'three';
import {GLTFLoader} from 'three/addons/loaders/GLTFLoader.js';

// Studio lighting from your JSX files: chrome needs light and dark panels to reflect
function studio(renderer){
  const s=new THREE.Scene();s.background=new THREE.Color('#8c8c8c');
  for(const [c,i,p,w,h] of [['white',3,[0,6,0],8,8],['white',2.5,[-5,1,2],2,7],['white',2,[5,2,-1],3,7],
    ['black',1,[-3,0,-5],3,8],['black',1,[3,0,5],1.2,8],['black',1,[6,-1,2],2,6],['black',1,[-6,-1,-2],2,6]]){
    const m=new THREE.Mesh(new THREE.PlaneGeometry(w,h),new THREE.MeshBasicMaterial({color:new THREE.Color(c).multiplyScalar(i),side:THREE.DoubleSide}));
    m.position.set(...p);m.lookAt(0,0,0);s.add(m);
  }
  return new THREE.PMREMGenerator(renderer).fromScene(s).texture;
}
// Soft gradient studio for the loop: smooth reflections, no hard panel edges
function soft(){
  const w=512,h=256,d=new Uint8Array(w*h*4);
  const K=[[-1,.8],[-.6,.62],[-.3,.88],[-.08,.22],[.08,.5],[.35,.98],[.7,.7],[1,.95]];
  for(let j=0;j<h;j++){
    const lat=((j+.5)/h-.5)*Math.PI,y=Math.sin(lat);
    let k=1;while(k<K.length-1&&y>K[k][0])k++;
    const [a,p]=K[k-1],[b,q]=K[k],L=p+(q-p)*(y-a)/(b-a);
    for(let i=0;i<w;i++){
      const x=Math.cos(lat)*Math.cos(((i+.5)/w-.5)*2*Math.PI);
      const v=235*L*(1-.6*Math.exp(-(((x+.72)/.16)**2)));
      d.set([v,v,v,255],(j*w+i)*4);
    }
  }
  const t=new THREE.DataTexture(d,w,h);
  t.mapping=THREE.EquirectangularReflectionMapping;t.colorSpace=THREE.SRGBColorSpace;
  t.magFilter=t.minFilter=THREE.LinearFilter;t.needsUpdate=true;return t;
}
const still=matchMedia('(prefers-reduced-motion: reduce)').matches;

for(const el of document.querySelectorAll('[data-model]')){
  try{
    const renderer=new THREE.WebGLRenderer({antialias:true,alpha:true});
    renderer.setPixelRatio(Math.min(devicePixelRatio,2));
    const loop=el.classList.contains('loop');
    renderer.toneMapping=loop?THREE.NoToneMapping:THREE.ACESFilmicToneMapping;
    const scene=new THREE.Scene(),camera=new THREE.PerspectiveCamera(28,1,.1,100),pivot=new THREE.Group();
    scene.environment=loop?soft():studio(renderer);scene.add(pivot);el.append(renderer.domElement);
    let size,visible=false,drag=null,turn=0;
    const fit=()=>{
      const w=el.clientWidth,h=el.clientHeight;renderer.setSize(w,h,false);
      camera.aspect=w/h;camera.updateProjectionMatrix();
      if(size){const t=Math.tan(THREE.MathUtils.degToRad(14));
        camera.position.z=Math.max(size.y/2/t,size.x/2/(t*camera.aspect))*1.08+size.z/2;}
    };
    const url=el.dataset.model,done=g=>{
      const box=new THREE.Box3().setFromObject(g.scene);size=box.getSize(new THREE.Vector3());
      g.scene.position.sub(box.getCenter(new THREE.Vector3()));pivot.add(g.scene);fit();
    },fail=e=>{el.textContent='3D model could not load.';console.error(e)};
    const loader=new GLTFLoader();
    if(window.MODELS) loader.parse(Uint8Array.from(atob(window.MODELS[url]),c=>c.charCodeAt(0)).buffer,'',done,fail);
    else loader.load(url,done,undefined,fail);
    new ResizeObserver(fit).observe(el);
    new IntersectionObserver(([e])=>visible=e.isIntersecting).observe(el);
    el.onpointerdown=e=>{drag=e.clientX;el.setPointerCapture(e.pointerId)};
    el.onpointermove=e=>{if(drag!==null){turn+=(e.clientX-drag)*.01;drag=e.clientX}};
    el.onpointerup=el.onpointercancel=()=>drag=null;
    renderer.setAnimationLoop(ms=>{
      if(!visible)return;
      pivot.rotation.y=turn+(still?0:Math.sin(ms/2400)*.35);
      renderer.render(scene,camera);
    });
  }catch(e){el.textContent='3D view is not supported in this browser.';console.error(e)}
}
