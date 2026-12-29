import {StrictMode} from 'react';
import {createRoot} from 'react-dom/client';
import Customer from './Customer.jsx';
import Staff from './Staff.jsx';
import './style.css';
createRoot(document.getElementById('root')).render(<StrictMode>{location.hash.startsWith('#/staff') ? <Staff/> : <Customer/>}</StrictMode>);
addEventListener('hashchange', () => location.reload());
