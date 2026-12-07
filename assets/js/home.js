import {
  createLink,
  element,
  episodeLinksList,
  getTopicForEpisode,
  helpApps,
  isStarterEpisode,
  loadHomepageData,
  matchesEpisode,
  primaryEpisodeUrl,
  resolveCardVisual,
  searchTerms,
  splitEpisodeTitle,
  starterGuideMeta
} from './episode-data.js';

const starterContainer = document.getElementById('starter-guides');
const featuredContainer = document.getElementById('featured-stories');
const shortcutsContainer = document.getElementById('mobile-shortcuts');
const topicPillsContainer = document.getElementById('topic-pills');
const episodeListEl = document.getElementById('episode-list');
const resultStatusEl = document.getElementById('result-status');
const clearFilterBtn = document.getElementById('clear-filter');
const emptyStateEl = document.getElementById('empty-state');
const emptyResetBtn = document.getElementById('empty-reset');
const searchForm = document.getElementById('site-search');
const searchInput = document.getElementById('site-query');
const appsListEl = document.getElementById('apps-list');

const tabButtons = [...document.querySelectorAll('.mobile-tabbar .tab-btn')];
const subModal = document.getElementById('sub-modal');
const mobileQuery = window.matchMedia('(max-width: 640px)');

let allItems = [];
let episodesOnly = [];
let topics = [];
let selectedTopic = null;
let terms = [];
let lastFocusedBeforeModal = null;

function createCharacterFallbackNode(topicName, tone, useLookback = false) {
  const wrap = element('div', '', 'card-media card-media-character');
  wrap.style.backgroundColor = tone.bg;

  const badge = element('span', topicName || '시니어 AI 유람기', 'card-media-character-label');
  badge.style.backgroundColor = tone.badgeBg;
  badge.style.color = tone.accent;

  const img = element('img');
  img.src = useLookback ? '/assets/img/character-lookback.webp' : '/assets/img/character-front.webp';
  img.alt = '';
  img.loading = 'lazy';

  wrap.append(badge, img);
  return wrap;
}

function buildCardMedia(item, topicName, isHighPriority = false, index = 0) {
  const visual = resolveCardVisual(item, topicName);

  if (visual.type === 'character') {
    return createCharacterFallbackNode(topicName, visual.tone, index % 2 === 1);
  }

  const wrap = element('div', '', 'card-media');
  wrap.style.backgroundColor = visual.tone.bg;
  const img = element('img');
  img.alt = '';
  img.loading = isHighPriority ? 'eager' : 'lazy';
  if (isHighPriority) img.fetchPriority = 'high';

  const replaceWithCharacter = () => {
    const fallbackNode = createCharacterFallbackNode(topicName, visual.tone, index % 2 === 1);
    wrap.replaceWith(fallbackNode);
  };

  if (visual.type === 'youtube') {
    let stage = 'maxres';
    img.addEventListener('load', () => {
      // YouTube returns a 120x90 gray placeholder when maxresdefault does not exist
      if (stage === 'maxres' && img.naturalWidth <= 120) {
        stage = 'hq';
        img.src = visual.hq;
      }
    });
    img.addEventListener('error', () => {
      if (stage === 'maxres') {
        stage = 'hq';
        img.src = visual.hq;
      } else if (stage === 'hq' && visual.localFallback) {
        stage = 'local';
        img.src = visual.localFallback;
      } else {
        replaceWithCharacter();
      }
    });
    img.src = visual.maxres;
  } else {
    img.addEventListener('error', replaceWithCharacter);
    img.src = visual.src;
  }

  wrap.append(img);
  return wrap;
}

function renderStarterGuides() {
  if (!starterContainer) return;
  starterContainer.replaceChildren();

  for (const guide of starterGuideMeta) {
    const episode = episodesOnly.find(ep => ep.title.includes(guide.matchTitle));
    const dest = episode ? primaryEpisodeUrl(episode) : null;
    const href = dest ? dest.url : 'https://maily.so/senior.ai.tour';
    const isExt = dest ? dest.external : true;
    const { title } = episode ? splitEpisodeTitle(episode.title) : { title: guide.matchTitle };

    const card = createLink(href, '', 'starter-card', isExt);
    const copy = element('div');
    copy.append(
      element('span', guide.badge, 'starter-card-label'),
      element('span', title, 'starter-card-title'),
      element('span', episode?.summary || guide.fallbackSummary, 'starter-card-summary')
    );
    const arrow = element('span', '→', 'starter-card-arrow');
    arrow.setAttribute('aria-hidden', 'true');
    card.append(copy, arrow);
    starterContainer.append(card);
  }
}

