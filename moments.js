const canvas = document.querySelector('#moment-canvas');
const ctx = canvas?.getContext('2d');
const badge = document.querySelector('#canvas-badge');
const stageHint = document.querySelector('#stage-hint');
const status = document.querySelector('#moment-status');
const uploadInput = document.querySelector('#moment-upload');
const openCameraButton = document.querySelector('#open-camera');
const cameraDialog = document.querySelector('#camera-dialog');
const cameraPreview = document.querySelector('#camera-preview');
const cameraLoading = document.querySelector('#camera-loading');
const cameraStatus = document.querySelector('#camera-status');
const capturePhotoButton = document.querySelector('#capture-photo');
const switchCameraButton = document.querySelector('#switch-camera');
const photoZoom = document.querySelector('#photo-zoom');
const photoZoomValue = document.querySelector('#photo-zoom-value');
const photoReset = document.querySelector('#photo-reset');
const photoAdjust = document.querySelector('#photo-adjust');
const stickerSize = document.querySelector('#sticker-size');
const stickerSizeValue = document.querySelector('#sticker-size-value');
const stickerRotation = document.querySelector('#sticker-rotation');
const stickerRotationValue = document.querySelector('#sticker-rotation-value');
const stickerControls = document.querySelector('#sticker-controls');
const removeSticker = document.querySelector('#remove-sticker');
const captionInput = document.querySelector('#moment-caption');
const captionFontInput = document.querySelector('#caption-font');
const captionSizeInput = document.querySelector('#caption-size');
const captionSizeValue = document.querySelector('#caption-size-value');
const captionXInput = document.querySelector('#caption-x');
const captionXValue = document.querySelector('#caption-x-value');
const captionYInput = document.querySelector('#caption-y');
const captionYValue = document.querySelector('#caption-y-value');

const labels = {
  'we-are-here': 'We Are Here',
  'we-attended': 'We Attended',
  'no-limits-event': 'My God Does Not Do Limits',
  'god-options': 'God Is Never Out of Options',
  'possibilities-good': 'Possibilities Look Good on Me',
  'possibility-lives': 'Possibility Lives Here',
  'walking-testimony': 'I Am a Walking Testimony'
};
const templates = {};
Object.keys(labels).forEach(name => {
  templates[name] = {
    story: document.querySelector(`#template-${name}-story`),
    post: document.querySelector(`#template-${name}-post`)
  };
});
const stickerImages = {
  'no-limits': document.querySelector('#sticker-image-no-limits'),
  evidence: document.querySelector('#sticker-image-evidence'),
  possible: document.querySelector('#sticker-image-possible')
};

let activeStep = 'photo';
let format = 'story';
let templateName = 'we-are-here';
let photo = null;
let photoUrl = '';
let photoBaseScale = 1;
let photoScale = 1;
let photoX = 0;
let photoY = 0;
let stickers = [];
let selectedSticker = -1;
let captionColor = '#ffffff';
let captionFont = 'Anton';
let captionScale = 1;
let captionX = .5;
let captionY = .88;
let pointerMode = '';
let pointerX = 0;
let pointerY = 0;
let cameraStream = null;
let cameraFacing = 'user';

Object.values(templates).flatMap(item => Object.values(item)).forEach(image => image?.addEventListener('load', draw));
Object.values(stickerImages).forEach(image => image?.addEventListener('load', draw));

function dimensions() {
  return format === 'story' ? { width: 1080, height: 1920 } : { width: 1080, height: 1350 };
}

function resizeCanvas() {
  const { width, height } = dimensions();
  canvas.width = width;
  canvas.height = height;
  if (photo) resetPhoto();
  updateLabels();
  draw();
}

function updateLabels() {
  badge.textContent = `${format === 'story' ? 'Story' : 'Post'} · ${labels[templateName]}`;
  document.querySelector('#summary-format').textContent = format === 'story' ? 'Story · 1080 × 1920' : 'Post · 1080 × 1350';
  document.querySelector('#summary-template').textContent = labels[templateName];
}

function resetPhoto() {
  if (!photo) return;
  photoBaseScale = Math.max(canvas.width / photo.naturalWidth, canvas.height / photo.naturalHeight);
  photoScale = 1;
  photoX = 0;
  photoY = 0;
  photoZoom.value = '1';
  photoZoomValue.textContent = '100%';
  draw();
}

