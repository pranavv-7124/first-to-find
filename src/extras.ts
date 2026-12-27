// The silly extras: shouts, dances, mystery boxes, punishments and the ghost. Rules only, no graphics.
import { front, inZone, pick, rng, sees, shuffle, type Prop } from './world';
import { makeHint, type Hint } from './hints';
import { DT, GATE, IDLE, type Game, type Man } from './game';

/** What the number keys 1 to 8 do. */
export const SHOUTS = ['Over here!', 'Too slow!', 'Arre, hurry up!', 'Nice try!', 'Who farted?', 'It was not me!', 'Dance', 'Laugh'] as const, DANCE = 6;
export const ITEMS = ['samosa', 'smoke', 'fake', 'bucket', 'clock'] as const; export type Item = (typeof ITEMS)[number];
export const ITEM: Record<Item, [string, string]> = { samosa: ['Speed samosa', 'Run like the canteen is closing'], smoke: ['Smoke bomb', 'Nobody can see through it'], fake: ['Fake clue', 'Swaps a rival\'s clue for a lie'], bucket: ['Giant balloon', 'Your next throw soaks everything'], clock: ['Extra time', '25 more seconds for everyone'] };
/** What the wheel can land on. Losers carry it through the next round. */
export const CURSES = ['head', 'squeak', 'back', 'ice', 'hic', 'tiny'] as const; export type Curse = (typeof CURSES)[number];
export const CURSE: Record<Curse, [string, string]> = { head: ['Giant head', 'has a giant head next round'], squeak: ['Squeaky shoes', 'squeaks with every step next round'], back: ['Backwards legs', 'walks backwards for the first 40 seconds'], ice: ['Butter shoes', 'slides about like it is ice for a minute'], hic: ['Hiccups', 'has hiccups all through the next round'], tiny: ['Shrunk', 'is tiny next round'] };
export const BACK = 40, ICE = 60;

/** Mystery boxes lying around in the hunts. */
export class Loot {
  spots: { x: number; z: number; up: boolean; t: number }[] = []; smokes: { x: number; z: number; t: number }[] = [];
  constructor(public g: Game) {
    const r = rng(g.seed ^ 0x10073), c = g.c, n = g.nav, ok = (x: number, z: number) => Math.abs(x) < 80 && Math.abs(z) < 57 && !!n.free[n.cell(x, z)];
    for (const p of shuffle(r, c.props.filter(p => p.out && !p.y))) { const f = front(p, 3.4); if (!ok(f.x, f.z) || !ok(f.x + 0.8, f.z) || !ok(f.x - 0.8, f.z) || Math.hypot(f.x - GATE.x, f.z - GATE.z) < 14 || this.spots.some(s => Math.hypot(s.x - f.x, s.z - f.z) < 20)) continue; this.spots.push({ x: f.x, z: f.z, up: true, t: 0 }); if (this.spots.length === 10) break; }
  }
  get pool(): Item[] { const m = this.g.mode; return m === 'night' ? ['samosa', 'smoke', 'smoke', 'clock'] : m === 'haunt' ? ['samosa', 'bucket', 'bucket', 'clock'] : ['samosa', 'smoke', 'fake', 'bucket']; }
  /** Can `a` see `b` past walls and smoke? */
  veil(x0: number, z0: number, x1: number, z1: number) { const dx = x1 - x0, dz = z1 - z0, L = dx * dx + dz * dz || 1; return this.smokes.some(s => { const k = Math.max(0, Math.min(1, ((s.x - x0) * dx + (s.z - z0) * dz) / L)); return Math.hypot(x0 + dx * k - s.x, z0 + dz * k - s.z) < 3.4; }); }
  step() {
    const g = this.g; for (const s of this.smokes) s.t -= DT; this.smokes = this.smokes.filter(s => s.t > 0);
    this.spots.forEach(s => { if (!s.up) { if ((s.t -= DT) <= 0) s.up = true; return; } for (const m of g.men) if (!m.guard && !m.item && !(m.spook! > 0) && m.y < 1.2 && Math.hypot(m.x - s.x, m.z - s.z) < 1.1) { s.up = false; s.t = 38; m.item = pick(g.r, this.pool); m.held = 3 + g.r() * 9; g.ev.push(['loot', m.id, ITEMS.indexOf(m.item)]); return; } });
    for (const m of g.men) if (m.bot && m.item && !m.away) { m.held! -= DT; const foe = g.men.some(q => q.team !== m.team && Math.hypot(q.x - m.x, q.z - m.z) < 9); if (m.held! < 0 && (m.item === 'samosa' || m.item === 'clock' || m.item === 'fake' || foe || m.held! < -30)) this.use(m); }
  }
  use(m: Man) {
    const g = this.g, k = m.item; if (!k || m.soak > 0 || m.spook! > 0) return; m.item = null; g.ev.push(['used', m.id, ITEMS.indexOf(k)]);
    if (k === 'samosa') m.fast = 8; else if (k === 'smoke') this.smokes.push({ x: m.x, z: m.z, t: 9 }); else if (k === 'bucket') m.big = true; else if (k === 'clock') g.more(25);
    else { const teams = g.teams.map((_, i) => i).filter(i => i !== m.team).sort((a, b) => g.teams[b].leg - g.teams[a].leg || +g.men.some(q => q.team === b && !q.bot) - +g.men.some(q => q.team === a && !q.bot)), t = teams[0], people = g.men.some(q => q.team === t && !q.bot); if (people) { const h = this.lie(t); if (h) g.ev.push(['fake', t, m.id, JSON.stringify(h)]); } else g.teams[t].since -= 16; }
  }
  /** A clue that looks right and points at something silly. */
  private lie(t: number): Hint | null { const g = this.g, real = g.hint(t).prop; for (let i = 0; i < 60; i++) { const p = pick(g.r, g.c.props), h = p.id === real ? null : makeHint(g.c, p, pick(g.r, ['riddle', 'near', 'steps', 'code'] as const), g.r, 0); if (h) return { ...h, key: 'fake' }; } return null; }
  mask() { return this.spots.reduce((a, s, i) => a + (s.up ? 1 << i : 0), 0); }
}

