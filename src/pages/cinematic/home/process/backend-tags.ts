import { schema } from '@/data/cinematic/home-schema';

import { type StackModule, tableUsers } from './backend-geometry';

/** What the tip says of a thing on the stack: its name, and a fact about it. */
const plural = (count: number, name: string) => count + ' ' + name + (count === 1 ? '' : 's');

type Info = readonly [name: string, fact: string];

export function moduleInfo(module: StackModule): Info {
  if (module.name === 'matching') return ['matching', 'used by 4 modules'];
  if (module.name === 'realtime') return ['realtime', 'the Socket.IO gateway'];
  const tables = module.tables.length ? plural(module.tables.length, 'table') : 'no tables';
  return [module.name.replace(/-/g, ' '), `${plural(module.routes, 'route')}, ${tables}`];
}

export const apiInfo = (module: StackModule): Info =>
  module.name === 'realtime'
    ? ['Socket.IO gateway', 'chat, typing, presence and notifications']
    : [module.name.replace(/-/g, ' '), plural(module.routes, 'route')];

export function tableInfo(index: number): Info {
  const users = tableUsers[index];
  const by = users.length === 1 ? users[0].replace(/-/g, ' ') : plural(users.length, 'module');
  return [schema.nodes[index][0], users.length ? 'used by ' + by : 'no module uses it directly'];
}
