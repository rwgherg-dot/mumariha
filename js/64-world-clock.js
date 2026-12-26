// Shared by the world and timed economy. The relay uses the same rate.
export const DAY_REAL_SECONDS=40*60;
export const GAME_MINUTES_PER_REAL_SECOND=1440/DAY_REAL_SECONDS;
export const GAME_HOUR_MS=60000/GAME_MINUTES_PER_REAL_SECOND;
export const START_TIME=9*60;
export function gameTime(elapsedSeconds,shiftMinutes=0){
  return ((START_TIME+elapsedSeconds*GAME_MINUTES_PER_REAL_SECOND+shiftMinutes)%1440+1440)%1440;
}
