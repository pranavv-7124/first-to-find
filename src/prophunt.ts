// Prop Hunt: hiders turn into objects, hunters throw water balloons, and everybody makes rude noises. No graphics in here.
import { an, front, inZone, LIM, NOUN, nameOf, pick, rng, sees, shuffle, COLORS, type Campus, type Color, type Kind, type Prop } from './world';
import { DT, IDLE, type Balloon, type Game, type In, type Man, type Slot } from './game';
export const HIDE = 25, HUNT = 210, TAUNTS = 10;
export const FEVERS = ['dj', 'swap', 'giant', 'hiccup'] as const; export type Fever = (typeof FEVERS)[number];
const LASTS: Record<Fever, number> = { dj: 7, swap: 1, giant: 11, hiccup: 9 };
/** Objects a person can turn into. */
export const BODIES: Kind[] = ['bench', 'bin', 'pot', 'board', 'postbox', 'scooter', 'table', 'matka', 'cannon', 'speaker', 'crate', 'vending', 'arcade', 'popcorn', 'icecream', 'anchor', 'booth', 'skeleton', 'mirror', 'armour', 'trunk', 'nagara', 'cooler', 'globe', 'desk', 'swing', 'drums', 'rack', 'throne', 'telescope', 'bed'];
export interface Thing { n: number; what: 'decoy' | 'peel'; x: number; y: number; z: number; face: number; kind: Kind; color: Color | null; by: number; t: number }
export interface Stat { taunts: number; wrong: number; got: number; slips: number; fooled: number; out: number; swaps: number; heckled?: number }
const OUCH = ['Ow! I am a real {}.', 'Excuse me, I am just @.', 'I have a family of {}s at home!', 'My lawyer will hear about this.', 'I was sleeping!', 'Do I look like a person to you?', 'Hit me again and I will scream.', 'Sir, this is @.', 'I pay taxes!', 'Water? On @? In this economy?'];
export const crew = (r: () => number, names: { name: string; bot: boolean }[], last: string[] = []): Slot[] => { const n = names.length >= 6 ? 2 : 1, order = shuffle(r, names.map((_, i) => i)).sort((a, b) => +last.includes(names[a].name) - +last.includes(names[b].name)), h = order.slice(0, n); return names.map((s, i) => ({ ...s, team: h.includes(i) ? 1 : 0 })); };

