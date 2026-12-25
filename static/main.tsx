/** The very same game as one static page (no server), for a private link: the battle field opens by itself, `?sandbox=` and the other switches work as always. */
import {createRoot} from 'react-dom/client';
import {GameApp} from '../src/ui/GameApp';
import '../src/styles.css';
createRoot(document.getElementById('root')!).render(<GameApp search={(window as unknown as {__hwSearch?:string}).__hwSearch??location.search}/>);
