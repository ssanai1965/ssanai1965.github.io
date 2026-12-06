const recommendations = new Set([
  'https://maily.so/senior.ai.tour/posts/l1zqyl3lr5x',
  'https://maily.so/senior.ai.tour/posts/w6ovx8wpzk5',
  'https://maily.so/senior.ai.tour/posts/10z37346olw'
]);

export const helpApps = [
  {
    title: '일본어 기본단어 학습앱',
    summary: '기본 단어 200개 · 예문과 발음 듣기',
    category: 'AI랑 공부하기',
    app: new URL('../../word.html', import.meta.url).pathname
  },
  {
    title: '퍼팅 메트로놈',
    summary: '퍼팅 리듬을 잡아 주는 박자 앱',
    category: 'AI랑 여행·골프 예약하기',
    app: 'https://coruscating-sundae-4376eb.netlify.app'
  }
];

let homepageData;

async function loadJson(path) {
  const url = new URL(path, import.meta.url);
  url.search = new URL(import.meta.url).search;
  const response = await fetch(url);
  if (!response.ok) throw new Error(response.status);
  return response.json();
}

export function loadHomepageData() {
  homepageData ??= Promise.all([
    loadJson('../../data/episodes.json'),
    loadJson('../../data/topics.json')
  ]).then(([episodes, topics]) => ({
    episodes: episodes.sort((a, b) => (b.date || '').localeCompare(a.date || '')),
    topics
  })).catch(error => {
    homepageData = undefined;
    throw error;
  });
  return homepageData;
}

export function splitEpisodeTitle(title) {
  const separator = title.indexOf(' : ');
  if (separator < 0) return { title, tag: '' };
  const tag = title.slice(0, separator).trim();
  const heading = title.slice(separator + 3).trim();
  return tag && heading ? { title: heading, tag } : { title, tag: '' };
}

function youtubeThumbnail(link) {
  if (!link) return '';

  let url;
  try {
    url = new URL(link);
  } catch {
    return '';
  }

  if (url.protocol !== 'https:' && url.protocol !== 'http:') return '';

  const [, path, segment] = url.pathname.split('/');
  let id;
  if (url.hostname === 'youtu.be') {
    id = path;
  } else if (url.hostname === 'youtube.com' || url.hostname.endsWith('.youtube.com')) {
    if (path === 'watch') id = url.searchParams.get('v');
    if (path === 'shorts') id = segment;
  }

  return id && /^[A-Za-z0-9_-]{11}$/.test(id)
    ? 'https://i.ytimg.com/vi/' + id + '/mqdefault.jpg'
    : '';
}

export function setEpisodeThumbnail(image, item) {
  const preferred = youtubeThumbnail(item.youtube);
  const source = preferred || item.thumbnail;
  if (!source) return false;

  let fallback = preferred && preferred !== item.thumbnail ? item.thumbnail : '';
  image.addEventListener('error', () => {
    if (fallback) {
      const original = fallback;
      fallback = '';
      image.src = original;
    } else {
      image.remove();
    }
  });
  image.hidden = false;
  image.src = source;
  return true;
}

export function isRecommended(item) {
  return recommendations.has(item.newsletter);
}

export function searchTerms(query) {
  return query.toLowerCase().split(/[\s,·]+/).filter(Boolean);
}

export function matchesEpisode(item, topic, terms = []) {
  if (topic && !topic.categories.includes(item.category)) return false;
  if (!terms.length) return true;
  const text = [item.title, item.summary, item.category].join(' ').toLowerCase();
  return terms.every(term => text.includes(term));
}

export function episodeDestinations(item) {
  const readingLinks = [
    [item.newsletter, '뉴스레터'],
    [item.blog, '블로그'],
    [item.homepage, '홈페이지 글']
  ].filter(([url]) => url);
  const destinations = readingLinks.map(([url, label], index) => [url, index === 0 ? '글 읽기' : label]);
  if (item.youtube) destinations.splice(1, 0, [item.youtube, '영상 보기']);
  if (item.app) destinations.push([item.app, '앱 열기']);
  return destinations;
}

export function element(tag, text, className) {
  const node = document.createElement(tag);
  if (text) node.textContent = text;
  if (className) node.className = className;
  return node;
}

export function externalLink(url, label, className) {
  const link = element('a', label, className);
  link.href = url;
  link.target = '_blank';
  link.rel = 'noopener';
  return link;
}
