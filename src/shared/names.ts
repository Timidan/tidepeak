// Every name and line the player reads about the rules. The words say what a thing does, never more.
import type { BossKind, BuildingKind, CaptainKind, CardKind, ClimberKind, GoodKind, LevelId, SupplyKind, TowerKind, TrapKind, TuneKind } from './seam.ts';

export const TOWERS: Record<TowerKind, { name: string; does: string; finals: [[string, string], [string, string]] }> = {
  siphon: { name: 'Bamboo siphon', does: 'Rapid jets at one yeti', finals: [['Pressure needle', 'Goes through everyone in a line'], ['Split nozzle', 'Three jets at once']] },
  mortar: { name: 'Slush mortar', does: 'Splashes a crowd', finals: [['Avalanche bowl', 'Knocks a crowd downhill'], ['Glacier lobber', 'Leaves ice on the road']] },
  bell: { name: 'Copper steam bell', does: 'Pushes back and shows the hidden', finals: [['Resonance bell', 'Rung yetis soak up more water'], ['Sub-bass drum', 'Stops everyone near for a moment']] },
  wheel: { name: 'Sluice wheel', does: 'Sprays and earns shards in running water', finals: [['Hydro turbine', 'Earns double and pumps water uphill'], ['Mist cannon', 'A wide, slowing spray']] },
  bathhouse: { name: 'Walrus bathhouse', does: 'Two attendants block the road', finals: [['Tusked guards', 'Attendants ride armoured walruses'], ['Soaking spa', 'Attendants cool all around them']] },
  brazier: { name: 'Frost brazier', does: 'Chills the air and the water beside it', finals: [['Permafrost core', 'Freezes wet yetis solid'], ['Aurora prism', 'Joins another brazier with a freezing beam']] },
  kettle: { name: 'Tea kettle', does: 'Cups bounce between three yetis', finals: [['Oolong chain', 'Cups bounce six times'], ['Chamomile cloud', 'Nobody it hits can be reheated']] },
  harpoon: { name: 'Cetus harpoon', does: 'Pulls yetis back and flyers down', finals: [['Tidal reel', 'Drags yetis into the water'], ['Deep-sea anchor', 'Holds a boss for three seconds']] },
  organ: { name: 'Coral organ', does: 'A cooling wave on every fourth beat', finals: [['Vinyl deck', 'Slows everyone near to the music'], ['Glacier choir', 'Three machines beside it play along']] },
  vault: { name: 'Walrus vault', does: 'Stores water. Tap to let it go', finals: [['Blob dam', 'Stores twice as much'], ['Epoch geyser', 'Throws its water up to the ledges']] },
  prism: { name: 'Seal prism', does: 'Freezes three yetis at half heat', finals: [['Multi-sig beam', 'Ties five together'], ['Zero-knowledge veil', 'Hides your helpers from the heat']] },
  noodle: { name: 'Noodle catapult', does: 'Nets flyers and tangles feet', finals: [['Ramen snare', 'Caught flyers stay rooted'], ['Broth deluge', 'Covers the road in broth']] },
};
export const CARDS: Record<CardKind, [string, string]> = {
  flashFreeze: ['Flash freeze', 'Turning a valve traps wet yetis in ice. Wheels stop for 6 seconds.'], steamToSnow: ['Steam to snow', 'When a yeti boils your water away, the steam falls as snow behind it.'],
  tuskBowling: ['Tusk bowling', 'Bathhouse attendants arrive inside giant snowballs.'], kettleShrapnel: ['Kettle shrapnel', 'Teacups break on their last bounce and leave slippery pieces.'],
  bassQuake: ['Bass quake', 'Every organ wave shakes flyers out of the sky.'], upwardSiphon: ['Upward siphon', 'Idle siphons pour water into dry channels.'],
  mirrorPuddles: ['Mirror puddles', 'Slush freezes into mirrors that bounce jets around corners.'], walrusOverflow: ['Walrus overflow', 'A full vault sprays mist that mends your helpers.'],
  cetusUndertow: ['Cetus undertow', 'A harpoon leaves its line on the road. Runners trip on it.'], chillEcho: ['Chill echo', 'Every bell ring comes back a second time.'],
  tubVolley: ['Tub volley', 'Every fifth yeti in a tub throws an ice cube at the road.'], boilingBackfire: ['Boiling backfire', 'An overheated machine cools the furnace that did it.'],
};
export const SUPPLIES: Record<SupplyKind, [string, string]> = {
  portableWeir: ['Spare gate', 'Drop it in a channel to hold water, then let it burst.'], bucketBrigade: ['Bucket brigade', 'Six yetis run across the road with buckets.'], bathMat: ['Cedar bath mat', 'Every attendant gets back up.'],
  glacierMirror: ['Glacier mirror', 'An ice copy of one machine for 12 seconds.'], corkPlug: ['Cork plug', 'Shuts a vent or a crack for 20 seconds.'], chilledLadle: ['Chilled ladle', "Your captain's big move is ready again."],
};
export const TRAPS: Record<TrapKind, [string, string]> = { stickyRice: ['Sticky rice mat', 'Holds feet for 3 seconds.'], teaStand: ['Cold tea stand', 'Hot yetis stop for a drink.'], soapstone: ['Soapstone slab', 'Sends yetis sliding downhill.'], iceGrate: ['Ice grate', 'Goes in a channel. Freezes whoever is dragged in.'] };
export const CAPTAINS: Record<CaptainKind, { name: string; does: string; move: [string, string] }> = {
  lofi: { name: 'Lofi', does: 'Splashes with a giant ladle', move: ['The Pop', 'Bursts up from the ground as a cold geyser'] }, tashi: { name: 'Tashi the bathkeeper', does: 'Lays steam mats that slow and soothe', move: ['Grand soak', 'Turns the road into a calm hot spring'] },
  bram: { name: 'Bram the walrus tamer', does: 'Charges yetis on a snow walrus', move: ['Tusk stampede', 'Three walruses plough up from the bottom'] }, sora: { name: 'Sora the bell striker', does: 'Strikes in time with the music', move: ['Beat drop', 'The music stops, then one great wave'] },
  kael: { name: 'Kael the water engineer', does: 'Carries a valve and tops up the channels', move: ['Flash flood', 'Every channel runs at double strength'] }, mina: { name: 'Mina the tea master', does: 'Throws teapots that bounce', move: ['Kettle storm', 'Cooling tea rains on the whole terrace'] },
};
export const CLIMBERS: Record<ClimberKind, [string, string]> = {
  walker: ['Ember walker', 'Climbs at an easy pace'], boilover: ['Boil-over', 'Boils thin jets away. Use slush or deep water'], sprinter: ['Plug sprinter', 'Fast, and takes 3 from the well'], boulder: ['Boulder hat', 'Slush bounces off its hat'], glider: ['Glider', 'Flies over helpers and water'],
  wraith: ['Steam wraith', 'Hidden until a bell or a prism finds it'], furnace: ['Furnace carrier', 'Overheats machines it passes'], sponge: ['Sponge', 'Drinks water and grows. Keep its road dry'], blower: ['Dry-wind blower', 'Blows the water back up'], cinder: ['Cinder swarm', 'Fifteen tiny ones at once'],
  stack: ['Stack-o-yetis', 'Falls into three when cooled'], mini: ['Little one', 'Quick, and one of three'], medic: ['Hot-spring medic', 'Heats the others up again'], skater: ['Slipstream skater', 'Faster on wet ground'], mirror: ['Mirror coat', 'Throws straight jets back'],
};
export const BOSSES: Record<BossKind, [string, string]> = {
  volcanic: ['Volcanic', 'Dries the channels he crosses'], jackfrost: ['Jack Frost', 'Freezes your best machine. Tap it twice'], bubble: ['Bubble', 'Its bubble takes the first 15 hits'], phantom: ['Phantom', 'Turns to steam every 5 seconds'], diamond: ['Diamond', 'Jets glance off'], matrix: ['Matrix', 'Swaps places with whoever leads'],
  slime: ['Slime', 'Leaves hot ooze that slows your captain'], queen: ['Queen', 'Everyone near her runs'], zeues: ['Zeues', 'His lightning turns your valves'], origami: ['Origami', 'Folds flat for every third shot'], legend: ['Sui Legend', 'Sends a wave that throws your helpers back'], dam: ['The Great Dam', 'Breaks the machines it passes'],
};
export const LEVELS: Record<LevelId, [string, string]> = {
  cork: ['The Cork Terrace', 'One valve, two roads'], glass: ['The Glass Aqueducts', 'Tap a floor plug to drop a waterfall'], baths: ['The Boiling Baths', 'Send cold water over a vent before it blows'], drydock: ['The Walrus Drydock', 'The tide comes in, and the rudder swings'],
  cistern: ['The Seal Cistern', 'Cool three beside a lock to break it'], whirl: ['The Cetus Whirlpool', 'Tap the rim to move its cold ring'], cascade: ['The DeepBook Cascade', 'Tap the scale when it balances'], dam: ['The Great Dam', 'It breaks what you build. Build higher'],
};
export const VILLAGE: Record<BuildingKind, [string, string]> = {
  tubs: ['Cedar tubs', 'Room for more bosses to stay'], lanterns: ['Copper lanterns', 'Light the village, and earn a little more frost'], noodles: ['Noodle stall', 'Opens the noodle catapult'], falls: ['Waterfall', 'Opens the walrus vault'],
  teahouse: ['Tea house', 'Captains come to stay'], workshop: ['Workshop', 'Opens the seal prism'], porch: ['Music porch', 'Opens the coral organ and the jukebox'], lookout: ['Lookout', 'See who climbs in the next three waves'],
};
export const TUNES: Record<TuneKind, string> = { keys: 'Warm keys', harp: 'Mountain harp', drums: 'Water drums', bass: 'Deep bass', bells: 'Ice bells', flute: 'Cedar flute', shaker: 'Rice shaker', crackle: 'Record crackle' };
/** name, what it looks like, price in $LOFI */
export const GOODS: Record<GoodKind, [string, string, number]> = {
  goldWater: ['Golden water', 'Your channels run gold at the edges', 3000], festivalDecks: ['Festival decks', 'Flags and paper lamps on every machine', 2500], jadeTubs: ['Jade tubs', 'Cooled yetis soak in carved jade', 2000],
  snowLanterns: ['Snow lanterns', 'Lamps of packed snow around the village', 1200], koiPond: ['Koi pond', 'A pond with real koi in the village', 1500], goldRecord: ['Gold record', 'A golden record on the jukebox', 1000],
};
/** One line for each level's own rule, shown once. */
export const TWISTS: Record<LevelId, string> = {
  cork: 'Half way up, the old ice cork bursts: twice the water.', glass: 'Tap a floor plug and the bridge empties onto the road below.', baths: 'Vents blow steam in your eyes. Run water over them first.',
  drydock: 'The tide comes in every second wave. Keep the rudder wet and it stays shut.', cistern: 'Cool three yetis at a lock at once and it opens.', whirl: 'The pool pulls hardest on its tallest ring. Tap it to move the ring.',
  cascade: 'When the two pans are level, strike the scale.', dam: 'The dam cracks as it walks. Its water is yours too.',
};
