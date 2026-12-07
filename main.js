const $=id=>document.getElementById(id);
const video=document.createElement('video');
video.src='./assets/test_hologram.mp4';video.playsInline=true;video.setAttribute('playsinline','');video.preload='auto';video.crossOrigin='anonymous';
let ar,found=false,wanted=false,active=false,busy=false,raf=false;
const status=t=>$('status').textContent=t;
function play(){if(!found||!active)return;wanted=true;video.play().then(()=>{if(!found||!active||!wanted)video.pause();else status('Transmission active');}).catch(()=>{status('Touchez Lancer pour autoriser le son.');});}
$('play').onclick=play;
$('replay').onclick=()=>{video.currentTime=0;play();};
video.addEventListener('ended',()=>{wanted=false;status('Fin de transmission.');});
video.addEventListener('error',()=>status('Vidéo introuvable ou illisible : vérifiez assets/test_hologram.mp4.'));
async function stop(){active=false;found=false;wanted=false;video.pause();if(ar){try{ar.renderer.setAnimationLoop(null);await ar.stop();ar.renderer.dispose();}catch(e){console.warn(e);}ar=null;}$('stage').replaceChildren();$('panel').classList.remove('active');$('heading').hidden=false;$('start').hidden=false;$('play').hidden=true;$('replay').hidden=true;$('stop').hidden=true;}
$('stop').onclick=async()=>{await stop();status('Projecteur désactivé.');};
$('start').onclick=async()=>{if(busy||active)return;busy=true;$('start').disabled=true;status('Chargement du système…');try{
if(!window.isSecureContext)throw Error('Une adresse HTTPS est nécessaire.');
for(const path of ['./assets/projecteur.mind','./assets/test_hologram.mp4']){const r=await fetch(path,{method:'HEAD'});if(!r.ok)throw Error('Fichier manquant : '+path);}
const THREE=await import('three');const {MindARThree}=await import('https://cdn.jsdelivr.net/npm/mind-ar@1.2.5/dist/mindar-image-three.prod.js');
ar=new MindARThree({container:$('stage'),imageTargetSrc:'./assets/projecteur.mind',maxTrack:1,uiLoading:'no',uiScanning:'no',uiError:'no',filterMinCF:0.001,filterBeta:0.01});
const {renderer,scene,camera}=ar;const anchor=ar.addAnchor(0);
const texture=new THREE.VideoTexture(video);texture.minFilter=THREE.LinearFilter;texture.magFilter=THREE.LinearFilter;
const mat=new THREE.ShaderMaterial({transparent:true,depthWrite:false,side:THREE.DoubleSide,uniforms:{tex:{value:texture},time:{value:0}},vertexShader:`varying vec2 vUv;void main(){vUv=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,fragmentShader:`uniform sampler2D tex;uniform float time;varying vec2 vUv;void main(){vec4 c=texture2D(tex,vUv);float g=c.g-max(c.r,c.b);float a=1.-smoothstep(.06,.32,g);float lum=dot(c.rgb,vec3(.299,.587,.114));float scan=.82+.18*sin(vUv.y*700.+time*9.);vec3 blue=mix(vec3(.05,.35,.65),vec3(.72,.96,1.),lum);gl_FragColor=vec4(blue*scan,a*.82);}`});
const mesh=new THREE.Mesh(new THREE.PlaneGeometry(1,1),mat);const height=2;function size(){const ratio=video.videoWidth&&video.videoHeight?video.videoWidth/video.videoHeight:9/16;mesh.scale.set(height*ratio,height,1);}size();video.addEventListener('loadedmetadata',size,{once:true});mesh.rotation.x=Math.PI/2;mesh.position.set(0,0,height/2);anchor.group.add(mesh);
const ring=new THREE.Mesh(new THREE.RingGeometry(.31,.35,64),new THREE.MeshBasicMaterial({color:0x65dfff,transparent:true,opacity:.65,side:THREE.DoubleSide}));ring.position.z=.01;anchor.group.add(ring);
anchor.onTargetFound=()=>{found=true;$('play').disabled=false;$('replay').disabled=false;status('Signal détecté. Touchez Lancer.');if(wanted)play();};anchor.onTargetLost=()=>{found=false;video.pause();$('play').disabled=true;$('replay').disabled=true;status('Signal perdu. Cadrez de nouveau le projecteur.');};
await ar.start();active=true;$('panel').classList.add('active');$('heading').hidden=true;$('start').hidden=true;$('play').hidden=false;$('replay').hidden=false;$('stop').hidden=false;status(found?'Signal détecté. Touchez Lancer.':'Recherche du projecteur…');renderer.setAnimationLoop(t=>{mat.uniforms.time.value=t/1000;renderer.render(scene,camera);});
}catch(e){console.error(e);await stop();status('Erreur : '+(e.message||e)+' Vérifiez Safari, HTTPS et les fichiers.');}finally{busy=false;$('start').disabled=false;}};
$('backup').onclick=async()=>{if(busy)return;await stop();const f=$('fallback');f.src=video.src;f.hidden=false;$('panel').classList.add('active');$('heading').hidden=true;$('start').hidden=true;$('backup').hidden=true;const close=document.createElement('button');close.textContent='Fermer la vidéo';$('panel').append(close);close.onclick=()=>{f.pause();f.hidden=true;close.remove();$('backup').hidden=false;$('start').hidden=false;$('heading').hidden=false;$('panel').classList.remove('active');status('Prêt.');};status('Mode vidéo de secours (fond vert pour ce prototype).');try{await f.play();}catch{status('Touchez Lecture sur la vidéo.');}};