/** Fill every corner of the place with more objects to hide among. The same seed gives everybody the same objects. */
export function furnish(c: Campus, want = c.props.length) {
  const r = rng(c.seed ^ 0x2f6b91), S = c.solids, from = c.props.filter(p => !p.y && BODIES.includes(p.kind)), foot = new Map(from.map(p => { const s = S.find(q => q.mat === 'none' && Math.abs(q.x - p.x) < 0.01 && Math.abs(q.z - p.z) < 0.01), t = Math.abs(Math.sin(p.yaw)) > 0.7; return [p, s ? { hw: (t ? s.d : s.w) / 2, hd: (t ? s.w : s.d) / 2, h: s.h } : null]; })), zone = (x: number, z: number) => c.zones.find(o => x > o.x0 && x < o.x1 && z > o.z0 && z < o.z1);
  const open = (x: number, z: number, w: number, d: number, gap: number, twin?: Prop) => Math.abs(x) < LIM.x - 1.6 - w && Math.abs(z) < LIM.z - 1.6 - d && Math.hypot(x, z - 57) > 11 && !(c.map === 'mela' && Math.hypot(x - 69.5, z - 40) < 8) /* inside the well of death */ && !(c.map === 'hills' && z < -45 && z > -56) /* the railway track */ && !S.some(s => s.y + s.h / 2 > 0.1 && s.y - s.h / 2 < 2.2 && !(twin && s.mat === 'none' && Math.hypot(s.x - twin.x, s.z - twin.z) < 0.01) && Math.abs(x - s.x) < s.w / 2 + w + gap && Math.abs(z - s.z) < s.d / 2 + d + gap) && !c.bushes.some(b => Math.hypot(b.x - x, b.z - z) < Math.max(w, d) + 0.9) && !c.rocks.some(b => Math.hypot(b.x - x, b.z - z) < Math.max(w, d) + 0.8) && !c.trees.some(b => Math.hypot(b.x - x, b.z - z) < Math.max(w, d) + 1.2);
  const here = new Map<string, Prop[]>(); for (const p of from) here.set(p.zone, [...here.get(p.zone) ?? [], p]); const areas = c.zones.filter(z => here.has(z.name)), size = areas.map(z => Math.sqrt((z.x1 - z.x0) * (z.z1 - z.z0))), all = size.reduce((a, b) => a + b, 0);
  for (let n = 0, i = 0; n < want && i < want * 60; i++) {
    let q = 0; for (let u = r() * all; q < areas.length - 1 && (u -= size[q]) > 0;) q++; const Z = areas[q], p = pick(r, here.get(Z.name)!), f = foot.get(p); if (!f) continue; const twin = r() < 0.4, yaw = twin ? p.yaw : Math.floor(r() * 4) * Math.PI / 2, t = Math.abs(Math.sin(yaw)) > 0.7, w = t ? f.hd : f.hw, d = t ? f.hw : f.hd, k = (r() < 0.5 ? 1 : -1) * (2 * f.hw + 0.16 + r() * 0.2);
    const x = twin ? p.x + Math.cos(yaw) * k : Z.x0 + 1 + r() * (Z.x1 - Z.x0 - 2), z = twin ? p.z - Math.sin(yaw) * k : Z.z0 + 1 + r() * (Z.z1 - Z.z0 - 2); if (zone(x, z) !== Z || !open(x, z, w, d, 1.9, twin ? p : undefined)) continue;
    c.props.push({ id: c.props.length, kind: p.kind, color: p.color && (r() < 0.6 ? p.color : pick(r, COLORS)), zone: Z.name, x, z, yaw, num: p.kind === 'trunk' ? 7 : undefined, r: p.r, out: p.out, y: 0, more: true }); S.push({ x, y: f.h / 2, z, w: w * 2, h: f.h, d: d * 2, mat: 'none', hit: true, inn: false }); n++;
  }
}

