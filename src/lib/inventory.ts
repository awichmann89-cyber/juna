/** Inventar – reine Werte, nutzbar auf Server und Client */
export const inventoryConditions = ["gut", "reparatur", "defekt"] as const;
export type InventoryCondition = (typeof inventoryConditions)[number];

export const conditionLabels: Record<InventoryCondition, string> = {
  gut: "In Ordnung",
  reparatur: "Muss repariert werden",
  defekt: "Defekt",
};
