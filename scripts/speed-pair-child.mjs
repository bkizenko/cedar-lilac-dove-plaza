import {measure} from './speed-measure.mjs';
const [size,people,marks,top]=process.argv.slice(2);await measure(+size,+people,marks.split(',').map(Number),300,+top);
