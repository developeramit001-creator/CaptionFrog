import { DeepFilter } from '@lofcz/deepfilternet-web';
import { processPCM } from './deepfilter-frames.mjs';
self.onmessage = async ({ data }) => {
  let df;
  try {
    df = await DeepFilter.create();
    const pcm = new Int16Array(data.buffer);
    processPCM(pcm, df, data.strength, value => self.postMessage({ type: 'progress', value }));
    self.postMessage({ type: 'done', buffer: pcm.buffer }, [pcm.buffer]);
  } catch (error) {
    self.postMessage({ type: 'error', message: `Local AI enhancement failed: ${error?.message || error}` });
  } finally { df?.destroy(); }
};
