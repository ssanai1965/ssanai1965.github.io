---
layout: null
---
import {
  element, episodeDestinations, externalLink, helpApps, isRecommended, loadHomepageData,
  matchesEpisode, searchTerms, splitEpisodeTitle
} from "./episode-data.js?v={{ site.time | date: '%s' }}";

(() => {
  const site = document.querySelector('.mobile-site');
  const mobile = window.matchMedia('(max-width: 640px)');
  const panels = [...site.querySelectorAll('[data-mobile-panel]')];
  const tabs = [...site.querySelectorAll('.mobile-tabbar a')];
  const latest = site.querySelector('#mobile-latest');
  const search = site.querySelector('#mobile-search');
  const query = site.querySelector('#mobile-query');
  const topics = site.querySelector('#mobile-topics');
  const status = site.querySelector('#mobile-status');
  const results = site.querySelector('#mobile-results');

  let episodes = [];
  let requested = false;
  let activePanel;
  let selectedTopic;
  let terms = [];

  function card(item, isLatest = false) {
    const row = element(isLatest ? 'article' : 'li', '', 'mobile-card');
    if (item.thumbnail) {
      const thumbnail = element('img');
      thumbnail.src = item.thumbnail;
      thumbnail.alt = '';
      thumbnail.width = 82;
      thumbnail.height = 66;
      thumbnail.loading = isLatest ? 'eager' : 'lazy';
      row.append(thumbnail);
    }

    const details = element('div', '', 'mobile-card-text');
    if (item.date) {
      const date = element('time', item.date);
      date.dateTime = item.date;
      details.append(date);
    }
    if (isRecommended(item) || item.app) {
      details.append(element('span', item.app ? '직접 만든 앱' : '처음이라면 추천', 'mobile-card-tag'));
    }
    const { title, tag } = splitEpisodeTitle(item.title);
    if (tag) details.append(element('span', tag, 'mobile-card-tag'));
    details.append(element('h3', title));

    const links = element('div', '', 'mobile-card-links');
    for (const [url, label] of episodeDestinations(item)) {
      const link = externalLink(url, label);
      link.setAttribute('aria-label', label + ' · ' + item.title);
      links.append(link);
    }
    row.append(details);
    if (links.childElementCount) row.append(links);
    return row;
  }

  function renderResults() {
    for (const button of topics.children) {
      button.setAttribute('aria-pressed', String(button.dataset.group === (selectedTopic?.name || '')));
    }
    const matches = [...episodes, ...helpApps].filter(item => matchesEpisode(item, selectedTopic, terms));
    const appCount = matches.filter(item => item.app).length;
    const episodeCount = matches.length - appCount;
    const labels = [];
    if (episodeCount) labels.push('글과 영상 ' + episodeCount + '편');
    if (appCount) labels.push('도움 앱 ' + appCount + '개');
    status.textContent = labels.join(' · ') || '조건에 맞는 콘텐츠가 없습니다.';
    results.replaceChildren(...matches.map(item => card(item)));
  }

  function addTopic(topic) {
    const count = episodes.filter(item => matchesEpisode(item, topic)).length;
    const button = element('button', topic?.name || '전체');
    button.type = 'button';
    button.dataset.group = topic?.name || '';
    button.append(element('span', count + '편'));
    button.addEventListener('click', () => {
      selectedTopic = topic;
      renderResults();
    });
    topics.append(button);
  }

  async function loadEpisodes() {
    requested = true;
    let groups;
    try {
      const data = await loadHomepageData();
      episodes = data.episodes;
      groups = data.topics;
    } catch {
      const message = '글과 영상을 불러오지 못했습니다.';
      latest.textContent = message;
      status.textContent = message;
      return;
    }

    latest.replaceChildren(episodes.length ? card(episodes[0], true) : element('p', '아직 등록된 콘텐츠가 없습니다.'));
    addTopic();
    groups.forEach(addTopic);
    query.addEventListener('input', () => {
      terms = searchTerms(query.value);
      renderResults();
    });
    renderResults();
  }

  function showPanel() {
    if (!mobile.matches) return;
    const hash = window.location.hash.slice(1);
    const next = panels.find(panel => panel.dataset.mobilePanel === hash) || panels[0];
    if (next !== activePanel) {
      for (const panel of panels) panel.hidden = panel !== next;
      for (const tab of tabs) {
        if (tab.hash === '#' + next.dataset.mobilePanel) tab.setAttribute('aria-current', 'page');
        else tab.removeAttribute('aria-current');
      }
      if (activePanel) {
        next.querySelector('h1').focus({ preventScroll: true });
        window.scrollTo(0, 0);
      }
      activePanel = next;
    }
    if (!requested) loadEpisodes();
  }

  search.addEventListener('submit', event => {
    event.preventDefault();
    query.blur();
  });
  window.addEventListener('hashchange', showPanel);
  mobile.addEventListener('change', showPanel);
  showPanel();
})();
