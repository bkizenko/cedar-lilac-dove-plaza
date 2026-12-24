/** Put a trained network into the game. args: net.json "how it was trained" */
import {readFileSync,writeFileSync} from 'node:fs';const [f,note]=process.argv.slice(2),n=JSON.parse(readFileSync(f));
writeFileSync(new URL('../../src/game/strategy/instinct.ts',import.meta.url),`/** Trained by self-play in scripts/train-instinct (${note}). Numbers only; do not edit by hand. Retrain whenever VERBS, senses, regards or the rules in imagine.ts change. */\nimport {teach,type Net} from './imagine';\nexport const INSTINCT:Net=${JSON.stringify(n)};\nteach(INSTINCT);\n`);
