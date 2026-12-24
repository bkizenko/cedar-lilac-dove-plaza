import type {PackedSnapshot} from './snapshotPacking';
export type SaveSlots={primary:string|null;backup:string|null;protected:string|null};
export type AutosaveJob={id:number;snapshot:unknown;expected:SaveSlots};
export type AutosavePreflight={id:number;phase:'preflight';seed:number;time:number;expected:SaveSlots};
export type AutosaveSerialize={id:number;phase:'serialize';snapshot:unknown;packed?:PackedSnapshot};
export type AutosaveMessage=AutosavePreflight|AutosaveSerialize;
export type AutosaveResult={id:number;status:'preflight'|'ready'|'stale'|'invalid';serialized?:string;previousPrimaryValid:boolean;validCandidates:number;workerCpuMs:number;/** why an 'invalid' snapshot was refused (diagnostic only) */error?:string;/** SAVE3: repairs the worker made to this snapshot before it validated (diagnostic list, see saveRepair.ts) */repairs?:import('./saveRepair').SaveRepairEntry[]};
