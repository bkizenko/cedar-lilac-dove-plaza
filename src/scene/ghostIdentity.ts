/** The placement preview's building id. The carved generator picks one of several variants from the building id (variantIndexFor), and the
 *  preview used the sim's NEXT id, which moves whenever anything in the world takes an id (a birth, an item, a fire). A running village
 *  therefore re-rolled the previewed town hall (or any building) every few frames: the model flickered between variants and the ghost mesh was
 *  rebuilt each time. The preview now holds one id for as long as the same building type stays on the cursor, and lets go when the ghost
 *  is cleared or the type changes. Pure and tested (scripts/townhall-stable.test.mjs). */
export class GhostIdentity{
 private type:string|null=null;private id=0;
 /** The id to draw `type` with; `nextId` only seeds it the first time this type is held. */
 idFor(type:string,nextId:number):number{
  if(this.type!==type){this.type=type;this.id=nextId;}
  return this.id;
 }
 /** The ghost went away (or the player picked something else). */
 release():void{this.type=null;}
}
