import { Album, Asset, requestPermissionsAsync } from 'expo-media-library';

import type { Gallery } from './takeActions';

/** expo-media-library's current Asset/Album API (the old saveToLibraryAsync/createAssetAsync throw in SDK 58). */
export const expoGallery: Gallery = {
  async requestPermission() {
    // Write-only video access: we never read the user's photos.
    const r = await requestPermissionsAsync(true, ['video']);
    return r.granted ? 'granted' : 'denied';
  },
  async save(fileUri, albumName) {
    const album = await Album.get(albumName);
    if (album) return (await Asset.create(fileUri, album)).id;
    // New album from the file; copy (not move) so the app's own file stays until the user decides.
    const created = await Album.create(albumName, [fileUri], false);
    const [asset] = await created.getAssets();
    if (!asset) throw new Error('album_empty');
    return asset.id;
  },
  async exists(assetId) {
    try {
      await new Asset(assetId).getFilename();
      return true;
    } catch {
      return false;
    }
  },
};
