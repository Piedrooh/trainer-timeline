import test from 'node:test';
import assert from 'node:assert/strict';
import {createFollowQueue, createNavigator, ranchOracle} from '../index.js';
import {reserve, residentBody} from '../tools/base-rancho.mjs';
import {dist, f06, world, worstGap} from './helpers.js';

const DT = 1 / 30;
const row = (n, x, y, more) => Array.from({length: n}, (_, i) => ({actorId: 's' + i, x, y, body: {r: 4}, bodyVersion: 1, movementMode: 'walk', speed: 60, ...more}));

/* Toca a fila conferindo cada passo de cada um: cabe na velocidade com o empurrão máximo, e não encosta em parede. */
function play(w, queue, leader, followers, ticks, {drive, each, catchUp = 1.8} = {}) {
  let last;
  for (let t = 0; t < ticks; t++) {
    drive?.(t, leader);
    last = queue.update({scope: 'conta', sceneSerial: 1, dt: DT, leader, followers});
    last.followers.forEach((r, i) => {
      const f = followers[i];
      if (!r.step) return;
      const d = dist(f, r.step);
      assert(d <= f.speed * catchUp * DT + 1e-6, 'salto de ' + d);
      if (d > 0) assert(worstGap(w.shapes, f, r.step) >= f.body.r - 1e-6, 'encostou');
      f.x = r.step.x;
      f.y = r.step.y;
    });
    each?.(t, last);
  }
  return last;
}
const toward = (path, speed) => {
  let k = 0;
  return (t, l) => {
    let go = speed * DT;
    while (k < path.length && go > 0) {
      const [x, y] = path[k];
      const d = Math.hypot(x - l.x, y - l.y);
      if (d <= go) { l.x = x; l.y = y; go -= d; k++; } else { l.x += (x - l.x) / d * go; l.y += (y - l.y) / d * go; go = 0; }
    }
  };
};
const gaps = (leader, followers) => [leader, ...followers].slice(1).map((f, i) => dist(f, [leader, ...followers][i]));
const study = () => createOptions(f06.follow);
const createOptions = ({comfort, farGap, catchUp}) => ({comfort: () => comfort, farGap, catchUp});

test('H04: seis seguidores mantêm a fila, entre 10 e 40 px um do outro', () => {
  const s = f06.H04;
  const w = world(640, 480, []);
  const leader = {id: 'eu', x: s.start[0], y: s.start[1], r: 6};
  const followers = row(s.followers, ...s.start, {speed: s.followSpeed * 30});
  let max = 0;
  let min = Infinity;
  play(w, createFollowQueue(w.nav, study()), leader, followers, s.ticks, {catchUp: 3, drive: toward(s.leaderPath, s.leaderSpeed * 30),
    each: (t) => { if (t > s.ticks / 2) for (const g of gaps(leader, followers)) { max = Math.max(max, g); min = Math.min(min, g); } }});
  assert(max <= s.maxGap && min >= s.minGap, [min, max].join(' '));
  /* No fim o treinador para: a fila fecha no conforto, com a folga de quem não fica dando passinhos. */
  play(w, createFollowQueue(w.nav, study()), leader, followers, 120, {catchUp: 3});
  assert(Math.max(...gaps(leader, followers)) <= s.endMaxGap + 5);
});

test('H05: o treinador dispara na frente e a fila alcança andando', () => {
  const s = f06.H05;
  const w = world(640, 480, []);
  const leader = {id: 'eu', x: s.start[0], y: s.start[1], r: 6};
  const followers = row(s.followers, ...s.start, {speed: s.followSpeed * 30});
  let far = 0;
  play(w, createFollowQueue(w.nav, study()), leader, followers, s.ticks, {catchUp: 3, drive: toward(s.leaderPath, s.leaderSpeed * 30), each: () => { far = Math.max(far, dist(leader, followers[0])); }});
  assert(far > 90, 'ficou para trás de verdade');
  assert(Math.max(...gaps(leader, followers)) <= s.endMaxGap + 5, gaps(leader, followers).join());
});

test('quina apertada: o pequeno passa pela porta, o grande contorna, quem segue o grande vai com ele, e todos chegam', () => {
  /* Porta de 20 px no muro e, mais longe, uma passagem de 70. */
  const w = world(500, 400, [{rect: [240, 0, 8, 90]}, {rect: [240, 110, 8, 190]}, {rect: [240, 370, 8, 30]}]);
  const leader = {id: 'eu', x: 180, y: 100, r: 6};
  const followers = [
    {actorId: 'pequeno', x: 150, y: 100, body: {r: 5}, bodyVersion: 1, movementMode: 'walk', speed: 60},
    {actorId: 'grande', x: 100, y: 110, body: {r: 25}, bodyVersion: 1, movementMode: 'walk', speed: 60},
    {actorId: 'medio', x: 50, y: 100, body: {r: 9}, bodyVersion: 1, movementMode: 'walk', speed: 60}];
  const crossed = {};
  play(w, createFollowQueue(w.nav), leader, followers, 900, {drive: toward([[320, 100], [320, 60]], 60),
    each: () => followers.forEach((f) => { if (Math.abs(f.x - 244) < 3) crossed[f.actorId] = f.y; })});
  assert(crossed.pequeno < 110 && crossed.grande > 300 && crossed.medio > 300, JSON.stringify(crossed));
  followers.forEach((f) => assert(dist(f, leader) < 130, f.actorId + ' ' + dist(f, leader)));
});

