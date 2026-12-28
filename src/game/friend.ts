// Playing with a friend. A small relay sends both phones the same taps at the same turn, and since the rules always give the same game from the same taps, both see one fight.
import type { CaptainKind, Command, LevelId, Save, Shell, TowerKind } from '../shared/seam.ts';
import type { Player } from '../sim/sim.ts';

const STEPS = 3, RELAY: string = import.meta.env.VITE_RELAY ?? '';
export interface Begin { level: LevelId; seed: number; who: Player; captain: CaptainKind; mate: CaptainKind; crew: number[]; machines: TowerKind[] }
type Heard = { friend?: Shell['friend']; begin?: Begin; paused?: boolean; fast?: boolean; note?: string; alone?: true /* the line itself went down */ };

export const canPlay = () => !!RELAY;
export class Friend {
  private ws: WebSocket; private turns = new Map<number, [Command, Player][]>(); private latest = 0; private code = ''; who: Player = 0;
  constructor(save: Save, code: string | undefined, hear: (h: Heard) => void) {
    this.ws = new WebSocket(RELAY); const me = { captain: save.captain, crew: save.crew, machines: save.machines };
    this.ws.onopen = () => this.say(code ? { join: code, ...me } : { start: true, ...me });
    this.ws.onerror = () => hear({ friend: null, note: 'The line to your friend is down. Try again in a moment.' });
    this.ws.onclose = () => { if (this.code) hear({ friend: { code: this.code, state: 'gone' }, alone: true }); };
    this.ws.onmessage = e => { const m = JSON.parse(e.data);
      if (m.code) hear({ friend: { code: this.code = m.code, state: 'waiting' } }); else if (m.here) hear({ friend: { code: this.code = m.here, state: 'here' } });
      else if (m.no) { this.code = ''; hear({ friend: null, note: m.no === 'code' ? 'No game has that code. Ask your friend to read it out again.' : 'Too many games are on right now. Try again in a moment.' }); this.ws.close(); }
      else if (m.begin) { this.turns.clear(); this.latest = 0; this.who = m.begin.who; hear({ begin: m.begin }); }
      else if (m.turn !== undefined) { this.latest = m.turn + 1; if (m.do.length) this.turns.set(m.turn, m.do); }
      else if ('paused' in m) hear({ paused: m.paused }); else if ('fast' in m) hear({ fast: m.fast }); else if ('gone' in m) hear({ friend: { code: this.code, state: 'gone' } });
      else if ('apart' in m) hear({ note: 'Your two games no longer match. Start this level again together.' }); };
  }
  say(what: object) { if (this.ws.readyState === 1) this.ws.send(JSON.stringify(what)); }
  /** Steps already allowed but not played yet. */
  ahead(steps: number) { return this.latest * STEPS - steps; }
  /** The taps both phones play at this step. */
  taps(steps: number) { const turn = steps / STEPS, got = this.turns.get(turn) ?? []; this.turns.delete(turn); return got; }
  check(steps: number, mark: () => string) { if (steps % 150 === 0) this.say({ mark: [steps / STEPS, mark()] }); }
  leave() { this.code = ''; this.ws.close(); }
}
