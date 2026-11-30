/**
 * Resolves a canonical Drive URI into a renderable preview URL.
 *
 * Authority: `ASSET_SPEC.md` section 9.3 and `DRIVE_SPEC.md`: asset state keeps
 * the `drive://` URI only, so a preview URL is always requested fresh and never
 * persisted.
 */
import { useEffect, useState } from 'react';
import { libraryService } from '../../services/LibraryService';

/**
 * Subscribes to the preview URL for one slot.
 * @param driveUri - canonical Drive URI, or undefined for an empty slot.
 * @returns the resolved URL, or undefined while unresolved.
 */
export function useDrivePreview(driveUri: string | undefined): string | undefined {
  const [url, setUrl] = useState<string | undefined>(undefined);

  useEffect(() => {
    if (driveUri === undefined) {
      setUrl(undefined);
      return undefined;
    }
    let cancelled = false;
    libraryService.resolvePreview(driveUri)
      .then((resolved) => {
        if (!cancelled) setUrl(resolved);
      })
      .catch(() => {
        if (!cancelled) setUrl(undefined);
      });
    return () => {
      cancelled = true;
    };
  }, [driveUri]);

  return url;
}
