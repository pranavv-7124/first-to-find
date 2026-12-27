// One private room: who is in it, which team, and the match itself. Runs only on the server.
import { Game, IDLE, MODES, WATCH, type Ev, type In, type Level, type Mode, type Slot } from './game';
import { MAPS, type MapId } from './world';
export interface Member { id: number; name: string; team: number; tok: string; on: boolean; gone: number; man: number; ready: boolean; send: (m: unknown) => void; q: [number, In][]; ack: number; last: In; dry: number; ev: Ev[]; said: number }
const BOTS = ['Riya', 'Kabir', 'Tara', 'Arjun', 'Meera', 'Dev', 'Zoya', 'Ishan', 'Neha'], clean = (s: unknown, n: number) => String(s ?? '').replace(/[\u0000-\u001f\u007f-\u009f\u200b-\u200f\u202a-\u202e\u2060-\u2069]/g, '').replace(/\s+/g, ' ').trim().slice(0, n), r2 = (n: number) => Math.round(n * 100) / 100, num = (v: unknown, a: number, b: number) => typeof v === 'number' && Number.isFinite(v) ? Math.max(a, Math.min(b, v)) : 0;
export class Room {
  members: Member[] = []; state: 'lobby' | 'load' | 'play' | 'over' = 'lobby'; level: Level = 'normal'; mode: Mode = 'hunt'; map: MapId = 'campus'; size = 2; g: Game | null = null; seen = new Set<string>(); n = 0; since = 0; nextId = 1; emptySince = 0;
  constructor(public code: string, private now: () => number = Date.now, private seed: () => number = () => (Math.random() * 2 ** 31) | 0) { }
  get humans() { return this.members.filter(m => m.on).length; }
  get host() { return this.members.find(m => m.on)?.id ?? 0; }
  private count(t: number) { return this.members.filter(m => m.team === t).length; }
  join(m: Record<string, unknown>, tok: string, send: Member['send']): Member | string {
    if (Array.isArray(m.seen)) for (const k of m.seen.slice(0, 200)) if (typeof k === 'string' && k.length < 160 && this.seen.size < 4000) this.seen.add(k);
    const old = typeof m.tok === 'string' ? this.members.find(x => x.tok === m.tok) : undefined; if (old) { old.on = true; old.send = send; old.ready = false; old.q = []; old.ack = 0; old.ev = []; send({ t: 'hi', code: this.code, tok: old.tok, id: old.id }); this.back(old); this.tell(); return old; }
    if (this.members.length >= 8) return 'This room is full.'; let name = clean(m.name, 12) || 'Player'; for (let k = 2; this.members.some(x => x.name.toLowerCase() === name.toLowerCase()); k++) name = name.replace(/ \d$/, '').slice(0, 10) + ' ' + k;
    const team = this.count(0) <= this.count(1) ? 0 : 1; const me: Member = { id: this.nextId++, name, team, tok, on: true, gone: 0, man: -1, ready: false, send, q: [], ack: 0, last: IDLE, dry: 0, ev: [], said: 0 }; this.members.push(me); while (this.size < 4 && this.count(team) > this.size) this.size++; send({ t: 'hi', code: this.code, tok, id: me.id }); this.back(me); this.tell(); return me;
  }
  /** Someone arrived while a match is on: they take over a bot. */
  private back(m: Member) {
    if (!this.g || this.state === 'lobby') return; const g = this.g; if (this.state !== 'over' && (m.man < 0 || !g.men[m.man])) { const seat = g.men.find(q => q.bot && !q.guard && q.team === m.team && !this.members.some(x => x !== m && x.man === q.id)) ?? g.men.find(q => q.bot && !q.guard && !this.members.some(x => x !== m && x.man === q.id)); if (!seat) return; m.man = seat.id; if (g.mode === 'hunt') m.team = seat.team; } if (m.man < 0) return; const man = g.men[m.man]; man.bot = false; man.name = m.name; man.path = []; man.goal = ''; if (this.state === 'over') return; this.start(m); this.slots(); }
  leave(m: Member) { m.on = false; m.gone = this.now(); m.q = []; if (this.g && m.man >= 0 && this.g.men[m.man]) { this.g.men[m.man].bot = true; this.g.men[m.man].goal = ''; this.slots(); } if (this.state === 'lobby') this.members = this.members.filter(x => x !== m); this.tell(); }
  private get list(): Slot[] { return this.g!.men.map(m => ({ name: m.name, team: m.team, bot: m.bot, guard: m.guard })); }
  private all(x: unknown) { for (const m of this.members) if (m.on) m.send(x); }
  private slots() { this.all({ t: 'slots', slots: this.list }); if (this.state === 'play' && this.g!.phase === 'play') this.papers(); }
  tell() { this.all({ t: 'room', code: this.code, state: this.state, host: this.host, level: this.level, mode: this.mode, map: this.map, size: this.size, members: this.members.map(m => ({ id: m.id, name: m.name, team: m.team, on: m.on })) }); }
  private start(m: Member) { m.ready = false; m.send({ t: 'start', seed: this.g!.seed, level: this.level, mode: this.g!.mode, map: this.g!.c.map, slots: this.list, you: m.man }); }
  private go() {
    if (this.state === 'load' || this.state === 'play') return; this.members = this.members.filter(m => m.on); const slots: Slot[] = [], names = BOTS.filter(b => !this.members.some(m => m.name.toLowerCase() === b.toLowerCase())); const free = (n: number) => { this.members.forEach((m, i) => { m.man = i; slots.push({ name: m.name, team: 0, bot: false }); }); while (slots.length < n) slots.push({ name: names.shift()!, team: 0, bot: true }); };
    if (this.mode === 'trust') { free(Math.max(4, this.size * 2)); slots.forEach((s, i) => { s.team = i; }); } else if (this.mode === 'night') { free(2); slots.push(...WATCH((this.level === 'easy' ? 1 : 2) + (this.members.length > 3 ? 1 : 0))); }
    else for (const t of [0, 1]) { const mine = this.members.filter(m => m.team === t).slice(0, this.size); for (let i = 0; i < this.size; i++) { const m = mine[i]; if (m) m.man = slots.length; slots.push(m ? { name: m.name, team: t, bot: false } : { name: names.shift()!, team: t, bot: true }); } }
    if (this.seen.size > 3000) this.seen = new Set([...this.seen].slice(-1500)); this.g = new Game(this.seed(), this.level, this.seen, slots, false, { mode: this.mode, map: this.map }); for (const q of this.g.hunt.routes) for (const h of q) this.seen.add(h.key); this.state = 'load'; this.since = this.now(); for (const m of this.members) { m.q = []; m.ack = 0; m.ev = []; m.last = IDLE; this.start(m); } this.tell(); }
  private papers() { for (const m of this.members) if (m.on && m.man >= 0) this.paper(m); }
  private paper(m: Member) { const g = this.g!, man = g.men[m.man], { secret: _s, ...h } = g.paper(man); void _s; m.send({ t: 'h', leg: g.teams[man.team].leg, h }); }
  message(m: Member, x: Record<string, unknown>) {
    const boss = m.id === this.host; switch (x.t) {
      case 'set': if (this.state !== 'lobby') return; if (x.team === 0 || x.team === 1) { if (m.team !== x.team && this.count(x.team) < 4) { m.team = x.team; while (this.size < this.count(x.team)) this.size++; } } if (boss && (x.level === 'easy' || x.level === 'normal' || x.level === 'hard')) this.level = x.level; if (boss && (x.size === 2 || x.size === 3 || x.size === 4) && x.size >= Math.max(this.count(0), this.count(1))) this.size = x.size; if (boss && MODES.includes(x.mode as Mode)) this.mode = x.mode as Mode; if (boss && MAPS.includes(x.map as MapId)) this.map = x.map as MapId; this.tell(); return;
      case 'go': if (boss) this.go(); return;
      case 'lobby': if (boss && this.state === 'over') { this.state = 'lobby'; this.g = null; this.members = this.members.filter(q => q.on); this.members.forEach(q => { q.man = -1; }); this.tell(); } return;
      case 'ready': if (m.ready || !this.g) return; m.ready = true; m.q = []; m.ack = 0; if (this.state === 'play' && this.g.phase === 'play') this.paper(m); return;
      case 'c': { const s = clean(x.s, 120); if (!s || this.now() - m.said < 400) return; m.said = this.now(); for (const q of this.members) if (q.on && (x.all || q.team === m.team || this.state === 'lobby' || this.g?.mode !== 'hunt')) q.send({ t: 'c', man: m.man, name: m.name, team: m.team, s, all: !!x.all }); return; }
      case 'i': if (!Array.isArray(x.a) || this.state !== 'play' || !m.ready) return; for (const v of x.a.slice(0, 8)) { if (!Array.isArray(v)) continue; const seq = num(v[0], 0, 1e9), b = num(v[1], 0, 255) | 0; if (seq <= (m.q.length ? m.q[m.q.length - 1][0] : m.ack)) continue; m.q.push([seq, { mz: (b & 1 ? 1 : 0) - (b & 2 ? 1 : 0), mx: (b & 8 ? 1 : 0) - (b & 4 ? 1 : 0), jump: !!(b & 16), search: !!(b & 32), toss: !!(b & 64), run: !!(b & 128), yaw: num(v[2], -1e4, 1e4), pitch: num(v[3], -1.4, 1.4) }]); } if (m.q.length > 40) m.q.splice(0, m.q.length - 40); return;
    }
  }
  tick() {
    const t = this.now(); if (this.members.some(m => !m.on && t - m.gone > 90_000)) { this.members = this.members.filter(m => m.on || t - m.gone <= 90_000); this.tell(); } const g = this.g; if (!g) return;
    if (this.state === 'load') { const on = this.members.filter(m => m.on && m.man >= 0); if (on.some(m => !m.ready) && t - this.since < 45_000) { if (this.n++ % 10 === 0) this.all({ t: 'wait', who: on.filter(m => !m.ready).map(m => m.name) }); return; } this.state = 'play'; this.tell(); return; }
    if (this.state !== 'play') return; const ins: (In | undefined)[] = []; for (const m of this.members) { if (!m.on || m.man < 0) continue; const man = g.men[m.man]; if (m.q.length > 7 && g.phase === 'play') { const [s, i] = m.q.shift()!; m.ack = s; g.move(man, i); g.act(man, i); } const k = m.q.shift(); if (k) { m.ack = k[0]; m.last = k[1]; m.dry = 0; ins[m.man] = k[1]; } else ins[m.man] = ++m.dry < 10 ? { ...m.last, jump: false, toss: false } : { ...IDLE, yaw: m.last.yaw }; }
    g.step(ins); this.n++; let papers = false; for (const e of g.ev) { if (e[0] === 'go' || e[0] === 'found') papers = true; if (e[0] === 'jump' || e[0] === 'land' || e[0] === 'refill') continue; if (e[0] === 'peek') { const by = this.members.find(q => q.on && q.man === e[1]), of = g.men[e[2] as number]; if (by && g.phase === 'play') { const { secret: _s, ...h } = g.paper(of); void _s; by.send({ t: 'peek', man: of.id, last: g.teams[of.team].leg === g.legs, h }); } continue; } for (const m of this.members) { if (!m.on || m.man < 0) continue; if (e[0] === 'say' && e[3] !== g.men[m.man].team || e[0] === 'wrong' && e[1] !== m.man) continue; m.ev.push(e[0] === 'found' && e[1] !== g.men[m.man].team ? [e[0], e[1], e[2], -1] : e); } } g.ev.length = 0;
    if (g.phase === 'over') { this.snap(); this.state = 'over'; this.tell(); return; } if (papers) { this.snap(); this.papers(); return; } if (this.n % 3 === 0) this.snap();
  }
  private snap() {
    const g = this.g!, men = g.men.map(m => [r2(m.x), r2(m.y), r2(m.z), r2(m.vx), r2(m.vz), r2(m.yaw), (m.soak > 0 ? 1 : 0) + (m.sprint ? 2 : 0) + (m.alert > 0 ? 4 : 0)]), b = g.balloons.map(q => [q.n, q.by, r2(q.x), r2(q.y), r2(q.z)]), base = { t: 's', n: this.n, T: r2(g.t), p: g.phase, c: r2(g.count), m: men, b, l: g.teams.map(q => q.leg), w: g.winner, ...(g.mode === 'night' ? { left: r2(g.left) } : {}) };
    for (const m of this.members) { if (!m.on || !m.ready || m.man < 0) continue; const q = g.men[m.man], r4 = (v: number) => Math.round(v * 1e4) / 1e4; m.send({ ...base, k: m.ack, me: [r4(q.x), r4(q.y), r4(q.z), r4(q.vx), r4(q.vy), r4(q.vz), +q.ground, r2(q.soak), r2(q.lock), r4(q.wind), +q.sprint, q.balloons, r2(q.refill)], ...(m.ev.length ? { e: m.ev } : {}) }); m.ev = []; }
  }
}
