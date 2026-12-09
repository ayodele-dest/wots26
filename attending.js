const canvas = document.querySelector('#dp-canvas');
const context = canvas?.getContext('2d');
const upload = document.querySelector('#dp-upload');
const zoomInput = document.querySelector('#dp-zoom');
const zoomValue = document.querySelector('#dp-zoom-value');
const resetButton = document.querySelector('#dp-reset');
const downloadButton = document.querySelector('#dp-download');
const adjustPanel = document.querySelector('#dp-adjust');
const dragHint = document.querySelector('#drag-hint');
const status = document.querySelector('#dp-status');
const templateCaption = document.querySelector('#dp-template-caption');
const templateInputs = document.querySelectorAll('input[name="dp-template"]');

const frame = { x: 540, y: 526, radius: 266 };
const templates = {
  abuja: {
    src: new URL('./assets/attending-template.png', import.meta.url).href,
    filename: 'wots-2026-i-will-be-attending-abuja.png'
  },
  manchester: {
    src: new URL('./assets/attending-template-manchester.png', import.meta.url).href,
    filename: 'wots-2026-i-will-be-attending-manchester.png'
  },
  london: {
    src: new URL('./assets/attending-template-london.png', import.meta.url).href,
    filename: 'wots-2026-i-will-be-attending-london.png'
  }
};
const template = new Image();
let selectedTemplate = 'abuja';
let photo = null;
let photoUrl = '';
let baseScale = 1;
let zoom = 1;
let offsetX = 0;
let offsetY = 0;
let dragging = false;
let pointerX = 0;
let pointerY = 0;

template.addEventListener('load', draw);
template.src = templates[selectedTemplate].src;

function displaySize() {
  if (!photo) return { width: 0, height: 0 };
  return { width: photo.naturalWidth * baseScale * zoom, height: photo.naturalHeight * baseScale * zoom };
}

function clampPosition() {
  if (!photo) return;
  const { width, height } = displaySize();
  const maxX = Math.max(0, width / 2 - frame.radius);
  const maxY = Math.max(0, height / 2 - frame.radius);
  offsetX = Math.max(-maxX, Math.min(maxX, offsetX));
  offsetY = Math.max(-maxY, Math.min(maxY, offsetY));
}

function draw() {
  if (!context || !template.complete) return;
  context.clearRect(0, 0, canvas.width, canvas.height);
  context.drawImage(template, 0, 0, canvas.width, canvas.height);
  if (!photo) return;
  clampPosition();
  const { width, height } = displaySize();
  context.save();
  context.beginPath();
  context.arc(frame.x, frame.y, frame.radius, 0, Math.PI * 2);
  context.clip();
  context.imageSmoothingEnabled = true;
  context.imageSmoothingQuality = 'high';
  context.drawImage(photo, frame.x + offsetX - width / 2, frame.y + offsetY - height / 2, width, height);
  context.restore();
}

function setReady(ready) {
  zoomInput.disabled = !ready;
  resetButton.disabled = !ready;
  downloadButton.disabled = !ready;
  adjustPanel.setAttribute('aria-disabled', String(!ready));
  dragHint.textContent = ready ? 'Drag your photo to reposition it' : 'Upload a photo to begin';
}

upload?.addEventListener('change', () => {
  const file = upload.files?.[0];
  if (!file) return;
  if (!file.type.startsWith('image/')) {
    status.textContent = 'Please choose a JPG, PNG or WebP image.';
    return;
  }
  if (photoUrl) URL.revokeObjectURL(photoUrl);
  photoUrl = URL.createObjectURL(file);
  const nextPhoto = new Image();
  nextPhoto.addEventListener('load', () => {
    photo = nextPhoto;
    baseScale = Math.max((frame.radius * 2) / photo.naturalWidth, (frame.radius * 2) / photo.naturalHeight);
    zoom = 1;
    offsetX = 0;
    offsetY = 0;
    zoomInput.value = '1';
    zoomValue.textContent = '100%';
    status.textContent = 'Photo added. Drag it in the preview to adjust.';
    setReady(true);
    draw();
  });
  nextPhoto.addEventListener('error', () => { status.textContent = 'That image could not be opened. Please try another.'; });
  nextPhoto.src = photoUrl;
});

templateInputs.forEach(input => {
  input.addEventListener('change', () => {
    if (!input.checked || !templates[input.value]) return;
    selectedTemplate = input.value;
    template.src = templates[selectedTemplate].src;
    const locationName = selectedTemplate.charAt(0).toUpperCase() + selectedTemplate.slice(1);
    templateCaption.textContent = `Previewing: ${locationName}`;
    status.textContent = `${locationName} design selected.`;
  });
});

zoomInput?.addEventListener('input', () => {
  zoom = Number(zoomInput.value);
  zoomValue.textContent = `${Math.round(zoom * 100)}%`;
  draw();
});

resetButton?.addEventListener('click', () => {
  zoom = 1;
  offsetX = 0;
  offsetY = 0;
  zoomInput.value = '1';
  zoomValue.textContent = '100%';
  status.textContent = 'Photo position reset.';
  draw();
});

canvas?.addEventListener('pointerdown', event => {
  if (!photo) return;
  dragging = true;
  pointerX = event.clientX;
  pointerY = event.clientY;
  canvas.setPointerCapture(event.pointerId);
  canvas.classList.add('dragging');
});

canvas?.addEventListener('pointermove', event => {
  if (!dragging || !photo) return;
  const rect = canvas.getBoundingClientRect();
  offsetX += (event.clientX - pointerX) * (canvas.width / rect.width);
  offsetY += (event.clientY - pointerY) * (canvas.height / rect.height);
  pointerX = event.clientX;
  pointerY = event.clientY;
  draw();
});

function stopDragging(event) {
  if (!dragging) return;
  dragging = false;
  canvas.classList.remove('dragging');
  if (event?.pointerId !== undefined && canvas.hasPointerCapture(event.pointerId)) canvas.releasePointerCapture(event.pointerId);
}

canvas?.addEventListener('pointerup', stopDragging);
canvas?.addEventListener('pointercancel', stopDragging);

downloadButton?.addEventListener('click', () => {
  if (!photo) return;
  draw();
  canvas.toBlob(blob => {
    if (!blob) {
      status.textContent = 'The design could not be exported. Please try again.';
      return;
    }
    const link = document.createElement('a');
    link.href = URL.createObjectURL(blob);
    link.download = templates[selectedTemplate].filename;
    link.click();
    setTimeout(() => URL.revokeObjectURL(link.href), 1000);
    status.textContent = 'Your design has been downloaded.';
  }, 'image/png');
});

setReady(false);
