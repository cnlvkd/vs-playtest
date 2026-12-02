import { pathToFileURL } from 'node:url';

const repo = 'cnlvkd/vs-playtest';
const base = 'https://vs-platform-staging.onrender.com/playtest';
const race = 'https://www.formula1.com/en/racing/2026/united-arab-emirates';
const phases = [
  ['open', '2026-12-03T00:00:00+09:00', '2026-12-05T00:00:00+09:00'],
  ['weekend', '2026-12-05T00:00:00+09:00', '2026-12-06T22:00:00+09:00'],
  ['closed', '2026-12-06T22:00:00+09:00', '2026-12-08T00:00:00+09:00'],
  ['football', '2026-12-11T00:00:00+09:00', '2026-12-14T00:00:00+09:00'],
  ['reasons', '2026-12-18T00:00:00+09:00', '2026-12-21T00:00:00+09:00'],
  ['languages', '2026-12-26T00:00:00+09:00', '2027-01-01T00:00:00+09:00'],
];
const racePhases = new Set(['open', 'weekend', 'closed']);
const messages = {
  open: {
    title: 'Abu Dhabi GP · VS playtest opens',
    en: ['First corner or final lap? If you could watch just one moment live in Abu Dhabi, which would you pick?', 'Join the VS playtest'],
    ko: ['아부다비 GP에서 딱 한 장면만 생중계로 본다면, 첫 코너와 마지막 랩 중 어느 쪽인가요?', 'VS 테스트 참여하기'],
    ja: ['アブダビGPで生中継を一場面だけ見るなら、第1コーナーと最終ラップのどちらを選びますか？', 'VSのテストに参加する'],
  },
  weekend: {
    title: 'Race weekend · Which F1 moment would you share?',
    en: ['Imagine watching the Abu Dhabi GP with a friend who is new to F1. Would you show them the first corner or the final lap? Try the poll before Sunday’s race.', 'Try the race-weekend playtest'],
    ko: ['F1을 처음 보는 친구와 아부다비 GP를 본다면 첫 코너와 마지막 랩 중 어떤 장면을 보여주고 싶나요? 일요일 경기 전에 골라보세요.', '주말 테스트 참여하기'],
    ja: ['F1を初めて見る友人にアブダビGPを一場面だけ見せるなら、第1コーナーと最終ラップのどちらですか？ 日曜の決勝前に選んでみてください。', '週末のテストに参加する'],
  },
  closed: {
    title: 'After the Abu Dhabi GP invitation · December sports playtest',
    en: ['The pre-race Abu Dhabi invitation has ended. If you would like to try other sports polls this December, the VS playtest is still open.', 'Join the December sports playtest'],
    ko: ['아부다비 GP 경기 전 모집은 마쳤습니다. 12월에 다른 스포츠 투표를 체험하고 싶다면 VS 테스트에 계속 신청할 수 있습니다.', '12월 스포츠 테스트 신청하기'],
    ja: ['アブダビGP決勝前の募集は終了しました。12月のほかのスポーツ投票を試したい方は、引き続きVSのテストに参加できます。', '12月のスポーツテストに申し込む'],
  },
  football: {
    title: 'Spain or Argentina? An imaginary rematch',
    en: ['Imagine a Spain–Argentina rematch. Which team would you cheer for? This VS poll asks about your pick, not a scheduled fixture.', 'Pick your team in the playtest'],
    ko: ['스페인과 아르헨티나가 다시 만난다고 상상해 보세요. 어느 팀을 응원하시겠어요? 실제 경기 일정과는 별개인 가상 대결 투표입니다.', '테스트에서 응원할 팀 고르기'],
    ja: ['スペインとアルゼンチンが再び対戦するとしたら、どちらを応援しますか？ 実際の試合予定とは別の、架空の対決です。', 'テストで応援するチームを選ぶ'],
  },
  reasons: {
    title: 'What decides your pick: a player, a style, a memory?',
    en: ['A favorite player, a style of play, or a match you remember: what tips your vote? The private VS test lets you leave an anonymous comment after choosing between Spain and Argentina.', 'Try the poll and tell us why'],
    ko: ['좋아하는 선수, 팀의 플레이 스타일, 오래 기억에 남은 경기. 스페인과 아르헨티나 중 한 팀을 응원하게 되는 이유는 뭔가요? 비공개 테스트에서 투표하고 익명 댓글로 이유를 남겨보세요.', '내 선택과 이유 남기기'],
    ja: ['好きな選手、プレースタイル、忘れられない試合。スペインとアルゼンチンのどちらかを応援する決め手は何ですか？ 非公開テストで投票し、匿名コメントで理由を書けます。', '一票を入れて理由を伝える'],
  },
  languages: {
    title: 'One football poll in three languages',
    en: ['Would you ask the question the same way in another language? Try the Spain–Argentina poll in English, Korean or Japanese. Switch languages after voting and check whether the choices still mean the same thing to you.', 'Explore the multilingual playtest'],
    ko: ['가상 대결에서 “어느 팀을 응원하나요?”라는 질문은 다른 언어에서도 똑같이 들릴까요? 투표한 뒤 영어·한국어·일본어 화면을 바꿔 보세요. 같은 팀을 고르는 질문이 어떻게 읽히는지 비교할 수 있어요.', '다국어 테스트 체험하기'],
    ja: ['「どちらを応援しますか？」は、ほかの言語でも同じように伝わりますか？ スペイン対アルゼンチンの投票を試したら、英語・韓国語・日本語で質問と選択肢を読み比べてみてください。', '多言語テストを試す'],
  },
};
const languages = { en: 'English', ko: '한국어', ja: '日本語' };

