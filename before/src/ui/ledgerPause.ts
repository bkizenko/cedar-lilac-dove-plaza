import type {Engine} from '@/game/engine';

/** The ledger owns a pause only if it opened while the session was running.
 * Restores through the same authoritative command path for main or worker
 * modes, and never resumes a newly loaded campaign or Test Lab. */
export function openLedgerPause(engine:Pick<Engine,'game'|'sessionEpoch'|'setPaused'|'canvas'>,dialog:Pick<HTMLDialogElement,'showModal'|'close'>|null){
 const game=engine.game,epoch=engine.sessionEpoch,wasPaused=game.state.paused;
 if(!wasPaused)void engine.setPaused(true);
 dialog?.showModal();
 return ()=>{
  dialog?.close();
  if(engine.game!==game||engine.sessionEpoch!==epoch)return;
  if(!wasPaused)void engine.setPaused(false);
  engine.canvas.focus();
 };
}
