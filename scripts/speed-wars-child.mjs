import {big,crowd,arena,villageFight} from './speed-wars.mjs';
const [what,...a]=process.argv.slice(2),top=+(process.env.TOP??40),dear=+(process.env.DEAR??0),o={top,dear},n=a.map(x=>isNaN(+x)?x:+x);
await ({big,crowd,arena,villageFight})[what](...n,o);
