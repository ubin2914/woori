// Anniversary sticker icons, picked by anniversary key (general days) or kind (couple days).
const files = import.meta.glob('../assets/icons/anniversary/*.svg', { eager: true, query: '?url', import: 'default' }) as Record<string, string>;
const url = (name: string) => files[`../assets/icons/anniversary/${name}.svg`];

const BY_KEY: Record<string, string> = {
  newyear: 'new-year', diary: 'diary', valentine: 'valentine', samgyeopsal: 'samgyeopsal', white: 'white-day',
  black: 'black-day', rose: 'rose', kiss: 'kiss', silver: 'silver', green: 'green', photo: 'photo', wine: 'wine',
  halloween: 'halloween', pepero: 'pepero', movie: 'movie', hug: 'hug', xmaseve: 'christmas-eve', xmas: 'christmas',
  birthday: 'birthday', hundred: '100-days', year: 'anniversary',
};

export function annivIcon(a: { key: string; kind: string }): string | undefined {
  const f = BY_KEY[a.key] ?? BY_KEY[a.kind];
  return f ? url(f) : undefined;
}

// each icon's own stroke colour, so the day's name can wear the same colour
const raw = import.meta.glob('../assets/icons/anniversary/*.svg', { eager: true, query: '?raw', import: 'default' }) as Record<string, string>;
export function annivColor(a: { key: string; kind: string }): string | undefined {
  const f = BY_KEY[a.key] ?? BY_KEY[a.kind];
  return f ? raw[`../assets/icons/anniversary/${f}.svg`]?.match(/stroke="(#[0-9a-fA-F]{3,8})"/)?.[1] : undefined;
}
