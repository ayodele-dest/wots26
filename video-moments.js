const canvas = document.querySelector('#video-canvas');
const ctx = canvas?.getContext('2d');
const source = document.querySelector('#camera-source');
const recordedPreview = document.querySelector('#recorded-preview');
const stageNote = document.querySelector('#video-stage-note');
const countdown = document.querySelector('#video-countdown');
const recordingPill = document.querySelector('#recording-pill');
const recordingTime = document.querySelector('#recording-time');
const status = document.querySelector('#video-status');
const shareStatus = document.querySelector('#share-video-status');
const startButton = document.querySelector('#start-video-recording');
const switchButton = document.querySelector('#switch-video-camera');
const micButton = document.querySelector('#toggle-video-mic');

const frameNames = ['we-are-here','we-attended','no-limits-event','god-options','possibilities-good','possibility-lives','walking-testimony'];
const frames = {};
let frameName = 'we-are-here';
let cameraStream = null;
let facingMode = 'user';
let animationId = 0;
let recorder = null;
let chunks = [];
let recordedBlob = null;
let recordedUrl = '';
let recordingStartedAt = 0;
let recordingTimer = 0;
let stopping = false;

function drawFrame() {
  if (!ctx) return;
  ctx.fillStyle = '#090606';
  ctx.fillRect(0,0,canvas.width,canvas.height);
  if (source.readyState >= 2 && source.videoWidth) {
    const scale = Math.max(canvas.width/source.videoWidth,canvas.height/source.videoHeight);
    const width = source.videoWidth*scale;
    const height = source.videoHeight*scale;
    ctx.save();
    if (facingMode === 'user') { ctx.translate(canvas.width,0); ctx.scale(-1,1); ctx.drawImage(source,(canvas.width-width)/2,(canvas.height-height)/2,width,height); }
    else ctx.drawImage(source,(canvas.width-width)/2,(canvas.height-height)/2,width,height);
    ctx.restore();
  }
  const frame = frames[frameName];
  if (frame?.complete && frame.naturalWidth) ctx.drawImage(frame,0,0,canvas.width,canvas.height);
  animationId = requestAnimationFrame(drawFrame);
}

function loadFrame(name) {
  if (frames[name]) return frames[name];
  const image = new Image();
  image.src = `assets/moments/${name}-story.png`;
  frames[name] = image;
  return image;
}

function showStep(name) {
  document.querySelectorAll('[data-step-panel]').forEach(panel => { const active=panel.dataset.stepPanel===name; panel.hidden=!active; panel.classList.toggle('active',active); });
  document.querySelectorAll('[data-video-step]').forEach(button => button.classList.toggle('active',button.dataset.videoStep===name));
  if (window.matchMedia('(max-width:800px)').matches) requestAnimationFrame(()=>document.querySelector('.video-controls')?.scrollTo({top:0,behavior:'smooth'}));
}

document.querySelectorAll('[data-video-frame]').forEach(button => button.addEventListener('click',()=>{
  frameName=button.dataset.videoFrame;
  loadFrame(frameName);
  document.querySelectorAll('[data-video-frame]').forEach(item=>{const active=item===button;item.classList.toggle('active',active);item.setAttribute('aria-checked',String(active));});
}));

function cameraMessage(error) {
  if (error?.name==='NotAllowedError'||error?.name==='SecurityError') return 'Camera or microphone permission was blocked. Allow both in browser settings and try again.';
  if (error?.name==='NotFoundError') return 'No camera or microphone was found on this device.';
  if (error?.name==='NotReadableError') return 'Your camera is being used by another app.';
  return 'The camera could not be opened on this browser.';
}

function stopCamera() { cameraStream?.getTracks().forEach(track=>track.stop()); cameraStream=null; source.srcObject=null; }

async function openCamera() {
  stopCamera();
  status.textContent='Waiting for camera and microphone permission…';
  try {
    cameraStream=await navigator.mediaDevices.getUserMedia({video:{facingMode:{ideal:facingMode},width:{ideal:1280},height:{ideal:720}},audio:{echoCancellation:true,noiseSuppression:true}});
    source.srcObject=cameraStream;
    await source.play();
    cancelAnimationFrame(animationId); drawFrame();
    status.textContent='Camera ready. Keep your phone upright.';
    startButton.disabled=false;
    stageNote.textContent='Live preview · Story 9:16';
    showStep('record');
    const devices=await navigator.mediaDevices.enumerateDevices();
    switchButton.hidden=devices.filter(device=>device.kind==='videoinput').length<2;
  } catch(error) { status.textContent=cameraMessage(error); showStep('record'); startButton.disabled=true; }
}

