/** What everything else asks about snow (winterWeather.ts makes it). No imports, so any file may read it. */
import type {GameState} from './types';
/** The ground counts as snow-covered from here. */
export const SNOW_LIES=.25;
export const snowing=(g:{state:Pick<GameState,'snowfall'>})=>g.state.snowfall===true;
export const snowLies=(g:{state:Pick<GameState,'snow'>})=>(g.state.snow??0)>=SNOW_LIES;
