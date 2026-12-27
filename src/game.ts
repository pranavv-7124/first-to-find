// Rules of the race. Same idea as before: no graphics here, so it can move to a server later.
import { inZone, front, LIM, Nav, nameOf, NOUN, pick, rng, sees, type Campus, type Color, type Kind, type MapId, type Prop, type Rnd } from './world';
import { makeWorld } from './maps';
import { crew, HIDE, PropHunt } from './prophunt';
import { makeHunt, type Hint, type Hunt } from './hints';
export const DT = 1 / 60;
/** hunt: two teams. trust: everyone alone. night: everyone together, against the clock and the watchmen. */
export type Mode = 'hunt' | 'trust' | 'night' | 'prop';
export const MODES: Mode[] = ['hunt', 'trust', 'night', 'prop'], LEGS: Record<Mode, number> = { hunt: 4, trust: 3, night: 6, prop: 0 };
export interface Setup { mode: Mode; map: MapId }
/** Clues you need before the treasure will open for you in Trust Nobody, even if you read where it is off someone else. */
export const SEALS = 2, GATE = { x: 0, z: 57, r: 9 };
const CLOCK = { easy: [200, 90], normal: [170, 75], hard: [150, 62] } as const, FINE = 15;
export interface In { mx: number; mz: number; yaw: number; pitch: number; jump: boolean; search: boolean; toss: boolean; run?: boolean }
export interface Man { id: number; team: number; name: string; bot: boolean; x: number; y: number; z: number; vx: number; vy: number; vz: number; yaw: number; ground: boolean; soak: number; balloons: number; refill: number; hold: number; lock: number; path: [number, number][]; goal: string; wait: number; tossCd: number; stuck: number; near: number; wind: number; sprint: boolean; look: number; guard?: boolean; alert: number; seenX: number; seenZ: number; safe: number; peek: number; away?: boolean; hunter?: boolean; dis?: [Kind, Color | null] | null; face?: number; lives?: number; slip?: number; boost?: number; decoys?: number; peels?: number; out?: boolean }
export interface Slot { name: string; team: number; bot: boolean; guard?: boolean; away?: boolean }
export const IDLE: In = { mx: 0, mz: 0, yaw: 0, pitch: 0, jump: false, search: false, toss: false };
export const SOLO = (you: string): Slot[] => [{ name: you, team: 0, bot: false }, { name: 'Riya', team: 0, bot: true }, { name: 'Kabir', team: 1, bot: true }, { name: 'Tara', team: 1, bot: true }];
export const WATCH = (n: number): Slot[] => Array.from({ length: n }, () => ({ name: 'Watchman', team: 1, bot: true, guard: true }));
export const ALONE = (you: string, mode: Mode, level: Level, r: Rnd = Math.random): Slot[] => mode === 'prop' ? crew(r, [you, 'Riya', 'Kabir', 'Tara', 'Arjun', 'Meera'].map((name, i) => ({ name, bot: i > 0 }))) : mode === 'hunt' ? SOLO(you) : mode === 'trust' ? [you, 'Riya', 'Kabir', 'Tara'].map((name, i) => ({ name, team: i, bot: i > 0 })) : [{ name: you, team: 0, bot: false }, { name: 'Riya', team: 0, bot: true }, ...WATCH(level === 'easy' ? 1 : 2)];
export interface Balloon { x: number; y: number; z: number; vx: number; vy: number; vz: number; by: number; t: number; n: number }
export interface Team { leg: number; since: number; think: number; decoy: number; found: { name: string; t: number }[]; helped: number; knows: boolean }
export type Ev = (string | number)[];
export type Level = 'easy' | 'normal' | 'hard';
const THINK = { easy: [55, 90], normal: [48, 80], hard: [30, 54] } as const;
const HELP = { easy: [55, 90], normal: [80, 135], hard: [115, 185] } as const;
const NOPE = ['Nothing here. Just dust.', 'Empty. Someone left a chewing gum.', 'Not this one.', 'Wrong place. Think again.', 'Nothing. The other team is laughing.'];

