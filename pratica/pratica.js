import { cards } from './cards.js';
import { defaults, stops, exposureDelta, formatEV, formatted, exercises } from './exposure.js';
import { renderScene } from './scene.js';

const byId = id => document.getElementById(id);
const make = (tag, value, className) => {
  const node = document.createElement(tag);
  if (value) node.textContent = value;
  if (className) node.className = className;
  return node;
};

const modeLabels = { iso: 'ISO', shutter: 'Tempo', aperture: 'Diaframma' };
const panels = ['laboratorio', 'schede', 'confronto'];
const settings = { ...defaults };
const pairs = {};
const captures = [];
const scene = byId('scene');
const source = byId('scene-fallback');
const camera = byId('camera-preview');
const captureButton = byId('capture');
const cameraToggle = byId('camera-toggle');
const focusInput = byId('focus');
const exerciseChoice = byId('exercise-choice');
const progressKey = 'nikon-live-meter.pratica.progress.v1';
let mission = null;
let stream = null;
let cameraRequest = 0;
let startingCamera = false;
let renderRequest = 0;
let imageReady = false;

function loadProgress() {
  try {
    const saved = JSON.parse(localStorage.getItem(progressKey));
    return new Set(Array.isArray(saved) ? saved.filter(id => exercises.some(item => item.id === id)) : []);
  } catch {
    return new Set();
  }
}
const completed = loadProgress();

function labStatus(message = '', comparison = false) {
  byId('lab-status').textContent = message;
  byId('lab-status').hidden = !message;
  byId('comparison-shortcut').hidden = !comparison;
}

function renderSimulation() {
  byId('exposure').textContent = formatEV(exposureDelta(settings));
  byId('focus-value').textContent = formatted('focus', settings.focus);
  if (!imageReady) return;
  cancelAnimationFrame(renderRequest);
  renderRequest = requestAnimationFrame(() => renderScene(scene, source, settings));
}

for (const [parameter, values] of Object.entries(stops)) {
  const block = make('div', null, 'parameter');
  const label = make('label', modeLabels[parameter]);
  const range = make('input');
  range.id = 'sim-' + parameter;
  label.htmlFor = range.id;
  range.type = 'range';
  range.min = '0';
  range.max = String(values.length - 1);
  range.step = '1';
  const select = make('select');
  select.setAttribute('aria-label', modeLabels[parameter] + ' esatto');
  values.forEach((value, i) => select.add(new Option(formatted(parameter, value), String(i))));
  const update = index => {
    settings[parameter] = values[index];
    range.value = select.value = String(index);
    range.setAttribute('aria-valuetext', formatted(parameter, settings[parameter]));
    renderSimulation();
  };
  range.addEventListener('input', () => update(Number(range.value)));
  select.addEventListener('change', () => update(Number(select.value)));
  const line = make('div', null, 'control-line');
  line.append(range, select);
  block.append(label, line);
  byId('parameters').append(block);
  pairs[parameter] = update;
  update(values.indexOf(defaults[parameter]));
}

focusInput.addEventListener('input', () => {
  settings.focus = Number(focusInput.value);
  renderSimulation();
});

function loadScene() {
  if (imageReady || !source.naturalWidth) return;
  scene.height = Math.round(scene.width * source.naturalHeight / source.naturalWidth);
  renderScene(scene, source, settings);
  imageReady = true;
  if (!stream) captureButton.disabled = startingCamera;
  source.hidden = true;
  scene.hidden = Boolean(stream);
}
source.addEventListener('load', loadScene);
source.addEventListener('error', () => labStatus('Impossibile caricare la scena. Ricarica la pagina o usa la fotocamera.'));
if (source.complete) loadScene();

function updateCameraControls() {
  camera.hidden = !stream;
  source.hidden = imageReady || Boolean(stream);
  scene.hidden = !imageReady || Boolean(stream);
  byId('sim-controls').hidden = Boolean(stream);
  byId('sim-caption').hidden = Boolean(stream);
  byId('camera-copy').hidden = !stream;
  captureButton.disabled = startingCamera || (!stream && !imageReady) || (Boolean(stream) && !camera.videoWidth);
  captureButton.textContent = stream ? 'Cattura fotogramma' : 'Cattura prova';
  cameraToggle.textContent = stream || startingCamera ? 'Torna alla simulazione' : 'Usa fotocamera';
}

