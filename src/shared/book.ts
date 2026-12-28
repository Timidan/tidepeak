// All 5,555 real yetis with the traits written on Sui.
import book from '../data/yetis.json' with { type: 'json' };
import type { BossKind, Traits } from './seam.ts';

const words = book.words as Record<string, string[]>, keys = ['fur', 'eyes', 'mouth', 'head', 'clothes', 'aura', 'face'] as const, list = book.list as number[][], ones = book.ones as Record<string, Record<string, string>>;
const read = (row: number[]) => Object.fromEntries([['id', row[0]], ...keys.map((k, i) => [k, words[k][row[i + 1]]])]) as unknown as Traits;
const bare = (id: number, one: string): Traits => ({ id, fur: 'None', eyes: 'Normal', mouth: 'None', head: 'None', clothes: 'None', aura: 'None', face: 'None', one });
const at = new Map(list.map((r, i) => [r[0], i]));
export const COUNT = 5555, WALKING = list.length;
/** A yeti by its number. The one-of-a-kind ones carry their name in `one`. */
export const yeti = (id: number): Traits | null => at.has(id) ? read(list[at.get(id)!]) : ones[id] ? bare(id, ones[id]['Mystic Yeti'] ?? 'Frozen Yeti') : null;
/** The n-th ordinary yeti, for crowds. */
export const nth = (n: number) => read(list[n % list.length]);
export const BOSS_IDS: Record<BossKind, number> = { volcanic: 1630, jackfrost: 5501, bubble: 758, phantom: 3661, diamond: 2384, matrix: 529, slime: 2924, queen: 3569, zeues: 4796, origami: 824, legend: 17, dam: 0 };
export const bossOf = (k: BossKind): Traits => k === 'dam' ? bare(0, 'The Great Dam') : yeti(BOSS_IDS[k])!;
/** The 43 one-of-a-kind yetis who aren't bosses. One of them turns up in every fight. */
export const RARE = Object.keys(ones).map(Number).filter(id => ones[id]['Mystic Yeti'] && !Object.values(BOSS_IDS).includes(id));
