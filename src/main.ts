import { App } from './App';

const app = new App();
app.start().catch((e) => { console.error(e); app.ui.fail(); });