function stopCamera() {
  cameraRequest += 1;
  startingCamera = false;
  stream?.getTracks().forEach(track => track.stop());
  stream = null;
  camera.srcObject = null;
  updateCameraControls();
}

camera.addEventListener('loadedmetadata', updateCameraControls);
cameraToggle.addEventListener('click', async () => {
  labStatus();
  if (stream || startingCamera) {
    stopCamera();
    return;
  }
  if (!navigator.mediaDevices?.getUserMedia) {
    labStatus('La fotocamera richiede una pagina HTTPS e un browser compatibile.');
    return;
  }
  const request = ++cameraRequest;
  startingCamera = true;
  updateCameraControls();
  try {
    const live = await navigator.mediaDevices.getUserMedia({
      audio: false,
      video: { facingMode: { ideal: 'environment' }, width: { ideal: 1280 }, height: { ideal: 720 } },
    });
    if (request !== cameraRequest) {
      live.getTracks().forEach(track => track.stop());
      return;
    }
    stream = live;
    camera.srcObject = live;
    live.getVideoTracks()[0]?.addEventListener('ended', () => {
      if (stream !== live) return;
      stopCamera();
      labStatus('La fotocamera è stata interrotta. Puoi riavviarla.');
    });
    await camera.play();
  } catch (error) {
    if (request !== cameraRequest) return;
    stopCamera();
    labStatus(error.name === 'NotAllowedError'
      ? 'Fotocamera non autorizzata. Puoi usare la simulazione.'
      : 'Fotocamera non disponibile. Puoi usare la simulazione.');
  } finally {
    if (request === cameraRequest) {
      startingCamera = false;
      updateCameraControls();
    }
  }
});
window.addEventListener('pagehide', stopCamera);

function selectView() {
  const hash = location.hash.slice(1);
  const selected = panels.includes(hash) ? hash : panels[0];
  for (const id of panels) {
    byId(id).hidden = id !== selected;
    const link = document.querySelector('.lab-nav a[href="#' + id + '"]');
    if (id === selected) link.setAttribute('aria-current', 'page');
    else link.removeAttribute('aria-current');
  }
  if (selected !== 'laboratorio' && (stream || startingCamera)) stopCamera();
  if (selected === 'confronto') renderComparison();
  window.scrollTo(0, 0);
  if (hash === 'esercizi') exerciseChoice.focus({ preventScroll: true });
}
window.addEventListener('hashchange', selectView);

function renderExerciseProgress() {
  byId('progress').textContent = completed.size + ' di ' + exercises.length + ' completati';
  for (const option of [...exerciseChoice.options].slice(1)) {
    const exercise = exercises.find(item => item.id === option.value);
    option.textContent = exercise.title + (completed.has(exercise.id) ? ' · Completato' : '');
  }
}

for (const exercise of exercises) {
  exerciseChoice.add(new Option(exercise.title, exercise.id));
}

exerciseChoice.addEventListener('change', () => {
  mission = exercises.find(item => item.id === exerciseChoice.value) || null;
  byId('mission').hidden = !mission;
  byId('mission-task').textContent = mission?.task || '';
  labStatus();
  if (!mission) return;
  stopCamera();
  for (const [key, values] of Object.entries(stops)) pairs[key](values.indexOf(defaults[key]));
  settings.focus = defaults.focus;
  focusInput.value = String(defaults.focus);
  renderSimulation();
});

captureButton.addEventListener('click', () => {
  if (captureButton.disabled) return;
  let snapshot;
  let frame = scene;
  if (stream) {
    if (!camera.videoWidth) return;
    frame = document.createElement('canvas');
    const scale = Math.min(1, 960 / camera.videoWidth);
    frame.width = Math.round(camera.videoWidth * scale);
    frame.height = Math.round(camera.videoHeight * scale);
    frame.getContext('2d').drawImage(camera, 0, 0, frame.width, frame.height);
  } else {
    renderScene(scene, source, settings);
    snapshot = { ...settings };
  }
  captures.push({ image: frame.toDataURL('image/jpeg', 0.82), settings: snapshot });
  if (captures.length > 2) captures.shift();

  let message = stream ? 'Fotogramma aggiunto al confronto.' : 'Prova aggiunta al confronto.';
  if (mission && snapshot) {
    if (mission.pass(snapshot, exposureDelta(snapshot))) {
      completed.add(mission.id);
      try {
        localStorage.setItem(progressKey, JSON.stringify([...completed]));
      } catch {
        // Practice remains usable when persistent storage is blocked.
      }
      message = 'Esercizio completato. ' + mission.success;
      renderExerciseProgress();
    } else {
      message = mission.hint;
    }
  }
  labStatus(message, true);
});