export class PropHunt {
  things: Thing[] = []; fever: Fever | '' = ''; feverT = 0; stats: Stat[]; private n = 0; private deck: Fever[] = []; private next = HIDE + 32; private said: number[] = []; private brain: { x: number; z: number; face: number; t: number; q: number; hop: number; look: number; seen: number }[] = [];
  constructor(public g: Game) {
    const c = g.c, r = g.r; this.stats = g.men.map(() => ({ taunts: 0, wrong: 0, got: 0, slips: 0, fooled: 0, out: 0, swaps: 0 })); this.deck = shuffle(r, [...FEVERS]);
    const spots = shuffle(r, c.props.filter(p => p.out && !p.y && Math.hypot(p.x, p.z - 58) > 26 && (f => this.free(f.x, f.z))(front(p, 1.6)))); let k = 0, h = 0; const lives = 2;
    for (const m of g.men) { m.out = false; m.hunter = m.team === 1; m.lives = lives; m.slip = m.boost = 0; m.decoys = 2; m.peels = 3; m.face = 0; m.dis = null; if (m.hunter) { m.x = (h++ - 0.5) * 1.6; m.z = 58; m.balloons = 5; } else { const p = spots[k++ % spots.length], f = front(p, 1.6); m.x = f.x; m.z = f.z; m.yaw = m.face = p.yaw; if (!g.remote) this.become(m, this.any(), true); } this.said.push(HIDE + 8 + r() * 12); this.brain.push({ x: m.x, z: m.z, face: 0, t: 0, q: -1, hop: 0, look: 0, seen: -1 }); }
  }
  get hiding() { return this.g.men.filter(m => !m.hunter && !m.out); }
  get early() { return this.g.t < HIDE; }
  private any(): Prop { const l = this.g.c.props.filter(p => BODIES.includes(p.kind)); return pick(this.g.r, l); }
  private become(m: Man, p: { kind: Kind; color: Color | null }, quiet = false) { m.dis = [p.kind, p.color]; if (!quiet) this.g.ev.push(['morph', m.id]); }
  /** Buttons that are not in the movement stream. */
  do(m: Man, k: string) {
    const g = this.g; if (g.phase !== 'play') return; if (m.out) { if (k === 'taunt' && g.t - (this.stats[m.id].heckled ?? -9) > 3) { this.stats[m.id].heckled = g.t; g.ev.push(['crowd', m.id, Math.floor(g.r() * 4)]); } return; } if (m.hunter || m.slip! > 0) return; if (k === 'taunt') { if (m.lock > 0) return; m.lock = 1.2; this.taunt(m); this.stats[m.id].taunts++; }
    else if (k === 'decoy' && m.decoys! > 0 && m.dis) { m.decoys!--; this.drop('decoy', m); } else if (k === 'peel' && m.peels! > 0) { m.peels!--; this.drop('peel', m); }
  }
  private drop(what: Thing['what'], m: Man) { this.things.push({ n: this.n++, what, x: m.x, y: m.y, z: m.z, face: m.face!, kind: m.dis?.[0] ?? 'bin', color: m.dis?.[1] ?? null, by: m.id, t: 0 }); this.g.ev.push(['drop', m.id]); }
  private taunt(m: Man, k = Math.floor(this.g.r() * TAUNTS)) { this.said[m.id] = this.g.t + (19 + this.g.r() * 9) * (1 - 0.6 * Math.min(1, Math.max(0, this.g.t - HIDE) / HUNT)); // bellies get worse as time runs out
    this.g.ev.push(['taunt', r1(m.x), r1(m.y), r1(m.z), k]); for (const b of this.g.men) if (b.hunter && b.bot && this.brain[b.id].seen < 0 && Math.hypot(b.x - m.x, b.z - m.z) < 80 && this.g.r() < 0.95) { const q = this.brain[b.id], e = Math.min(9, 2.5 + Math.hypot(b.x - m.x, b.z - m.z) * 0.2); q.x = m.x + (this.g.r() - 0.5) * 2 * e; q.z = m.z + (this.g.r() - 0.5) * 2 * e; q.t = 5; q.q = -2; } }
  act(m: Man, i: In) {
    const g = this.g; if (m.out) { m.near = -1; return; } if (m.hunter) { m.near = -1; if (i.toss && !this.early && m.slip! <= 0) g.toss(m, i.yaw, i.pitch); return; }
    const a = g.aimed(m, i.pitch), ok = a && BODIES.includes(a.kind) && !(m.dis && m.dis[0] === a.kind && m.dis[1] === a.color); m.near = ok ? a.id : -1; if (i.search && ok && m.lock <= 0 && !g.remote) { m.lock = 0.8; this.stats[m.id].swaps++; this.become(m, a); }
  }
  /** Did this balloon reach something that matters? */
  touch(b: Balloon): 'man' | 'thing' | '' { for (const m of this.hiding) if (Math.hypot(m.x - b.x, m.z - b.z) < (this.fever === 'giant' ? 1.4 : 0.85) && b.y < m.y + 1.9) return 'man'; for (const p of this.g.c.props) if (b.y < p.y + 1.5 && Math.hypot(p.x - b.x, p.z - b.z) < Math.min(1, p.r * 0.5)) return 'thing'; for (const t of this.things) if (t.what === 'decoy' && b.y < t.y + 1.6 && Math.hypot(t.x - b.x, t.z - b.z) < 0.8) return 'thing'; return ''; }
  land(b: Balloon) {
    const g = this.g, by = g.men[b.by]; if (!by.hunter) return; let got = false; for (const m of this.hiding) { if (Math.hypot(m.x - b.x, m.y + 0.7 - b.y, m.z - b.z) > (this.fever === 'giant' ? 2.3 : 1.75) || m.boost! > 1.2) continue; got = true; if (--m.lives! > 0) { m.boost = 4; this.become(m, this.any(), true); g.ev.push(['hurt', m.id, by.id]); } else this.catch(m, by); }
    if (got) return; const d = this.things.findIndex(t => t.what === 'decoy' && Math.hypot(t.x - b.x, t.z - b.z) < 1.6); if (d >= 0) { const t = this.things.splice(d, 1)[0]; this.stats[t.by].fooled++; by.slip = 1.1; g.ev.push(['fooled', by.id, t.by, r1(t.x), r1(t.y), r1(t.z)]); return; }
    let near: Prop | null = null, nd = 1.5; for (const p of g.c.props) { const q = Math.hypot(p.x - b.x, p.z - b.z); if (q < nd && Math.abs(p.y + 0.7 - b.y) < 1.8) { nd = q; near = p; } } if (near) { this.stats[by.id].wrong++; by.soak = 1.3; g.ev.push(['innocent', near.id, by.id, pick(g.r, OUCH).split('{}').join(NOUN[near.kind]).split('@').join(an(NOUN[near.kind]))]); }
  }
  private catch(m: Man, by: Man) { const g = this.g; this.stats[m.id].out = g.t; this.stats[by.id].got++; m.out = true; m.dis = null; m.near = -1; m.vx = m.vz = m.boost = 0; g.ev.push(['busted', m.id, by.id]); const l = this.hiding; if (!l.length) this.end(1); else if (l.length === 1) g.ev.push(['lastone', l[0].id]); }
  private end(w: number) { const g = this.g; g.phase = 'over'; g.winner = w; g.left = Math.max(0, g.left); for (const m of this.hiding) this.stats[m.id].out = g.t; g.ev.push(['awards', JSON.stringify(this.awards())]); g.ev.push(['win', w, w ? g.men.find(m => m.hunter)!.id : this.hiding[0].id, 0]); }
  awards(): [string, string][] {
    const g = this.g, o: [string, string][] = [], top = (k: Exclude<keyof Stat, 'heckled'>, title: string, say: (n: number) => string, min = 1) => { let b = -1; this.stats.forEach((s, i) => { if (s[k] >= min && (b < 0 || s[k] > this.stats[b][k])) b = i; }); if (b >= 0) o.push([title, `${g.men[b].name}, ${say(this.stats[b][k])}`]); }, x = (n: number, w: string) => `${n} ${w}${n > 1 ? 's' : ''}`;
    top('out', 'Best Actor', n => `hidden for ${Math.floor(n / 60)}:${String(Math.floor(n % 60)).padStart(2, '0')}`, 40); top('wrong', 'Enemy of Furniture', n => `attacked ${x(n, 'innocent object')}`); top('got', 'Sherlock', n => `caught ${x(n, 'person').replace('persons', 'people')}`); top('taunts', 'Loudest Bottom', n => `${x(n, 'rude noise')} on purpose`); top('slips', 'Banana King', n => `made hunters slip ${n > 1 ? n + ' times' : 'once'}`); top('fooled', 'Master of Lies', n => `fooled hunters with ${x(n, 'decoy')}`); top('swaps', 'Identity Crisis', n => `changed body ${n} times`, 3); return o;
  }
  /** One 60th of a second, on the server or alone. */
  step() {
    const g = this.g, live = g.t > HIDE; g.left = HIDE + HUNT - g.t; if (g.left <= 0) { g.left = 0; this.end(0); return; }
    for (const m of g.men) { if (m.bot && !m.away && !m.out) { if (m.hunter) this.seeker(m); else this.hider(m); if (g.phase !== 'play') return; } }
    if (live) { for (const m of this.hiding) if (g.t > this.said[m.id]) this.taunt(m);
      if (this.fever && (this.feverT -= DT) <= 0) this.fever = ''; if (g.t > this.next) { this.next = g.t + 38; this.fever = this.deck.pop() ?? 'dj'; if (!this.deck.length) this.deck = shuffle(g.r, [...FEVERS]); this.feverT = LASTS[this.fever]; g.ev.push(['fever', this.fever]); if (this.fever === 'swap') for (const m of this.hiding) this.become(m, this.any(), true); }
      if (this.fever === 'hiccup') for (const m of this.hiding) if (m.ground && Math.floor(this.feverT * 0.7 + m.id * 0.37) !== Math.floor((this.feverT + DT) * 0.7 + m.id * 0.37)) { m.vy = 4.2; m.ground = false; g.ev.push(['hic', r1(m.x), r1(m.y), r1(m.z)]); } }
    for (const t of this.things) { t.t += DT; if (t.what === 'decoy' && live && Math.floor(t.t / 8) !== Math.floor((t.t - DT) / 8)) g.ev.push(['taunt', r1(t.x), r1(t.y), r1(t.z), 0]); if (t.what === 'peel') for (const m of g.men) if (m.hunter && m.slip! <= 0 && m.ground && Math.hypot(m.x - t.x, m.z - t.z) < 0.6 && t.t < 1e6) { t.t = 1e7; m.slip = 1.7; const v = Math.max(5, Math.hypot(m.vx, m.vz) * 1.25), a = Math.hypot(m.vx, m.vz) > 0.5 ? Math.atan2(m.vx, m.vz) : g.r() * 6.28; m.vx = Math.sin(a) * v; m.vz = Math.cos(a) * v; this.stats[t.by].slips++; g.ev.push(['slip', m.id, t.by]); } } this.things = this.things.filter(t => t.t < 1e6);
  }
  private free(x: number, z: number) { const n = this.g.nav; return Math.abs(x) < 82 && Math.abs(z) < 60 && !!n.free[n.cell(x, z)]; }
  private hider(m: Man) {
    const g = this.g, b = this.brain[m.id], r = g.r, foe = g.men.filter(q => q.hunter).sort((p, q) => Math.hypot(p.x - m.x, p.z - m.z) - Math.hypot(q.x - m.x, q.z - m.z))[0], fd = foe && !this.early ? Math.hypot(foe.x - m.x, foe.z - m.z) : 99; b.t -= DT;
    const spot = (far = false) => { for (let k = 0; k < 40; k++) { const p = pick(r, g.c.props); if (p.y || p.num && p.kind !== 'trunk' || Math.hypot(p.x - m.x, p.z - m.z) > 45 && k < 25 || far && Math.hypot(p.x - (foe?.x ?? 0), p.z - (foe?.z ?? 0)) < 16) continue; const a = r() * 6.28, d = 1.7 + r() * 1.4, x = p.x + Math.cos(a) * d, z = p.z + Math.sin(a) * d; if (!this.free(x, z)) continue; b.x = x; b.z = z; b.face = p.yaw; b.q = p.id; b.t = 16 + r() * 26; m.goal = ''; return; } b.t = 3; };
    if (b.q < 0 || b.t <= 0 && fd > 17) spot(); if (m.boost! > 3.9) { spot(true); if (m.peels! > 0) this.do(m, 'peel'); }
    if (fd < 9 && m.decoys! > 0 && r() < DT * 0.05) this.do(m, 'decoy'); if (fd > 6 && fd < 25 && r() < DT * 0.02) this.do(m, 'taunt');
    const p = g.c.props[b.q]; if (p && !this.early && fd < 7 && m.boost! <= 0 && Math.hypot(b.x - m.x, b.z - m.z) < 6) { g.move(m, { ...IDLE, yaw: m.yaw }); return; } // freeze and hope
    if (g.walk(m, b.x, b.z, 'h' + b.q + '|' + Math.round(b.x), 0.45, 0.95)) { m.face = b.face; if (p && BODIES.includes(p.kind) && m.lock <= 0 && (m.dis?.[0] !== p.kind || m.dis?.[1] !== p.color)) { m.lock = 1; this.become(m, p, true); } }
  }
  private seeker(m: Man) {
    const g = this.g, b = this.brain[m.id], r = g.r, skill = g.level === 'easy' ? 0.85 : g.level === 'hard' ? 2.5 : 1.5; b.t -= DT; m.tossCd -= DT; if (this.early || m.slip! > 0 || m.soak > 0) { g.move(m, { ...IDLE, yaw: m.yaw }); return; }
    // spot anyone who moves, or who stands suspiciously close
    let prey: Man | null = null, pd = 12; for (const q of this.hiding) { const d = Math.hypot(q.x - m.x, q.z - m.z); if (d > pd) continue; const mv = Math.hypot(q.vx, q.vz) > 1.2 || this.fever === 'dj' || this.fever === 'giant'; if (!(mv && r() < DT * 0.8 * skill || d < 4 && r() < DT * 0.15 * skill || b.seen === q.id && r() > DT * 0.9)) continue; if (!sees(g.c, m.x, m.y + 1.6, m.z, q.x, q.y + 0.8, q.z, 0.6)) continue; pd = d; prey = q; }
    b.seen = prey?.id ?? -1; if (prey) { b.x = prey.x; b.z = prey.z; b.t = 4; b.q = -2; }
    if (prey && pd < 12 && m.tossCd <= 0) { m.tossCd = 1.7 + r() * 1.4; this.lob(m, prey.x + prey.vx * pd / 17, prey.z + prey.vz * pd / 17, pd, 0.24 / skill); }
    if (b.t <= 0 || b.q === -1) { for (let k = 0; k < 30; k++) { const p = pick(r, g.c.props); if (p.y || p.id === b.look || Math.hypot(p.x - m.x, p.z - m.z) > 40 && k < 20) continue; const f = front(p, 3.4); b.x = this.free(f.x, f.z) ? f.x : front(p).x; b.z = this.free(f.x, f.z) ? f.z : front(p).z; b.q = b.look = p.id; b.t = 14; m.goal = ''; break; } }
    if (g.walk(m, b.x, b.z, 's' + b.q + '|' + Math.round(b.x) + ',' + Math.round(b.z), prey ? 4 : 0.8, 0.85)) { const p = b.q >= 0 ? g.c.props[b.q] : null; if (p) { g.face(m, p.x, p.z); if (m.tossCd <= 0 && r() < 0.3) { m.tossCd = 2; this.lob(m, p.x, p.z, Math.hypot(p.x - m.x, p.z - m.z), 0.05); b.t = 0.6; } else if (b.t > 1.4) b.t = 1.4; } else { m.yaw += DT * 1.8; if (b.t > 2) b.t = 2; } }
  }
  private lob(m: Man, x: number, z: number, d: number, miss: number) { this.g.toss(m, Math.atan2(-(x - m.x), -(z - m.z)) + (this.g.r() - 0.5) * miss * 2, Math.max(-0.5, (d - 7.5) * 0.022)); }
  // ---- what travels to each player's screen
  pack() { return { f: this.fever, m: this.g.men.map(m => [m.dis ? BODIES.indexOf(m.dis[0]) : -1, m.dis?.[1] ? COLORS.indexOf(m.dis[1]) : -1, Math.round(m.face! * 100) / 100, m.lives, m.decoys, m.peels]), d: this.things.map(t => [t.n, t.what === 'decoy' ? 1 : 0, r1(t.x), r1(t.y), r1(t.z), Math.round(t.face * 100) / 100, BODIES.indexOf(t.kind), t.color ? COLORS.indexOf(t.color) : -1]) }; }
  unpack(p: ReturnType<PropHunt['pack']>, at: (i: number) => number) { this.fever = p.f; p.m.forEach((q, i) => { const m = this.g.men[at(i)]; if (!m) return; const k = q[0]! < 0 ? null : BODIES[q[0]!], c = q[1]! < 0 ? null : COLORS[q[1]!]; if (!k) m.dis = null; else if (!m.dis || m.dis[0] !== k || m.dis[1] !== c) m.dis = [k, c]; if (at(i)) m.face = q[2]!; m.lives = q[3]!; m.decoys = q[4]!; m.peels = q[5]!; }); this.things = p.d.map(t => ({ n: t[0], what: t[1] ? 'decoy' : 'peel', x: t[2], y: t[3], z: t[4], face: t[5], kind: BODIES[t[6]] ?? 'bin', color: t[7] < 0 ? null : COLORS[t[7]], by: 0, t: 0 })); }
}
const r1 = (n: number) => Math.round(n * 100) / 100; void inZone; void nameOf;