function renderFeatured() {
  if (!featuredContainer) return;
  if (!episodesOnly.length) {
    featuredContainer.replaceChildren(element('p', '아직 등록된 콘텐츠가 없습니다.', 'loading-msg'));
    return;
  }

  // Pick latest 3 episodes (excluding starter guides if enough regular episodes exist)
  const regular = episodesOnly.filter(ep => !isStarterEpisode(ep));
  const picks = (regular.length >= 3 ? regular : episodesOnly).slice(0, 3);
  const [lead, ...rest] = picks;

  const fragment = document.createDocumentFragment();

  // Lead card
  const leadTopic = getTopicForEpisode(lead, topics);
  const leadTitle = splitEpisodeTitle(lead.title).title;
  const leadPrimary = primaryEpisodeUrl(lead);
  const leadCard = element('article', '', 'feature-lead');

  const leadMedia = buildCardMedia(lead, leadTopic, true, 0);
  const leadBody = element('div', '', 'feature-lead-body');
  const leadTop = element('div');
  const leadMeta = element('div', '', 'card-meta');
  leadMeta.append(element('span', leadTopic, 'card-tag'));
  if (lead.date) {
    const t = element('time', lead.date);
    t.dateTime = lead.date;
    leadMeta.append(element('span', '·'), t);
  }
  const leadHeading = element('h3');
  if (leadPrimary) {
    leadHeading.append(createLink(leadPrimary.url, leadTitle, '', leadPrimary.external));
  } else {
    leadHeading.textContent = leadTitle;
  }
  leadTop.append(leadMeta, leadHeading);
  if (lead.summary) {
    const sum = element('p', lead.summary, 'card-summary');
    sum.style.marginTop = '8px';
    leadTop.append(sum);
  }

  const leadLinks = element('div', '', 'card-footer');
  leadLinks.style.padding = '12px 0 0';
  for (const [url, label, isExt] of episodeLinksList(lead)) {
    const link = createLink(url, label + (isExt ? ' ↗' : ' →'), 'card-channel-link', isExt);
    link.setAttribute('aria-label', `${label} · ${leadTitle}`);
    leadLinks.append(link);
  }

  leadBody.append(leadTop, leadLinks);
  leadCard.append(leadMedia, leadBody);
  fragment.append(leadCard);

  // Side 2 recent cards
  if (rest.length) {
    const sideList = element('div', '', 'feature-side-list');
    rest.forEach((item, idx) => {
      const topicName = getTopicForEpisode(item, topics);
      const { title } = splitEpisodeTitle(item.title);
      const primary = primaryEpisodeUrl(item);

      const brief = element('article', '', 'feature-brief');
      const media = buildCardMedia(item, topicName, false, idx + 1);
      const body = element('div', '', 'feature-brief-body');
      const meta = element('div', '', 'card-meta');
      meta.append(element('span', topicName, 'card-tag'));
      if (item.date) {
        const t = element('time', item.date);
        t.dateTime = item.date;
        meta.append(element('span', '·'), t);
      }
      const heading = element('h3');
      if (primary) {
        heading.append(createLink(primary.url, title, '', primary.external));
      } else {
        heading.textContent = title;
      }
      body.append(meta, heading);
      brief.append(media, body);
      sideList.append(brief);
    });
    fragment.append(sideList);
  }

  featuredContainer.replaceChildren(fragment);
}

function renderMobileShortcuts() {
  if (!shortcutsContainer) return;
  shortcutsContainer.replaceChildren();

  topics.forEach((topic, idx) => {
    const count = allItems.filter(item => matchesEpisode(item, topic, [], topics)).length;
    const btn = element('button', '', 'shortcut-chip' + (idx === topics.length - 1 ? ' shortcut-wide' : ''));
    btn.type = 'button';

    const copy = element('div');
    copy.append(
      element('strong', topic.name),
      element('span', `${count}편`)
    );
    btn.append(copy);

    if (idx === topics.length - 1) {
      const arrow = element('span', '→');
      arrow.setAttribute('aria-hidden', 'true');
      btn.append(arrow);
    }

    btn.addEventListener('click', () => {
      selectedTopic = topic;
      terms = [];
      if (searchInput) searchInput.value = '';
      renderTopicPills();
      renderEpisodeList();
      setActiveTab('contents');
    });
    shortcutsContainer.append(btn);
  });
}

