/** Senses for a token, each a range in scene units (feet on a 5ft grid). */
export interface SensesConfig {
  darkvision?: number;
  blindsight?: number;
  truesight?: number;
  tremorsense?: number;
  devilsSight?: number;
  /**
   * Whether players see through this token. NPCs keep their senses with this
   * off so the GM can see them and switch it on if the NPC joins the party.
   * Missing means on, matching tokens set up before this option existed.
   */
  playerVision?: boolean;
}

export const SENSE_KEYS = [
  "darkvision",
  "blindsight",
  "truesight",
  "tremorsense",
  "devilsSight",
] as const;

export type SenseKey = (typeof SENSE_KEYS)[number];