function clampPhoto() {
  if (!photo) return;
  const width = photo.naturalWidth * photoBaseScale * photoScale;
  const height = photo.naturalHeight * photoBaseScale * photoScale;
  photoX = Math.max(-(width - canvas.width) / 2, Math.min((width - canvas.width) / 2, photoX));
  photoY = Math.max(-(height - canvas.height) / 2, Math.min((height - canvas.height) / 2, photoY));
}

function captionLayout() {
  const text = captionInput.value.trim();
  if (!text) return null;
  const size = Math.round(canvas.width * .052 * captionScale);
  ctx.font = `700 ${size}px "${captionFont}", Arial, sans-serif`;
  const maxWidth = canvas.width * .82;
  const words = text.split(/\s+/);
  const lines = [];
  let line = '';
  words.forEach(word => {
    const test = line ? `${line} ${word}` : word;
    if (ctx.measureText(test).width > maxWidth && line) { lines.push(line); line = word; } else line = test;
  });
  if (line) lines.push(line);
  const shownLines = lines.slice(0, 2);
  const lineHeight = size * 1.18;
  const centerX = canvas.width * captionX;
  const centerY = canvas.height * captionY;
  const firstY = centerY - ((shownLines.length - 1) * lineHeight / 2);
  const width = Math.min(maxWidth, Math.max(...shownLines.map(item => ctx.measureText(item).width)));
  return { shownLines, size, maxWidth, lineHeight, centerX, centerY, firstY, width, height: shownLines.length * lineHeight };
}

function drawCaption() {
  const layout = captionLayout();
  if (!layout) return;
  const { shownLines, size, maxWidth, lineHeight, centerX, firstY } = layout;
  ctx.save();
  ctx.font = `700 ${size}px "${captionFont}", Arial, sans-serif`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.lineJoin = 'round';
  ctx.strokeStyle = captionColor === '#160908' ? 'rgba(255,255,255,.9)' : 'rgba(0,0,0,.75)';
  ctx.lineWidth = Math.max(8, size * .16);
  ctx.fillStyle = captionColor;
  shownLines.forEach((item, index) => {
    const lineY = firstY + index * lineHeight;
    ctx.strokeText(item, centerX, lineY, maxWidth);
    ctx.fillText(item, centerX, lineY, maxWidth);
  });
  ctx.restore();
}

function drawSticker(sticker, index) {
  const image = sticker.image;
  if (!image?.complete || !image.naturalWidth) return;
  const baseWidth = canvas.width * .28;
  const width = baseWidth * sticker.scale;
  const height = width * image.naturalHeight / image.naturalWidth;
  ctx.save();
  ctx.translate(sticker.x, sticker.y);
  ctx.rotate(sticker.rotation * Math.PI / 180);
  ctx.drawImage(image, -width / 2, -height / 2, width, height);
  if (index === selectedSticker && activeStep === 'decorate') {
    ctx.strokeStyle = '#ffc400';
    ctx.lineWidth = Math.max(4, canvas.width * .004);
    ctx.setLineDash([18, 12]);
    ctx.strokeRect(-width / 2 - 10, -height / 2 - 10, width + 20, height + 20);
  }
  ctx.restore();
}

function draw() {
  if (!ctx) return;
  const gradient = ctx.createLinearGradient(0, 0, canvas.width, canvas.height);
  gradient.addColorStop(0, '#291210');
  gradient.addColorStop(1, '#080505');
  ctx.fillStyle = gradient;
  ctx.fillRect(0, 0, canvas.width, canvas.height);
  if (photo) {
    clampPhoto();
    const width = photo.naturalWidth * photoBaseScale * photoScale;
    const height = photo.naturalHeight * photoBaseScale * photoScale;
    ctx.drawImage(photo, canvas.width / 2 + photoX - width / 2, canvas.height / 2 + photoY - height / 2, width, height);
  }
  const template = templates[templateName][format];
  if (template?.complete && template.naturalWidth) ctx.drawImage(template, 0, 0, canvas.width, canvas.height);
  stickers.forEach(drawSticker);
  drawCaption();
}

