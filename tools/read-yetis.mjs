// Reads every Mystic Yeti's traits from Sui's public mainnet node (read only) into two compact files.
import { writeFileSync } from 'node:fs';
const T = '0xb07b09b016d28f989b6adda8069096da0c0a0ff6490f6e0866858c023b061bee::mystic_yeti::MysticYeti', keys = { fur: 'Fur', eyes: 'Eyes', mouth: 'Mouth', head: 'Head Gear', clothes: 'Accessories', aura: 'Background Accessory', face: 'Face Pads' };
const words = Object.fromEntries(Object.keys(keys).map(k => [k, []])), list = [], ones = {}, ids = {}, seen = new Set(); let cursor = null, more = true;
const at = (k, v) => { const i = words[k].indexOf(v); return i < 0 ? words[k].push(v) - 1 : i; };
while (more) {
  const query = `{ objects(first:50${cursor ? `, after:"${cursor}"` : ''}, filter:{type:"${T}"}){ pageInfo{hasNextPage endCursor} nodes{ address asMoveObject{ contents{ json } } } } }`;
  const r = await (await fetch('https://graphql.mainnet.sui.io/graphql', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ query }) })).json();
  if (r.errors) throw new Error(JSON.stringify(r.errors[0]));
  for (const n of r.data.objects.nodes) { const j = n.asMoveObject.contents.json, m = Object.fromEntries(j.attributes.map.contents.map(a => [a.key.trim().replace(/\s+/g, ' '), String(a.value).trim()]));
    ids[j.number] = n.address; for (const k in m) seen.add(k);
    if (m.Fur) list.push([+j.number, ...Object.keys(keys).map(k => at(k, m[keys[k]] ?? 'None'))]); else ones[j.number] = m; }
  ({ hasNextPage: more, endCursor: cursor } = r.data.objects.pageInfo);
}
list.sort((a, b) => a[0] - b[0]);
writeFileSync('src/data/yetis.json', `{"words":${JSON.stringify(words)},\n"ones":${JSON.stringify(ones)},\n"list":[${list.map(l => JSON.stringify(l)).join(',\n')}]}\n`);
writeFileSync('public/data/yeti-ids.json', JSON.stringify(ids));
console.log(list.length, 'yetis and', Object.keys(ones).length, 'one-offs; trait names:', [...seen].join(', '));