export const SPOOK = 10, REST = 24, SCARE = 15, ACCUSE = 25;
/** Haunted: everyone looks for the treasure together, and one of them is the ghost. */
export class Haunt {
  ghost = -1; private mind: { goal: Prop | null; t: number; sus: number }[] = [];
  constructor(public g: Game, ghost: number) { this.ghost = ghost; g.men.forEach((m, i) => { m.ghost = i === ghost; m.spook = 0; m.rest = 26; m.acc = 1; this.mind.push({ goal: null, t: 12 + g.r() * 14, sus: 0 }); }); }
  toggle(m: Man) { const g = this.g; if (!m.ghost || g.t < 5 || m.soak > 0) return; if (m.spook! > 0) { if (m.spook! < SPOOK - 1) this.fade(m); return; } if (m.rest! > 0) return; m.spook = SPOOK; m.hold = 0; g.ev.push(['spook', r1(m.x), r1(m.z)]); this.witness(m); }
  fade(m: Man) { m.spook = 0; m.rest = REST; this.g.ev.push(['fade', r1(m.x), r1(m.z)]); this.witness(m); }
  /** Bots who watch it happen put two and two together. */
  private witness(m: Man) { const g = this.g; for (const q of g.men) if (q.bot && !q.ghost && q.acc! > 0 && Math.hypot(q.x - m.x, q.z - m.z) < 11 && g.r() < 0.35 && sees(g.c, q.x, q.y + 1.6, q.z, m.x, m.y + 1, m.z)) { if (!m.bot) { if (g.t > 50) this.mind[q.id].sus = 4; } else { const p = [...g.c.props].sort((a, b) => Math.hypot(a.x - m.x, a.z - m.z) - Math.hypot(b.x - m.x, b.z - m.z))[0]; g.ev.push(['say', q.id, `I saw it! ${inZone(p.zone)[0].toUpperCase()}${inZone(p.zone).slice(1)}! Who was over there?`, 0]); } return; } }
  /** The person right in front of you, if you want to point a finger. */
  suspect(m: Man): Man | null { let b: Man | null = null, bd = 3.2; const fx = -Math.sin(m.yaw), fz = -Math.cos(m.yaw); for (const q of this.g.men) { const dx = q.x - m.x, dz = q.z - m.z, d = Math.hypot(dx, dz); if (q === m || q.spook! > 0 || d > bd || (dx * fx + dz * fz) / (d || 1) < 0.75) continue; b = q; bd = d; } return b; }
  accuse(m: Man, q = this.suspect(m)) { const g = this.g; if (!q || m.acc! < 1 || m.spook! > 0 || m.soak > 0 || g.t < 15) return; m.acc = 0; if (q.ghost) { g.ev.push(['accused', m.id, q.id, 1]); this.done(0, m.id); } else { g.left = Math.max(1, g.left - ACCUSE); g.ev.push(['accused', m.id, q.id, 0]); } }
  done(w: number, id: number) { const g = this.g; g.phase = 'over'; g.winner = w; g.ev.push(['ghost', this.ghost]); g.ev.push(['win', w, id < 0 ? this.ghost : id, g.hunt.treasure]); }
  step() {
    const g = this.g, G = g.men[this.ghost]; for (const m of g.men) m.safe = Math.max(0, m.safe - DT); if (G.spook! > 0) { if ((G.spook! -= DT) <= 0) this.fade(G); else for (const q of g.men) if (q !== G && q.safe <= 0 && Math.hypot(q.x - G.x, q.z - G.z) < 1.35 && Math.abs(q.y - G.y) < 1.4 && Math.hypot(q.x - GATE.x, q.z - GATE.z) > GATE.r) { g.left = Math.max(1, g.left - SCARE); g.ev.push(['scared', q.id, SCARE]); Object.assign(q, { x: GATE.x + (g.r() - 0.5) * 3, z: GATE.z + 1, y: 0, vx: 0, vy: 0, vz: 0, hold: 0, lock: 1.5, safe: 8, path: [], goal: '' }); this.fade(G); break; } } else G.rest = Math.max(0, G.rest! - DT);
    for (const m of g.men) { const k = this.mind[m.id]; if (k.sus > 0 && (k.sus -= DT) <= 0 && m.bot && m.acc! > 0) this.accuse(m, G); }
  }
  /** What a bot does when it is not leading the way. Everyone wanders off now and then, so being alone proves nothing. */
  bot(m: Man, lead: Man | null, k: number) {
    const g = this.g, b = this.mind[m.id]; b.t -= DT;
    if (m.ghost) { const prey = g.men.filter(q => q !== m && q.safe <= 0 && Math.hypot(q.x - GATE.x, q.z - GATE.z) > GATE.r + 2).sort((p, q) => +p.bot - +q.bot || Math.hypot(p.x - m.x, p.z - m.z) - Math.hypot(q.x - m.x, q.z - m.z))[0], d = prey ? Math.hypot(prey.x - m.x, prey.z - m.z) : 99;
      if (m.spook! > 0) { if (prey) g.walk(m, prey.x, prey.z, 'boo' + Math.floor(g.t * 2.5), 0.4); return; }
      if (m.rest! <= 0 && prey && d < 34 && (d > 11 || !sees(g.c, m.x, m.y + 1.6, m.z, prey.x, prey.y + 1.4, prey.z)) && g.r() < DT * 0.25) { this.toggle(m); return; } }
    if (b.t <= 0) { b.goal = b.goal ? null : pick(g.r, g.c.props.filter(p => !p.y)); b.t = b.goal ? 10 + g.r() * 9 : 16 + g.r() * 18; m.goal = ''; }
    if (b.goal || !lead) { const p = b.goal ??= pick(g.r, g.c.props.filter(p => !p.y)), f = front(p, 1.5); if (g.walk(m, f.x, f.z, 'w' + p.id, 0.8, 0.8)) g.face(m, p.x, p.z); return; }
    const d = Math.hypot(m.x - lead.x, m.z - lead.z), s = k % 2 ? -1 : 1; if (d > 3.4) g.walk(m, lead.x + Math.sin(lead.yaw) * (1.8 + k * 0.7) + 0.9 * s, lead.z + Math.cos(lead.yaw) * (1.8 + k * 0.7), 'me' + Math.floor(g.t * 1.6 + k * 0.3), 1.4, Math.min(1.05, d / 6)); else { g.move(m, { ...IDLE, yaw: m.yaw }); g.face(m, lead.x - Math.sin(lead.yaw) * 6, lead.z - Math.cos(lead.yaw) * 6); }
  }
}
const r1 = (n: number) => Math.round(n * 10) / 10;

