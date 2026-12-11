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
const photoFit = document.querySelector('#photo-fit');
const photoCover = document.querySelector('#photo-cover');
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
const removeCaptionButton = document.querySelector('#remove-caption');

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
let captionRotation = 0;
let selectedCaption = false;
let pointerMode = '';
let pointerX = 0;
let pointerY = 0;
let gestureStartDistance = 0;
let gestureStartScale = 1;
let gestureAngleOffset = 0;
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

function resetPhoto(mode = 'cover') {
  if (!photo) return;
  photoBaseScale = mode === 'fit'
    ? Math.min(canvas.width / photo.naturalWidth, canvas.height / photo.naturalHeight)
    : Math.max(canvas.width / photo.naturalWidth, canvas.height / photo.naturalHeight);
  photoScale = 1;
  photoX = 0;
  photoY = 0;
  photoZoom.value = '1';
  photoZoomValue.textContent = '100%';
  draw();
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

function selectionHandleRadius() { return Math.max(22, canvas.width * .022); }

function drawSelectionBox(width, height) {
  const radius = selectionHandleRadius();
  ctx.save();
  ctx.strokeStyle = '#ffc400';
  ctx.lineWidth = Math.max(4, canvas.width * .004);
  ctx.setLineDash([18, 12]);
  ctx.strokeRect(-width / 2, -height / 2, width, height);
  ctx.setLineDash([]);
  const handles = [
    { x: -width / 2, y: -height / 2, color: '#ff3b21', label: '×' },
    { x: width / 2, y: -height / 2, color: '#ffc400', label: '↻' },
    { x: width / 2, y: height / 2, color: '#4f7dff', label: '↘' }
  ];
  handles.forEach(handle => {
    ctx.beginPath();
    ctx.arc(handle.x, handle.y, radius, 0, Math.PI * 2);
    ctx.fillStyle = handle.color;
    ctx.fill();
    ctx.strokeStyle = '#fff';
    ctx.lineWidth = 3;
    ctx.stroke();
    ctx.fillStyle = handle.color === '#ffc400' ? '#160908' : '#fff';
    ctx.font = `700 ${radius * 1.05}px Arial, sans-serif`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(handle.label, handle.x, handle.y + 1);
  });
  ctx.restore();
}

function drawCaption() {
  const layout = captionLayout();
  if (!layout) return;
  const { shownLines, size, maxWidth, lineHeight, centerX, firstY } = layout;
  ctx.save();
  ctx.translate(layout.centerX, layout.centerY);
  ctx.rotate(captionRotation * Math.PI / 180);
  ctx.font = `700 ${size}px "${captionFont}", Arial, sans-serif`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.lineJoin = 'round';
  ctx.strokeStyle = captionColor === '#160908' ? 'rgba(255,255,255,.9)' : 'rgba(0,0,0,.75)';
  ctx.lineWidth = Math.max(8, size * .16);
  ctx.fillStyle = captionColor;
  shownLines.forEach((item, index) => {
    const lineY = firstY - layout.centerY + index * lineHeight;
    ctx.strokeText(item, 0, lineY, maxWidth);
    ctx.fillText(item, 0, lineY, maxWidth);
  });
  if (selectedCaption && activeStep === 'decorate') drawSelectionBox(layout.width + size * .5, layout.height + size * .45);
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
    drawSelectionBox(width + 20, height + 20);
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
    photoFit.disabled = false;
    photoCover.disabled = false;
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
  if (window.matchMedia('(max-width: 700px)').matches) {
    const panel = document.querySelector('.moment-panel');
    requestAnimationFrame(() => panel?.scrollTo({ top: 0, behavior: 'smooth' }));
    navigator.vibrate?.(8);
  }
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
photoFit?.addEventListener('click', () => resetPhoto('fit'));
photoCover?.addEventListener('click', () => resetPhoto('cover'));

function selectSticker(index) {
  selectedSticker = index;
  selectedCaption = false;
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

function selectCaption() {
  selectedSticker = -1;
  selectedCaption = Boolean(captionInput.value.trim());
  stickerSize.disabled = true;
  stickerRotation.disabled = true;
  removeSticker.disabled = true;
  stickerControls.setAttribute('aria-disabled', 'true');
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
captionInput?.addEventListener('focus', selectCaption);
captionInput?.addEventListener('input', () => { selectedCaption = Boolean(captionInput.value.trim()); removeCaptionButton.disabled = !selectedCaption; draw(); });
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

function localPoint(point, centerX, centerY, rotation) {
  const angle = -rotation * Math.PI / 180;
  const dx = point.x - centerX;
  const dy = point.y - centerY;
  return { x: dx * Math.cos(angle) - dy * Math.sin(angle), y: dx * Math.sin(angle) + dy * Math.cos(angle) };
}

function handleAt(local, width, height) {
  const radius = selectionHandleRadius() * 1.65;
  const handles = [
    { action: 'delete', x: -width / 2, y: -height / 2 },
    { action: 'rotate', x: width / 2, y: -height / 2 },
    { action: 'resize', x: width / 2, y: height / 2 }
  ];
  return handles.find(handle => Math.hypot(local.x - handle.x, local.y - handle.y) <= radius)?.action || '';
}

function stickerGeometry(sticker) {
  const width = canvas.width * .28 * sticker.scale;
  const height = width * sticker.image.naturalHeight / sticker.image.naturalWidth;
  return { width, height };
}

function stickerAt(point) {
  for (let index = stickers.length - 1; index >= 0; index -= 1) {
    const sticker = stickers[index];
    const { width, height } = stickerGeometry(sticker);
    const local = localPoint(point, sticker.x, sticker.y, sticker.rotation);
    if (Math.abs(local.x) <= width / 2 && Math.abs(local.y) <= height / 2) return index;
  }
  return -1;
}

function selectedStickerControl(point) {
  const sticker = stickers[selectedSticker];
  if (!sticker) return '';
  const { width, height } = stickerGeometry(sticker);
  return handleAt(localPoint(point, sticker.x, sticker.y, sticker.rotation), width + 20, height + 20);
}

function captionAt(point) {
  const layout = captionLayout();
  if (!layout) return false;
  const padding = layout.size * .45;
  const local = localPoint(point, layout.centerX, layout.centerY, captionRotation);
  return Math.abs(local.x) <= layout.width / 2 + padding && Math.abs(local.y) <= layout.height / 2 + padding;
}

function selectedCaptionControl(point) {
  if (!selectedCaption) return '';
  const layout = captionLayout();
  if (!layout) return '';
  return handleAt(localPoint(point, layout.centerX, layout.centerY, captionRotation), layout.width + layout.size * .5, layout.height + layout.size * .45);
}

function deleteCaption() {
  captionInput.value = '';
  selectedCaption = false;
  removeCaptionButton.disabled = true;
  draw();
}
removeCaptionButton?.addEventListener('click', deleteCaption);

canvas?.addEventListener('pointerdown', event => {
  if (!photo) return;
  const point = canvasPoint(event);
  if (activeStep === 'decorate') {
    const stickerControl = selectedStickerControl(point);
    const captionControl = selectedCaptionControl(point);
    if (stickerControl === 'delete') { stickers.splice(selectedSticker, 1); selectSticker(-1); return; }
    if (captionControl === 'delete') { deleteCaption(); return; }
    if (stickerControl) {
      const sticker = stickers[selectedSticker];
      pointerMode = `sticker-${stickerControl}`;
      gestureStartDistance = Math.hypot(point.x - sticker.x, point.y - sticker.y);
      gestureStartScale = sticker.scale;
      gestureAngleOffset = Math.atan2(point.y - sticker.y, point.x - sticker.x) - sticker.rotation * Math.PI / 180;
    } else if (captionControl) {
      const layout = captionLayout();
      pointerMode = `caption-${captionControl}`;
      gestureStartDistance = Math.hypot(point.x - layout.centerX, point.y - layout.centerY);
      gestureStartScale = captionScale;
      gestureAngleOffset = Math.atan2(point.y - layout.centerY, point.x - layout.centerX) - captionRotation * Math.PI / 180;
    } else {
      const hit = stickerAt(point);
      if (hit >= 0) { selectSticker(hit); pointerMode = 'sticker'; }
      else if (captionAt(point)) { selectCaption(); pointerMode = 'caption'; }
      else { selectSticker(-1); pointerMode = 'photo'; }
    }
  } else pointerMode = 'photo';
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
    stickers[selectedSticker].x += dx;
    stickers[selectedSticker].y += dy;
  } else if (pointerMode === 'sticker-resize' && stickers[selectedSticker]) {
    const sticker = stickers[selectedSticker];
    sticker.scale = Math.max(.2, Math.min(3, gestureStartScale * Math.hypot(point.x - sticker.x, point.y - sticker.y) / Math.max(1, gestureStartDistance)));
    stickerSize.value = String(Math.min(1.8, sticker.scale));
    stickerSizeValue.textContent = `${Math.round(sticker.scale * 100)}%`;
  } else if (pointerMode === 'sticker-rotate' && stickers[selectedSticker]) {
    const sticker = stickers[selectedSticker];
    sticker.rotation = (Math.atan2(point.y - sticker.y, point.x - sticker.x) - gestureAngleOffset) * 180 / Math.PI;
    stickerRotation.value = String(Math.max(-180, Math.min(180, sticker.rotation)));
    stickerRotationValue.textContent = `${Math.round(sticker.rotation)}°`;
  } else if (pointerMode === 'caption') {
    captionX = Math.max(0, Math.min(1, captionX + dx / canvas.width));
    captionY = Math.max(0, Math.min(1, captionY + dy / canvas.height));
    captionXInput.value = String(captionX);
    captionYInput.value = String(captionY);
    captionXValue.textContent = `${Math.round(captionX * 100)}%`;
    captionYValue.textContent = `${Math.round(captionY * 100)}%`;
  } else if (pointerMode === 'caption-resize') {
    const layout = captionLayout();
    captionScale = Math.max(.35, Math.min(2.5, gestureStartScale * Math.hypot(point.x - layout.centerX, point.y - layout.centerY) / Math.max(1, gestureStartDistance)));
    captionSizeInput.value = String(Math.min(1.8, Math.max(.55, captionScale)));
    captionSizeValue.textContent = `${Math.round(captionScale * 100)}%`;
  } else if (pointerMode === 'caption-rotate') {
    const layout = captionLayout();
    captionRotation = (Math.atan2(point.y - layout.centerY, point.x - layout.centerX) - gestureAngleOffset) * 180 / Math.PI;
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
  selectedCaption = false;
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
