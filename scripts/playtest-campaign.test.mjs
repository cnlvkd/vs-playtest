import assert from 'node:assert/strict';
import test from 'node:test';
import { checkLanding, phaseAt, releaseFor, runCampaign } from './playtest-campaign.mjs';

const repository = 'cnlvkd/vs-playtest';
const response = (status, body = {}) => new Response(JSON.stringify(body), { status });
const enroll = () => new Response('<h1>VS</h1><form method="post" action="/playtest/join">', {
  headers: { 'content-type': 'text/html; charset=utf-8' },
});
const clock = instant => () => new Date(instant);

function fixture() {
  const releases = new Map();
  const tags = new Set();
  const writes = [];
  async function api(path, options) {
    if (path === '') return response(200, { private: false });
    if (path.startsWith('/releases/tags/')) {
      const release = releases.get(path.split('/').pop());
      return release ? response(200, release) : response(404);
    }
    if (path.startsWith('/git/ref/tags/')) return response(tags.has(path.split('/').pop()) ? 200 : 404);
    assert.equal(path, '/releases');
    assert.equal(options.method, 'POST');
    const body = JSON.parse(options.body);
    writes.push(body);
    releases.set(body.tag_name, {...body, author: { login: 'github-actions[bot]' }, draft: false});
    tags.add(body.tag_name);
    return response(201);
  }
  const run = (overrides = {}) => runCampaign({
    repository, now: clock('2026-12-03T01:00Z'), api, request: enroll, log: () => {}, ...overrides,
  });
  return { api, run, releases, tags, writes };
}

test('Seoul windows activate exactly one phase and never repeat in another year', () => {
  for (const [time, phase] of [
    ['2026-12-02T14:59:59Z', undefined], ['2026-12-02T15:00Z', 'open'],
    ['2026-12-04T14:59:59Z', 'open'], ['2026-12-04T15:00Z', 'weekend'],
    ['2026-12-06T12:59:59Z', 'weekend'], ['2026-12-06T13:00Z', 'closed'],
    ['2026-12-07T14:59:59Z', 'closed'], ['2026-12-07T15:00Z', undefined],
    ['2026-12-10T14:59:59Z', undefined], ['2026-12-10T15:00Z', 'football'],
    ['2026-12-13T14:59:59Z', 'football'], ['2026-12-13T15:00Z', undefined],
    ['2026-12-17T14:59:59Z', undefined], ['2026-12-17T15:00Z', 'reasons'],
    ['2026-12-20T14:59:59Z', 'reasons'], ['2026-12-20T15:00Z', undefined],
    ['2026-12-25T14:59:59Z', undefined], ['2026-12-25T15:00Z', 'languages'],
    ['2026-12-31T14:59:59Z', 'languages'], ['2026-12-31T15:00Z', undefined],
    ['2027-12-03T01:00Z', undefined],
  ]) assert.equal(phaseAt(new Date(time)), phase);
});

test('six announcements have distinct language links; race wrap links to December enrollment', () => {
  const campaigns = new Set();
  for (const phase of ['open', 'weekend', 'closed', 'football', 'reasons', 'languages']) {
    const release = releaseFor(phase);
    assert.ok(release.body.endsWith(release.marker));
    for (const text of ['### English', '### 한국어', '### 日本語']) assert.ok(release.body.includes(text));
    const links = [...release.body.matchAll(/\((https:\/\/[^)]+)\)/g)].map(m => new URL(m[1]));
    const landingLinks = links.filter(url => url.host === 'vs-platform-staging.onrender.com');
    assert.equal(landingLinks.length, 3);
    for (const url of landingLinks) {
      assert.equal(url.pathname, '/playtest');
      assert.equal(url.hash, phase === 'weekend' ? '#apply-title' : '');
      assert.equal(url.searchParams.get('utm_source'), 'github');
      const campaign = url.searchParams.get('utm_campaign');
      const prefix = ['open', 'weekend', 'closed'].includes(phase) ? 'vs_abudhabi' : 'vs_playtest';
      assert.equal(campaign, prefix + '_202612_release_' + phase + '_' + url.searchParams.get('lang'));
      campaigns.add(campaign);
    }
    assert.equal(links.some(url => url.host === 'www.formula1.com'), ['open', 'weekend', 'closed'].includes(phase));
  }
  assert.equal(campaigns.size, 18);
  for (const cta of ['Join the December sports playtest', '12월 스포츠 테스트 신청하기', '12月のスポーツテストに申し込む']) {
    assert.ok(releaseFor('closed').body.includes(cta));
  }
});

