/**
 * The stand-in for a missing team, player, app or asset picture (owner, 19 Dec 2026): the first letter of each word
 * of the name, in capitals, up to three. "Cardiff Rugby" is "CR", "Newcastle Red Bulls" is "NRB", "Dragons" is "D".
 * Words are runs of letters or digits, so "Saint-Étienne" is "SÉ" and "Brighton & Hove Albion" is "BHA".
 */
export function nameInitials(name: string, max = 3): string {
  const words = name.normalize("NFC").match(/[\p{L}\p{N}][\p{L}\p{N}\p{M}'’.]*/gu) ?? [];
  const letters = words.slice(0, Math.max(1, max)).map((word) => Array.from(word)[0]).join("");
  return letters ? letters.toLocaleUpperCase("en") : "?";
}
