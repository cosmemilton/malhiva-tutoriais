import '@fontsource/limelight';
import '@fontsource-variable/outfit';
import './estilo.css';
import { createRoot } from 'react-dom/client';
import { Pagina } from './Pagina';

createRoot(document.getElementById('pagina')!).render(<Pagina />);