test('weekend invitations explain how to apply in each language', () => {
  const {body} = releaseFor('weekend');
  for (const [cta, condition] of [
    ['Apply for the race-weekend playtest', 'The first 10 people to apply each day (Korea time, UTC+9)'],
    ['주말 투표 테스트 신청하기', '한국시간 기준 매일 선착순 10명'],
    ['週末の投票テストに申し込む', '毎日、日本時間と同じ午前0時から先着10名'],
  ]) {
    assert.ok(body.includes('[' + cta + ']('));
    assert.ok(body.includes(condition));
  }
});

test('preview has no writes; publishing retries create just six distinct releases', async () => {
  const f = fixture();
  assert.equal(await f.run(), 'preview');
  assert.equal(f.writes.length, 0);
  for (const time of ['2026-12-03T10:00Z','2026-12-05T02:00Z','2026-12-06T13:10Z','2026-12-11T01:00Z','2026-12-18T01:00Z','2026-12-26T01:00Z']) {
    const args = { publish: true, now: clock(time) };
    assert.equal(await f.run(args), 'published');
    assert.equal(await f.run(args), 'existing');
  }
  assert.equal(f.writes.length, 6);
});

test('each football invitation asks for the predicted winner of a hypothetical rematch', () => {
  for (const phase of ['football', 'reasons', 'languages']) {
    const {body} = releaseFor(phase);
    assert.match(body, /If Spain and Argentina met again, who would win\?/);
    assert.match(body, /스페인과 아르헨티나가 다시 맞붙는다면 어느 팀이 이길까요\?/);
    assert.match(body, /スペインとアルゼンチンが再び対戦するとしたら、どちらが勝つと思いますか？/);
    assert.doesNotMatch(body, /cheer for|응원|応援/i);
  }
});

test('form checks are excluded from traffic in all three languages', async () => {
  const checked = [];
  const {run} = fixture();
  await run({request: async (address, options) => {
    const url = new URL(address);
    assert.equal(url.pathname, '/playtest');
    assert.equal(url.searchParams.get('utm_campaign'), 'qa_github_release_check');
    assert.equal(new Headers(options.headers).get('DNT'), '1');
    assert.equal(options.method ?? 'GET', 'GET');
    checked.push(url.searchParams.get('lang'));
    return enroll();
  }});
  assert.deepEqual(checked.sort(), ['en', 'ja', 'ko']);
});

test('collision with an unrelated release or a bare tag blocks publication', async () => {
  const f = fixture();
  const {tag, marker} = releaseFor('open');
  f.tags.add(tag);
  await assert.rejects(f.run({publish: true}), /Cannot use the release tag/);
  f.releases.set(tag, {tag_name: tag, body: marker, author: {login: 'human'}});
  await assert.rejects(f.run({publish: true}), /already in use/);
  assert.equal(f.writes.length, 0);
});

test('the December invitation in the final announcement still requires a live signup form', async () => {
  const {run, writes} = fixture();
  await assert.rejects(run({now: clock('2026-12-06T15:00Z'), publish: true, request: () => response(404)}), /unavailable/);
  assert.equal(writes.length, 0);
});

test('private repo, wrong repo, insecure fallback or failed enrollment cannot publish', async () => {
  const f = fixture();
  await assert.rejects(f.run({repository: 'someone/else'}), /independent public/);
  await assert.rejects(f.run({api: async () => response(200, {private:true})}), /verify public/);
  await assert.rejects(f.run({publish: true, request: async url =>
    new URL(url).searchParams.get('lang') === 'ja' ? response(401) : enroll()}), /unavailable for ja/);
  await assert.rejects(checkLanding('en', async (_url, opts) => {
    assert.equal(opts.redirect, 'error');
    return new Response('VS. Please sign in', {headers: {'Content-Type':'text/html'}});
  }), /form missing/);
  assert.equal(f.writes.length, 0);
});

test('no stale or fallback publication if the phase changes or an upstream request fails', async () => {
  const f = fixture();
  const times = ['2026-12-06T12:59:59Z', '2026-12-06T13:00:00Z'];
  await assert.rejects(f.run({publish:true, now: () => new Date(times.shift())}), /Phase changed/);
  await assert.rejects(f.run({publish:true, api: (path, opts) => path === '/releases' ? response(503) : f.api(path, opts)}), /failed \(503\)/);
  assert.equal(f.writes.length, 0);
});

test('missed windows are skipped and the absolute cutoff makes no GitHub requests', async () => {
  const {run, writes} = fixture();
  assert.equal(await run({publish: true, now: clock('2026-12-19T12:00:00+09:00')}), 'published');
  assert.deepEqual(writes.map(w => w.tag_name), ['vs-playtest-202612-reasons']);
  const noApi = () => assert.fail('Inactive campaigns do not query the repository');
  for (const time of ['2026-12-22T12:00:00+09:00','2027-01-01T00:00:00+09:00']) {
    assert.equal(await run({publish: true, now: clock(time), api: noApi}), 'inactive');
  }
});
