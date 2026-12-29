/** Senses for a token, each a range in scene units (feet on a 5ft grid). */
export interface SensesConfig {
  darkvision?: number;
  blindsight?: number;
  truesight?: number;
  tremorsense?: number;
  devilsSight?: number;
}

export const SENSE_KEYS = [
  "darkvision",
  "blindsight",
  "truesight",
  "tremorsense",
  "devilsSight",
] as const;
