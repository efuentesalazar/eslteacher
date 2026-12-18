export function loadout(value) {
  const { suitId, starter } = value || {};
  return {
    suitId: Number.isInteger(suitId) && suitId >= 0 && suitId < 7 ? suitId : 0,
    starter: Number.isInteger(starter) && starter >= 1 && starter <= 9 ? starter : 1,
  };
}
