/**
 * Drake's World: the simulation's data. Everything in `State` except `map` and the caches is plain data, so a
 * save is that data plus the engine version. Positions are world pixels; mission files use tiles (32 px).
 */
// 4 (26 Nov): wind and broadsides, and the thinking admiral. Saves and replays of 3 play differently, so are refused.
export const ENGINE_VERSION = 4;
export const TILE = 32;
export const STEP_HZ = 30;
export const STEP_DT = 1 / STEP_HZ;
