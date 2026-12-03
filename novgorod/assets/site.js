import { lots } from './catalog.js?v=3';

const manager = 'https://t.me/Aleks_ABTO';
const defaultCity = 'Великий Новгород';
const sourceLine = 'Источник: сайт «Альянс Авто», Великий Новгород.';
const countryNames = { jp: 'Япония', kr: 'Корея', cn: 'Китай' };
const lotIndex = new Map(lots.map(lot => [String(lot.id), lot]));
const number = new Intl.NumberFormat('ru-RU');
const money = value => `${number.format(value)} ₽`;
const originCurrencies = { JPY: '¥', KRW: '₩' };
const photoUrl = file => new URL(`lots/${file}`, import.meta.url).href;
const telegramUrl = text => `${manager}?text=${encodeURIComponent(text)}`;
const countryPage = document.documentElement.dataset.country;
const catalog = document.querySelector('#catalog');
const cards = [...catalog.querySelectorAll('.lot')];
const filters = [...catalog.querySelectorAll('[data-filter]')];
const budget = document.querySelector('#catalog-budget');
const more = document.querySelector('#more-lots');
const catalogStatus = document.querySelector('#catalog-status');
const empty = document.querySelector('#catalog-empty');
let country = 'all';
let showAll = false;

function matchesCatalog(card) {
  const matchesCountry = country === 'all' || country === card.dataset.country;
  const matchesBudget = !budget.value || (card.dataset.price !== '' && Number(card.dataset.price) <= Number(budget.value));
  return matchesCountry && matchesBudget;
}

function renderCatalog() {
  const matches = cards.filter(matchesCatalog);
  const limit = countryPage || showAll ? matches.length : 6;
  const visible = new Set(matches.slice(0, limit));

  cards.forEach(card => { card.hidden = !visible.has(card); });
  filters.forEach(button => button.setAttribute('aria-pressed', String(button.dataset.filter === country)));
  more.hidden = matches.length <= limit;
  empty.hidden = matches.length > 0;
  catalogStatus.textContent = `Показано ${visible.size} из ${matches.length}`;
}

filters.forEach(button => {
  button.addEventListener('click', () => {
    country = button.dataset.filter;
    showAll = false;
    renderCatalog();
  });
});
budget.addEventListener('change', () => {
  showAll = false;
  renderCatalog();
});
more.querySelector('button').addEventListener('click', () => {
  const firstNew = cards.find(card => card.hidden && matchesCatalog(card));
  showAll = true;
  renderCatalog();
  firstNew?.querySelector('button').focus();
});
catalog.querySelector('.catalog-controls').hidden = false;
catalogStatus.hidden = false;
renderCatalog();

const dialog = document.querySelector('#lot-dialog');
const image = document.querySelector('#lot-frame');
const thumbnails = document.querySelector('#lot-thumbs');
const photoStatus = document.querySelector('#photo-status');
const specList = document.querySelector('#lot-specs');
let activeLot;
let activePhoto = 0;

function setPhoto(index) {
  const total = activeLot.photos.length;
  activePhoto = (index + total) % total;
  image.src = photoUrl(activeLot.photos[activePhoto]);
  image.alt = `${activeLot.t}, фото ${activePhoto + 1} из ${total}`;
  photoStatus.textContent = `Фото ${activePhoto + 1} из ${total}`;
  Array.from(thumbnails.children).forEach((button, i) => {
    button.setAttribute('aria-pressed', String(i === activePhoto));
  });
}

function lotSpecifications(lot) {
  return [
    [lot.yearLabel || 'Год', lot.y],
    ['Пробег', lot.km == null ? null : `${number.format(lot.km)} км`],
    ['Двигатель', lot.eng],
    ['Мощность', lot.hp == null ? null : `${lot.hp} л.с.`],
    ['Коробка', lot.tr],
    ['Привод', lot.dr],
    ['Руль', lot.rhd ? 'Правый' : null],
  ].filter(([, value]) => value != null && value !== '');
}

