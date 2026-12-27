// The player's side of an online match: sends what you press, keeps your own movement instant, and glides everyone else between server updates.
import { DT, Game, IDLE, type Ev, type In, type Level, type Mode, type Setup, type Slot } from './game';
import { ITEMS } from './extras';
import type { PropHunt } from './prophunt';
import type { MapId } from './world';
import type { Hint } from './hints';
export interface Info { code: string; state: string; host: number; level: Level; mode: Mode | 'party'; now: Mode; round: [number, number] | null; map: MapId; size: number; bots: boolean; members: { id: number; name: string; team: number; on: boolean; seat: boolean }[] }
/** What the server says between rounds. */
export interface After { rows: [string, number, number, boolean][]; round: [number, number] | null; next: [Mode, MapId] | null; in: number; wheel: [string, number] | null }
type Snap = { n: number; T: number; p: Game['phase']; c: number; m: number[][]; b: number[][]; l: number[]; w: number; left?: number; lt?: number; sm?: number[][]; ph?: ReturnType<PropHunt['pack']>; k: number; me: number[]; e?: Ev[] };
export interface Hooks { after(a: After): void; fake(by: string, h: Hint): void; room(i: Info): void; start(seed: number, level: Level, slots: Slot[], setup: Setup): void; peek(man: number, h: Hint, last: boolean): void; slots(s: Slot[]): void; hint(h: Hint, leg: number): void; chat(name: string, s: string, team: number, all: boolean): void; wait(who: string[]): void; error(why: string): void; lost(trying: boolean): void }
export class Net {
  ws: WebSocket | null = null; id = 0; tok = ''; code = ''; info: Info | null = null; toL: number[] = []; myTeam = 0; you = 0; live = false; ping = 0; private snaps: Snap[] = []; private off = 1e9; private pend: [number, In][] = []; private out: number[][] = []; private seq = 0; private evs: Ev[] = []; ex = 0; ey = 0; ez = 0; private closed = false; private tries = 0; private name = ''; private seen: string[] = []; private timer = 0;
  constructor(private hk: Hooks) { }
  send(m: unknown) { if (this.ws?.readyState === 1) this.ws.send(JSON.stringify(m)); }
  open(name: string, code: string, seen: string[]) { this.name = name; this.code = code; this.seen = seen.slice(-120); this.closed = false; this.dial(); }
  private dial() {
    const ws = this.ws = new WebSocket(`${location.protocol === 'https:' ? 'wss' : 'ws'}://${location.host}/ws`); let up = false; ws.onopen = () => { ws.send(JSON.stringify({ t: 'join', code: this.code, name: this.name, tok: this.tok || undefined, seen: this.seen })); clearInterval(this.timer); this.timer = window.setInterval(() => this.send({ t: 'p', at: performance.now() }), 3000); };
    ws.onmessage = e => { const m = JSON.parse(e.data as string); if (m.t === 'hi') { up = true; this.tries = 0; this.id = m.id; this.tok = m.tok; this.code = m.code; this.hk.lost(false); return; } if (m.t === 'err') { this.closed = true; ws.close(); this.hk.error(m.why); return; } this.take(m); };
    ws.onclose = () => { if (this.ws !== ws || this.closed) return; clearInterval(this.timer); if (!this.tok || !up && ++this.tries > 8) { this.closed = true; this.hk.error(this.tok ? 'Lost the connection to the room.' : 'Could not reach the game server. Try again in a minute.'); return; } this.hk.lost(true); setTimeout(() => { if (!this.closed) this.dial(); }, 700 + this.tries * 600); };
  }
  close() { this.closed = true; clearInterval(this.timer); this.ws?.close(); this.ws = null; this.live = false; this.info = null; this.tok = ''; }
  private take(m: Record<string, never> & { t: string }) {
    const x = m as unknown as Record<string, unknown>; switch (m.t) {
      case 'p': this.ping = performance.now() - (x.at as number); return; case 'room': this.info = x as unknown as Info; this.hk.room(this.info); return; case 'wait': this.hk.wait(x.who as string[]); return; case 'c': this.hk.chat(x.name as string, x.s as string, x.team === (this.info?.members.find(q => q.id === this.id)?.team ?? 0) ? 0 : 1, !!x.all); return;
      case 'start': { const s = x.slots as Slot[]; this.you = x.you as number; this.myTeam = s[this.you].team; this.live = false; this.snaps = []; this.off = 1e9; this.pend = []; this.out = []; this.seq = 0; this.evs = []; this.ex = this.ey = this.ez = 0; const order = [this.you, ...s.map((_, i) => i).filter(i => i !== this.you && s[i].team === this.myTeam), ...s.map((_, i) => i).filter(i => s[i].team !== this.myTeam)]; this.toL = []; order.forEach((id, k) => { this.toL[id] = k; }); this.setup = { mode: x.mode as Mode, map: x.map as MapId }; this.hk.start(x.seed as number, x.level as Level, this.local(s), this.setup); return; }
      case 'slots': if (this.toL.length) this.hk.slots(this.local(x.slots as Slot[])); return; case 'after': this.hk.after(x as unknown as After); return; case 'fake': this.hk.fake(x.by as string, x.h as Hint); return; case 'peek': this.hk.peek(this.toL[x.man as number], x.h as Hint, !!x.last); return; case 'h': this.hk.hint(x.h as Hint, x.leg as number); return;
      case 's': { if (!this.live) return; const s = x as unknown as Snap, at = performance.now() / 1000 - s.n / 60; this.off = this.off > 1e8 ? at : at < this.off ? this.off + (at - this.off) * 0.3 : this.off + (at - this.off) * 0.01; this.snaps.push(s); if (this.snaps.length > 40) this.snaps.shift(); if (s.e) this.evs.push(...s.e); this.fix = s; return; }
    }
  }
  private setup: Setup = { mode: 'hunt', map: 'campus' };
  private local(s: Slot[]) { const o: Slot[] = []; s.forEach((q, i) => { o[this.toL[i]] = { ...q, team: this.tm(q.team) }; }); return o; }
  get first() { return this.snaps.length > 0; } placed(g: Game) { this.settle(g); return true; }
  private fix: Snap | null = null; private tm = (t: number) => this.setup.mode === 'trust' ? this.toL[t] : this.setup.mode === 'prop' ? t : t === this.myTeam ? 0 : 1; ready() { this.live = true; this.send({ t: 'ready' }); }
  /** Which character each person wears must match on every screen. */
  looks(g: Game) { this.toL.forEach((l, s) => { if (g.men[l]) g.men[l].look = s; }); }
  /** One 60th of a second. Your own move happens now; the server confirms it later. */
  step(g: Game, i: In) {
    this.settle(g); const me = g.men[0]; if (g.phase !== 'play') i = { ...IDLE, yaw: i.yaw, pitch: i.pitch }; this.seq++; this.pend.push([this.seq, i]); if (this.pend.length > 120) this.pend.shift(); this.out.push([this.seq, (i.mz > 0 ? 1 : 0) | (i.mz < 0 ? 2 : 0) | (i.mx < 0 ? 4 : 0) | (i.mx > 0 ? 8 : 0) | (i.jump ? 16 : 0) | (i.search ? 32 : 0) | (i.toss ? 64 : 0) | (i.run ? 128 : 0), Math.round(i.yaw * 1e4) / 1e4, Math.round(i.pitch * 1e3) / 1e3]); if (this.out.length >= 2) { this.send({ t: 'i', a: this.out }); this.out = []; }
    // step with exactly what the server will use
    i.yaw = Math.round(i.yaw * 1e4) / 1e4; g.t += DT; g.move(me, i); if (g.phase === 'play') g.act(me, i); g.fly(); const f = Math.exp(-DT * 11); this.ex *= f; this.ey *= f; this.ez *= f;
  }
  private settle(g: Game) {
    const s = this.fix; if (!s) return; this.fix = null; const me = g.men[0], q = s.me, x = me.x, y = me.y, z = me.z; g.phase = s.p; g.count = s.c; g.t = s.T; s.l.forEach((l, t) => { g.teams[this.tm(t)].leg = l; }); if (s.left !== undefined) g.left = s.left; if (s.ph) g.ph?.unpack(s.ph, i => this.toL[i]); if (g.ph) { me.slip = q[13]; me.boost = q[14]; me.hunter = !!q[15]; me.team = q[15] ? 1 : 0; me.out = !!q[16]; } else { me.spook = q[17]; me.rest = q[18]; me.ghost = !!q[19]; me.item = q[20] < 0 ? null : ITEMS[q[20]]; me.fast = q[21]; me.acc = q[22]; me.big = !!q[24]; } me.dance = q[23]; if (g.loot && s.lt !== undefined) { g.loot.spots.forEach((p, i) => { p.up = !!(s.lt! & 1 << i); }); g.loot.smokes = (s.sm ?? []).map(p => ({ x: p[0], z: p[1], t: p[2] })); } this.pend = this.pend.filter(p => p[0] > s.k); [me.x, me.y, me.z, me.vx, me.vy, me.vz] = q; me.ground = !!q[6]; me.soak = q[7]; me.lock = q[8]; me.wind = q[9]; me.sprint = !!q[10]; me.balloons = q[11] - this.pend.filter(p => p[1].toss).length; me.refill = q[12]; if (me.balloons < 0) me.balloons = 0; const e = g.ev.length; for (const [, i] of this.pend) g.move(me, i); g.ev.length = e;
    const dx = x - me.x, dy = y - me.y, dz = z - me.z; if (Math.hypot(dx, dy, dz) < 2.5) { this.ex += dx; this.ey += dy; this.ez += dz; } else this.ex = this.ey = this.ez = 0;
  }
  /** Things that happened, in this player's terms: you are 0 and your team is team 0. */
  events(): Ev[] { const o: Ev[] = [], L = (v: string | number) => (v as number) < 0 ? -1 : this.toL[v as number]; for (const e of this.evs) switch (e[0]) { case 'found': case 'win': o.push([e[0], this.tm(e[1] as number), L(e[2]), e[3]]); break; case 'wrong': o.push([e[0], L(e[1]), e[2], e[3]]); break; case 'say': o.push([e[0], L(e[1]), e[2]]); break; case 'toss': if (L(e[1])) o.push([e[0], L(e[1])]); break; case 'shout': case 'loot': case 'used': case 'scared': o.push([e[0], L(e[1]), e[2]]); break; case 'doused': case 'ghost': o.push([e[0], L(e[1])]); break; case 'accused': o.push([e[0], L(e[1]), L(e[2]), e[3]]); break; case 'soaked': case 'spotted': case 'hurt': case 'busted': case 'slip': o.push([e[0], L(e[1]), L(e[2])]); break; case 'morph': case 'drop': case 'loud': case 'lastone': o.push([e[0], L(e[1])]); break; case 'crowd': o.push([e[0], L(e[1]), e[2]]); break; case 'innocent': o.push([e[0], e[1], L(e[2]), e[3]]); break; case 'fooled': o.push([e[0], L(e[1]), L(e[2]), e[3], e[4], e[5]]); break; case 'caught': o.push([e[0], L(e[1]), L(e[2]), e[3]]); break; default: o.push(e); } this.evs = []; return o; }
  /** Put everyone else where they were a tenth of a second ago, smoothly. */
  glide(g: Game, delay = 0.11): { x: number; y: number; z: number; big?: boolean }[] {
    const S = this.snaps; if (!S.length) return []; const at = (performance.now() / 1000 - this.off - delay) * 60; let a = S[0], b = S[S.length - 1]; for (let i = S.length - 1; i >= 0; i--) if (S[i].n <= at) { a = S[i]; b = S[Math.min(S.length - 1, i + 1)]; break; } const k = b.n > a.n ? Math.max(0, Math.min(1, (at - a.n) / (b.n - a.n))) : 0, mix = (p: number, q: number) => p + (q - p) * k;
    a.m.forEach((p, s) => { const l = this.toL[s], m = g.men[l], q = b.m[s]; if (!l || !m) return; const far = Math.hypot(p[0] - q[0], p[2] - q[2]) > 4; m.x = far ? q[0] : mix(p[0], q[0]); m.y = mix(p[1], q[1]); m.z = far ? q[2] : mix(p[2], q[2]); m.vx = mix(p[3], q[3]); m.vz = mix(p[4], q[4]); let d = q[5] - p[5]; d = Math.atan2(Math.sin(d), Math.cos(d)); m.yaw = p[5] + d * k; m.soak = q[6] & 1 ? 1 : 0; m.sprint = !!(q[6] & 2); m.dance = q[6] & 64 ? 1 : 0; if (l) { m.spook = q[6] & 128 ? 1 : 0; m.fast = q[6] & 256 ? 1 : 0; } m.alert = q[6] & 4 ? 1 : 0; if (g.ph) { m.hunter = !!(q[6] & 8); m.team = m.hunter ? 1 : 0; m.slip = q[6] & 16 ? 1 : 0; m.out = !!(q[6] & 32); } });
    return a.b.filter(p => p[1] !== this.you).map(p => { const q = b.b.find(o => o[0] === p[0]) ?? p; return { x: mix(p[2], q[2]), y: mix(p[3], q[3]), z: mix(p[4], q[4]), big: !!p[5] }; });
  }
}