/** Points for each person after a round of Game Night. */
export function points(g: Game): number[] {
  if (g.winner < 0) return g.men.map(() => 0);
  if (g.mode === 'hunt') return g.men.map(m => m.team === g.winner ? 10 : Math.min(6, g.teams[m.team].leg * 2));
  if (g.mode === 'trust') { const order = g.teams.map((_, i) => i).filter(i => i !== g.winner).sort((a, b) => g.teams[b].leg - g.teams[a].leg); return g.men.map(m => m.team === g.winner ? 10 : [6, 4, 3, 2][order.indexOf(m.team)] ?? 1); }
  if (g.mode === 'night') return g.men.map(m => m.guard ? 0 : g.winner === 0 ? 8 : g.teams[0].leg);
  if (g.mode === 'haunt') return g.men.map(m => m.ghost ? g.winner ? 10 : 2 : g.winner ? 2 : 7);
  return g.men.map(m => { const s = g.ph!.stats[m.id]; return m.hunter ? g.winner ? 10 : Math.min(8, s.got * 3) : m.out ? Math.min(5, Math.floor(s.out / 45)) : 10; });
}
/** Who has to spin the wheel: whoever did worst in the round. If real people and bots share last place, a real person spins. */
export function loser(g: Game, r: () => number): number { if (g.winner < 0 || g.mode === 'night' && !g.winner) return -1; const p = points(g), l = g.men.filter(m => !m.guard), low = Math.min(...l.map(m => p[m.id])), last = l.filter(m => p[m.id] === low), real = last.filter(m => !m.bot), all = real.length ? real : last; if (low >= 10) return -1; return all[Math.floor(r() * all.length)].id; }