test('onde o grande não passa de jeito nenhum: ele diz unreachable e espera, e os outros seguem sem ele', () => {
  const w = world(500, 200, [{rect: [240, 0, 8, 90]}, {rect: [240, 110, 8, 90]}]);
  const leader = {id: 'eu', x: 180, y: 100, r: 6};
  const followers = [{actorId: 'grande', x: 130, y: 100, body: {r: 25}, bodyVersion: 1, movementMode: 'walk', speed: 60}, ...row(1, 70, 100)];
  const last = play(w, createFollowQueue(w.nav), leader, followers, 600, {drive: toward([[400, 100]], 60)});
  assert.deepEqual([last.followers[0].status, last.followers[0].step], ['unreachable', null]);
  assert(followers[0].x < 220);
  assert(last.followers[1].status === 'arrived' && dist(followers[1], leader) <= 29, JSON.stringify(last.followers[1]));
});

test('o treinador salta de lugar: ninguém salta junto; quem tem caminho vai andando, quem não tem espera', () => {
  for (const [shapes, want] of [[[{rect: [250, 0, 4, 300]}], 'arrived'], [[{rect: [250, 0, 4, 400]}], 'unreachable']]) {
    const w = world(500, 400, shapes);
    const leader = {id: 'eu', x: 100, y: 100, r: 6};
    const followers = row(3, 80, 100);
    const queue = createFollowQueue(w.nav);
    play(w, queue, leader, followers, 60);
    const before = followers.map((f) => ({...f}));
    leader.x = 400;
    play(w, queue, leader, followers, 1);
    followers.forEach((f, i) => assert(dist(f, before[i]) <= 60 * 1.8 * DT + 1e-6));
    const last = play(w, queue, leader, followers, 900);
    last.followers.forEach((r, i) => assert.equal(r.status, want, i + ' ' + r.reason + ' ' + dist(followers[i], leader)));
  }
});

test('treinador sumiu: cancela. Pedido de outra conta ou cena: só responde stale, e a fila viva continua', () => {
  const w = world(400, 200, []);
  const leader = {id: 'eu', x: 200, y: 100, r: 6};
  const followers = row(2, 100, 100);
  for (const [more, reason] of [[{leader: null}, 'leader-gone'], [{leader: {id: 'eu', x: NaN, y: 0, r: 6}}, 'leader-gone'], [{scope: 'outra'}, 'scene'], [{sceneSerial: 9}, 'scene']]) {
    const queue = createFollowQueue(w.nav);
    play(w, queue, leader, followers.map((f) => ({...f})), 10);
    assert.equal(queue.size, 2);
    const r = queue.update({scope: 'conta', sceneSerial: 1, dt: DT, leader, followers, ...more});
    assert.deepEqual([r.status, r.reason, queue.size], ['stale', reason, reason === 'scene' ? 2 : 0]);
    assert(r.followers.length === 2 && r.followers.every((f) => f.status === 'stale' && f.step === null));
  }
});

test('treinador na lancha ou no ar: a fila espera na margem, e volta a andar quando ele pisa no chão', () => {
  const w = world(600, 200, []);
  const leader = {id: 'eu', x: 200, y: 100, r: 6};
  const followers = row(2, 150, 100);
  const queue = createFollowQueue(w.nav);
  play(w, queue, leader, followers, 60);
  const before = followers.map((f) => f.x);
  leader.movementMode = 'boat';
  const last = play(w, queue, leader, followers, 60, {drive: toward([[400, 100]], 90)});
  assert(last.reason === 'leader-away' && last.followers.every((f) => f.status === 'blocked' && f.step === null));
  assert.deepEqual(followers.map((f) => f.x), before);
  leader.movementMode = 'walk';
  assert(play(w, queue, leader, followers, 300).followers.every((f) => f.status === 'arrived'));
});

test('seguidor nadando ou voando fica com as regras do motor, e quem vem atrás segue o próximo da frente', () => {
  const w = world(600, 200, []);
  const leader = {id: 'eu', x: 200, y: 100, r: 6};
  const followers = row(3, 150, 100);
  followers[1].movementMode = 'swim';
  const last = play(w, createFollowQueue(w.nav), leader, followers, 400, {drive: toward([[450, 100]], 60)});
  assert.deepEqual([last.followers[1].handled, last.followers[1].step, followers[1].x], [false, null, 150]);
  assert(last.followers[2].status === 'arrived' && dist(followers[2], followers[0]) < 30);
});

