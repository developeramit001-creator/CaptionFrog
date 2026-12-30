import { DeepFilter } from '@lofcz/deepfilternet-web';
import { audioSettings, polishPCM } from './audio-controls.mjs';
import { processPCM } from './deepfilter-frames.mjs';
self.onmessage = async ({ data }) => {
  let df;
  try {
    const pcm = new Int16Array(data.buffer);
    if (audioSettings(data.strength).noise > 0) {
      df = await DeepFilter.create();
      processPCM(pcm, df, data.strength, value => self.postMessage({ type: 'progress', value }));
    }
    polishPCM(pcm, data.strength);
    self.postMessage({ type: 'done', buffer: pcm.buffer }, [pcm.buffer]);
  } catch (error) {
    self.postMessage({ type: 'error', message: `Local AI enhancement failed: ${error?.message || error}` });
  } finally { df?.destroy(); }
};
