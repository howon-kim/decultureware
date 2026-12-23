(() => {
'use strict';
const $ = id => document.getElementById(id);
const KEYS = ['paper', 'ink', 'accent', 'selection'];
const COLOR_LABELS = {
  paper: ['바탕', '패널과 카드의 배경'], ink: ['글자', '날짜와 일정 제목'],
  accent: ['강조', '점과 작은 표시'], selection: ['선택', '오늘 날짜와 고른 탭'],
};
const HEADERS = ['solid', 'gradient', 'wave', 'image'];
// Named after MenuBarTodayLayout.Kind in the app. A widget with a tint has its own look and keeps it unless changed here.
const WIDGETS = {
  clockWeather: {name: '날씨', page: 'today', tint: '#3F83D0'}, worldClocks: {name: '세계 시계', page: 'today'},
  nextEvent: {name: '다음 일정', page: 'today'}, tasks: {name: '오늘 할 일', page: 'today'},
  briefing: {name: '브리핑', page: 'focus'}, weeklyWeather: {name: '주간 날씨', page: 'focus'},
  pomodoro: {name: '뽀모도로', page: 'focus', tint: '#4FA35B'}, countdown: {name: '타이머', page: 'focus', tint: '#E09A3E'},
  stopwatch: {name: '스톱워치', page: 'focus', tint: '#4B83D6'}, clock: {name: '시계', page: 'focus', tint: '#8B6FC9'},
  invitations: {name: '받은 초대', page: 'focus'}, quickAdd: {name: '빠른 추가', page: 'focus'},
};
const TARGETS = ['all', ...Object.keys(WIDGETS)];
const STYLE_LABELS = {auto: '기본', color: '색', image: '이미지'};
const SCHEMES = ['light', 'dark'];
const widgetSlot = id => 'widget-' + id, darkSlot = id => widgetSlot(id) + '-dark';
const IMAGES = ['calendar', 'calendar-dark', ...TARGETS.flatMap(id => [widgetSlot(id), darkSlot(id)])];
const MAX_IMAGE = 20 * 1024 * 1024, MAX_IMAGES = 60 * 1024 * 1024;
const DRAFT_KEY = 'bananacal-theme-draft';
const colors = (paper, ink, accent, selection) => ({paper, ink, accent, selection});
// The first pair is the app's own Banana Peel palette (BananaPeelPalette).
const PRESETS = [
  {name: '바나나 껍질', header: 'wave', light: colors('#FFF8E9', '#513B26', '#79551F', '#F5C94D'), dark: colors('#29251F', '#FFF4DC', '#D4AF64', '#6B471A')},
  {name: '말차 라떼', header: 'wave', light: colors('#F6F8EC', '#33402A', '#4F7030', '#C9DDA0')},
  {name: '딸기 우유', header: 'gradient', light: colors('#FFF4F4', '#54272F', '#B13A55', '#FFC2CB')},
  {name: '새벽 바다', header: 'wave', light: colors('#EFF6FA', '#1D3446', '#1F6C94', '#A9D5EA')},
  {name: '자두', header: 'gradient', light: colors('#F8F3FA', '#3B2444', '#7F4096', '#DDBDEB')},
  {name: '신문', header: 'solid', light: colors('#F5F5F3', '#1B1B1B', '#505050', '#D6D6D2')},
];

/* ---- Colour: OKLCH keeps lightness changes even across hues ---- */
const toRGB = hex => [1, 3, 5].map(i => parseInt(hex.slice(i, i + 2), 16) / 255);
const toHex = rgb => '#' + rgb.map(v => Math.round(Math.min(1, Math.max(0, v)) * 255).toString(16).padStart(2, '0')).join('').toUpperCase();
const linear = v => v <= .04045 ? v / 12.92 : ((v + .055) / 1.055) ** 2.4;
const gamma = v => v <= .0031308 ? v * 12.92 : 1.055 * v ** (1 / 2.4) - .055;
function rgbToLab(rgb) {
  const [r, g, b] = rgb.map(linear);
  const l = Math.cbrt(.4122214708 * r + .5363325363 * g + .0514459929 * b);
  const m = Math.cbrt(.2119034982 * r + .6806995451 * g + .1073969566 * b);
  const s = Math.cbrt(.0883024619 * r + .2817188376 * g + .6299787005 * b);
  return [.2104542553 * l + .793617785 * m - .0040720468 * s,
    1.9779984951 * l - 2.428592205 * m + .4505937099 * s,
    .0259040371 * l + .7827717662 * m - .808675766 * s];
}
function toLCH(hex) {
  const [L, a, b] = rgbToLab(toRGB(hex));
  return [L, Math.hypot(a, b), Math.atan2(b, a)];
}
function fromLCH(L, C, h) {
  for (let c = C; ; c -= .004) {
    const chroma = Math.max(0, c), a = chroma * Math.cos(h), b = chroma * Math.sin(h);
    const l = (L + .3963377774 * a + .2158037573 * b) ** 3;
    const m = (L - .1055613458 * a - .0638541728 * b) ** 3;
    const s = (L - .0894841775 * a - 1.291485548 * b) ** 3;
    const rgb = [4.0767416621 * l - 3.3077115913 * m + .2309699292 * s,
      -1.2684380046 * l + 2.6097574011 * m - .3413193965 * s,
      -.0041960863 * l - .7034186147 * m + 1.707614701 * s];
    // Out of sRGB: give up saturation, never lightness.
    if (chroma === 0 || rgb.every(v => v > -.001 && v < 1.001)) return toHex(rgb.map(v => gamma(Math.min(1, Math.max(0, v)))));
  }
}
const mix = (a, b, amount) => { const x = toRGB(a), y = toRGB(b); return toHex(x.map((v, i) => v + (y[i] - v) * amount)); };
const luminance = hex => { const [r, g, b] = toRGB(hex).map(linear); return .2126 * r + .7152 * g + .0722 * b; };
function contrast(a, b) {
  const [hi, lo] = [luminance(a), luminance(b)].sort((x, y) => y - x);
  return (hi + .05) / (lo + .05);
}
const isDark = hex => contrast(hex, '#FFFFFF') > contrast(hex, '#000000');
const cardColor = paper => mix(paper, '#FFFFFF', isDark(paper) ? .05 : .55);

// Every pair that carries text in the panel.
const readable = (color, grounds) => grounds.every(ground => contrast(color, ground) >= 4.5);
function problems(c) {
  const grounds = [c.paper, cardColor(c.paper)], found = [];
  if (!readable(c.ink, grounds)) found.push('글자색이 바탕에 묻혀요.');
  if (!readable(c.accent, grounds)) found.push('강조색이 바탕에 묻혀요.');
  if (!readable(c.ink, [c.selection])) found.push('오늘 날짜의 글자가 선택색에 묻혀요.');
  return found;
}
function shift(color, target, ok) {
  if (ok(color)) return color;
  const [L, C, h] = toLCH(color);
  for (let i = 1; i < 40; i++) {
    const next = fromLCH(L + (target - L) * i / 40, C, h);
    if (ok(next)) return next;
  }
  return target ? '#FFFFFF' : '#000000';
}
function repaired(c) {
  const grounds = [c.paper, cardColor(c.paper)], away = isDark(c.paper) ? 1 : 0;
  const text = color => shift(color, away, v => readable(v, grounds));
  const ink = text(c.ink);
  return {paper: c.paper, ink, accent: text(c.accent), selection: shift(c.selection, isDark(ink) ? 1 : 0, v => readable(ink, [v]))};
}
function darkFrom(light) {
  const [, pc, ph] = toLCH(light.paper), [, ic, ih] = toLCH(light.ink), [, ac, ah] = toLCH(light.accent), [, sc, sh] = toLCH(light.selection);
  return repaired({
    paper: pc < .004 ? fromLCH(.24, Math.min(ic, .015), ih) : fromLCH(.24, Math.min(.02, pc + .006), ph),
    ink: fromLCH(.95, Math.min(ic, .02), ih),
    accent: fromLCH(.78, Math.min(ac, .13), ah),
    selection: fromLCH(.42, Math.min(sc, .08), sh),
  });
}

const widgetDarkFrom = light => { const [, C, h] = toLCH(light); return fromLCH(.3, Math.min(C, .06), h); };
// How far an image has to fade toward the card for the text on it to stay readable.
const veils = new Map();
function neededVeil(image, c) {
  const card = cardColor(c.paper), key = image.url + card + c.ink;
  if (veils.has(key)) return veils.get(key);
  const ground = toRGB(card), ink = luminance(c.ink);
  let veil = .1;
  for (; veil < .95; veil += .05) {
    const poor = image.sample.filter(pixel => {
      const l = pixel.map((v, i) => linear(v + (ground[i] - v) * veil)), y = .2126 * l[0] + .7152 * l[1] + .0722 * l[2];
      return (Math.max(y, ink) + .05) / (Math.min(y, ink) + .05) < 5;
    });
    if (poor.length <= image.sample.length * .03) break;
  }
  veil = Math.round(veil * 100) / 100;
  veils.set(key, veil);
  return veil;
}

/* ---- State ---- */
let state, scheme = 'light', page = 'calendar', target = 'all', history = [], editing = false;
const themeColors = which => which === 'dark' ? state.dark || darkFrom(state.light) : state.light;
// A widget is {split, light, dark}, each half a {style, color}. Until it is split, the light half serves both.
const isSplit = id => !!state.widgets[id]?.split;
const half = (id, which) => state.widgets[id]?.[isSplit(id) ? which : 'light'];
const slotOf = (id, which) => isSplit(id) && which === 'dark' ? darkSlot(id) : widgetSlot(id);
// "inherit" follows "all", or the widget's own look.
const chosen = (id, which) => half(id, which)?.style || (id === 'all' ? 'auto' : 'inherit');
// Where a background comes from. An image style without a file yet counts as not chosen.
function background(id, which) {
  const style = chosen(id, which), slot = slotOf(id, which);
  if (style !== 'inherit' && !(style === 'image' && !state.images[slot])) return {style, slot, color: widgetColor(id, which)};
  if (id === 'all') return {style: 'auto', slot};
  return WIDGETS[id].tint ? {style: 'own', slot} : background('all', which);
}
const legible = (c, color) => readable(c.ink, [color]) && readable(c.accent, [color]);
const awayFromInk = (c, color) => shift(color, isDark(c.ink) ? 1 : 0, v => legible(c, v));
function widgetColor(id, which) {
  const color = half(id, which)?.color || mix(state.light.paper, state.light.selection, .35);
  if (which === 'light' || (isSplit(id) && half(id, which)?.color)) return color;
  return awayFromInk(themeColors('dark'), widgetDarkFrom(color));
}
function setWidget(id, change, options) {
  const which = isSplit(id) ? scheme : 'light';
  update({widgets: {...state.widgets, [id]: {...state.widgets[id], [which]: {style: chosen(id, which), ...half(id, which), ...change}}}}, options);
}
function setSplit(id, split) {
  const light = {style: chosen(id, 'light'), ...half(id, 'light')}, {images} = state;
  // Both start alike, so splitting changes nothing until one is edited.
  update(split ? {
    widgets: {...state.widgets, [id]: {split, light, dark: {...light, ...(light.color && {color: widgetColor(id, 'dark')})}}},
    images: {...images, [darkSlot(id)]: images[widgetSlot(id)]}, veil: {...state.veil, [darkSlot(id)]: state.veil[widgetSlot(id)]},
  } : {widgets: {...state.widgets, [id]: {light}}, images: {...images, [darkSlot(id)]: null}});
}
// Targets whose own colour hides the text on it.
const illegible = which => TARGETS.filter(id => chosen(id, which) === 'color' && !legible(themeColors(which), widgetColor(id, which)));
// null means "as much as the text needs", which follows the colours.
const veilOf = (slot, which) => state.veil[slot]?.[which] ?? neededVeil(state.images[slot], themeColors(which));
// "Image" can be chosen before there is a file; until then the plain look stays.
// The calendar's background is {split, light, dark} too, each half a style.
const headerChosen = which => state.header[state.header.split ? which : 'light'];
const headerSlot = which => state.header.split && which === 'dark' ? 'calendar-dark' : 'calendar';
const headerStyle = which => headerChosen(which) === 'image' && !state.images[headerSlot(which)] ? 'solid' : headerChosen(which);
const setHeader = style => update({header: {...state.header, [state.header.split ? scheme : 'light']: style}});
function setHeaderSplit(split) {
  const {light} = state.header, {images, veil} = state;
  update(split
    ? {header: {split, light, dark: light}, images: {...images, 'calendar-dark': images.calendar}, veil: {...veil, 'calendar-dark': veil.calendar}}
    : {header: {light}, images: {...images, 'calendar-dark': null}});
}
const noImages = () => Object.fromEntries(IMAGES.map(slot => [slot, null]));
const fromPreset = preset => ({
  id: crypto.randomUUID(), name: preset.name, author: '', header: {light: preset.header},
  light: {...preset.light}, dark: preset.dark ? {...preset.dark} : null,
  images: noImages(), veil: {}, widgets: {},
});
// States are replaced, never mutated, so history can hold the old ones.
function update(change, {continuous = false} = {}) {
  if (!continuous || !editing) history.push(state);
  if (history.length > 60) history.shift();
  editing = continuous;
  state = {...state, ...change};
  render();
}
document.addEventListener('change', () => { editing = false; });

// Links leave the images out.
function manifest({images = true} = {}) {
  // The same picture in light and dark is written once, under the light name.
  const file = slot => {
    const light = slot.replace(/-dark$/, ''), name = state.images[light] === state.images[slot] ? light : slot;
    return `${name}.${state.images[slot].type}`;
  };
  const veil = slot => ({light: veilOf(slot, 'light'), dark: veilOf(slot, 'dark')});
  const widgets = {};
  const header = which => {
    const style = headerStyle(which);
    return style !== 'image' ? {style} : images ? {style, file: file(headerSlot(which))} : {style: 'solid'};
  };
  const palette = c => Object.fromEntries(KEYS.map(k => [k, c[k]]));
  // Without a file or a choice, there is nothing to write.
  const describe = (id, which) => {
    const style = chosen(id, which), slot = slotOf(id, which);
    if (style !== 'image') return {style};
    return images && state.images[slot] ? {style, file: file(slot)} : {style: id === 'all' ? 'auto' : 'inherit'};
  };
  const plain = (id, {style}) => style === (id === 'all' ? 'auto' : 'inherit');
  for (const id of TARGETS) {
    const [light, dark] = SCHEMES.map(which => describe(id, which));
    if (plain(id, light) && plain(id, dark)) continue;
    if (!isSplit(id)) {
      widgets[id] = {...light, ...(light.style === 'color' && {light: widgetColor(id, 'light'), dark: widgetColor(id, 'dark')}), ...(light.file && {veil: veil(widgetSlot(id))})};
      continue;
    }
    widgets[id] = Object.fromEntries([['light', light], ['dark', dark]].map(([which, part]) => [which, {
      ...part, ...(part.style === 'color' && {color: widgetColor(id, which)}), ...(part.file && {veil: veilOf(slotOf(id, which), which)}),
    }]));
  }
  return {
    formatVersion: 1, id: state.id, name: state.name.trim() || '이름 없는 테마',
    ...(state.author.trim() && {author: state.author.trim()}),
    light: palette(state.light), ...(state.dark && {dark: palette(state.dark)}),
    header: !state.header.split ? {...header('light'), ...(header('light').file && {veil: veil('calendar')})}
      : Object.fromEntries(SCHEMES.map(which => [which, {...header(which), ...(header(which).file && {veil: veilOf(headerSlot(which), which)})}])),
    ...(Object.keys(widgets).length && {widgets}),
  };
}
// Files, links and drafts can come from anyone: keep only values this page knows.
function parseManifest(data) {
  if (!data || typeof data !== 'object') throw new Error('테마 파일이 아니에요.');
  if (data.formatVersion !== 1) throw new Error('이 테마는 더 새로운 형식이라 열 수 없어요.');
  const palette = value => {
    if (!value || !KEYS.every(k => /^#[0-9a-f]{6}$/i.test(value[k]))) throw new Error('테마의 색 정보가 잘못됐어요.');
    return Object.fromEntries(KEYS.map(k => [k, value[k].toUpperCase()]));
  };
  const text = value => typeof value === 'string' ? value.slice(0, 40) : '';
  const hex = value => /^#[0-9a-f]{6}$/i.test(value) ? value.toUpperCase() : null;
  const light = palette(data.light);
  const veil = value => Object.fromEntries(['light', 'dark'].map(k => [k, value?.[k] >= 0 && value[k] <= 1 ? Number(value[k]) : null]));
  const widgets = {}, veils = {};
  const headerPart = value => HEADERS.includes(value?.style) ? value.style : 'solid', split = !!data.header?.light;
  const header = split ? {split, light: headerPart(data.header.light), dark: headerPart(data.header.dark)} : {light: headerPart(data.header)};
  if (split) for (const which of SCHEMES) veils[which === 'dark' ? 'calendar-dark' : 'calendar'] = veil({[which]: data.header[which]?.veil});
  else veils.calendar = veil(data.header?.veil);
  const part = (value, color) => Object.hasOwn(STYLE_LABELS, String(value?.style)) && (value.style !== 'color' || color)
    ? {style: value.style, ...(color && {color})} : {style: 'inherit'};
  for (const id of TARGETS) {
    const value = data.widgets?.[id];
    if (!value) continue;
    if (value.style) {
      widgets[id] = {light: part(value, hex(value.light))};
      veils[widgetSlot(id)] = veil(value.veil);
    } else {
      widgets[id] = {split: true, light: part(value.light, hex(value.light?.color)), dark: part(value.dark, hex(value.dark?.color))};
      for (const which of SCHEMES) veils[which === 'dark' ? darkSlot(id) : widgetSlot(id)] = veil({[which]: value[which]?.veil});
    }
    if (id === 'all') for (const which of SCHEMES) if (widgets.all[which]?.style === 'inherit') widgets.all[which].style = 'auto';
  }
  return {
    id: /^[0-9a-f-]{36}$/i.test(data.id) ? data.id : crypto.randomUUID(),
    name: text(data.name), author: text(data.author),
    light, dark: data.dark ? palette(data.dark) : null,
    header,
    images: noImages(), veil: veils, widgets,
  };
}

/* ---- Preview ---- */
const panels = [...document.querySelectorAll('.stage figure')];
function buildPanels() {
  const now = new Date(), y = now.getFullYear(), m = now.getMonth();
  const start = new Date(y, m, 1).getDay(), days = new Date(y, m + 1, 0).getDate();
  const cells = Math.ceil((start + days) / 7) * 7;
  for (const figure of panels) {
    const panel = figure.querySelector('.panel');
    panel.append($('panel').content.cloneNode(true));
    panel.querySelector('.year').textContent = y;
    panel.querySelector('.month').textContent = `${m + 1}월`;
    panel.querySelector('.date small').textContent = `${m + 1}월`;
    panel.querySelector('.date b').textContent = now.getDate();
    panel.querySelector('.weekday').textContent = now.toLocaleDateString('ko-KR', {weekday: 'long'});
    for (const element of panel.querySelectorAll('.full-date')) element.textContent = now.toLocaleDateString('ko-KR', {month: 'long', day: 'numeric', weekday: 'long'});
    const grid = panel.querySelector('.grid');
    const cell = (text, column, ...names) => {
      const span = document.createElement('span');
      span.textContent = text;
      span.classList.add(...names, ...(column === 0 ? ['sun'] : column === 6 ? ['sat'] : []));
      grid.append(span);
    };
    panel.style.setProperty('--height', 640 + (cells / 7 - 5) * 33 + 'px');
    [...'일월화수목금토'].forEach((name, i) => cell(name, i, 'wd'));
    for (let i = 0; i < cells; i++) {
      const date = new Date(y, m, i - start + 1), day = date.getDate(), inside = date.getMonth() === m;
      const names = [];
      if (!inside) names.push('out');
      else if (day === now.getDate()) names.push('now');
      else if ([3, 4, 8, 11, 15, 17, 22, 26].includes(day)) names.push('dot');
      cell(day, i % 7, ...names);
    }
  }
}
// The same ribbon curves as BananaPaperWaveSurface in the app, at rest.
function wave(c) {
  const shades = [.95, .62, .34, .12].map(v => mix(cardColor(c.paper), c.selection, v));
  const W = 310, top = 50, H = 38, p = (x, yy) => `${(x * W).toFixed(1)} ${(top + yy * H).toFixed(1)}`;
  const curves = [[0, .22, .3, -.12, .58, -.08, 1, .36], [0, .49, .34, .67, .72, .65, 1, .35], [0, .78, .36, .68, .64, .4, 1, .47]];
  const id = 'g' + c.paper.slice(1) + c.selection.slice(1);
  return `<svg viewBox="0 0 ${W} 92" preserveAspectRatio="none" aria-hidden="true"><defs>${curves.map((_, i) =>
    `<linearGradient id="${id}${i}"><stop stop-color="${shades[i]}"/><stop offset="1" stop-color="${shades[i + 1]}"/></linearGradient>`).join('')}</defs>${curves.map((q, i) =>
    `<path fill="url(#${id}${i})" d="M${p(q[0], q[1])}C${p(q[2], q[3])} ${p(q[4], q[5])} ${p(q[6], q[7])}L${p(1, .72)}C${p(.68, .98)} ${p(.34, .98)} ${p(0, .78)}Z"/>`).join('')}</svg>`;
}
function renderPanel(figure) {
  const which = figure.dataset.scheme, c = themeColors(which), panel = figure.querySelector('.panel'), dark = isDark(c.paper);
  // Text on an image stays close to the ink, the one colour its veil is measured for.
  const surface = (card, image) => ({card, accent: image ? c.ink : c.accent, muted: mix(c.ink, card, image ? .08 : .3), line: mix(card, c.ink, .13), tint: mix(card, c.selection, .45)});
  const apply = (element, values) => { for (const [key, value] of Object.entries(values)) element.style.setProperty('--p-' + key, value); };
  apply(panel, {
    ...c, ...surface(cardColor(c.paper)),
    sun: dark ? '#FF8A80' : '#C93A32', sat: dark ? '#86B8FF' : '#2B6CC4',
  });
  const header = headerStyle(which), covers = [[headerSlot(which), panel.querySelector('.cal'), header === 'image']];
  apply(panel.querySelector('.cal'), surface(cardColor(c.paper), header === 'image'));
  for (const element of panel.querySelectorAll('.w')) {
    const id = element.dataset.widget, {style, slot, color} = background(id, which), card = cardColor(c.paper);
    apply(element, surface(style === 'color' ? color : style === 'own' ? mix(card, WIDGETS[id].tint, .16) : card, style === 'image'));
    element.classList.toggle('own', style === 'own');
    element.classList.toggle('picked', id === target);
    covers.push([slot, element, style === 'image']);
  }
  for (const [slot, element, on] of covers) {
    const image = element.querySelector('.bg'), veil = element.querySelector('.veil');
    image.hidden = veil.hidden = !on;
    if (!on) { image.removeAttribute('src'); continue; }
    if (image.src !== state.images[slot].url) image.src = state.images[slot].url;
    veil.style.setProperty('--veil', veilOf(slot, which));
  }
  panel.dataset.header = header;
  panel.querySelector('.deco').innerHTML = header === 'wave' ? wave(c) : '';
  for (const element of panel.querySelectorAll('.page')) element.hidden = element.dataset.page !== page;
  for (const element of panel.querySelectorAll('.bar button')) {
    element.classList.toggle('on', element.dataset.page === page);
    element.setAttribute('aria-pressed', String(element.dataset.page === page));
  }
}

/* ---- Controls ---- */
function buildControls() {
  for (const preset of PRESETS) {
    const button = document.createElement('button'), swatch = document.createElement('i');
    button.type = 'button';
    for (const key of ['paper', 'selection', 'accent', 'ink']) {
      const part = document.createElement('span');
      part.style.background = preset.light[key];
      swatch.append(part);
    }
    button.append(swatch, preset.name);
    // Keep what isn't colour: the images and the author.
    button.addEventListener('click', () => {
      const {id, name, header, light, dark} = fromPreset(preset);
      update({
        id, name, light, dark, 
        // An image stays; the other looks come with the preset.
        header: SCHEMES.some(which => headerStyle(which) === 'image') ? state.header : header,
      });
    });
    $('presets').append(button);
  }
  for (const key of KEYS) {
    $('colors').append(colorRow(key, ...COLOR_LABELS[key], (value, options) => update({[scheme]: {...themeColors(scheme), [key]: value}}, options)));
  }
  $('widget-color').append(colorRow('widget', '위젯', '위젯의 배경색', (value, options) => setWidget(target, {color: value}, options)));
  const group = (label, ids) => `<optgroup label="${label}">${ids.map(id => `<option value="${id}"></option>`).join('')}</optgroup>`;
  $('target').innerHTML = '<option value="all"></option>' + [['투데이', 'today'], ['포커스', 'focus']].map(([label, name]) => group(label, Object.keys(WIDGETS).filter(id => WIDGETS[id].page === name))).join('');
  for (const options of document.querySelectorAll('.image-options')) {
    const calendar = options.dataset.slot === 'calendar';
    const current = () => calendar ? headerSlot(scheme) : slotOf(target, scheme);
    const split = () => calendar ? state.header.split : isSplit(target);
    options.innerHTML = `<div class="actions"><label class="pick"><input type="file" accept="image/gif,image/png,image/apng,image/webp,image/jpeg"><span></span></label>
      <button type="button" class="pick match"><span>이미지에 색 맞추기</span></button></div>
      <div class="tune"><label class="range"><span>옅게</span><input type="range" min="0" max="95" step="5"><output></output></label>
      <div class="notice"><span></span><button type="button" class="quiet">자동으로 맞추기</button></div></div>`;
    const [file, range] = options.querySelectorAll('input');
    const setVeil = (value, continuous) => update({veil: {...state.veil, [current()]: value}}, {continuous});
    onFile(file, async picked => {
      const slot = current(), image = await readImage(picked);
      checkTotal(slot, image);
      update({images: {...state.images, [slot]: image}, veil: {...state.veil, [slot]: null}});
    });
    range.addEventListener('input', () => {
      const value = range.value / 100;
      setVeil(!split() ? {light: value, dark: value} : {...state.veil[current()], [scheme]: value}, true);
    });
    options.querySelector('.quiet').addEventListener('click', () => setVeil(null));
    options.querySelector('.match').addEventListener('click', attempt(async () => {
      const {bytes, type} = state.images[current()];
      const only = split() && scheme === 'dark', palette = await paletteFrom(new Blob([bytes], {type: 'image/' + type}));
      // A picture just for dark sets just the dark colours.
      update(only ? {dark: darkFrom(palette)} : {light: palette, dark: split() ? state.dark || darkFrom(state.light) : null});
    }));
  }
}
function colorRow(key, label, note, change) {
  const row = document.createElement('div');
  row.className = 'color';
  row.innerHTML = `<input type="color" aria-label="${label}색"><div><b>${label}</b><small>${note}</small></div><input type="text" aria-label="${label}색 코드" maxlength="7" spellcheck="false">`;
  const [picker, code] = row.querySelectorAll('input');
  const set = (value, options) => change(value.toUpperCase(), options);
  picker.addEventListener('input', () => set(picker.value, {continuous: true}));
  code.addEventListener('input', () => {
    const match = code.value.trim().match(/^#?([0-9a-f]{6})$/i);
    code.setAttribute('aria-invalid', String(!match));
    if (match) set('#' + match[1], {continuous: true});
  });
  code.addEventListener('blur', render);
  row.dataset.key = key;
  return row;
}
function render() {
  panels.forEach(renderPanel);
  document.querySelector('.stage').dataset.editing = scheme;
  const c = {...themeColors(scheme), widget: widgetColor(target, isSplit(target) ? scheme : 'light')};
  for (const row of document.querySelectorAll('.color')) {
    const [picker, code] = row.querySelectorAll('input'), value = c[row.dataset.key];
    picker.value = value.toLowerCase();
    if (document.activeElement !== code) { code.value = value; code.removeAttribute('aria-invalid'); }
  }
  $('auto-row').hidden = scheme !== 'dark';
  $('auto-dark').checked = !state.dark;
  const found = problems(c);
  const faint = illegible(scheme);
  if (faint.length) found.push(`글자가 위젯 배경에 묻혀요 (${faint.map(targetName).join(', ')}).`);
  $('warning').hidden = !found.length;
  $('warning').firstElementChild.textContent = found.join(' ');
  for (const [name, value] of [['scheme', scheme], ['header', headerChosen(scheme)], ['header-split', state.header.split ? 'apart' : 'together'], ['header-scheme', scheme], ['widget', chosen(target, scheme)], ['split', isSplit(target) ? 'apart' : 'together'], ['widget-scheme', scheme]]) {
    for (const input of document.getElementsByName(name)) input.checked = input.value === value;
  }
  for (const option of $('target').querySelectorAll('option')) {
    const id = option.value, inherit = WIDGETS[id]?.tint ? '원래 모습' : '전체와 같게';
    const styles = [...new Set(SCHEMES.map(which => chosen(id, which)))];
    const changed = styles.some(style => style !== (id === 'all' ? 'auto' : 'inherit'));
    option.textContent = targetName(id) + (changed ? ' · ' + styles.map(style => STYLE_LABELS[style] || inherit).join('/') : '');
  }
  $('target').value = target;
  const own = WIDGETS[target]?.tint;
  $('inherit').hidden = target === 'all';
  $('inherit').lastElementChild.textContent = own ? '원래 모습' : '전체와 같게';
  $('plain').hidden = !!own;
  $('header-scheme').hidden = !state.header.split;
  $('widget-scheme').hidden = !isSplit(target);
  $('widget-color').hidden = chosen(target, scheme) !== 'color';
  for (const options of document.querySelectorAll('.image-options')) {
    const calendar = options.dataset.slot === 'calendar', split = calendar ? state.header.split : isSplit(target);
    const slot = calendar ? headerSlot(scheme) : slotOf(target, scheme), image = state.images[slot], tune = options.querySelector('.tune');
    options.hidden = (calendar ? headerChosen(scheme) : chosen(target, scheme)) !== 'image';
    options.querySelector('.pick span').textContent = image ? '다른 이미지 고르기' : '이미지 고르기';
    tune.hidden = options.querySelector('.match').hidden = !image;
    if (!image) continue;
    const percent = Math.round(veilOf(slot, scheme) * 100), notice = options.querySelector('.notice');
    tune.querySelector('input').value = percent;
    tune.querySelector('output').textContent = percent + '%';
    const poor = [['light', '라이트'], ['dark', '다크']].filter(([which]) => (!split || which === scheme) && veilOf(slot, which) < neededVeil(image, themeColors(which)) - .001);
    notice.hidden = !poor.length;
    notice.querySelector('span').textContent = `${poor.map(([, label]) => label).join('와 ')}에서 글자가 잘 안 보일 수 있어요.`;
  }
  for (const key of ['name', 'author']) if ($(key).value !== state[key]) $(key).value = state[key];
  $('undo').disabled = !history.length;
  $('link').hidden = true;
  const draft = JSON.stringify({...manifest(), name: state.name});
  try { localStorage.setItem(DRAFT_KEY, draft); } catch { /* storage is blocked: no draft */ }
  saveImages();
}
const targetName = id => id === 'all' ? '모든 위젯' : WIDGETS[id].name;
let toastTimer;
function toast(message) {
  $('toast').textContent = message;
  $('toast').classList.add('on');
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => $('toast').classList.remove('on'), 3600);
}
const attempt = action => async (...args) => {
  try { await action(...args); } catch (error) { toast(error.message); }
};
const onFile = (input, action) => input.addEventListener('change', attempt(async event => {
  const file = event.target.files[0];
  event.target.value = '';
  if (file) await action(file);
}));

/* ---- Images ---- */
async function loadImage(blob) {
  const url = URL.createObjectURL(blob), image = new Image();
  image.src = url;
  try { await image.decode(); } catch { URL.revokeObjectURL(url); throw new Error('이미지를 읽지 못했어요. 다른 파일로 해 보세요.'); }
  return {image, url};
}
function sniff(bytes) {
  const ascii = (from, to) => String.fromCharCode(...bytes.subarray(from, to));
  if (/^GIF8[79]a$/.test(ascii(0, 6))) return 'gif';
  if (ascii(1, 4) === 'PNG') return 'png';
  if (ascii(0, 4) === 'RIFF' && ascii(8, 12) === 'WEBP') return 'webp';
  if (bytes[0] === 0xFF && bytes[1] === 0xD8) return 'jpeg';
  throw new Error('GIF, PNG, WebP, JPEG 이미지만 넣을 수 있어요.');
}
async function makeImage(bytes) {
  if (bytes.length > MAX_IMAGE) throw new Error('이미지는 20MB까지 넣을 수 있어요.');
  const type = sniff(bytes);
  let {image, url} = await loadImage(new Blob([bytes], {type: 'image/' + type}));
  const sample = pixels(image, 24);
  if (matchMedia('(prefers-reduced-motion: reduce)').matches) {
    const canvas = document.createElement('canvas');
    canvas.width = image.naturalWidth; canvas.height = image.naturalHeight;
    canvas.getContext('2d').drawImage(image, 0, 0);
    const still = await new Promise(done => canvas.toBlob(done));
    if (still) { URL.revokeObjectURL(url); url = URL.createObjectURL(still); }
  }
  return {bytes, type, url, sample};
}
function checkTotal(slot, image) {
  const all = new Set([image, ...IMAGES.filter(other => other !== slot && state.images[other]).map(other => state.images[other])]);
  if ([...all].reduce((sum, {bytes}) => sum + bytes.length, 0) > MAX_IMAGES) throw new Error('이미지는 모두 합쳐 60MB까지 넣을 수 있어요.');
}
async function readImage(file) {
  if (file.size > MAX_IMAGE) throw new Error('이미지는 20MB까지 넣을 수 있어요.');
  return makeImage(new Uint8Array(await file.arrayBuffer()));
}
// The opaque pixels of a small copy. Animated images give their first frame.
function pixels(image, side) {
  const scale = side / Math.max(image.naturalWidth, image.naturalHeight), canvas = document.createElement('canvas');
  canvas.width = Math.max(1, Math.round(image.naturalWidth * scale)); canvas.height = Math.max(1, Math.round(image.naturalHeight * scale));
  const context = canvas.getContext('2d', {willReadFrequently: true});
  context.drawImage(image, 0, 0, canvas.width, canvas.height);
  const data = context.getImageData(0, 0, canvas.width, canvas.height).data, found = [];
  for (let i = 0; i < data.length; i += 4) if (data[i + 3] > 200) found.push([data[i] / 255, data[i + 1] / 255, data[i + 2] / 255]);
  return found;
}
// k-means over a small copy of the photo; the vivid clusters become accent and selection.
async function paletteFrom(file) {
  const {image, url} = await loadImage(file);
  const points = pixels(image, 80).map(rgbToLab);
  URL.revokeObjectURL(url);
  if (!points.length) throw new Error('사진에서 색을 찾지 못했어요.');
  const distance = (a, b) => (a[0] - b[0]) ** 2 * .4 + (a[1] - b[1]) ** 2 * 3 + (a[2] - b[2]) ** 2 * 3;
  let centers = [points[0]];
  while (centers.length < 7) centers.push(points.reduce((best, p) => {
    const d = Math.min(...centers.map(q => distance(p, q)));
    return d > best.d ? {d, p} : best;
  }, {d: -1}).p);
  let groups;
  for (let round = 0; round < 10; round++) {
    groups = centers.map(() => []);
    for (const p of points) groups[centers.reduce((best, q, i) => distance(p, q) < distance(p, centers[best]) ? i : best, 0)].push(p);
    centers = groups.map((g, i) => g.length ? [0, 1, 2].map(k => g.reduce((sum, p) => sum + p[k], 0) / g.length) : centers[i]);
  }
  const swatches = centers.map(([, a, b], i) => ({C: Math.hypot(a, b), h: Math.atan2(b, a), share: groups[i].length / points.length}))
    .filter(s => s.share > .008);
  const vivid = [...swatches].sort((a, b) => b.C * b.share ** .35 - a.C * a.share ** .35);
  const main = vivid[0], apart = (a, b) => Math.abs(Math.atan2(Math.sin(a - b), Math.cos(a - b)));
  const second = vivid.find(s => s.C > .035 && apart(s.h, main.h) > .6) || main;
  return repaired({
    paper: fromLCH(.975, Math.min(main.C, .014), main.h), ink: fromLCH(.31, Math.min(main.C, .045), main.h),
    accent: fromLCH(.52, Math.min(main.C * 1.15, .15), main.h), selection: fromLCH(.86, Math.min(second.C, .11), second.h),
  });
}

/* ---- .bananatheme: a zip holding theme.json and any images ---- */
const crcTable = Uint32Array.from({length: 256}, (_, n) => { for (let k = 0; k < 8; k++) n = n & 1 ? 0xEDB88320 ^ n >>> 1 : n >>> 1; return n; });
const crc32 = bytes => { let c = ~0; for (const b of bytes) c = crcTable[(c ^ b) & 255] ^ c >>> 8; return ~c >>> 0; };
function zip(files) {
  const parts = [], directory = [];
  let offset = 0;
  const now = new Date();
  const time = now.getHours() << 11 | now.getMinutes() << 5 | now.getSeconds() >> 1;
  const date = now.getFullYear() - 1980 << 9 | now.getMonth() + 1 << 5 | now.getDate();
  for (const [name, bytes] of files) {
    const title = new TextEncoder().encode(name), crc = crc32(bytes);
    const common = view => { // The fields both headers share, from "version needed" on.
      const v = new DataView(view.buffer, view.byteOffset);
      v.setUint16(0, 20, true); v.setUint16(2, 0x800, true); v.setUint16(6, time, true); v.setUint16(8, date, true);
      v.setUint32(10, crc, true); v.setUint32(14, bytes.length, true); v.setUint32(18, bytes.length, true); v.setUint16(22, title.length, true);
    };
    const local = new Uint8Array(30), central = new Uint8Array(46);
    new DataView(local.buffer).setUint32(0, 0x04034B50, true); common(local.subarray(4));
    const c = new DataView(central.buffer);
    c.setUint32(0, 0x02014B50, true); c.setUint16(4, 20, true); common(central.subarray(6)); c.setUint32(42, offset, true);
    parts.push(local, title, bytes); directory.push(central, title);
    offset += 30 + title.length + bytes.length;
  }
  const end = new DataView(new ArrayBuffer(22)), size = directory.reduce((sum, d) => sum + d.length, 0);
  end.setUint32(0, 0x06054B50, true); end.setUint16(8, files.length, true); end.setUint16(10, files.length, true);
  end.setUint32(12, size, true); end.setUint32(16, offset, true);
  return new Blob([...parts, ...directory, end.buffer], {type: 'application/octet-stream'});
}
async function inflate(bytes, limit) {
  const reader = new Blob([bytes]).stream().pipeThrough(new DecompressionStream('deflate-raw')).getReader(), chunks = [];
  let size = 0;
  for (;;) {
    const {done, value} = await reader.read();
    if (done) break;
    size += value.length;
    if (size > limit) { await reader.cancel(); throw new Error('테마 파일이 너무 커요.'); }
    chunks.push(value);
  }
  return new Uint8Array(await new Blob(chunks).arrayBuffer());
}
async function unzip(buffer) {
  const view = new DataView(buffer), files = new Map();
  let end = buffer.byteLength - 22;
  while (end >= 0 && view.getUint32(end, true) !== 0x06054B50) end--;
  if (end < 0) throw new Error();
  let at = view.getUint32(end + 16, true);
  for (let i = Math.min(32, view.getUint16(end + 10, true)); i > 0; i--) {
    if (view.getUint32(at, true) !== 0x02014B50) throw new Error();
    const method = view.getUint16(at + 10, true), length = view.getUint32(at + 20, true), nameLength = view.getUint16(at + 28, true);
    const local = view.getUint32(at + 42, true), name = new TextDecoder().decode(new Uint8Array(buffer, at + 46, nameLength));
    const start = local + 30 + view.getUint16(local + 26, true) + view.getUint16(local + 28, true);
    files.set(name, () => {
      const raw = new Uint8Array(buffer, start, length);
      if (method === 0) return raw;
      if (method === 8) return inflate(raw, MAX_IMAGE);
      throw new Error();
    });
    at += 46 + nameLength + view.getUint16(at + 30, true) + view.getUint16(at + 32, true);
  }
  return files;
}
// The parts of a manifest that name an image file, by slot.
const imageParts = data => Object.fromEntries([...(data.header?.light ? [['calendar', data.header.light], ['calendar-dark', data.header.dark]] : [['calendar', data.header]]), ...TARGETS.flatMap(id => {
  const widget = data.widgets?.[id];
  return widget?.style ? [[widgetSlot(id), widget]] : [[widgetSlot(id), widget?.light], [darkSlot(id), widget?.dark]];
})].filter(([, part]) => part?.style === 'image'));
async function openTheme(file) {
  if (file.size > MAX_IMAGES + 1024 * 1024) throw new Error('테마 파일이 너무 커요.');
  let files, data;
  try {
    files = await unzip(await file.arrayBuffer());
    data = JSON.parse(new TextDecoder().decode(await files.get('theme.json')()));
  } catch { throw new Error('테마 파일을 읽지 못했어요. .bananatheme 파일인지 확인해 주세요.'); }
  const next = parseManifest(data);
  const named = imageParts(data), loaded = new Map();
  for (const slot of IMAGES) {
    if (!named[slot]) continue;
    const read = files.get(named[slot].file);
    if (!read) throw new Error('테마 파일에 이미지가 빠져 있어요.');
    // Light and dark can share a file.
    if (!loaded.has(read)) loaded.set(read, await makeImage(await read()));
    next.images[slot] = loaded.get(read);
  }
  update(next);
  toast(`‘${next.name || "이름 없는 테마"}’ 테마를 열었어요.`);
}

/* ---- The draft's images, kept in this browser so a reload doesn't lose them ---- */
const database = new Promise(done => {
  try {
    const request = indexedDB.open('bananacal-theme-maker', 1);
    request.onupgradeneeded = () => request.result.createObjectStore('images');
    request.onsuccess = () => done(request.result);
    request.onerror = () => done(null);
  } catch { done(null); }
});
const saved = noImages();
async function saveImages() {
  const changed = IMAGES.filter(slot => saved[slot] !== state.images[slot]).map(slot => [slot, saved[slot] = state.images[slot]]);
  const db = changed.length && await database;
  if (!db) return;
  const store = db.transaction('images', 'readwrite').objectStore('images');
  for (const [slot, image] of changed) image ? store.put(image.bytes, slot) : store.delete(slot);
}
async function restoreImages(draft) {
  const db = await database;
  if (!db) return;
  for (const slot of IMAGES) {
    const bytes = await new Promise(done => {
      const request = db.transaction('images').objectStore('images').get(slot);
      request.onsuccess = () => done(request.result);
      request.onerror = () => done(null);
    });
    if (!bytes) continue;
    // Light and dark may hold the same picture: keep it once.
    const twin = Object.values(draft.images).find(image => image?.bytes.length === bytes.length && image.bytes.every((byte, i) => byte === bytes[i]));
    draft.images[slot] = saved[slot] = twin || await makeImage(bytes).catch(() => null);
  }
}

/* ---- Links carry the colours only; images are too big for a URL ---- */
function shareLink() {
  const {id, ...rest} = manifest({images: false});
  const packed = btoa(String.fromCharCode(...new TextEncoder().encode(JSON.stringify(rest)))).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
  return location.href.split('#')[0] + '#t=' + packed;
}
function fromLink() {
  if (!location.hash.startsWith('#t=')) return null;
  const packed = location.hash.slice(3);
  // Once read, the link is an ordinary draft; otherwise a reload would discard later edits.
  window.history.replaceState(null, '', location.pathname + location.search);
  try {
    const bytes = Uint8Array.from(atob(packed.replace(/-/g, '+').replace(/_/g, '/')), c => c.charCodeAt(0));
    return parseManifest(JSON.parse(new TextDecoder().decode(bytes)));
  } catch { toast('링크의 테마를 읽지 못했어요. 링크가 잘리지 않았는지 확인해 주세요.'); return null; }
}
function fromDraft() {
  try {
    const data = JSON.parse(localStorage.getItem(DRAFT_KEY));
    return parseManifest(data);
  } catch { return null; }
}

/* ---- Wiring ---- */
(async () => {
buildPanels();
buildControls();
const draft = fromDraft(), linked = fromLink();
if (draft) await restoreImages(draft);
state = linked || draft || fromPreset(PRESETS[0]);
if (linked && draft) history.push(draft);
render();

$('controls').addEventListener('submit', event => event.preventDefault());
for (const name of ['scheme', 'header-scheme', 'widget-scheme']) for (const input of document.getElementsByName(name)) input.addEventListener('change', () => { scheme = input.value; render(); });
for (const tab of document.querySelectorAll('.bar button')) tab.addEventListener('click', () => showPage(tab.dataset.page));
// Working on a screen's background brings that screen into the preview.
// Only the preview is redrawn: resetting the controls mid-click would cancel the click.
function showPage(name) {
  page = name;
  panels.forEach(renderPanel);
}
for (const section of document.querySelectorAll('.controls section[data-page]')) {
  for (const type of ['input', 'click']) section.addEventListener(type, () => { if (page !== section.dataset.page) showPage(section.dataset.page); });
}
for (const input of document.getElementsByName('split')) input.addEventListener('change', () => { setSplit(target, input.value === 'apart'); revealTarget(); });
for (const input of document.getElementsByName('widget')) input.addEventListener('change', () => { setWidget(target, {style: input.value}); revealTarget(); });
function revealTarget() {
  if (target === 'all' ? page === 'calendar' : page !== WIDGETS[target].page) showPage(target === 'all' ? 'today' : WIDGETS[target].page);
}
$('target').addEventListener('change', event => { target = event.target.value; render(); revealTarget(); });
for (const element of document.querySelectorAll('.w')) element.addEventListener('click', () => {
  target = element.dataset.widget;
  if (isSplit(target)) scheme = element.closest('figure').dataset.scheme;
  render();
  $('widget-section').scrollIntoView({block: 'nearest', behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth'});
});
for (const input of document.getElementsByName('header')) input.addEventListener('change', () => setHeader(input.value));
for (const input of document.getElementsByName('header-split')) input.addEventListener('change', () => setHeaderSplit(input.value === 'apart'));
$('auto-dark').addEventListener('change', event => update({dark: event.target.checked ? null : darkFrom(state.light)}));
$('fix').addEventListener('click', () => {
  const c = repaired(themeColors(scheme)), widgets = {...state.widgets};
  for (const id of TARGETS) {
    // A colour shared by both is judged in light; its dark version adjusts itself.
    if (chosen(id, scheme) !== 'color' || (!isSplit(id) && scheme === 'dark')) continue;
    widgets[id] = {...widgets[id], [scheme]: {...half(id, scheme), color: awayFromInk(c, widgetColor(id, scheme))}};
  }
  // Leave an automatic dark palette automatic when only a widget colour is at fault.
  update({...(problems(themeColors(scheme)).length && {[scheme]: c}), widgets});
});
$('undo').addEventListener('click', () => { state = history.pop(); editing = false; render(); });
for (const key of ['name', 'author']) $(key).addEventListener('input', event => update({[key]: event.target.value}, {continuous: true}));
onFile($('photo'), async file => { update({light: await paletteFrom(file), dark: null}); toast('사진에서 색을 골랐어요. 마음껏 바꿔 보세요.'); });
onFile($('open'), openTheme);
$('download').addEventListener('click', () => {
  const data = manifest(), files = [['theme.json', new TextEncoder().encode(JSON.stringify(data, null, 2))]];
  files.push(...new Map(Object.entries(imageParts(data)).map(([slot, part]) => [part.file, state.images[slot].bytes])));
  const link = document.createElement('a'), url = URL.createObjectURL(zip(files));
  link.href = url;
  link.download = data.name.replace(/[\\/:*?"<>|\u0000-\u001f]/g, ' ').replace(/^\.+/, '').trim() + '.bananatheme';
  link.click();
  setTimeout(() => URL.revokeObjectURL(url), 10000);
});
$('share').addEventListener('click', async () => {
  const link = shareLink();
  try {
    await navigator.clipboard.writeText(link);
    toast(Object.keys(imageParts(manifest())).length ? '링크를 복사했어요. 이미지는 파일로 저장해야 함께 보낼 수 있어요.' : '링크를 복사했어요.');
  } catch {
    $('link').value = link; $('link').hidden = false; $('link').select();
    toast('아래 링크를 직접 복사해 주세요.');
  }
});
window.addEventListener('hashchange', () => { const next = fromLink(); if (next) update(next); });
// Until now a saved draft's images may still have been loading, and a choice would have been lost.
$('controls').inert = false;
})();
})();