function openLot(lot) {
  activeLot = lot;
  const lotCountry = countryNames[lot.c];
  document.querySelector('#lot-country').textContent = lotCountry;
  document.querySelector('#lot-title').textContent = lot.t;
  document.querySelector('#lot-version').textContent = lot.more || '';
  const listedPrice = originCurrencies[lot.sourceCurrency];
  document.querySelector('#lot-price').textContent = listedPrice
    ? `${number.format(lot.sourcePrice)} ${listedPrice}`
    : money(lot.p);
  document.querySelector('#lot-price-note').textContent = listedPrice
    ? 'Цена в объявлении. Сумму с доставкой в Великий Новгород рассчитает менеджер.'
    : 'Архивный ориентир. Запросите актуальный расчёт с доставкой в Великий Новгород.';
  const source = document.querySelector('#lot-source');
  source.hidden = !lot.source;
  if (lot.source) {
    source.href = lot.source;
    source.textContent = `Объявление на ${lot.sourceSite}`;
  }
  document.querySelector('.dialog-cta').href = telegramUrl(
    `Здравствуйте! Хочу узнать актуальную стоимость ${lot.t} (пример №${lot.id}) или похожего автомобиля.\nСтрана: ${lotCountry}.\nГород доставки: ${defaultCity}.\n${sourceLine}`
  );
  specList.replaceChildren(...lotSpecifications(lot).map(([label, value]) => {
    const row = document.createElement('div');
    const term = document.createElement('dt');
    const description = document.createElement('dd');
    term.textContent = label;
    description.textContent = value;
    row.append(term, description);
    return row;
  }));
  thumbnails.replaceChildren(...lot.photos.map((file, index) => {
    const button = document.createElement('button');
    const thumb = document.createElement('img');
    button.type = 'button';
    button.setAttribute('aria-label', `Показать фото ${index + 1}`);
    thumb.src = photoUrl(file);
    thumb.alt = '';
    thumb.decoding = 'async';
    button.append(thumb);
    button.addEventListener('click', () => setPhoto(index));
    return button;
  }));
  setPhoto(0);
  dialog.showModal();
}

catalog.addEventListener('click', event => {
  const button = event.target.closest('[data-open]');
  if (!button) return;
  const lot = lotIndex.get(button.dataset.open);
  if (lot) openLot(lot);
});
dialog.addEventListener('click', event => {
  if (event.target === dialog || event.target.closest('[data-close]')) dialog.close();
  const control = event.target.closest('[data-photo]');
  if (control) setPhoto(activePhoto + Number(control.dataset.photo));
});
dialog.addEventListener('keydown', event => {
  if (event.key === 'ArrowLeft' || event.key === 'ArrowRight') {
    event.preventDefault();
    setPhoto(activePhoto + (event.key === 'ArrowLeft' ? -1 : 1));
  }
});

const orderForm = document.querySelector('#order-form');
const steps = [document.querySelector('#order-search'), document.querySelector('#order-contact')];
const progress = document.querySelector('.order-progress');
const next = document.querySelector('#order-next');
const back = document.querySelector('#order-back');
const preview = document.querySelector('#order-preview');
const previewText = document.querySelector('#order-preview-text');
const orderMessage = document.querySelector('#order-message');
const inputValue = field => orderForm.querySelector(`#order-${field}`).value.trim();
let orderStep = 0;

function updateDraft() {
  const name = inputValue('name');
  const city = inputValue('city') || defaultCity;
  const buyerCountry = inputValue('country');
  const buyerBudget = inputValue('budget');
  const wishes = inputValue('wish');
  const draft = [
    'Здравствуйте! Хочу подобрать автомобиль.',
    name && `Имя: ${name}`,
    `Город доставки: ${city}`,
    buyerCountry && `Страна: ${buyerCountry}`,
    buyerBudget && `Бюджет: ${buyerBudget}`,
    wishes && `Пожелания: ${wishes}`,
    sourceLine,
  ].filter(Boolean).join('\n');
  orderMessage.value = draft;
  previewText.textContent = draft;
}

function showOrderStep(index, focusHeading = true) {
  orderStep = index;
  steps.forEach((step, i) => {
    step.hidden = i !== index;
    if (i === index) {
      progress.children[i].setAttribute('aria-current', 'step');
    } else {
      progress.children[i].removeAttribute('aria-current');
    }
  });
  if (focusHeading) {
    const heading = steps[index].querySelector('legend');
    heading.tabIndex = -1;
    heading.focus();
  }
}

progress.hidden = false;
next.hidden = false;
back.hidden = false;
preview.hidden = false;
next.addEventListener('click', () => showOrderStep(1));
back.addEventListener('click', () => showOrderStep(0));
orderForm.addEventListener('input', updateDraft);
orderForm.addEventListener('submit', event => {
  if (orderStep === 0) {
    event.preventDefault();
    showOrderStep(1);
  }
  updateDraft();
});
window.addEventListener('pageshow', updateDraft);
showOrderStep(0, false);
updateDraft();

const mobileMenu = document.querySelector('.mobile-menu');
mobileMenu.querySelectorAll('a').forEach(link => {
  link.addEventListener('click', () => { mobileMenu.open = false; });
});

