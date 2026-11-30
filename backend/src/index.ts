import 'dotenv/config';
import { createApp } from './app.js';

const PORT = Number(process.env.PORT || 4000);
const app = createApp();

app.listen(PORT, () => {
  console.log(`SmartCart backend listening on http://127.0.0.1:${PORT}`);
});
