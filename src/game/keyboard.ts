import {adjacentSpeed} from './simulationSpeed';
import type { Engine } from "./engine";
import {buildingInWorld} from './ladder/ladderF';
import { BUILDINGS, BUILD_ORDER } from "./constants";
import { buildingEraIssue } from "./methodGates";
import {zoomKeyDirection} from './cameraInput';

/** UI focus and world commands share one keyboard, never the same keystroke. */
export class KeyboardCommands {
  mode = false;
  help = false;
  ledger = false;
  groups = new Map<number, number[]>();
  private cursorId = -1;
  private engine: Engine;
  constructor(engine: Engine) {
    this.engine = engine;
  }
  center() {
    const e = this.engine;
    e.pointer.x = e.canvas.clientWidth / 2;
    e.pointer.y = e.canvas.clientHeight / 2;
  }
  key(event: KeyboardEvent) {
    const e = this.engine,
      g = e.game,
      code = event.code;
    if (code === "Escape") {
      if (e.firstPersonActive) {
        e.exitFirstPerson();
        e.pushHud();
        return;
      }
      this.help = false;
      this.ledger = false;
      if(e.escapeSelection())return;
      if(e.isWorkerSession)e.cancelPresentationInteraction();
      else {
        g.state.placing = null;
        g.state.pendingAge = false;
        e.moveMode = false;
        e.loggingMode = false;
        g.clearSelect();
      }
      e.canvas.focus();
      e.pushHud();
      return;
    }
    const target = event.target as HTMLElement | null;
    const typing = target?.closest(
      "input,textarea,select,[contenteditable=true],dialog[open],[role=dialog]",
    );
    const ui = target?.closest("button,a,summary");
    const zoom=zoomKeyDirection(code);
    const camera = !!zoom||[
      "KeyW",
      "KeyA",
      "KeyS",
      "KeyD",
      "KeyQ",
      "KeyE",
      "ArrowUp",
      "ArrowDown",
      "ArrowLeft",
      "ArrowRight",
    ].includes(code);
    if (e.firstPersonActive && !typing && !event.metaKey && !event.ctrlKey && !event.altKey) {
      // Walk mode keys: ` or Tab frees the cursor for the panels, F talks to or uses what the crosshair is on.
      if (code === "Backquote" || (code === "Tab" && !ui)) {
        event.preventDefault();
        if (!event.repeat) e.toggleFirstPersonCursor();
        return;
      }
      if (code === "KeyF") {
        event.preventDefault();
        if (!event.repeat && !ui) e.firstPersonInteract();
        return;
      }
    }
    if (typing || code === "Tab" || event.metaKey) {
      e.keys.clear();
      return;
    }
    // A button just clicked keeps the focus. It owns the keys that press it, not the whole keyboard: orders and views go on working.
    if (ui && ["Enter","Space","NumpadEnter"].includes(code) && !(g.state.placing&&["BracketLeft","BracketRight"].includes(code))) return;
    if (ui && camera) {
      event.preventDefault();
      e.canvas.focus();
    }
    if (!g.started) return;
    if (g.awaitingStart) {
      if (code === "Enter" && !event.repeat) {
        event.preventDefault();
        e.enterIsland();
      }
      return;
    }
    if(g.state.placing&&["farm","warehouse","pen"].includes(g.state.placing)&&["BracketLeft","BracketRight"].includes(code)){
      event.preventDefault();e.resizePlot(code==="BracketRight"?1:-1,event.shiftKey);return;
    }
    const n = /^Digit[1-9]$/.test(code) ? Number(code.slice(-1)) : 0;
    if (event.ctrlKey || event.altKey) {
      if (n && !event.repeat) {
        event.preventDefault();
        if (event.ctrlKey) {
          this.groups.set(
            n,
            g.selectedUnits().map((u) => u.id),
          );
          if(e.isWorkerSession)e.presentationNotice(`Group ${n} saved`,2);
          else g.banner(`Group ${n} saved`, 2);
        } else {
          const ids = this.groups.get(n) || [];
          if(e.isWorkerSession){
            const selectedUnitIds=g.state.units.filter(u=>u.team===0&&u.hp>0&&ids.includes(u.id)).map(u=>u.id);
            e.setWorkerSelection({selectedUnitIds});
            e.presentationNotice(`Group ${n}: ${selectedUnitIds.length} people`,2);
          } else {
            g.clearSelect();
            for (const u of g.state.units)
              u.selected = u.team === 0 && u.hp > 0 && ids.includes(u.id);
            g.banner(`Group ${n}: ${g.selectedUnits().length} people`, 2);
          }
        }
        e.pushHud();
      }
      return;
    }
    e.keys.add(code);
    if(zoom){
      event.preventDefault();
      // A quick tap can start and finish between frames on a busy map.
      if(!event.repeat&&!e.firstPersonActive)e.zoomMap(Math.exp(zoom*.135));
      return;
    }
    if (
      [
        "Space",
        "Enter",
        "ArrowUp",
        "ArrowDown",
        "ArrowLeft",
        "ArrowRight",
      ].includes(code)
    )
      event.preventDefault();
    if (event.repeat) return;
    if (code === "KeyY") {
      e.toggleFirstPerson();
      return;
    }
    if (code === "KeyN") e.toggleLogging();
    if (code === "KeyK") this.mode = !this.mode;
    if (code === "KeyH") {event.preventDefault();this.help = !this.help;}
    if (code === "KeyL") this.ledger = !this.ledger;
    if (code === "KeyC" || code === "KeyB") {
      const entities = (code === "KeyB" ? g.state.buildings : g.state.units).filter(
        (x) => x.team === 0 && x.hp > 0,
      );
      if (entities.length) {
        const at = entities.findIndex((x) => x.id === this.cursorId);
        const next = entities[(at + (event.shiftKey ? -1 : 1) + entities.length) % entities.length];
        this.cursorId = next.id;
        if(e.isWorkerSession)e.setWorkerSelection(next.kind==='building'?{selectedUnitIds:[],selectedBuildingId:next.id}:{selectedUnitIds:[next.id]});
        else {
          g.clearSelect();
          next.selected = true;
          if (next.kind === "building") g.state.selBld = next;
        }
        e.view.look.set(next.x, next.y - 1.2, next.z);
        this.mode = true;
      }
    }
    if (code === "KeyJ" || code === "KeyV") {
      if(e.isWorkerSession)e.setWorkerSelection({selectedUnitIds:g.state.units.filter(u=>u.hp>0&&u.team===0&&(code==='KeyJ'?u.type==='worker':u.type!=='worker')).map(u=>u.id)});
      else {
        g.clearSelect();
        for (const u of g.state.units)
          u.selected =
            u.hp > 0 && u.team === 0 && (code === "KeyJ" ? u.type === "worker" : u.type !== "worker");
      }
    }
    if (code === "BracketLeft" || code === "BracketRight") {
      const s = g.state;
      const nodes = [...s.forage, ...s.trees, ...s.stones, ...s.copper, ...s.iron, ...s.fish]
        .filter((x) => x.amount > 0 && (!e.loggingMode || x.kind === "tree") && g.exploredAt(x.x, x.z))
        .sort((a, b) => a.id - b.id);
      if (nodes.length) {
        const at = nodes.findIndex((x) => x.id === this.cursorId);
        const next = nodes[(at + (code === "BracketLeft" ? -1 : 1) + nodes.length) % nodes.length];
        this.cursorId = next.id;
        e.view.look.set(next.x, next.y - 1.2, next.z);
        this.mode = true;
        const message=e.loggingMode ? "Tree · Enter to mark or unmark" : `${next.kind} · R to gather`;
        if(e.isWorkerSession)e.presentationNotice(message,2);else g.banner(message,2);
      }
    }
    if (["Enter", "KeyR", "KeyZ"].includes(code)) {
      this.mode = true;
      this.center();
      e.view.updateCamera(0);
      const point = e.view.groundAt(e.pointer.x, e.pointer.y);
      if (code === "Enter") {
        if (g.state.placing) e.leftClick(e.pointer.x, e.pointer.y, event.shiftKey);
        else if (point) e.leftClick(e.pointer.x, e.pointer.y, event.shiftKey);
      } else if (code === "KeyZ" && point) {
        if(e.isWorkerSession)void e.dispatch({kind:'move',unitIds:g.selectedUnits().map(u=>u.id),x:point.x,z:point.z,attackMove:true}).catch(error=>e.presentationNotice(error instanceof Error?error.message:String(error),4));
        else g.issueMove(point.x, point.z, true);
      }
      else e.rightClick(e.pointer.x, e.pointer.y);
    }
    if (code === "Period") e.halt();
    if (code === "Semicolon") {
      const unitIds=g.selectedUnits().map(u=>u.id);
      if(unitIds.length)void e.dispatch({kind:'hold-selected',unitIds}).catch(error=>e.presentationNotice(error instanceof Error?error.message:String(error),4));
    }
    if (code === "Comma") e.cycleVillager(event.shiftKey ? -1 : 1);
    if (code === "KeyI") e.focusIdle();
    if (code === "KeyG") e.trainPeople();
    if (code === "KeyT") e.cycleTrade();
    if (code === "KeyX") e.explore();
    if (code === "KeyP" || code === "Space") e.setPaused(!g.state.paused);
    if (code === "Equal" || code === "NumpadAdd") e.setSpeed(adjacentSpeed(g.state.speed,1));
    if (code === "Minus" || code === "NumpadSubtract") e.setSpeed(adjacentSpeed(g.state.speed,-1));
    if (code === "KeyF") e.focusHome();
    if (code === "KeyV") {
      if(e.isWorkerSession)void e.dispatch({kind:'recall'}).catch(error=>e.presentationNotice(error instanceof Error?error.message:String(error),4));
      else g.soundRecall();
    }
    if (code === "KeyM") e.toggleMute();
    const group=n>=1?e.soldierGroups?.().find(x=>x.n===n):undefined;
    if(group){e.pickSoldiers(group.ids);return;}
    if (n >= 1 && n <= 8) {
      const open = BUILD_ORDER.filter((t) => buildingInWorld(g.state, t) && (g.state.methods || g.state.stoneCampVersion === 1 ? buildingEraIssue(g, t, 0) === null : BUILDINGS[t].age <= g.tribe(0).age));
      if (n <= open.length) {
        this.mode = true;
        this.center();
        e.setPlacing(open[n - 1]);
      }
    }
    e.pushHud();
  }
}