function setPhoto(file) {
  if (!file) return;
  if (!file.type.startsWith('image/')) return;
  if (photoUrl) URL.revokeObjectURL(photoUrl);
  photoUrl = URL.createObjectURL(file);
  const image = new Image();
  image.onload = () => {
    photo = image;
    resetPhoto();
    photoZoom.disabled = false;
    photoReset.disabled = false;
    photoAdjust.setAttribute('aria-disabled', 'false');
    document.querySelector('[data-next="vibe"]').disabled = false;
    stageHint.textContent = 'Drag the preview to reposition your photo. Use the zoom control for a tighter crop.';
  };
  image.src = photoUrl;
}

uploadInput?.addEventListener('change', () => setPhoto(uploadInput.files?.[0]));

function cameraErrorMessage(error) {
  if (error?.name === 'NotAllowedError' || error?.name === 'SecurityError') return 'Camera access was blocked. Allow camera permission in your browser settings and try again.';
  if (error?.name === 'NotFoundError' || error?.name === 'DevicesNotFoundError') return 'No camera was found on this device.';
  if (error?.name === 'NotReadableError' || error?.name === 'TrackStartError') return 'The camera is already in use by another app.';
  return 'The camera could not be opened. You can still upload a photo.';
}

function stopCamera() {
  cameraStream?.getTracks().forEach(track => track.stop());
  cameraStream = null;
  if (cameraPreview) cameraPreview.srcObject = null;
  capturePhotoButton.disabled = true;
}

function closeCamera() {
  stopCamera();
  cameraDialog.hidden = true;
  document.body.style.overflow = '';
  openCameraButton?.focus();
}

async function startCamera() {
  stopCamera();
  cameraLoading.hidden = false;
  cameraLoading.textContent = 'Waiting for camera permission…';
  cameraStatus.textContent = 'Allow camera access when your browser asks.';
  cameraPreview.classList.toggle('environment', cameraFacing === 'environment');
  try {
    if (!navigator.mediaDevices?.getUserMedia) throw new Error('Camera API unavailable');
    cameraStream = await navigator.mediaDevices.getUserMedia({ video: { facingMode: { ideal: cameraFacing }, width: { ideal: 1920 }, height: { ideal: 1080 } }, audio: false });
    cameraPreview.srcObject = cameraStream;
    await cameraPreview.play();
    cameraLoading.hidden = true;
    cameraStatus.textContent = cameraFacing === 'user' ? 'Front camera ready.' : 'Rear camera ready.';
    capturePhotoButton.disabled = false;
    const devices = await navigator.mediaDevices.enumerateDevices();
    switchCameraButton.hidden = devices.filter(device => device.kind === 'videoinput').length < 2;
  } catch (error) {
    cameraLoading.textContent = cameraErrorMessage(error);
    cameraStatus.textContent = 'Check camera permission or upload a photo instead.';
    switchCameraButton.hidden = true;
  }
}

openCameraButton?.addEventListener('click', async () => {
  cameraDialog.hidden = false;
  document.body.style.overflow = 'hidden';
  await startCamera();
});
document.querySelectorAll('[data-close-camera]').forEach(button => button.addEventListener('click', closeCamera));
switchCameraButton?.addEventListener('click', async () => {
  cameraFacing = cameraFacing === 'user' ? 'environment' : 'user';
  await startCamera();
});
capturePhotoButton?.addEventListener('click', async () => {
  if (!cameraStream || !cameraPreview.videoWidth) return;
  const capture = document.createElement('canvas');
  capture.width = cameraPreview.videoWidth;
  capture.height = cameraPreview.videoHeight;
  const captureContext = capture.getContext('2d');
  if (cameraFacing === 'user') {
    captureContext.translate(capture.width, 0);
    captureContext.scale(-1, 1);
  }
  captureContext.drawImage(cameraPreview, 0, 0, capture.width, capture.height);
  const blob = await new Promise(resolve => capture.toBlob(resolve, 'image/jpeg', .94));
  if (blob) setPhoto(new File([blob], `wots-camera-${Date.now()}.jpg`, { type: 'image/jpeg' }));
  closeCamera();
});
cameraDialog?.addEventListener('keydown', event => { if (event.key === 'Escape') closeCamera(); });
window.addEventListener('pagehide', stopCamera);

function showStep(name) {
  activeStep = name;
  document.querySelectorAll('.moment-step').forEach(step => {
    const active = step.dataset.step === name;
    step.hidden = !active;
    step.classList.toggle('active', active);
  });
  document.querySelectorAll('.moment-progress button').forEach(button => button.classList.toggle('active', button.dataset.stepTarget === name));
  selectedSticker = name === 'decorate' ? selectedSticker : -1;
  draw();
}