document.querySelector('#open-video-camera')?.addEventListener('click',openCamera);
switchButton?.addEventListener('click',async()=>{facingMode=facingMode==='user'?'environment':'user';await openCamera();});
micButton?.addEventListener('click',()=>{const track=cameraStream?.getAudioTracks()[0];if(!track)return;track.enabled=!track.enabled;micButton.setAttribute('aria-pressed',String(!track.enabled));micButton.textContent=track.enabled?'Mute microphone':'Unmute microphone';});
document.querySelector('#back-to-frames')?.addEventListener('click',()=>showStep('design'));

function preferredMimeType(){return ['video/mp4;codecs=avc1.42E01E,mp4a.40.2','video/mp4','video/webm;codecs=vp9,opus','video/webm;codecs=vp8,opus','video/webm'].find(type=>MediaRecorder.isTypeSupported(type))||'';}
const wait=ms=>new Promise(resolve=>setTimeout(resolve,ms));
async function runCountdown(){countdown.hidden=false;for(const value of ['3','2','1']){countdown.textContent=value;await wait(700);}countdown.hidden=true;}
function updateTimer(){const seconds=Math.floor((Date.now()-recordingStartedAt)/1000);recordingTime.textContent=`0:${String(seconds).padStart(2,'0')}`;if(seconds>=45)stopRecording();}

async function startRecording(){
  if(!cameraStream||!window.MediaRecorder||!canvas.captureStream){status.textContent='Framed video recording is not supported in this browser.';return;}
  startButton.disabled=true;await runCountdown();chunks=[];stopping=false;
  const canvasStream=canvas.captureStream(24);
  const combined=new MediaStream([...canvasStream.getVideoTracks(),...cameraStream.getAudioTracks()]);
  const mimeType=preferredMimeType();
  try{recorder=new MediaRecorder(combined,mimeType?{mimeType,videoBitsPerSecond:4500000}:undefined);}
  catch(error){status.textContent='This browser could not start the framed recording.';startButton.disabled=false;return;}
  recorder.ondataavailable=event=>{if(event.data.size)chunks.push(event.data);};
  recorder.onstop=()=>{const type=recorder.mimeType||mimeType||'video/webm';recordedBlob=new Blob(chunks,{type});if(recordedUrl)URL.revokeObjectURL(recordedUrl);recordedUrl=URL.createObjectURL(recordedBlob);recordedPreview.src=recordedUrl;recordedPreview.hidden=false;canvas.hidden=true;recordingPill.hidden=true;clearInterval(recordingTimer);startButton.classList.remove('recording');startButton.innerHTML='<span></span>Start recording';startButton.disabled=false;stageNote.textContent='Preview your framed video';showStep('share');};
  recorder.start(1000);recordingStartedAt=Date.now();recordingPill.hidden=false;startButton.classList.add('recording');startButton.innerHTML='<span></span>Stop recording';startButton.disabled=false;recordingTimer=setInterval(updateTimer,250);status.textContent='Recording…';
}
function stopRecording(){if(stopping||recorder?.state!=='recording')return;stopping=true;recorder.stop();recorder.stream.getTracks().forEach(track=>{if(!cameraStream?.getTracks().includes(track))track.stop();});}
startButton?.addEventListener('click',()=>recorder?.state==='recording'?stopRecording():startRecording());

function extension(){return recordedBlob?.type.includes('mp4')?'mp4':'webm';}
document.querySelector('#download-video')?.addEventListener('click',()=>{if(!recordedBlob)return;const link=document.createElement('a');link.href=recordedUrl;link.download=`wots-video-${frameName}.${extension()}`;link.click();shareStatus.textContent='Your video has been saved.';});
document.querySelector('#share-video')?.addEventListener('click',async()=>{if(!recordedBlob)return;const file=new File([recordedBlob],`wots-video-${frameName}.${extension()}`,{type:recordedBlob.type});if(navigator.share&&navigator.canShare?.({files:[file]})){try{await navigator.share({files:[file],title:'My WOTS 2026 Video Moment',text:'Wind of the Spirit 2026 — El Shaddai.'});}catch(error){if(error.name!=='AbortError')shareStatus.textContent='Sharing failed. Save the video and share it from your gallery.';}}else shareStatus.textContent='Direct sharing is unavailable here. Save the video and share it from your gallery.';});
document.querySelector('#retake-video')?.addEventListener('click',()=>{recordedPreview.pause();recordedPreview.hidden=true;canvas.hidden=false;stageNote.textContent='Live preview · Story 9:16';showStep('record');});
window.addEventListener('pagehide',()=>{stopRecording();stopCamera();cancelAnimationFrame(animationId);if(recordedUrl)URL.revokeObjectURL(recordedUrl);});

loadFrame(frameName);drawFrame();showStep('design');