function renderTopicPills() {
  if (!topicPillsContainer) return;
  topicPillsContainer.replaceChildren();

  const allBtn = element('button', '', 'topic-pill');
  allBtn.type = 'button';
  allBtn.setAttribute('role', 'tab');
  allBtn.setAttribute('aria-selected', String(!selectedTopic));
  allBtn.append(
    document.createTextNode('전체'),
    element('span', `${allItems.length}`, 'topic-pill-count')
  );
  allBtn.addEventListener('click', () => {
    selectedTopic = null;
    renderTopicPills();
    renderEpisodeList();
  });
  topicPillsContainer.append(allBtn);

  for (const topic of topics) {
    const count = allItems.filter(item => matchesEpisode(item, topic, [], topics)).length;
    const btn = element('button', '', 'topic-pill');
    btn.type = 'button';
    btn.setAttribute('role', 'tab');
    btn.setAttribute('aria-selected', String(selectedTopic?.name === topic.name));
    btn.append(
      document.createTextNode(topic.name),
      element('span', `${count}`, 'topic-pill-count')
    );
    btn.addEventListener('click', () => {
      selectedTopic = topic;
      renderTopicPills();
      renderEpisodeList();
    });
    topicPillsContainer.append(btn);
  }
}

function buildEpisodeCard(item, index) {
  const li = element('li', '', 'episode-card');
  const topicName = getTopicForEpisode(item, topics);
  const { title } = splitEpisodeTitle(item.title);
  const primary = primaryEpisodeUrl(item);

  const mainLink = primary
    ? createLink(primary.url, '', 'card-main-link', primary.external)
    : element('div', '', 'card-main-link');

  const media = buildCardMedia(item, topicName, false, index);
  const body = element('div', '', 'card-body');

  const meta = element('div', '', 'card-meta');
  meta.append(element('span', topicName, 'card-tag'));
  if (item.date) {
    const t = element('time', item.date);
    t.dateTime = item.date;
    meta.append(element('span', '·'), t);
  }

  const h3 = element('h3', title, 'card-title');
  body.append(meta, h3);

  if (item.summary) {
    body.append(element('p', item.summary, 'card-summary'));
  }

  mainLink.append(media, body);
  li.append(mainLink);

  const links = episodeLinksList(item);
  if (links.length) {
    const footer = element('div', '', 'card-footer');
    for (const [url, label, isExt] of links) {
      const a = createLink(url, label + (isExt ? ' ↗' : ' →'), 'card-channel-link', isExt);
      a.setAttribute('aria-label', `${label} · ${title}`);
      footer.append(a);
    }
    li.append(footer);
  }

  return li;
}

function renderEpisodeList() {
  if (!episodeListEl) return;

  const filtered = allItems.filter(item => matchesEpisode(item, selectedTopic, terms, topics));
  const hasFilter = Boolean(selectedTopic || terms.length);

  if (clearFilterBtn) clearFilterBtn.hidden = !hasFilter;

  if (!filtered.length) {
    episodeListEl.replaceChildren();
    if (emptyStateEl) emptyStateEl.hidden = false;
    if (resultStatusEl) resultStatusEl.textContent = '조건에 맞는 글과 영상이 없습니다.';
    return;
  }

  if (emptyStateEl) emptyStateEl.hidden = true;
  if (resultStatusEl) {
    if (selectedTopic && terms.length) {
      resultStatusEl.textContent = `${selectedTopic.name} · 글과 영상 ${filtered.length}편`;
    } else if (selectedTopic) {
      resultStatusEl.textContent = `${selectedTopic.name} ${filtered.length}편`;
    } else if (terms.length) {
      resultStatusEl.textContent = `글과 영상 ${filtered.length}편`;
    } else {
      resultStatusEl.textContent = `글과 영상 ${filtered.length}편`;
    }
  }

  const fragment = document.createDocumentFragment();
  filtered.forEach((item, index) => fragment.append(buildEpisodeCard(item, index)));
  episodeListEl.replaceChildren(fragment);
}

