const $=id=>document.getElementById(id);
const source='./assets/hologram.mp4';
const video=document.createElement('video');
video.src=source;video.playsInline=true;video.preload='auto';
let ar,found=false,wanted=false,active=false,busy=false,cleanup=[],started=false;
let audio, ambient, muted=false;
const LOAD_MS=3000, CUT_TIME=16.92;
let loading=false, ready=false, loadTimer=null, stageTimer=null, playAttempt=0;
let cardEpoch=0, outroTimer=null, complete=false;
function hideCards(){
  ++cardEpoch;
  clearTimeout(outroTimer);outroTimer=null;
  for(const name of ['intro','outro']){
    const box=$(name+'Card'),clip=$(name+'Screen');
    box.hidden=true;clip.classList.remove('playing');clip.pause();
  }
}
function showCard(name){
  hideCards();
  const epoch=cardEpoch,box=$(name+'Card'),clip=$(name+'Screen');
  box.hidden=false;
  clip.muted=true;
  try{clip.currentTime=0;}catch{}
  // Static poster is always available until the muted clip actually starts.
  try{
    Promise.resolve(clip.play()).then(()=>{
      if(epoch===cardEpoch&&!box.hidden)clip.classList.add('playing');
      else if(box.hidden)clip.pause();
    }).catch(()=>{});
  }catch{}
}
function showOutro(){
  showCard('outro');
  outroTimer=setTimeout(()=>hideCards(),3000);
}
function unlock(){try{audio ||= new (window.AudioContext||window.webkitAudioContext)();audio.resume().catch(()=>{});}catch{}}
function tone(freq=440,duration=.18,volume=.035,end=freq){if(!audio||muted)return;const t=audio.currentTime,o=audio.createOscillator(),g=audio.createGain();o.type='sine';o.frequency.setValueAtTime(freq,t);o.frequency.exponentialRampToValueAtTime(end,t+duration);g.gain.setValueAtTime(.0001,t);g.gain.exponentialRampToValueAtTime(volume,t+.025);g.gain.exponentialRampToValueAtTime(.0001,t+duration);o.connect(g);g.connect(audio.destination);o.start(t);o.stop(t+duration+.01);}
function staticBurst(){
  if(!audio||muted)return;
  const duration=.24, t=audio.currentTime;
  const length=Math.ceil(audio.sampleRate*duration);
  const buffer=audio.createBuffer(1,length,audio.sampleRate);
  const samples=buffer.getChannelData(0);
  for(let i=0;i<length;i++){
    const x=i/length;
    const flutter=.55+.45*Math.sin(x*27)**2;
    samples[i]=(Math.random()*2-1)*flutter;
  }
  const noise=audio.createBufferSource(), filter=audio.createBiquadFilter(), gain=audio.createGain();
  noise.buffer=buffer;filter.type='bandpass';filter.frequency.value=1650;filter.Q.value=.65;
  gain.gain.setValueAtTime(.0001,t);
  gain.gain.linearRampToValueAtTime(.095,t+.025);
  gain.gain.linearRampToValueAtTime(.055,t+.15);
  gain.gain.exponentialRampToValueAtTime(.0001,t+duration);
  noise.connect(filter);filter.connect(gain);gain.connect(audio.destination);
  noise.start(t);noise.stop(t+duration);
}
function hum(on){if(!audio)return;if(ambient){try{ambient.stop();}catch{}ambient=null;}if(on&&!muted){ambient=audio.createOscillator();const g=audio.createGain();ambient.type='sine';ambient.frequency.value=82;g.gain.value=.012;ambient.connect(g);g.connect(audio.destination);ambient.start();}}
$('fx').onclick=()=>{unlock();muted=!muted;$('fx').textContent=muted?'Effets sonores : off':'Effets sonores : on';hum(!muted&&wanted&&found&&(loading||!video.paused));};
let transitionPlayed=false;
const status=t=>$('status').textContent=t;
function cancelLoading(){
  clearTimeout(loadTimer);clearTimeout(stageTimer);
  loadTimer=stageTimer=null;loading=false;
  if(!$('introCard').hidden)hideCards();
}
function beginPlayback(){
  if(!active||!found||!wanted)return;
  const attempt=++playAttempt;
  $('play').disabled=true;
  video.play().then(()=>{
    if(attempt!==playAttempt){if(!active||!found||!wanted)video.pause();return;}
    if(!found||!active||!wanted){video.pause();return;}
    started=true;status('Transmission active');hum(true);
    $('play').disabled=false;
  }).catch(()=>{
    if(attempt!==playAttempt||!active||!found||!wanted)return;
    hum(false);$('play').disabled=false;
    status('Connexion établie. Touchez Lancer pour recevoir la transmission.');
  });
}
function play(){
  if(!found||!active)return;
  if(complete||video.ended){resetReplay();}
  unlock();wanted=true;$('authorization').hidden=true;
  if(loading)return;
  if(started||ready){beginPlayback();return;}
  loading=true;$('play').disabled=true;
  tone(180,.5,.045,760);hum(true);
  status('Connexion au réseau royal…');
  showCard('intro');
  stageTimer=setTimeout(()=>{
    if(loading&&active&&found&&wanted)status('Synchronisation du signal…');
  },1450);
  loadTimer=setTimeout(()=>{
    cancelLoading();
    if(!active||!found||!wanted)return;
    ready=true;beginPlayback();
  },LOAD_MS);
}
$('play').onclick=play;
function resetReplay(){
  hideCards();cancelLoading();++playAttempt;video.pause();hum(false);video.currentTime=0;
  transitionPlayed=false;started=false;ready=false;complete=false;
}
$('replay').onclick=()=>{
  if(!active||!found)return;
  resetReplay();play();
};
video.addEventListener('ended',()=>{cancelLoading();wanted=false;complete=true;hum(false);tone(660,.45,.04,990);status('AUTORISATION ROYALE ACCORDÉE');$('authorization').hidden=false;showOutro();});
video.addEventListener('error',()=>status('Vidéo introuvable ou illisible.'));
async function stop(){hideCards();complete=false;cancelLoading();++playAttempt;ready=false;hum(false);transitionPlayed=false;active=false;found=false;wanted=false;started=false;video.pause();video.currentTime=0;if(ar){try{ar.renderer.setAnimationLoop(null);await ar.stop();}catch(e){console.warn(e);}for(const f of cleanup)f();cleanup=[];ar.renderer.dispose();ar=null;}$('stage').replaceChildren();$('panel').classList.remove('active');$('heading').hidden=false;$('start').hidden=false;$('play').hidden=true;$('replay').hidden=true;$('stop').hidden=true;$('authorization').hidden=true;}
$('stop').onclick=async()=>{if(busy)return;busy=true;try{await stop();status('Projecteur désactivé.');}finally{busy=false;}};
$('start').onclick=async()=>{if(busy||active)return;unlock();tone(220,.3,.04,550);busy=true;$('start').disabled=true;status('Chargement du système…');try{
if(!window.isSecureContext)throw Error('Une adresse HTTPS est nécessaire.');
for(const path of ['./assets/projecteur.mind',source]){const r=await fetch(path,{method:'HEAD'});if(!r.ok)throw Error('Fichier manquant : '+path);}
const THREE=await import('three');const {MindARThree}=await import('https://cdn.jsdelivr.net/npm/mind-ar@1.2.5/dist/mindar-image-three.prod.js');
ar=new MindARThree({container:$('stage'),imageTargetSrc:'./assets/projecteur.mind',maxTrack:1,uiLoading:'no',uiScanning:'no',uiError:'no',filterMinCF:0.0005,filterBeta:0.005,warmupTolerance:5,missTolerance:12});
const {renderer,scene,camera}=ar;const anchor=ar.addAnchor(0);
const texture=new THREE.VideoTexture(video);texture.minFilter=THREE.LinearFilter;texture.magFilter=THREE.LinearFilter;
const mat=new THREE.ShaderMaterial({transparent:true,depthWrite:false,side:THREE.DoubleSide,uniforms:{tex:{value:texture},time:{value:0},glitch:{value:0},reveal:{value:0}},vertexShader:`varying vec2 vUv;void main(){vUv=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,fragmentShader:`uniform sampler2D tex;uniform float time;uniform float glitch;uniform float reveal;varying vec2 vUv;void main(){vec2 uv=vUv;uv.x+=glitch*.018*sin(floor(uv.y*42.)*19.+time*90.);vec4 c=texture2D(tex,clamp(uv,0.,1.));float g=c.g-max(c.r,c.b);float a=1.-smoothstep(.07,.38,g);float lum=dot(c.rgb,vec3(.299,.587,.114));lum=pow(clamp(lum,0.,1.),.78);float face=smoothstep(.55,.78,vUv.y);float scan=1.-mix(.14,.045,face)*(1.+sin(vUv.y*420.+time*8.));vec3 blue=mix(vec3(.09,.29,.49),vec3(.82,.98,1.),lum);float fade=smoothstep(.015,.27,vUv.y);gl_FragColor=vec4(blue*scan,a*.88*fade*reveal*(1.-glitch*.22));}`});
const mesh=new THREE.Mesh(new THREE.PlaneGeometry(1,1),mat);const height=1.8;mesh.scale.set(height*.75,height,1);mesh.rotation.x=Math.PI/2;mesh.position.set(0,0,height/2);anchor.group.add(mesh);
const ring=new THREE.Mesh(new THREE.RingGeometry(.29,.32,64),new THREE.MeshBasicMaterial({color:0x65dfff,transparent:true,opacity:.65,side:THREE.DoubleSide,depthWrite:false}));ring.position.z=.01;anchor.group.add(ring);
const rings=[];for(let i=0;i<3;i++){const r=new THREE.Mesh(new THREE.RingGeometry(.20,.212,64),new THREE.MeshBasicMaterial({color:0x8ceaff,transparent:true,opacity:0,side:THREE.DoubleSide,depthWrite:false,blending:THREE.AdditiveBlending}));anchor.group.add(r);rings.push(r);}
const positions=new Float32Array(48*3);const pg=new THREE.BufferGeometry();pg.setAttribute('position',new THREE.BufferAttribute(positions,3));const particles=new THREE.Points(pg,new THREE.PointsMaterial({color:0x9deaff,size:.012,transparent:true,opacity:.35,depthWrite:false,blending:THREE.AdditiveBlending}));anchor.group.add(particles);
const beam=new THREE.Mesh(new THREE.CylinderGeometry(.42,.12,.65,48,1,true),new THREE.MeshBasicMaterial({color:0x65dfff,transparent:true,opacity:.075,side:THREE.DoubleSide,depthWrite:false,blending:THREE.AdditiveBlending}));beam.rotation.x=Math.PI/2;beam.position.z=.325;anchor.group.add(beam);
cleanup.push(()=>{texture.dispose();for(const m of [mesh,ring,beam,...rings,particles]){m.geometry.dispose();m.material.dispose();}});
anchor.onTargetFound=()=>{found=true;tone(520,.15,.025,740);$('play').disabled=false;$('replay').disabled=false;if(!complete){status(wanted?'Signal rétabli.':'Signal détecté. Touchez Lancer.');if(wanted)play();}};anchor.onTargetLost=()=>{found=false;cancelLoading();++playAttempt;hum(false);video.pause();$('play').disabled=true;$('replay').disabled=true;if(!complete)status('Signal perdu. Cadrez de nouveau le projecteur.');};
await ar.start();active=true;$('panel').classList.add('active');$('heading').hidden=true;$('start').hidden=true;$('play').hidden=false;$('replay').hidden=false;$('stop').hidden=false;$('play').disabled=!found;$('replay').disabled=!found;status(found?'Signal détecté. Touchez Lancer.':'Recherche du projecteur…');renderer.setAnimationLoop(t=>{const s=video.currentTime;const end=video.duration||28;mat.uniforms.time.value=t/1000;mat.uniforms.reveal.value=started?Math.min(1,s/.45,Math.max(0,(end-s)/.45)):0;mat.uniforms.glitch.value=Math.max(0,1-Math.abs(s-CUT_TIME)/.17);ring.material.opacity=.45+.15*Math.sin(t/350);const live=loading||(started&&!video.ended);beam.visible=live;beam.material.opacity=.045+.025*Math.sin(t/220);particles.visible=live;for(let i=0;i<48;i++){const f=(t*.00023+i/48)%1,ang=i*2.399+t*.0002;positions[i*3]=Math.cos(ang)*(.12+.18*f);positions[i*3+1]=Math.sin(ang)*(.12+.18*f);positions[i*3+2]=.02+f*.75;}pg.attributes.position.needsUpdate=true;for(let i=0;i<rings.length;i++){const f=(t*.0006+i/3)%1;rings[i].scale.setScalar(1+f*.9);rings[i].position.z=.015+f*.18;rings[i].material.opacity=live?.38*(1-f):0;}if(live&&wanted&&found&&!video.paused&&s>=CUT_TIME&&!transitionPlayed){transitionPlayed=true;staticBurst();}renderer.render(scene,camera);});
}catch(e){console.error(e);await stop();status('Erreur : '+(e.message||e)+' Vérifiez Safari, HTTPS et les fichiers.');}finally{busy=false;$('start').disabled=false;}};
// Standalone final transmission: deliberately never uses the AR green-screen source.
const backupSource='./assets/hologram_backup.mp4';
let backupEpoch=0;
const fallback=$('fallback');
function backupMessage(message=''){
  $('fallbackMessage').textContent=message;
  $('fallbackMessage').hidden=!message;
}
$('fallbackClose').onclick=()=>{
  ++backupEpoch;
  fallback.pause();fallback.hidden=true;
  fallback.removeAttribute('src');fallback.load();
  $('fallbackClose').hidden=true;backupMessage();
  $('panel').hidden=false;status('Prêt.');
};
fallback.addEventListener('playing',()=>{if(!fallback.hidden)backupMessage();});
fallback.addEventListener('error',()=>{if(!fallback.hidden)backupMessage('Transmission vidéo indisponible. Fermez la vidéo puis réessayez.');});
$('backup').onclick=async()=>{
  if(busy||!fallback.hidden)return;
  busy=true;
  try{
    const cameraWasActive=!!ar;
    const stopping=stop();
    if(cameraWasActive)await stopping;
    const epoch=++backupEpoch;
    $('panel').hidden=true;
    $('fallbackClose').hidden=false;
    fallback.hidden=false;
    backupMessage();
    fallback.src=backupSource;
    try{
      Promise.resolve(fallback.play()).catch(()=>{
        if(epoch!==backupEpoch||fallback.hidden)return;
        if(!fallback.error)backupMessage('Touchez Lecture pour lancer la transmission.');
      });
    }catch{
      if(!fallback.error)backupMessage('Touchez Lecture pour lancer la transmission.');
    }
  }finally{busy=false;}
};