export function phaseAt(date) {
  const time = date.getTime();
  return phases.find(([, from, to]) => time >= Date.parse(from) && time < Date.parse(to))?.[0];
}

export function releaseFor(phase) {
  const message = messages[phase];
  const campaign = racePhases.has(phase) ? 'vs_abudhabi_202612_release_' : 'vs_playtest_202612_release_';
  const tag = (racePhases.has(phase) ? 'vs-abu-dhabi-202612-' : 'vs-playtest-202612-') + phase;
  const marker = '<!-- vs-playtest-campaign:' + tag + ' -->';
  const sections = Object.entries(languages).map(([lang, name]) => {
    const [copy, invite] = message[lang];
    const lines = ['### ' + name, '', copy];
    if (invite) {
      const url = new URL(base);
      url.search = new URLSearchParams({
        lang, utm_source: 'github', utm_medium: 'release',
        utm_campaign: campaign + phase + '_' + lang,
      }).toString();
      lines.push('', '[' + invite + '](' + url.href + ')');
    }
    return lines.join('\n');
  });
  if (racePhases.has(phase)) sections.push('[Formula 1 · Abu Dhabi Grand Prix](' + race + ')');
  return { tag, marker, name: message.title, body: [...sections, marker].join('\n\n') };
}

export async function checkLanding(lang, request) {
  const response = await request(base + '?lang=' + lang, {
    redirect: 'error', signal: AbortSignal.timeout(12000),
  });
  if (response.status !== 200 || !/^text\/html\b/i.test(response.headers.get('content-type') ?? '')) {
    throw new Error('Enrollment is unavailable for ' + lang + ' (' + response.status + ').');
  }
  const html = await response.text();
  if (!/\bVS\b/i.test(html) || !/<form\b[^>]*\saction\s*=\s*["']\/playtest\/join["'][^>]*>/i.test(html)) {
    throw new Error('Enrollment form missing for ' + lang + '.');
  }
}

export async function runCampaign({ repository, publish = false, now = () => new Date(), api, request = fetch, log = console.log }) {
  if (repository !== repo) throw new Error('Use the independent public playtest repository.');
  const phase = phaseAt(now());
  if (!phase) { log('Outside the 2026 campaign window.'); return 'inactive'; }
  const release = releaseFor(phase);
  const info = await api('');
  if (!info.ok || (await info.json()).private !== false) throw new Error('Cannot verify public repository.');
  const releasePath = '/releases/tags/' + release.tag;

  async function alreadyPublished() {
    const result = await api(releasePath);
    if (result.status === 404) return false;
    if (!result.ok) throw new Error('Release lookup failed (' + result.status + ').');
    const existing = await result.json();
    if (existing.tag_name !== release.tag || existing.draft || existing.author?.login !== 'github-actions[bot]' ||
        !existing.body?.endsWith(release.marker)) throw new Error('This release tag is already in use.');
    return true;
  }
  if (await alreadyPublished()) { log('Already published ' + release.tag); return 'existing'; }
  const ref = await api('/git/ref/tags/' + release.tag);
  if (ref.status !== 404) throw new Error('Cannot use the release tag (' + ref.status + ').');
  await Promise.all(Object.keys(languages).map(lang => checkLanding(lang, request)));
  if (!publish) { log(release.name + '\n\n' + release.body); return 'preview'; }
  if (phaseAt(now()) !== phase) throw new Error('Phase changed during checks. Rerun for the current phase.');
  const created = await api('/releases', {
    method: 'POST',
    body: JSON.stringify({ tag_name: release.tag, name: release.name, body: release.body, make_latest: 'false' }),
  });
  if (created.status === 422 && await alreadyPublished()) return 'existing';
  if (created.status !== 201) throw new Error('Publication failed (' + created.status + ').');
  log('Published ' + release.tag);
  return 'published';
}

async function github(path, options = {}) {
  const token = process.env.GH_TOKEN;
  if (!token) throw new Error('Missing workflow token.');
  return fetch('https://api.github.com/repos/' + repo + path, {
    ...options, redirect: 'error', signal: AbortSignal.timeout(12000),
    headers: { Accept: 'application/vnd.github+json', Authorization: 'Bearer ' + token, 'Content-Type': 'application/json' },
  });
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  await runCampaign({ repository: process.env.GITHUB_REPOSITORY, publish: process.env.CAMPAIGN_PUBLISH === 'true', api: github });
}