document.querySelectorAll('[data-next]').forEach(button => button.addEventListener('click', () => showStep(button.dataset.next)));
document.querySelectorAll('[data-step-target]').forEach(button => button.addEventListener('click', () => {
  if (button.dataset.stepTarget !== 'photo' && !photo) return;
  showStep(button.dataset.stepTarget);
}));

document.querySelectorAll('[data-format]').forEach(button => button.addEventListener('click', () => {
  format = button.dataset.format;
  document.querySelectorAll('[data-format]').forEach(item => item.classList.toggle('active', item === button));
  resizeCanvas();
}));

document.querySelectorAll('[data-template]').forEach(button => button.addEventListener('click', () => {
  templateName = button.dataset.template;
  document.querySelectorAll('[data-template]').forEach(item => {
    const active = item === button;
    item.classList.toggle('active', active);
    item.setAttribute('aria-checked', String(active));
  });
  updateLabels();
  draw();
}));

photoZoom?.addEventListener('input', () => {
  photoScale = Number(photoZoom.value);
  photoZoomValue.textContent = `${Math.round(photoScale * 100)}%`;
  draw();
});
photoReset?.addEventListener('click', resetPhoto);

function selectSticker(index) {
  selectedSticker = index;
  const sticker = stickers[index];
  const enabled = Boolean(sticker);
  stickerSize.disabled = !enabled;
  stickerRotation.disabled = !enabled;
  removeSticker.disabled = !enabled;
  stickerControls.setAttribute('aria-disabled', String(!enabled));
  if (sticker) {
    stickerSize.value = String(sticker.scale);
    stickerRotation.value = String(sticker.rotation);
    stickerSizeValue.textContent = `${Math.round(sticker.scale * 100)}%`;
    stickerRotationValue.textContent = `${sticker.rotation}°`;
  }
  draw();
}

document.querySelectorAll('[data-sticker]').forEach(button => button.addEventListener('click', () => {
  const image = stickerImages[button.dataset.sticker];
  stickers.push({ image, x: canvas.width * .5, y: canvas.height * .66, scale: 1, rotation: 0 });
  selectSticker(stickers.length - 1);
}));

stickerSize?.addEventListener('input', () => {
  if (!stickers[selectedSticker]) return;
  stickers[selectedSticker].scale = Number(stickerSize.value);
  stickerSizeValue.textContent = `${Math.round(Number(stickerSize.value) * 100)}%`;
  draw();
});
stickerRotation?.addEventListener('input', () => {
  if (!stickers[selectedSticker]) return;
  stickers[selectedSticker].rotation = Number(stickerRotation.value);
  stickerRotationValue.textContent = `${stickerRotation.value}°`;
  draw();
});
removeSticker?.addEventListener('click', () => {
  if (!stickers[selectedSticker]) return;
  stickers.splice(selectedSticker, 1);
  selectSticker(-1);
});
captionInput?.addEventListener('input', draw);
captionFontInput?.addEventListener('change', async () => {
  captionFont = captionFontInput.value;
  try { await document.fonts.load(`700 72px "${captionFont}"`); } catch (error) { /* fallback remains available */ }
  draw();
});
captionSizeInput?.addEventListener('input', () => {
  captionScale = Number(captionSizeInput.value);
  captionSizeValue.textContent = `${Math.round(captionScale * 100)}%`;
  draw();
});
captionXInput?.addEventListener('input', () => {
  captionX = Number(captionXInput.value);
  captionXValue.textContent = `${Math.round(captionX * 100)}%`;
  draw();
});
captionYInput?.addEventListener('input', () => {
  captionY = Number(captionYInput.value);
  captionYValue.textContent = `${Math.round(captionY * 100)}%`;
  draw();
});
document.querySelectorAll('[data-color]').forEach(button => button.addEventListener('click', () => {
  captionColor = button.dataset.color;
  document.querySelectorAll('[data-color]').forEach(item => item.classList.toggle('active', item === button));
  draw();
}));

function canvasPoint(event) {
  const rect = canvas.getBoundingClientRect();
  return { x: (event.clientX - rect.left) * canvas.width / rect.width, y: (event.clientY - rect.top) * canvas.height / rect.height };
}

