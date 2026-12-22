import ReactNativeBlobUtil from 'react-native-blob-util';
import { config } from '../config';
import { loadImageCache, writeImageCache } from '../database/imageCacheRepository';
import { getDatabase } from '../database/opSqlite';
import { ImageCache, type ImageFileSystem } from './imageCache';

const directory = `${ReactNativeBlobUtil.fs.dirs.CacheDir}/dog-images`;

const fileSystem: ImageFileSystem = {
  directory,
  async ensureDirectory() {
    if (!(await ReactNativeBlobUtil.fs.isDir(directory))) await ReactNativeBlobUtil.fs.mkdir(directory);
  },
  async download(url, path) {
    const response = await ReactNativeBlobUtil.config({ path, timeout: 30000 }).fetch('GET', url);
    const status = response.info().status;
    if (status < 200 || status >= 300) throw new Error(`Image request failed with status ${status}`);
    const stat = await ReactNativeBlobUtil.fs.stat(path);
    const bytes = Number(stat.size);
    if (!Number.isFinite(bytes) || bytes <= 0) throw new Error('Image download was empty');
    return bytes;
  },
  async remove(path) {
    if (await ReactNativeBlobUtil.fs.exists(path)) await ReactNativeBlobUtil.fs.unlink(path);
  },
  exists: path => ReactNativeBlobUtil.fs.exists(path),
};

/** The app's one image cache. */
export const imageCache = new ImageCache(
  fileSystem,
  {
    load: async () => loadImageCache(await getDatabase()),
    write: async changes => writeImageCache(await getDatabase(), changes),
  },
  config.imageCacheLimitBytes,
);