export class Game {
  c: Campus; nav: Nav; hunt: Hunt; men: Man[] = []; teams: Team[]; balloons: Balloon[] = []; ev: Ev[] = []; t = 0; phase: 'ready' | 'play' | 'over' = 'ready'; winner = -1; count = 4; r: Rnd;
  shown: Hint | null = null; nb = 0;
  /** `remote` is a copy that follows a server: it knows the campus but not the answers. */
  ph: PropHunt | null = null; mode: Mode; legs: number; left = 0; private r2 = 0;
  constructor(public seed: number, public level: Level, seen: Set<string>, you: string | Slot[], public remote = false, public setup: Setup = { mode: 'hunt', map: 'campus' }) {
    const mode = this.mode = setup.mode, slots = typeof you === 'string' ? ALONE(you, mode, level, rng(seed ^ 77)) : you, n = mode === 'trust' ? slots.length : 2, legs = this.legs = LEGS[mode]; this.left = CLOCK[level][0];
    this.c = makeWorld(seed, setup.map); this.r = rng(seed ^ 0x5bd1e995); this.nav = new Nav(this.c); this.hunt = remote || mode === 'prop' ? { routes: Array.from({ length: mode === 'prop' ? 0 : n }, () => []), treasure: -1 } : makeHunt(this.c, this.r, legs, mode === 'night' ? 1 : n, seen, level === 'easy' ? 0 : level === 'normal' ? 1 : 2, mode === 'trust' || slots.some(s => !s.guard && slots.filter(q => q.team === s.team).length < 2));
    this.teams = Array.from({ length: n }, () => ({ leg: 0, since: 0, think: 0, decoy: -1, found: [], helped: 0, knows: false })); if (!remote) this.teams.forEach((_, i) => { if (this.hunt.routes[i]) this.newLeg(i); }); const nth: number[] = []; let w = 0;
    slots.forEach((s, id) => { const k = nth[s.team] ??= 0; nth[s.team]++; const row = mode === 'hunt' ? { x: (s.team ? 1.4 : -1.2) + (s.team ? 1 : -1) * 1.4 * (k % 2), z: 58 + (k % 2) * 0.6 - Math.floor(k / 2) * 1.8 } : { x: ((id % 4) - 1.5) * 1.35, z: 58.2 - Math.floor(id / 4) * 1.8 }; if (s.guard) { const p = this.post(w++); row.x = p[0]; row.z = p[1]; }
      this.men.push({ id, team: s.team, name: s.name, bot: s.bot, x: row.x, y: 0, z: row.z, vx: 0, vy: 0, vz: 0, yaw: 0, ground: true, soak: 0, balloons: 3, refill: 0, hold: 0, lock: 0, path: [], goal: '', wait: 0, tossCd: 6 + id * 0.7, stuck: 0, near: -1, wind: 1, sprint: false, look: s.guard ? 7 - (w - 1) % 2 : id, guard: s.guard, alert: 0, seenX: 0, seenZ: 0, safe: 0, peek: 0 }); }); if (mode === 'prop') this.ph = new PropHunt(this);
  }
  /** Where a watchman starts: far from the gate, out in the open. */
  private post(i: number): [number, number] { const l = this.c.props.filter(p => p.out && !p.y && p.z < 5 && (i ? p.x > 8 : p.x < -8)), f = front(l[Math.floor(this.r() * l.length)], 1.4); return [f.x, f.z]; }
  hint(team: number): Hint { if (this.remote) return this.shown!; return this.hunt.routes[team][this.teams[team].leg]; }
  private newLeg(i: number) { const T = this.teams[i], [a, b] = THINK[this.level]; T.since = 0; T.think = (a + this.r() * (b - a)) * (T.leg === this.legs ? 1.15 : 1) * (this.mode === 'trust' ? 1.3 : 1); T.helped = 0; const p = this.c.props[this.hint(i).prop], same = this.c.props.filter(q => q.kind === p.kind && q !== p); T.decoy = same.length && this.r() < 0.65 ? pick(this.r, same).id : pick(this.r, this.c.props).id; }
  floor(x: number, z: number, y: number) { let f = 0; for (const s of this.c.solids) { const top = s.y + s.h / 2; if ((s.hit || s.h > 0.2 && s.mat === 'wood') && top <= y + 0.5 && top > f && Math.abs(x - s.x) < s.w / 2 + 0.2 && Math.abs(z - s.z) < s.d / 2 + 0.2) f = top; } return f; }
  move(m: Man, i: In) {
    if (m.out) { m.yaw = i.yaw; m.vx = m.vz = 0; return; } if (m.hunter && this.t < HIDE) i = { ...i, mx: 0, mz: 0, jump: false }; const s = Math.sin(i.yaw), c = Math.cos(i.yaw); let wx = c * i.mx - s * i.mz, wz = -s * i.mx - c * i.mz; if (m.slip && m.slip > 0) { m.slip = Math.max(0, m.slip - DT); wx = wz = 0; } if (m.boost && m.boost > 0) m.boost = Math.max(0, m.boost - DT); const l = Math.hypot(wx, wz); if (l > 1) { wx /= l; wz /= l; } m.yaw = i.yaw; m.soak = Math.max(0, m.soak - DT); m.lock = Math.max(0, m.lock - DT);
    const go = Math.hypot(i.mx, i.mz) > 0.2; m.sprint = !!i.run && go && m.soak <= 0 && m.wind > (m.sprint ? 0 : 0.25); m.wind = Math.max(0, Math.min(1, m.wind + (m.sprint ? -DT / 5 : DT / 7))); const v = (m.guard ? m.alert > 0 ? 7.3 : 3 : this.ph && !m.hunter ? m.boost! > 0 ? 9.6 : m.sprint ? 7.4 : 5.4 : m.sprint ? 9.2 : 6.6) * (m.soak > 0 ? 0.38 : 1) * (m.hold > 0 ? 0.25 : 1), k = Math.min(1, (m.slip! > 0 ? 0.9 : m.ground ? 11 : 3) * DT); if (this.ph && !m.hunter && go && Math.hypot(m.vx, m.vz) > 0.6) { const a = Math.atan2(m.vx, m.vz) - m.face!; m.face! += Math.atan2(Math.sin(a), Math.cos(a)) * Math.min(1, DT * 9); } m.vx += (wx * v - m.vx) * k; m.vz += (wz * v - m.vz) * k; if (i.jump && m.ground && !(m.slip! > 0)) { m.vy = 6.4; m.ground = false; this.ev.push(['jump', m.id]); } m.vy -= 18 * DT;
    m.x += m.vx * DT; m.z += m.vz * DT; const R = 0.34;
    for (const o of this.c.solids) { if (!o.hit || m.y + 1.75 < o.y - o.h / 2 || m.y + 0.48 > o.y + o.h / 2) continue; const nx = Math.max(o.x - o.w / 2, Math.min(m.x, o.x + o.w / 2)), nz = Math.max(o.z - o.d / 2, Math.min(m.z, o.z + o.d / 2)), dx = m.x - nx, dz = m.z - nz, d = dx * dx + dz * dz; if (d >= R * R) continue; if (d > 1e-9) { const q = Math.sqrt(d), p = R / q; m.x = nx + dx * p; m.z = nz + dz * p; const vn = (m.vx * dx + m.vz * dz) / q; if (vn < 0) { m.vx -= vn * dx / q; m.vz -= vn * dz / q; } } else { const px = o.w / 2 + R - Math.abs(m.x - o.x), pz = o.d / 2 + R - Math.abs(m.z - o.z); if (px < pz) m.x += Math.sign(m.x - o.x || 1) * px; else m.z += Math.sign(m.z - o.z || 1) * pz; } }
    m.x = Math.max(-LIM.x + 0.2, Math.min(LIM.x - 0.2, m.x)); m.z = Math.max(-LIM.z + 0.2, Math.min(LIM.z - 0.2, m.z)); m.y += m.vy * DT; const f = this.floor(m.x, m.z, m.y); if (m.y <= f + (m.ground ? 0.3 : 0) && m.vy <= 0) { if (!m.ground && m.vy < -4) this.ev.push(['land', m.id]); m.y += (f - m.y) * (f > m.y ? 0.4 : 1); m.vy = 0; m.ground = true; } else m.ground = false;
    if (m.balloons < (m.hunter ? 5 : 3) && (m.refill += DT) > (m.hunter ? 2.3 : 11)) { m.refill = 0; m.balloons++; if (!m.bot) this.ev.push(['refill']); }
  }
  /** What is this person looking at that can be searched? */
  aimed(m: Man, pitch: number): Prop | null { let best: Prop | null = null, bs = 0.62; const fx = -Math.sin(m.yaw), fz = -Math.cos(m.yaw); for (const p of this.c.props) { const dx = p.x - m.x, dz = p.z - m.z, d = Math.hypot(dx, dz); if (d > p.r + 1.35 || Math.abs(p.y - m.y) > 1.3) continue; const a = (dx * fx + dz * fz) / (d || 1), s = a - d * 0.05; if (s > bs) { bs = s; best = p; } } void pitch; return best; }
  toss(m: Man, yaw: number, pitch: number) { if (m.balloons <= 0 || m.soak > 0) return; m.balloons--; const c = Math.cos(pitch), v = 17; this.balloons.push({ x: m.x - Math.sin(yaw) * 0.5, y: m.y + 1.6, z: m.z - Math.cos(yaw) * 0.5, vx: -Math.sin(yaw) * c * v + m.vx * 0.4, vy: Math.sin(pitch) * v + 2.6, vz: -Math.cos(yaw) * c * v + m.vz * 0.4, by: m.id, t: 3, n: this.nb++ }); this.ev.push(['toss', m.id]); }
  private trySearch(m: Man, p: Prop) {
    const T = this.teams[m.team], last = T.leg === this.legs; if (this.mode === 'trust' && p.id === this.hunt.treasure && !last) { if (T.leg >= SEALS) { this.end(m.team, m.id, p); return; } m.lock = 3; this.ev.push(['wrong', m.id, p.id, `A locked chest! It wants ${SEALS} seals and you have ${T.leg}. Now you know where it is.`]); T.knows = true; return; }
    if (p.id === this.hint(m.team).prop) {
      T.found.push({ name: nameOf(p), t: this.t }); if (last) { this.end(m.team, m.id, p); return; }
      T.leg++; if (this.mode === 'night') this.left += CLOCK[this.level][1]; this.newLeg(m.team); for (const q of this.men) if (q.team === m.team && !q.guard) { q.path = []; q.goal = ''; } this.ev.push(['found', m.team, m.id, p.id]);
    } else { m.lock = 3; const other = this.mode !== 'night' && this.teams.some((o, i) => i !== m.team && o.leg < this.legs && this.hint(i).prop === p.id); this.ev.push(['wrong', m.id, p.id, other ? this.mode === 'trust' ? "There's an envelope here, but it has someone else's name on it." : "There's an envelope here, but it has the other team's name on it." : pick(this.r, NOPE).replace('The other team is', this.mode === 'hunt' ? 'The other team is' : 'Somebody is')]); }
  }
  private end(team: number, id: number, p: Prop) { this.phase = 'over'; this.winner = team; this.ev.push(['win', team, id, p.id]); }
  /** Search and throw. */
  act(m: Man, i: In) { if (this.ph) { this.ph.act(m, i); return; } if (i.toss) this.toss(m, i.yaw, i.pitch); const a = this.aimed(m, i.pitch); m.near = a?.id ?? -1; if (i.search && a && m.lock <= 0 && m.soak <= 0) { m.hold += DT; if (m.hold > 0.7) { m.hold = 0; if (!this.remote) this.trySearch(m, a); } } else m.hold = 0; }
  /** One tick. `ins[id]` is what that human is pressing. */
  step(ins: In | (In | undefined)[]) {
    const all = Array.isArray(ins) ? ins : [ins]; this.t += DT; const wait = this.phase === 'ready'; if (wait && (this.count -= DT) <= 0) { this.phase = 'play'; this.t = 0; this.ev.push(['go']); }
    for (const m of this.men) { if (m.bot) continue; let i = all[m.id] ?? { ...IDLE, yaw: m.yaw }; if (wait || this.phase === 'over') i = { ...IDLE, yaw: i.yaw, pitch: i.pitch }; this.move(m, i); if (this.phase === 'play') this.act(m, i); }
    if (this.phase === 'play' && this.ph && !this.remote) { this.ph.step(); if (this.phase as string === 'over') return; }
    if (this.phase === 'play') {
      if (this.mode === 'night' && !this.remote) { this.left -= DT; if (this.left <= 0) { this.left = 0; this.end(1, -1, this.c.props[this.hunt.treasure]); this.fly(); return; } }
      for (let t = 0; t < this.teams.length; t++) { if (!this.hunt.routes[t]) continue; const T = this.teams[t], people = this.men.filter(m => m.team === t && !m.bot), bots = this.men.filter(m => m.team === t && m.bot && !m.away); T.since += DT; if (!people.length && !bots.length) continue; if (!people.length) this.rivals(t, bots); else { this.coach(t, people, bots); bots.forEach((m, k) => this.partner(m, people[k % people.length], k)); } if (this.phase !== 'play') break; }
      if (this.mode === 'night') for (const m of this.men) { if (m.guard) this.patrol(m); else m.safe = Math.max(0, m.safe - DT); }
    }
    if (this.phase === 'play') { for (const m of this.men) if (m.away) this.move(m, { ...IDLE, yaw: m.yaw }); } else for (const m of this.men) if (m.bot) this.move(m, { ...IDLE, yaw: m.yaw });
    this.fly();
  }
  /** Balloons in the air. A remote copy only shows them; the server decides who gets wet. */
  fly() {
    for (const b of this.balloons) { b.t -= DT; b.vy -= 16 * DT; b.x += b.vx * DT; b.y += b.vy * DT; b.z += b.vz * DT; let hit: Man | null = null; if (!this.ph) for (const m of this.men) if (m.id !== b.by && m.team !== this.men[b.by].team && Math.hypot(m.x - b.x, m.z - b.z) < 0.75 && b.y > m.y - 0.2 && b.y < m.y + 2) hit = m; const wall = b.y < 0.05 || this.c.solids.some(s => (s.hit || s.h > 0.5) && s.mat !== 'none' && Math.abs(b.x - s.x) < s.w / 2 && Math.abs(b.y - s.y) < s.h / 2 && Math.abs(b.z - s.z) < s.d / 2); const soft = !hit && !wall && this.ph ? this.ph.touch(b) : ''; if (!hit && !wall && !soft && b.t > 0) continue; b.t = -1; if (this.remote) continue; this.ev.push(['splash', b.x, Math.max(0.05, b.y), b.z]); if (this.ph) { this.ph.land(b); continue; } for (const m of this.men) if (m.team !== this.men[b.by].team && Math.hypot(m.x - b.x, m.y + 1 - b.y, m.z - b.z) < 1.7) { m.soak = m.guard ? 4 : 2.6; m.hold = 0; if (m.guard) m.alert = 0; this.ev.push(['soaked', m.id, b.by]); if (this.mode === 'trust' && this.phase === 'play') { const by = this.men[b.by], T = this.teams[by.team]; if (by.bot) { if (this.teams[m.team].leg === this.legs) T.knows = true; else T.since += 6; } else this.ev.push(['peek', by.id, m.id]); } } }
    this.balloons = this.balloons.filter(b => b.t > 0);
  }
  walk(m: Man, x: number, z: number, key: string, stop = 0.5, speed = 1): boolean {
    if (m.goal !== key) { m.goal = key; m.path = this.nav.path(m.x, m.z, x, z) ?? []; m.path.push([x, z]); m.stuck = 0; } const d = Math.hypot(x - m.x, z - m.z); let i: In = { mx: 0, mz: 0, yaw: m.yaw, pitch: 0, jump: false, search: false, toss: false };
    const there = d < stop || !m.path.length; if (!there) { while (m.path.length > 1 && Math.hypot(m.path[0][0] - m.x, m.path[0][1] - m.z) < 0.75) m.path.shift(); const [px, pz] = m.path[0], a = Math.atan2(-(px - m.x), -(pz - m.z)); let dy = a - m.yaw; dy = Math.atan2(Math.sin(dy), Math.cos(dy)); i = { ...i, yaw: m.yaw + dy * Math.min(1, 9 * DT), mz: speed * Math.max(0.15, Math.cos(dy)), run: m.path.length > 12 }; if (Math.hypot(m.vx, m.vz) < (m.guard ? 0.5 : 0.8) && m.soak <= 0) { if ((m.stuck += DT) > 1.2) { m.goal = ''; m.stuck = 0; i.jump = true; } } else m.stuck = 0; }
    this.move(m, i); return there;
  }
  face(m: Man, x: number, z: number) { const a = Math.atan2(-(x - m.x), -(z - m.z)); let d = a - m.yaw; d = Math.atan2(Math.sin(d), Math.cos(d)); m.yaw += d * Math.min(1, 8 * DT); }
  /** A bot throws at whoever on the other team is closest and in plain view. */
  private snipe(m: Man, skill: number, cd: number, range = 13) { m.tossCd -= DT; if (m.tossCd > 0 || !m.balloons || m.soak > 0) return; let foe: Man | null = null, fd = range; for (const f of this.men) { if (f.team === m.team || f.soak > 0 || f.guard && f.alert <= 0) continue; const d = Math.hypot(f.x - m.x, f.z - m.z); if (d > 2.3 && d < fd) { fd = d; foe = f; } } if (!foe) { m.tossCd = 0.15; return; } if (!sees(this.c, m.x, m.y + 1.6, m.z, foe.x, foe.y + 1.2, foe.z)) { m.tossCd = 0.25; return; } m.tossCd = cd + this.r() * 7; const lt = fd / 17; this.toss(m, Math.atan2(-(foe.x + foe.vx * lt - m.x), -(foe.z + foe.vz * lt - m.z)) + (this.r() - 0.5) * skill, (fd - 5) * 0.018); }
  /** A team with no humans thinks for a while, tries a wrong idea, then goes and gets it. */
  private rivals(t: number, bots: Man[]) {
    const T = this.teams[t], steal = this.mode === 'trust' && T.knows && T.leg >= SEALS, p = this.c.props[steal ? this.hunt.treasure : this.hint(t).prop], dec = this.c.props[T.decoy], thinking = !steal && T.since < T.think, boss = bots[0];
    for (const [k, m] of bots.entries()) { const lead = !k, side = k % 2 ? 1 : -1, row = Math.ceil(k / 2); this.snipe(m, 0.17, this.level === 'hard' ? 7 : this.level === 'normal' ? 12 : 20);
      if (thinking) { const f = lead ? front(dec) : { x: boss.x + 1.5 * side * row, z: boss.z + 1.2 * row }; if (T.since < 3.5) this.move(m, { ...IDLE, yaw: m.yaw }); else if (lead ? this.walk(m, f.x, f.z, 'dec' + dec.id, 0.6, 0.8) : this.walk(m, f.x, f.z, 'f' + Math.floor(this.t * 1.3 + k * 0.3), 1.2, 0.85)) this.face(m, dec.x, dec.z); }
      else { const f = front(p, lead ? 1.1 : 1.9), at = this.walk(m, f.x + (lead ? 0 : 0.6 * side * row), f.z, 'go' + p.id, 0.6, 0.94); if (at) { this.face(m, p.x, p.z); if (lead && m.soak <= 0) { m.hold += DT; if (m.hold > 1.3) { m.hold = 0; this.trySearch(m, p); return; } } } else m.hold = 0; } }
  }
  /** Nudges for a team that is stuck. A bot teammate says them, or the organisers do. */
  private coach(t: number, people: Man[], bots: Man[]) {
    const T = this.teams[t], h = this.hint(t), p = this.c.props[h.prop], who = bots[0]?.id ?? -1, say = (n: number, s: string) => { if (T.helped < n) { T.helped = n; this.ev.push(['say', who, s, t]); } }, bot = who >= 0;
    if (bot) { const near = Math.hypot(bots[0].x - people[0].x, bots[0].z - people[0].z); if (h.secret) { if (people.length < 2 && T.since > 1.5 && near < 14) say(1, h.secret); } else if (T.since > 1.5) say(1, pick(this.r, { photo: ['I know I have walked past that...', 'Look at the background, not the thing.'], steps: ['You count. I always lose count.', 'Use the compass at the top.'], count: ['Do not guess the number. Actually count.', 'I will not trust your maths.'], code: ['Give me a second... no, you do it.', 'It is just letters. We can do this.'], riddle: ['Say it out loud. It helps.', 'Think about what it does, not what it looks like.'], near: ['We need to check where all of them are.', 'The map in the corner helps.'], not: ['Cross them off one by one.', 'So which ones are left?'], split: ['Come closer, I will read you my half.'] }[h.type])); }
    const [a, b] = HELP[this.level].map(q => q * (this.mode === 'night' ? 0.62 : 1)), noun = p.num ? NOUN[p.kind] + 's' : NOUN[p.kind]; if (T.since > a) say(2, `${bot ? 'Bro, I think it is' : 'A little help: it is'} ${inZone(p.zone)}.`); if (T.since > b) say(3, bot ? `Wait, I see it! Follow me, it is the ${noun}!` : `Still stuck? Look for the ${noun}.`);
  }
  /** A watchman: walks his round, looks where his torch points, hears running feet, and gives chase. */
  private patrol(m: Man) {
    if (m.soak > 0) { m.wait = 1.2; m.goal = ''; this.move(m, { ...IDLE, yaw: m.yaw }); return; }
    let prey: Man | null = null, pd = 99; for (const q of this.men) { if (q.bot || q.guard || q.safe > 0 || Math.hypot(q.x - GATE.x, q.z - GATE.z) < GATE.r) continue; const dx = q.x - m.x, dz = q.z - m.z, d = Math.hypot(dx, dz); if (d >= pd) continue; let a = Math.atan2(-dx, -dz) - m.yaw; a = Math.abs(Math.atan2(Math.sin(a), Math.cos(a))); const seen = d < (m.alert > 0 ? 20 : 13) && a < (m.alert > 0 ? 1.4 : 0.55) && sees(this.c, m.x, m.y + 1.6, m.z, q.x, q.y + 1.2, q.z), heard = q.sprint && d < 7 || d < 1.8; if (seen || heard) { prey = q; pd = d; } }
    if (prey) { if (m.alert <= 0) { this.ev.push(['spotted', m.id, prey.id]); m.goal = ''; } m.alert = 3; m.seenX = prey.x; m.seenZ = prey.z;
      if (pd < 1.15 && Math.abs(prey.y - m.y) < 1.2) { this.left = Math.max(1, this.left - FINE); this.ev.push(['caught', prey.id, m.id, FINE]); prey.x = GATE.x + (this.r() - 0.5) * 3; prey.z = GATE.z + 1; prey.y = 0; prey.vx = prey.vy = prey.vz = 0; prey.hold = 0; prey.lock = 1.5; prey.safe = 6; prey.path = []; prey.goal = ''; m.alert = 0; m.wait = 3.5; m.goal = ''; return; } }
    if (m.alert > 0) { m.alert -= DT; const near = pd < 7 && !!prey; if (near) { this.face(m, prey!.x, prey!.z); m.goal = ''; this.move(m, { ...IDLE, yaw: Math.atan2(-(prey!.x - m.x), -(prey!.z - m.z)), mz: 1 }); if (Math.hypot(m.vx, m.vz) > 1.5) return; } if (this.walk(m, m.seenX, m.seenZ, 'chase' + Math.floor(this.t * 2.5), 0.8)) { m.alert = Math.min(m.alert, 1); this.r2 += DT; m.yaw += DT * 2.4; } return; }
    if (m.wait > 0) { m.wait -= DT; this.move(m, { ...IDLE, yaw: m.yaw + Math.sin(this.t * 1.3 + m.id) * DT * 1.1 }); return; }
    if (!m.goal.startsWith('rnd')) { const people = this.men.filter(q => !q.bot && !q.guard), q = people[Math.floor(this.r() * people.length)], l = this.c.props.filter(p => !p.y && Math.hypot(p.x - GATE.x, p.z - GATE.z) > 14 && Math.hypot(p.x - m.x, p.z - m.z) > 10 && (!q || Math.hypot(p.x - q.x, p.z - q.z) < 62)), p = pick(this.r, l.length ? l : this.c.props), f = front(p, 1.5); m.seenX = f.x; m.seenZ = f.z; this.walk(m, f.x, f.z, 'rnd' + p.id + '|' + Math.floor(this.t), 1); return; }
    if (this.walk(m, m.seenX, m.seenZ, m.goal, 1)) { m.goal = ''; m.wait = 1.5 + this.r() * 2.5; }
  }
  private partner(m: Man, me: Man, k: number) {
    const T = this.teams[m.team], p = this.c.props[this.hint(m.team).prop], close = Math.hypot(m.x - me.x, m.z - me.z); this.snipe(m, 0.16, 14, 11);
    if (!k && T.helped >= 3) { const f = front(p, 1.6); if (this.walk(m, f.x, f.z, 'help' + p.id, 0.7, 0.9)) this.face(m, p.x, p.z); return; }
    if (close > 3.2) { const s = k % 2 ? -1 : 1; this.walk(m, me.x + Math.sin(me.yaw) * 1.8 + 0.8 * s, me.z + Math.cos(me.yaw) * 1.8, 'me' + Math.floor(this.t * 1.6 + k * 0.3), 1.4, Math.min(1.05, close / 6)); } else { this.move(m, { ...IDLE, yaw: m.yaw }); this.face(m, me.x - Math.sin(me.yaw) * 6, me.z - Math.cos(me.yaw) * 6); }
  }
  /** What one person's paper says. With two or more humans on a team, a split hint really is split between them. */
  paper(m: Man): Hint { const h = this.hint(m.team); if (h.type !== 'split') return h; const people = this.men.filter(q => q.team === m.team && !q.bot); if (people.length < 2) return this.men.some(q => q.team === m.team && q.bot && !q.away && !q.guard) ? h : { ...h, secret: undefined, note: (h.secret ?? '').replace(/^My half says/, 'The other half says') }; const holder = people[this.teams[m.team].leg % people.length]; return m === holder ? { ...h, secret: undefined, note: 'Someone on your team has the other half. Ask them.' } : { ...h, secret: undefined, text: (h.secret ?? '').replace(/^My half says /, '').replace(/\.$/, ''), note: 'You have the missing half. Tell your team this word.' }; }
}