function stickerAt(point) {
  for (let index = stickers.length - 1; index >= 0; index -= 1) {
    const sticker = stickers[index];
    const width = canvas.width * .28 * sticker.scale;
    const height = width * sticker.image.naturalHeight / sticker.image.naturalWidth;
    if (Math.abs(point.x - sticker.x) <= width / 2 && Math.abs(point.y - sticker.y) <= height / 2) return index;
  }
  return -1;
}

function captionAt(point) {
  const layout = captionLayout();
  if (!layout) return false;
  const padding = layout.size * .45;
  return Math.abs(point.x - layout.centerX) <= layout.width / 2 + padding && Math.abs(point.y - layout.centerY) <= layout.height / 2 + padding;
}

canvas?.addEventListener('pointerdown', event => {
  if (!photo) return;
  const point = canvasPoint(event);
  const hit = activeStep === 'decorate' ? stickerAt(point) : -1;
  if (hit >= 0) { selectSticker(hit); pointerMode = 'sticker'; }
  else if (activeStep === 'decorate' && captionAt(point)) { selectSticker(-1); pointerMode = 'caption'; }
  else pointerMode = 'photo';
  pointerX = point.x;
  pointerY = point.y;
  canvas.setPointerCapture(event.pointerId);
  canvas.classList.add('dragging');
});
canvas?.addEventListener('pointermove', event => {
  if (!pointerMode) return;
  const point = canvasPoint(event);
  const dx = point.x - pointerX;
  const dy = point.y - pointerY;
  if (pointerMode === 'sticker' && stickers[selectedSticker]) {
    stickers[selectedSticker].x = Math.max(0, Math.min(canvas.width, stickers[selectedSticker].x + dx));
    stickers[selectedSticker].y = Math.max(0, Math.min(canvas.height, stickers[selectedSticker].y + dy));
  } else if (pointerMode === 'caption') {
    captionX = Math.max(0, Math.min(1, captionX + dx / canvas.width));
    captionY = Math.max(0, Math.min(1, captionY + dy / canvas.height));
    captionXInput.value = String(captionX);
    captionYInput.value = String(captionY);
    captionXValue.textContent = `${Math.round(captionX * 100)}%`;
    captionYValue.textContent = `${Math.round(captionY * 100)}%`;
  } else { photoX += dx; photoY += dy; }
  pointerX = point.x;
  pointerY = point.y;
  draw();
});
function stopPointer(event) {
  pointerMode = '';
  canvas.classList.remove('dragging');
  if (event?.pointerId !== undefined && canvas.hasPointerCapture(event.pointerId)) canvas.releasePointerCapture(event.pointerId);
}
canvas?.addEventListener('pointerup', stopPointer);
canvas?.addEventListener('pointercancel', stopPointer);

async function exportBlob() {
  selectedSticker = -1;
  try { await document.fonts.ready; } catch (error) { /* browser fallback */ }
  draw();
  return new Promise(resolve => canvas.toBlob(resolve, 'image/png'));
}

document.querySelector('#moment-download')?.addEventListener('click', async () => {
  const blob = await exportBlob();
  if (!blob) return;
  const link = document.createElement('a');
  link.href = URL.createObjectURL(blob);
  link.download = `wots-moment-${templateName}-${format}.png`;
  link.click();
  setTimeout(() => URL.revokeObjectURL(link.href), 1000);
  status.textContent = 'Your moment has been saved.';
});

document.querySelector('#moment-share')?.addEventListener('click', async () => {
  const blob = await exportBlob();
  if (!blob) return;
  const file = new File([blob], `wots-moment-${templateName}-${format}.png`, { type: 'image/png' });
  if (navigator.share && navigator.canShare?.({ files: [file] })) {
    try { await navigator.share({ files: [file], title: 'My WOTS 2026 Moment', text: 'Wind of the Spirit 2026 — El Shaddai.' }); status.textContent = 'Your share sheet is open.'; }
    catch (error) { if (error.name !== 'AbortError') status.textContent = 'Sharing was not available. You can save the image instead.'; }
  } else status.textContent = 'Direct sharing is not supported in this browser. Save the image and share it from your device.';
});

document.querySelector('#moment-again')?.addEventListener('click', () => showStep('photo'));

resizeCanvas();
showStep('photo');