function renderApps() {
  if (!appsListEl) return;
  appsListEl.replaceChildren();

  for (const app of helpApps) {
    const li = element('li', '', 'app-card');
    const top = element('div');
    top.append(
      element('span', app.category, 'app-badge'),
      element('h3', app.title),
      element('p', app.summary)
    );
    const link = createLink(app.app, '앱 열기', 'btn btn-navy', true);
    link.setAttribute('aria-label', `앱 열기 · ${app.title}`);
    li.append(top, link);
    appsListEl.append(li);
  }
}

/* ==================== MOBILE 4-TAB NAVIGATION ==================== */
const validTabs = new Set(['home', 'contents', 'apps', 'channels']);

function setActiveTab(tabName, updateHash = true) {
  const next = validTabs.has(tabName) ? tabName : 'home';
  document.body.dataset.activeTab = next;

  for (const btn of tabButtons) {
    if (btn.dataset.tab === next) btn.setAttribute('aria-current', 'page');
    else btn.removeAttribute('aria-current');
  }

  if (mobileQuery.matches) {
    window.scrollTo({ top: 0, behavior: 'instant' });
    if (updateHash && window.location.hash !== '#' + next) {
      history.replaceState(null, '', '#' + next);
    }
  }
}

tabButtons.forEach(btn => {
  btn.addEventListener('click', () => setActiveTab(btn.dataset.tab));
});

document.querySelectorAll('[data-go-tab]').forEach(el => {
  el.addEventListener('click', event => {
    const targetTab = el.dataset.goTab;
    if (mobileQuery.matches && validTabs.has(targetTab)) {
      event.preventDefault();
      setActiveTab(targetTab);
    }
  });
});

function syncTabFromHash() {
  const hash = window.location.hash.replace('#', '');
  if (hash === 'about' || hash === 'request') {
    setActiveTab('channels', false);
  } else if (validTabs.has(hash)) {
    setActiveTab(hash, false);
  }
}

window.addEventListener('hashchange', syncTabFromHash);

/* ==================== SEARCH & RESET ==================== */
function resetFilters() {
  selectedTopic = null;
  terms = [];
  if (searchInput) searchInput.value = '';
  renderTopicPills();
  renderEpisodeList();
}

if (searchForm && searchInput) {
  searchForm.addEventListener('submit', event => {
    event.preventDefault();
    terms = searchTerms(searchInput.value);
    renderEpisodeList();
    if (mobileQuery.matches) searchInput.blur();
  });

  searchInput.addEventListener('input', () => {
    terms = searchTerms(searchInput.value);
    renderEpisodeList();
  });
}

clearFilterBtn?.addEventListener('click', resetFilters);
emptyResetBtn?.addEventListener('click', resetFilters);

/* ==================== SUBSCRIBE MODAL ==================== */
function openModal() {
  if (!subModal) return;
  lastFocusedBeforeModal = document.activeElement;
  subModal.hidden = false;
  document.body.style.overflow = 'hidden';
  subModal.querySelector('[data-close-modal]')?.focus();
}

function closeModal() {
  if (!subModal || subModal.hidden) return;
  subModal.hidden = true;
  document.body.style.overflow = '';
  if (lastFocusedBeforeModal instanceof HTMLElement) {
    lastFocusedBeforeModal.focus();
  }
}

document.querySelectorAll('[data-open-modal="sub-modal"]').forEach(btn => {
  btn.addEventListener('click', openModal);
});

subModal?.querySelector('[data-close-modal]')?.addEventListener('click', closeModal);
subModal?.addEventListener('click', event => {
  if (event.target === subModal) closeModal();
});
document.addEventListener('keydown', event => {
  if (event.key === 'Escape') closeModal();
});

/* ==================== INIT ==================== */
async function init() {
  renderApps();
  syncTabFromHash();

  try {
    const data = await loadHomepageData();
    episodesOnly = data.episodes;
    allItems = data.allItems;
    topics = data.topics;
  } catch {
    if (featuredContainer) featuredContainer.textContent = '글과 영상을 불러오지 못했습니다.';
    if (resultStatusEl) resultStatusEl.textContent = '글과 영상을 불러오지 못했습니다.';
    return;
  }

  renderStarterGuides();
  renderFeatured();
  renderMobileShortcuts();
  renderTopicPills();
  renderEpisodeList();
}

init();
