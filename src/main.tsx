import React from 'react'; import { createRoot } from 'react-dom/client'; import App from '../first_principles_michel_levy_spherulite_pom_studio';
const el = document.getElementById('root') as HTMLElement; el.innerHTML = ''; createRoot(el).render(<App />);
