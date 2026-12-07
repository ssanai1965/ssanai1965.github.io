export const starterCategories = new Set([
  'AI 처음 시작하기',
  'AI 유료구독 한다면?'
]);

export const starterGuideMeta = [
  {
    matchTitle: '싸나이투, AI 유람을 떠나다',
    badge: 'AI 처음 시작하기',
    fallbackSummary: '새로운 세상을 맞이하는 최소한의 자세에 대하여.'
  },
  {
    matchTitle: '제 마음대로 매긴 AI 성적표',
    badge: 'AI 유료구독 한다면?',
    fallbackSummary: '같은 숙제를 냈더니, 답안지에 성격이 다 묻어나더군요.'
  }
];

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
    category: 'AI랑 놀기',
    app: 'https://coruscating-sundae-4376eb.netlify.app'
  }
];

export const topicVisualTones = {
  'AI랑 놀기': { bg: '#EEF4F0', accent: '#23533A', badgeBg: '#DCECE2' },
  'AI랑 공부하기': { bg: '#FDF3EC', accent: '#9A3D0C', badgeBg: '#F9E1D0' },
  'AI랑 일하기': { bg: '#EEF2F8', accent: '#1E3A5F', badgeBg: '#DCE5F2' },
  'AI랑 세상읽기': { bg: '#F2EFF8', accent: '#3E2F6B', badgeBg: '#E4DDF4' },
  '싸나이투의 일상 얘기': { bg: '#F6F2EA', accent: '#6B4E2E', badgeBg: '#EAE0CE' },
  '처음 오셨다면': { bg: '#FFF4EC', accent: '#9C3907', badgeBg: '#FBE0CC' }
};

let homepageData;

async function loadJson(path) {
  const url = new URL(path, import.meta.url);
  url.search = new URL(import.meta.url).search;
  const response = await fetch(url);
  if (!response.ok) throw new Error(response.status);
  return response.json();
}

function readDailyPostsFromDom() {
  const el = document.getElementById('daily-posts-data');
  if (!el) return [];
  const raw = el.textContent?.trim();
  if (!raw || raw.includes('{%') || raw.includes('{{')) return [];
  try {
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed
      .filter(post => post && post.title && post.url)
      .map(post => ({
        title: post.title,
        category: 'daily',
        summary: post.summary || 'AI 말고, 그냥 사는 이야기.',
        date: post.date || '',
        newsletter: '',
        blog: '',
        youtube: '',
        homepage: post.url,
        thumbnail: post.image || '',
        isDaily: true
      }));
  } catch {
    return [];
  }
}

export function loadHomepageData() {
  homepageData ??= Promise.all([
    loadJson('../../data/episodes.json'),
    loadJson('../../data/topics.json')
  ]).then(([episodes, topics]) => {
    const dailyPosts = readDailyPostsFromDom();
    const sortedEpisodes = [...episodes].sort((a, b) => (b.date || '').localeCompare(a.date || ''));
    const allItems = [...sortedEpisodes, ...dailyPosts].sort((a, b) => (b.date || '').localeCompare(a.date || ''));
    return {
      episodes: sortedEpisodes,
      dailyPosts,
      allItems,
      topics
    };
  }).catch(error => {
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

export function isStarterEpisode(item) {
  if (!item) return false;
  if (starterCategories.has(item.category)) return true;
  return starterGuideMeta.some(g => item.title.includes(g.matchTitle));
}

export function getTopicForEpisode(item, topics) {
  if (!item) return '';
  if (isStarterEpisode(item)) return '처음 오셨다면';
  const match = topics.find(t => t.categories.includes(item.category));
  return match ? match.name : item.category;
}

export function extractYoutubeId(link) {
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
  return id && /^[A-Za-z0-9_-]{11}$/.test(id) ? id : '';
}

export function isDedicatedLocalThumb(src) {
  if (!src || typeof src !== 'string') return false;
  const lower = src.toLowerCase();
  if (lower.includes('cdn.maily.so')) return false;
  return (
    src.startsWith('/assets/img/thumbs/') ||
    src.startsWith('assets/img/thumbs/') ||
    src.startsWith('/assets/images/uploads/') ||
    src.startsWith('assets/images/uploads/')
  );
}

/**
 * Resolve thumbnail strictly following priority:
 * 1) YouTube thumbnail (maxresdefault if available, fallback hqdefault)
 * 2) Dedicated local image in assets/img/thumbs/ (or daily post upload image)
 * 3) None (ignore cdn.maily.so) -> category color card + character illustration
 */
export function resolveCardVisual(item, topicName) {
  const ytId = extractYoutubeId(item.youtube);
  const localThumb = isDedicatedLocalThumb(item.thumbnail) ? item.thumbnail : '';
  const tone = topicVisualTones[topicName] || topicVisualTones['AI랑 일하기'];

  if (ytId) {
    return {
      type: 'youtube',
      maxres: `https://i.ytimg.com/vi/${ytId}/maxresdefault.jpg`,
      hq: `https://i.ytimg.com/vi/${ytId}/hqdefault.jpg`,
      localFallback: localThumb,
      tone
    };
  }
  if (localThumb) {
    return {
      type: 'local',
      src: localThumb,
      tone
    };
  }
  return {
    type: 'character',
    tone
  };
}

export function searchTerms(query) {
  return query.toLowerCase().split(/[\s,·]+/).filter(Boolean);
}

export function matchesEpisode(item, topic, terms = [], topics = []) {
  if (topic) {
    if (!topic.categories.includes(item.category)) return false;
  }
  if (!terms.length) return true;
  const resolvedTopic = getTopicForEpisode(item, topics);
  const text = [item.title, item.summary, item.category, resolvedTopic].join(' ').toLowerCase();
  return terms.every(term => text.includes(term));
}

export function episodeLinksList(item) {
  return [
    [item.homepage, item.isDaily ? '글 읽기' : '홈페이지 글', false],
    [item.newsletter, '뉴스레터', true],
    [item.blog, '블로그', true],
    [item.youtube, '영상', true]
  ].filter(([url]) => Boolean(url));
}

export function primaryEpisodeUrl(item) {
  const links = episodeLinksList(item);
  return links.length ? { url: links[0][0], external: links[0][2] } : null;
}

export function element(tag, text, className) {
  const node = document.createElement(tag);
  if (text) node.textContent = text;
  if (className) node.className = className;
  return node;
}

export function createLink(url, label, className, isExternal = true) {
  const link = element('a', label, className);
  link.href = url;
  if (isExternal) {
    link.target = '_blank';
    link.rel = 'noopener';
  }
  return link;
}
