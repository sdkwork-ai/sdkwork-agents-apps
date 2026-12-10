/**
 * Case-insensitive substring matching shared by the assets search fields.
 *
 * A query matches the text a row shows or a reader can copy: names, titles,
 * descriptions, and the profile fields a card summarizes. Internal ids never
 * participate, so opaque values such as UUIDs cannot match by accident.
 */

/**
 * @param query - raw user query; a blank or whitespace query matches everything.
 * @param values - visible text of one row.
 * @returns whether the row belongs in the filtered result.
 */
export function matchesAssetQuery(
  query: string,
  values: readonly (string | undefined)[],
): boolean {
  const needle = query.trim().toLowerCase();
  if (needle === '') return true;
  return values.some((value) => value !== undefined && value.toLowerCase().includes(needle));
}