function renderComparison() {
  const comparison = byId('comparison-list');
  const detail = byId('comparison-detail');
  byId('comparison-empty').hidden = captures.length > 0;
  detail.hidden = true;
  comparison.replaceChildren(...captures.map(({ image, settings: snapshot }, index) => {
    const article = make('article');
    const title = index === 0 && captures.length === 2 ? 'Prova precedente' : 'Ultima prova';
    const imageNode = make('img');
    imageNode.src = image;
    imageNode.alt = title + (snapshot ? ' della simulazione' : ' dalla fotocamera');
    const values = snapshot
      ? 'ISO ' + formatted('iso', snapshot.iso) + ' · ' + formatted('shutter', snapshot.shutter)
        + ' · ' + formatted('aperture', snapshot.aperture) + ' · ' + formatEV(exposureDelta(snapshot))
      : 'Fotogramma dalla fotocamera';
    article.append(make('h2', title), imageNode, make('p', values));
    return article;
  }));
  if (captures.length === 2 && captures.every(capture => capture.settings)) {
    const [before, after] = captures.map(capture => capture.settings);
    const changed = Object.keys(after).flatMap(key => before[key] !== after[key]
      ? [(modeLabels[key] || 'Fuoco') + ' ' + formatted(key, before[key]) + ' → ' + formatted(key, after[key])]
      : []);
    detail.textContent = changed.length ? changed.join(' · ') : 'Le due prove usano le stesse impostazioni.';
    detail.hidden = false;
  }
}

function settingList(card) {
  const list = make('dl', null, 'parameters');
  const entries = [['Modalità', card.mode], ['Diaframma', card.aperture], ['Tempo', card.shutter], ['ISO', card.iso]];
  for (const [label, value] of entries) {
    const item = make('div');
    item.append(make('dt', label), make('dd', value));
    list.append(item);
  }
  return list;
}

function cardRow(card) {
  const details = make('details');
  const summary = make('summary', card.title);
  const section = make('div', null, 'entry-body');
  section.append(make('p', card.goal), settingList(card));
  for (const [label, wording] of [
    ['Messa a fuoco e preparazione', card.setup],
    ...(card.variants || []),
    ['Prova sul campo', card.practice],
    ['Controlla e correggi', card.adjust],
  ]) section.append(make('h3', label), make('p', wording));
  if (!card.original) {
    const sourceLink = make('a', 'Fonte: Camera Settings');
    sourceLink.href = 'https://camerasettings.com/settings/' + card.id + '/';
    sourceLink.target = '_blank';
    sourceLink.rel = 'noopener';
    section.append(sourceLink);
  }
  details.append(summary, section);
  return details;
}

const categoryInput = byId('card-category');
const searchInput = byId('card-search');
const normalize = value => value.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();
const indexed = cards.map(card => ({
  card, keywords: normalize(Object.values(card).join(' ')), node: cardRow(card),
}));
for (const category of new Set(cards.map(card => card.category))) {
  categoryInput.add(new Option(category, category));
}
byId('card-list').append(...indexed.map(entry => entry.node));

function filterCards() {
  const words = normalize(searchInput.value).trim().split(/\s+/).filter(Boolean);
  let count = 0;
  for (const item of indexed) {
    const visible = (!categoryInput.value || item.card.category === categoryInput.value)
      && words.every(word => item.keywords.includes(word));
    item.node.hidden = !visible;
    if (visible) count += 1;
  }
  byId('no-cards').hidden = count > 0;
}
searchInput.addEventListener('input', filterCards);
categoryInput.addEventListener('change', filterCards);

const requestedCard = new URLSearchParams(location.search).get('scheda');
if (location.hash === '#schede' && requestedCard) {
  const match = indexed.find(item => item.card.id === requestedCard);
  if (match) {
    searchInput.value = match.card.title;
    filterCards();
    match.node.open = true;
  }
}
renderExerciseProgress();
selectView();

if ('serviceWorker' in navigator && window.isSecureContext) {
  navigator.serviceWorker.register('../sw.js').catch(() => {
    // Online use is independent of offline caching support.
  });
}
