/** UI6 / BT12-9: "1 free bed", never "1 free beds". `n` is shown as given; pass the many-form for irregular nouns. */
export const plural=(n:number,one:string,many:string=one+'s')=>`${n} ${n===1?one:many}`;
/** The noun alone (for sentences that print the number elsewhere). */
export const noun=(n:number,one:string,many:string=one+'s')=>n===1?one:many;
