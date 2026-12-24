import type {Building, Unit} from './types';

// Separate from the flock simulation so planners can check ownership without
// importing the production, settlement and food systems.
type Trip = {
 b: Building;
 fetch?: true;
 x: number;
 z: number;
 bird: boolean;
 work: number;
 until: number;
};
// Trips are temporary. A reloaded hen house can dispatch a new keeper.
export const trips = new WeakMap<Unit, Trip>();
export const sent = new WeakMap<Building, number>();
export const onHenTrip = (u: Unit) => trips.has(u);
export function cancelHenTrip(u: Unit, time: number) {
 const trip = trips.get(u);
 if (!trip) return;
 trips.delete(u);
 sent.set(trip.b, time + 10);
}
