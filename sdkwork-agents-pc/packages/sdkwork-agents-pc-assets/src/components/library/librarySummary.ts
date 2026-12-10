/**
 * Card summary and search text for one authored library entity.
 *
 * The grid and the filter read the same projection so a visible card and a
 * match cannot disagree: the summary is the line under the title, and the
 * search text is the title plus every profile value the card can show.
 */
import { matchesAssetQuery } from '../../search';
import type { LibraryAsset } from '../../types';

/**
 * @param asset - library entity.
 * @returns the one-line profile summary rendered under the card title.
 */
export function libraryAssetSummary(asset: LibraryAsset): string {
  const { profile } = asset;
  const parts: string[] = [];
  const push = (value: unknown) => {
    if (typeof value === 'string' && value.trim() !== '') parts.push(value.trim());
  };
  push(profile.role);
  push(profile.gender);
  push(profile.ageRange);
  push(profile.category);
  push(profile.location);
  push(profile.timeOfDay);
  push(profile.style);
  if (parts.length === 0) push(profile.summary);
  return parts.join(' · ');
}

/**
 * @param asset - library entity.
 * @param query - raw user query from the header filter.
 * @returns whether the entity's visible text matches the query.
 */
export function libraryAssetMatches(asset: LibraryAsset, query: string): boolean {
  return matchesAssetQuery(query, [
    asset.title,
    asset.description,
    ...Object.values(asset.profile).filter(
      (value): value is string => typeof value === 'string',
    ),
  ]);
}
