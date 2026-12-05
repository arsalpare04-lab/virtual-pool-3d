export type Format = '8-ball' | '9-ball' | '6-ball';
export type Race = 1 | 3 | 5;

export interface MatchOptions {
  format: Format;
  race: Race;
  kitchenOnScratch: boolean;
}

export const defaultMatch: Readonly<MatchOptions> = { format: '8-ball', race: 1, kitchenOnScratch: true };
export const objectCount = { '8-ball': 15, '9-ball': 9, '6-ball': 6 } as const;

export function validMatchOptions(value: unknown): value is MatchOptions {
  if (!value || typeof value !== 'object') return false;
  const { format, race, kitchenOnScratch } = value as MatchOptions;
  return (format === '8-ball' || format === '9-ball' || format === '6-ball')
    && (race === 1 || race === 3 || race === 5)
    && typeof kitchenOnScratch === 'boolean';
}
