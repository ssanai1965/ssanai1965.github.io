import {
  element, episodeDestinations, externalLink, helpApps, isRecommended, loadHomepageData,
  matchesEpisode, searchTerms, splitEpisodeTitle
} from './episode-data.js';

const wideScreen = window.matchMedia('(width > 640px)');
const feature = document.querySelector('#pc-feature');
const search = document.querySelector('#pc-search');
const query = document.querySelector('#pc-query');
const topics = document.querySelector('#pc-topics');
const status = document.querySelector('#pc-status');
const results = document.querySelector('#pc-results');
const more = document.querySelector('#pc-more');
const apps = document.querySelector('#pc-apps');

const pageSize = 6;
let initialized = false;
let episodes = [];
let groups = [];
let selectedTopic;
let terms = [];
let matches = [];
let rendered = 0;

function thumbnail(item, isLead) {
  const image = element('img', '', 'pc-thumbnail');
  image.src = item.thumbnail;
  image.alt = '';
  if (isLead) image.fetchPriority = 'high';
  return image;
}

function articleLink(item, url, label) {
  const link = externalLink(url, label, 'pc-card-link');
  link.setAttribute('aria-label', label + ' · ' + item.title);
  if (label === '글 읽기' || label === '영상 보기') link.classList.add('pc-primary');
  return link;
}

function episodeCard(item, variant) {
  const card = element('article', '', 'pc-' + variant);
  const copy = element('div', '', 'pc-card-copy');
  const { title, tag } = splitEpisodeTitle(item.title);
  const topic = groups.find(group => matchesEpisode(item, group));
  const label = tag || topic?.name;
  const destinations = episodeDestinations(item);
  const heading = element('h3');
  const meta = element('div', '', 'pc-card-meta');
  if (label) meta.append(element('span', label, 'pc-card-tag'));
  if (item.date) {
    const date = element('time', item.date);
    date.dateTime = item.date;
    meta.append(date);
  }
  if (meta.childElementCount) copy.append(meta);

  if (variant === 'brief' && destinations.length) heading.append(externalLink(destinations[0][0], title));
  else heading.textContent = title;
  copy.append(heading);

  if (variant !== 'brief' && isRecommended(item)) {
    copy.append(element('span', '처음이라면 추천', 'pc-card-recommended'));
  }
  if (variant === 'lead' && item.summary) copy.append(element('p', item.summary));

  if (item.thumbnail) card.append(thumbnail(item, variant === 'lead'));
  card.append(copy);
  if (variant !== 'brief' && destinations.length) {
    const links = element('div', '', 'pc-links');
    for (const [url, text] of destinations) links.append(articleLink(item, url, text));
    (variant === 'lead' ? copy : card).append(links);
  }
  return card;
}

function showFeature() {
  if (!episodes.length) {
    feature.replaceChildren(element('p', '아직 등록된 콘텐츠가 없습니다.'));
    return;
  }
  feature.replaceChildren(episodeCard(episodes[0], 'lead'));
  if (episodes.length === 1) return;

  const previous = element('ul', '', 'pc-list pc-previous');
  for (const episode of episodes.slice(1, 3)) {
    const row = element('li');
    row.append(episodeCard(episode, 'brief'));
    previous.append(row);
  }
  feature.append(previous);
}

function showApps() {
  for (const app of helpApps) {
    const row = element('li');
    const card = element('article', '', 'pc-app');
    const link = externalLink(app.app, '앱 열기', 'pc-button');
    link.setAttribute('aria-label', '앱 열기 · ' + app.title);
    card.append(element('h3', app.title), element('p', app.summary), link);
    row.append(card);
    apps.append(row);
  }
}

function appendPage() {
  const rows = matches.slice(rendered, rendered + pageSize).map(item => {
    const row = element('li');
    row.append(episodeCard(item, 'card'));
    return row;
  });
  results.append(...rows);
  rendered += rows.length;
  more.hidden = rendered >= matches.length;
  return rows[0];
}

function showResults() {
  for (const button of topics.children) {
    button.setAttribute('aria-pressed', String(button.dataset.topic === (selectedTopic?.name || '')));
  }
  matches = episodes.filter(item => matchesEpisode(item, selectedTopic, terms));
  status.textContent = matches.length ? '글과 영상 ' + matches.length + '편' : '조건에 맞는 글과 영상이 없습니다.';
  results.replaceChildren();
  rendered = 0;
  appendPage();
}

function addTopic(topic) {
  const button = element('button', '', 'pc-topic');
  const count = episodes.filter(item => matchesEpisode(item, topic)).length;
  button.type = 'button';
  button.dataset.topic = topic?.name || '';
  button.append(element('strong', topic?.name || '전체'), element('span', count + '편', 'pc-topic-count'));
  if (topic) button.append(element('span', topic.criterion, 'pc-topic-criterion'));
  button.addEventListener('click', () => {
    selectedTopic = topic;
    showResults();
  });
  topics.append(button);
}

async function initialize() {
  if (!wideScreen.matches || initialized) return;
  initialized = true;
  showApps();

  try {
    const data = await loadHomepageData();
    episodes = data.episodes;
    groups = data.topics;
  } catch {
    const message = '글과 영상을 불러오지 못했습니다.';
    feature.textContent = message;
    status.textContent = message;
    return;
  }

  showFeature();
  addTopic();
  groups.forEach(addTopic);
  showResults();
}

search.addEventListener('submit', event => {
  event.preventDefault();
  terms = searchTerms(query.value);
  showResults();
});
query.addEventListener('input', () => {
  if (query.value || !terms.length) return;
  terms = [];
  showResults();
});
more.addEventListener('click', () => {
  const firstNewCard = appendPage();
  if (firstNewCard) {
    firstNewCard.tabIndex = -1;
    firstNewCard.focus();
  }
});

wideScreen.addEventListener('change', initialize);
initialize();
