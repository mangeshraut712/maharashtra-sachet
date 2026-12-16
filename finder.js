'use strict';

// Districts, divisions and place spellings come from server/districts.mjs.
// The SVG plots web/region.json districtCentroids, without boundary data.
const byId = id => document.getElementById(id);
const place = byId('place');
const division = byId('division');
const language = byId('locale');
const directory = byId('directory');
const reset = byId('reset');
const caption = document.querySelector('.legend');
const strings = Array.from(document.querySelectorAll('[data-mr]'), node => ({
  node, en: node.textContent, mr: node.dataset.mr,
}));

const districts = Array.from(directory.querySelectorAll('details'), card => {
  const terms = [...card.querySelectorAll('.terms')].flatMap(node => node.textContent.split(' · '));
  const en = card.querySelector('.names [lang=en]').textContent;
  const mr = card.querySelector('.names [lang=mr]').textContent;
  return {
    card, en, mr, point: document.querySelector('[data-point="' + card.id + '"]'),
    terms: [en, mr, ...terms].map(normalize),
  };
});

function normalize(value) {
  return value.normalize('NFKC').toLowerCase()
    .replace(/[०-९]/g, digit => String(digit.charCodeAt(0) - 0x966))
    .replace(/[-_\s]+/g, ' ').trim();
}

// Marathi spellings of selected names that the source lists only in English.
const spellings = new Map([
  ['सावंतवाडी', 'sawantwadi'], ['दोडामार्ग', 'dodamarg'], ['तिलारी', 'tillari'],
  ['तिल्लारी', 'tillari'], ['वेंगुर्ला', 'vengurla'], ['चंदगड', 'chandgad'],
  ['नवी मुंबई', 'navi mumbai'], ['मुंबई', 'mumbai'], ['गोरेगाव', 'goregaon'],
  ['औरंगाबाद', 'aurangabad'], ['अहमदनगर', 'ahmednagar'], ['उस्मानाबाद', 'osmanabad'],
  ['शिर्डी', 'shirdi'], ['लोणावळा', 'lonavala'], ['बारामती', 'baramati'],
  ['पनवेल', 'panvel'], ['कल्याण', 'kalyan'], ['पंढरपूर', 'pandharpur'],
]);

let marathi = false;
const tx = (en, mr) => marathi ? mr : en;
const number = n => n.toLocaleString(tx('en-IN', 'mr-IN'));

function findMatches() {
  const input = normalize(place.value);
  const query = spellings.get(input) || input;
  const exact = districts.filter(d => d.terms.includes(query) || d.card.dataset.code === query);
  // An exact alias can span multiple districts. Keep all such matches, and
  // never substitute a partial match from a different division.
  const matches = exact.length ? exact : districts.filter(d => d.terms.some(t => t.includes(query)));
  return matches.filter(d => !division.value || division.value === d.card.dataset.division);
}

function update() {
  const matches = findMatches();
  const n = matches.length;
  for (const {card, point} of districts) {
    const visible = matches.some(match => match.card === card);
    card.hidden = !visible;
    if (!visible) card.open = false;
    point.classList.toggle('dim', !visible);
    point.classList.toggle('picked', visible && n === 1);
  }
  byId('count').textContent = n === 0
    ? tx('No matches', 'जुळणारे जिल्हे नाहीत')
    : number(n) + tx(n === 1 ? ' district' : ' districts', n === 1 ? ' जिल्हा' : ' जिल्हे');
  byId('empty').hidden = n !== 0;
  caption.textContent = n === 1
    ? tx(matches[0].en, matches[0].mr)
    : tx('Approximate district centres', 'अंदाजे जिल्हा केंद्रे');
  byId('map-count').textContent = number(n) + ' / ' + number(districts.length);
  reset.hidden = !place.value && !division.value;
}

function show(node) {
  node.focus({preventScroll:true});
  node.scrollIntoView({block:'start'});
}

function goToResults() {
  const matches = findMatches();
  if (matches.length === 1) matches[0].card.open = true;
  show(directory);
}

function searchFor(text) {
  place.value = text;
  division.value = '';
  update();
}

place.addEventListener('input', update);
division.addEventListener('change', update);
byId('filters').addEventListener('submit', event => {
  event.preventDefault();
  goToResults();
});
for (const example of document.querySelectorAll('.examples button')) {
  example.addEventListener('click', () => {
    searchFor(example.textContent);
    goToResults();
  });
}
reset.addEventListener('click', () => {
  searchFor('');
  for (const {card} of districts) card.open = false;
  place.focus();
});
for (const {card, en, mr} of districts) {
  const locate = card.querySelector('button');
  locate.hidden = false;
  locate.addEventListener('click', () => {
    searchFor(tx(en, mr));
    show(byId('atlas'));
  });
}

language.addEventListener('click', () => {
  marathi = !marathi;
  document.documentElement.lang = tx('en', 'mr');
  document.title = tx('Maharashtra district finder · Maharashtra Sachet', 'जिल्हा शोधा · महाराष्ट्र सचेत');
  language.lang = tx('mr', 'en');
  language.querySelector('span').textContent = tx('मराठी', 'English');
  place.placeholder = tx('District, town or LGD code', 'जिल्हा, ठिकाण किंवा LGD क्रमांक');
  for (const {node, en, mr} of strings) node.textContent = tx(en, mr);
  update();
});

language.hidden = false;
byId('filters').hidden = false;
update();
