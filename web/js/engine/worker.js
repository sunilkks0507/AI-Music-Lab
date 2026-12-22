import { render } from './practice.js';
import { toWav } from './dsp.js';

self.onmessage = ({ data: { id, input } }) => {
  try {
    const { mix, plan, loop } = render(input);
    const wav = toWav(mix);
    self.postMessage({ id, wav, plan, loop }, [wav]);
  } catch (err) {
    self.postMessage({ id, error: String(err?.message ?? err) });
  }
};
