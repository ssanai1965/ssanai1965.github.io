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

  const groups = new Map([
    ['AI 시작하기', ['AI 처음 시작하기', 'AI 유료구독 한다면?']],
    ['AI와 즐기는 일상', ['AI랑 공부하기', 'AI랑 여행·골프 예약하기']],
    ['AI에게 일 맡기기', ['AI 부려 먹기', 'AI랑 생활도구 만들기', 'AI랑 영상 만들기', 'AI랑 컴퓨터 정리하기']],
    ['AI로 세상 읽기', ['AI랑 세상 읽기']]
  ]);
  const recommendations = new Set([
    'https://maily.so/senior.ai.tour/posts/l1zqyl3lr5x',
    'https://maily.so/senior.ai.tour/posts/w6ovx8wpzk5',
    'https://maily.so/senior.ai.tour/posts/10z37346olw'
  ]);
  const helpApps = [
    {
      title: '일본어 기본단어 학습앱',
      summary: '기본 단어 200개 · 예문과 발음 듣기',
      category: 'AI랑 공부하기',
      app: site.dataset.wordApp
    },
    {
      title: '퍼팅 메트로놈',
      summary: '퍼팅 리듬을 잡아 주는 박자 앱',
      category: 'AI랑 여행·골프 예약하기',
      app: 'https://coruscating-sundae-4376eb.netlify.app'
    }
  ];

  let episodes = [];
  let requested = false;
  let activePanel;
  let selectedGroup = '';
  let terms = [];

  function element(tag, text, className) {
    const item = document.createElement(tag);
    if (text) item.textContent = text;
    if (className) item.className = className;
    return item;
  }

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
    if (recommendations.has(item.newsletter) || item.app) {
      details.append(element('span', item.app ? '직접 만든 앱' : '처음이라면 추천', 'mobile-card-tag'));
    }
    details.append(element('h3', item.title));

    const links = element('div', '', 'mobile-card-links');
    const readingLinks = [
      [item.newsletter, '뉴스레터'],
      [item.blog, '블로그'],
      [item.homepage, '홈페이지 글']
    ].filter(([url]) => url);
    const destinations = readingLinks.map(([url, label], index) => [url, index === 0 ? '글 읽기' : label]);
    if (item.youtube) destinations.splice(1, 0, [item.youtube, '영상 보기']);
    if (item.app) destinations.push([item.app, '앱 열기']);

    for (const [url, label] of destinations) {
      const link = element('a', label);
      link.href = url;
      link.target = '_blank';
      link.rel = 'noopener';
      link.setAttribute('aria-label', label + ' · ' + item.title);
      links.append(link);
    }
    row.append(details);
    if (links.childElementCount) row.append(links);
    return row;
  }

  function matchesGroup(item, group) {
    return !group || groups.get(group).includes(item.category);
  }

  function renderResults() {
    for (const button of topics.children) {
      button.setAttribute('aria-pressed', String(button.dataset.group === selectedGroup));
    }
    const matches = [...episodes, ...helpApps].filter(item => {
      const text = [item.title, item.summary, item.category].join(' ').toLowerCase();
      return matchesGroup(item, selectedGroup) && terms.every(term => text.includes(term));
    });
    const appCount = matches.filter(item => item.app).length;
    const episodeCount = matches.length - appCount;
    const labels = [];
    if (episodeCount) labels.push('글과 영상 ' + episodeCount + '편');
    if (appCount) labels.push('도움 앱 ' + appCount + '개');
    status.textContent = labels.join(' · ') || '조건에 맞는 콘텐츠가 없습니다.';
    results.replaceChildren(...matches.map(item => card(item)));
  }

  function addTopic(group) {
    const count = episodes.filter(item => matchesGroup(item, group)).length;
    const button = element('button', group || '전체');
    button.type = 'button';
    button.dataset.group = group;
    button.append(element('span', count + '편'));
    button.addEventListener('click', () => {
      selectedGroup = group;
      renderResults();
    });
    topics.append(button);
  }

  async function loadEpisodes() {
    requested = true;
    try {
      const response = await fetch(site.dataset.episodes);
      if (!response.ok) throw new Error(response.status);
      episodes = (await response.json()).sort((a, b) => (b.date || '').localeCompare(a.date || ''));
    } catch {
      const message = '글과 영상을 불러오지 못했습니다.';
      latest.textContent = message;
      status.textContent = message;
      return;
    }

    latest.replaceChildren(episodes.length ? card(episodes[0], true) : element('p', '아직 등록된 콘텐츠가 없습니다.'));
    addTopic('');
    for (const group of groups.keys()) addTopic(group);
    query.addEventListener('input', () => {
      terms = query.value.toLowerCase().split(/[\s,·]+/).filter(Boolean);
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
