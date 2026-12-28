import type { ShotKind } from '../../shared/seam.ts'

/** World size of each thing that flies. Pictures are art/towers/fx/<kind>.webp and point along +X, centred. */
export const shots: Record<ShotKind, [number, number]> = {
  jet: [100, 23], slush: [53, 50], spray: [119, 72], ladle: [132, 83], beam: [190, 24],
  icicle: [92, 26],  // a siphon beside a frost brazier
  cup: [38, 34],     // tea kettle
  hook: [84, 46],    // harpoon; its line back to the machine is drawn by the effects
  net: [120, 96],    // noodle catapult
  pulse: [160, 96],  // organ
  tide: [170, 110],  // a vault let go
  cube: [40, 38],    // thrown by a yeti in a tub
  pot: [62, 54],     // Mina's teapot
}
