/** Pack dialog icons (assets.json `item-*` sprites) per item id. Checked by tests/itemIcons.test.ts. */
/** Icon sprite per valuable / quest item (DND-64); unlisted valuables show a gem, quest items a key. */
export const VALUABLE_ICON: Record<string, string> = {
  'copper-trinket': 'item-copper',
  'carved-bone-idol': 'item-idol',
  'silver-ring': 'item-silver',
  'small-garnet': 'item-garnet',
  'gold-locket': 'item-gold',
  moonstone: 'item-moonstone',
  amethyst: 'item-gem',
  'gilded-chalice': 'item-gold',
};
export const MISC_ICON: Record<string, string> = { 'spigot-parts': 'item-crate', mutton: 'item-crate' };

/** Icon sprite (assets.json `item-*`) per weapon; anything unlisted shows a sword. */
export const WEAPON_ICON: Record<string, string> = {
  dagger: 'item-dagger',
  sickle: 'item-scimitar',
  scimitar: 'item-scimitar',
  greatsword: 'item-greatsword',
  club: 'item-club',
  quarterstaff: 'item-staff',
  mace: 'item-mace',
  morningstar: 'item-mace',
  flail: 'item-mace',
  handaxe: 'item-axe',
  battleaxe: 'item-battleaxe',
  shortsword: 'item-shortsword',
  greataxe: 'item-greataxe',
  spear: 'item-spear',
  warhammer: 'item-hammer',
};

/** Icon per armour id (shop + pack). Light armour shows leather, everything else steel (`item-armor`). */
export const ARMOR_ICON: Record<string, string> = {
  padded: 'item-armor-light',
  leather: 'item-armor-light',
  'studded-leather': 'item-armor-light',
  hide: 'item-armor-light',
};

/** Icon per consumable id; unlisted consumables show a potion. */
export const CONSUMABLE_ICON: Record<string, string> = {
  'potion-of-healing': 'item-potion',
  'potion-of-healing-greater': 'item-potion-greater',
  ale: 'item-drink',
};

/** Icon sprite for any inventory ref (`weapon:dagger`, `armor:leather`, `shield`, `consumable:…`, `valuable:…`, `misc:…`, `scroll:…`) — shop rows and the pack. */
export function itemIcon(ref: string): string {
  const [kind, id = ''] = ref.split(':');
  if (kind === 'weapon') return WEAPON_ICON[id.replace(/\+\d+$/, '')] ?? 'item-sword';
  if (kind === 'armor') return ARMOR_ICON[id] ?? 'item-armor';
  if (ref === 'shield') return 'item-shield';
  if (kind === 'consumable') return CONSUMABLE_ICON[id] ?? 'item-potion';
  if (kind === 'scroll') return 'item-scroll';
  if (kind === 'valuable') return VALUABLE_ICON[id] ?? 'item-gem';
  return MISC_ICON[id] ?? 'item-key';
}