const heroCar = document.querySelector('.hero-drive');
if (heroCar && typeof heroCar.animate === 'function') {
  const bodyPhoto = heroCar.querySelector('.hero-body');
  const photoWidth = Number(bodyPhoto.getAttribute('width'));
  const photoHeight = Number(bodyPhoto.getAttribute('height'));
  const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)');
  const travelTime = 1000;
  const travelWidth = 1.12;
  const tireRadius = 127;
  const departure = heroCar.animate([
    { transform: 'translate3d(0, 0, 0) scale(1)' },
    { transform: `translate3d(-${travelWidth * 100}vw, 16px, 0) scale(1.06)` },
  ], { duration: travelTime, fill: 'both' });
  departure.pause();

  // Fit the full rims from the photo. The feathered edge falls on the rubber,
  // beyond the original spoke tips. The projected hubs sit off-center.
  const wheelGeometry = [
    { x: 624, y: 463, hubX: 618, hubY: 462, radius: 108, flatten: .693, lean: -.012 },
    { x: 1212.5, y: 432.5, hubX: 1206.5, hubY: 431, radius: 94, flatten: .59, lean: .003 },
  ];
  const wheels = wheelGeometry.map(({ x, y, hubX, hubY, radius, flatten, lean }) => {
    const diameter = 2 * radius;
    const rim = document.createElement('div');
    rim.className = 'hero-wheel';
    rim.style.left = `${x / photoWidth * 100}%`;
    rim.style.top = `${y / photoHeight * 100}%`;
    rim.style.width = `${diameter / photoWidth * 100}%`;
    rim.style.transform = `translate(-50%, -50%) matrix(${flatten}, 0, ${lean}, 1, 0, 0)`;

    const projection = document.createElement('div');
    projection.className = 'hero-wheel-perspective';
    const spin = document.createElement('div');
    spin.className = 'hero-wheel-spin';
    const plane = document.createElement('div');
    plane.className = 'hero-wheel-plane';
    const face = document.createElement('img');
    face.className = 'hero-wheel-photo';
    face.alt = '';
    face.src = bodyPhoto.src;
    face.style.left = `${(radius - x) / diameter * 100}%`;
    face.style.top = `${(radius - y) / diameter * 100}%`;
    face.style.width = `${photoWidth / diameter * 100}%`;
    plane.append(face);
    spin.append(plane);
    projection.append(spin);
    rim.append(projection);
    heroCar.append(rim);

    const verticalOffset = (hubY - y) / radius;
    const horizontalOffset = (hubX - x - lean * (hubY - y)) / (radius * flatten);
    const unflatten = `matrix(${1 / flatten}, 0, ${-lean / flatten}, 1, 0, 0)`;
    return { projection, plane, spin, radius, horizontalOffset, verticalOffset, unflatten };
  });

  // This projective map preserves the rim boundary while moving the center
  // of rotation to the photographed hub. Negating the offset inverts it.
  function wheelPerspective(x, y, radius) {
    const scale = Math.sqrt(1 - x * x - y * y);
    const weight = 1 / (1 + scale);
    const xx = scale + x * x * weight;
    const xy = x * y * weight;
    const yy = scale + y * y * weight;
    return `matrix3d(${xx}, ${xy}, 0, ${x / radius}, ${xy}, ${yy}, 0, ${y / radius}, 0, 0, 1, 0, ${x * radius}, ${y * radius}, 0, 1)`;
  }

  let scrollRange;
  let degreesPerTravel;
  let lastAngle;
  let framePending = false;

  function setCarPosition() {
    framePending = false;
    const progress = reducedMotion.matches ? 0 : Math.min(1, Math.max(0, window.scrollY) / scrollRange);
    const position = progress * travelTime;
    if (departure.currentTime !== position) departure.currentTime = position;

    const angle = -progress * degreesPerTravel;
    if (angle === lastAngle) return;
    for (const { spin } of wheels) {
      spin.style.transform = `rotate(${angle}deg)`;
    }
    lastAngle = angle;
  }

  function queueCarPosition() {
    if (!framePending) {
      framePending = true;
      requestAnimationFrame(setCarPosition);
    }
  }

  function resizeHero() {
    scrollRange = Math.max(245, Math.min(505, window.innerHeight * .61));
    const photoScale = heroCar.offsetWidth / photoWidth;
    degreesPerTravel = (window.innerWidth * travelWidth / (tireRadius * photoScale)) * 180 / Math.PI;
    for (const { projection, plane, radius, horizontalOffset, verticalOffset, unflatten } of wheels) {
      const renderedRadius = radius * photoScale;
      projection.style.transform = wheelPerspective(horizontalOffset, verticalOffset, renderedRadius);
      plane.style.transform = `${wheelPerspective(-horizontalOffset, -verticalOffset, renderedRadius)} ${unflatten}`;
    }
    queueCarPosition();
  }

  window.addEventListener('scroll', queueCarPosition, { passive: true });
  window.addEventListener('resize', resizeHero, { passive: true });
  window.addEventListener('pageshow', resizeHero);
  reducedMotion.addEventListener?.('change', queueCarPosition);
  resizeHero();
}