test('evoluiu na fila: o corpo novo é conferido a partir do mesmo passo', () => {
  const w = world(500, 400, [{rect: [240, 0, 8, 90]}, {rect: [240, 110, 8, 190]}, {rect: [240, 370, 8, 30]}]);
  const leader = {id: 'eu', x: 180, y: 100, r: 6};
  const followers = row(1, 150, 100);
  const queue = createFollowQueue(w.nav);
  play(w, queue, leader, followers, 30, {drive: toward([[215, 100]], 60)});
  Object.assign(followers[0], {body: {r: 24}, bodyVersion: 2});
  let low = 0;
  play(w, queue, leader, followers, 900, {drive: toward([[320, 100]], 60), each: () => { if (Math.abs(followers[0].x - 244) < 3) low = followers[0].y; }});
  assert(low > 300 && dist(followers[0], leader) < 60, low + ' ' + dist(followers[0], leader));
  const old = queue.update({scope: 'conta', sceneSerial: 1, dt: DT, leader, followers: [{...followers[0], bodyVersion: 1}]});
  assert.deepEqual([old.followers[0].status, old.followers[0].reason], ['stale', 'body']);
});

test('treinador dá meia-volta em cima da fila: ninguém refaz o rastro inteiro à toa', () => {
  const w = world(600, 200, []);
  const leader = {id: 'eu', x: 100, y: 100, r: 6};
  const followers = row(4, 90, 100);
  const queue = createFollowQueue(w.nav);
  play(w, queue, leader, followers, 200, {drive: toward([[400, 100]], 60)});
  const x = Math.max(...followers.map((f) => f.x));
  let max = 0;
  play(w, queue, leader, followers, 200, {drive: toward([[120, 100]], 60), each: () => { max = Math.max(max, ...followers.map((f) => f.x)); }});
  assert(max < x + 30, max + ' ' + x);
  assert(Math.max(...gaps(leader, followers)) < 60);
});

test('mapas reais: fila de 8, do menor ao maior, atravessa de uma saída a outra sem pisar fora', () => {
  for (const name of ['floresta', 'montanha', 'vale', 'jardim']) {
    const oracle = ranchOracle(reserve.cenas[name]);
    const nav = createNavigator();
    nav.setScene({scope: 'conta', sceneSerial: 1, mapId: name, oracle});
    const doors = Object.values(reserve.cenas[name].saidas);
    const me = {r: 6, h: 30};
    const big = oracle.readBody(residentBody(78));
    let hub = null;
    const near = ([, x, y]) => { for (let ring = 0; ring < 200; ring += 4) for (let a = 0; a < 24; a++) { const p = {x: x + Math.cos(a * 0.2618) * ring, y: y + Math.sin(a * 0.2618) * ring}; if (oracle.canStand(big, p.x, p.y) && oracle.canStand(oracle.readBody(me), p.x, p.y) && (!hub || nav.reaches(residentBody(78), hub, p))) return p; } throw new Error(name); };
    const from = near(doors[0]);
    hub = from;
    const to = near(doors.at(-1));
    const leader = {id: 'eu', ...from, r: 6};
    const followers = [17, 24, 32, 40, 52, 64, 78, 20].map((v, i) => ({actorId: 'm' + i, ...from, body: residentBody(v), bodyVersion: 1, movementMode: 'walk', speed: 56}));
    const queue = createFollowQueue(nav);
    let last;
    for (let t = 0; t < 2400; t++) {
      const g = nav.navigate({scope: 'conta', sceneSerial: 1, actorId: 'eu', intentVersion: 1, bodyVersion: 1, movementMode: 'walk', position: {x: leader.x, y: leader.y}, target: to, dt: DT, speed: 80, body: me});
      if (g.step) Object.assign(leader, g.step);
      last = queue.update({scope: 'conta', sceneSerial: 1, dt: DT, leader, followers});
      last.followers.forEach((r, i) => {
        if (!r.step) return;
        const f = followers[i];
        assert(oracle.canStepSegment(oracle.readBody(f.body), f.x, f.y, r.step.x, r.step.y), name + ' ' + i);
        Object.assign(f, r.step);
      });
    }
    assert(dist(leader, to) < 1);
    last.followers.forEach((r, i) => assert.equal(r.status, 'arrived', name + ' ' + i + ' ' + r.reason));
  }
});

test('fila mal montada é erro; seguidor com dado ruim só para a si mesmo', () => {
  const w = world(400, 200, []);
  const queue = createFollowQueue(w.nav);
  const leader = {id: 'eu', x: 200, y: 100, r: 6};
  const go = (followers, dt = DT) => queue.update({scope: 'conta', sceneSerial: 1, dt, leader, followers});
  assert.throws(() => go(new Array(1)), {code: 'bad-followers'});
  assert.throws(() => go([...row(1, 1, 1), ...row(1, 1, 1)]), {code: 'bad-followers'});
  const [a, b] = row(2, 100, 100);
  for (const bad of [{x: NaN}, {speed: -1}, {body: null}, {body: {r: NaN}}, {bodyVersion: 'x'}]) {
    const r = go([{...a, ...bad}, b]);
    assert.deepEqual([r.followers[0].status, r.followers[0].step, r.followers[1].status], ['blocked', null, 'moving']);
  }
  assert.equal(go([a], NaN).status, 'blocked');
});
