// Local play uses the same game, storage, workers and UI without server hydration.
import {createRoot} from 'react-dom/client';
import './styles.css';
import {GameApp} from './ui/GameApp';

const mount=document.getElementById('local-root');
if(mount?.nodeType===1)createRoot(mount).render(<GameApp/>);
