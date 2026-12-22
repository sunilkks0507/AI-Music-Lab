// To add a service: write one file that exports { id, name, env, engines },
// then list it here. The lab, Tools page and cost tracking pick it up.
import fal from './fal.js';
import elevenlabs from './elevenlabs.js';
import gemini from './gemini.js';

export const PROVIDERS = [fal, elevenlabs, gemini];

export function findEngine(id) {
  for (const provider of PROVIDERS) {
    const engine = provider.engines.find((e) => e.id === id);
    if (engine) return { provider, engine };
  }
  return null;
}

export const costOf = (engine, seconds) => {
  const { perTake = 0, perSecond = 0 } = engine.price;
  const [lo, hi] = engine.seconds;
  return +(perTake + perSecond * Math.min(hi, Math.max(lo, seconds))).toFixed(5);
};
