import { createServer } from 'vite';
import { createApp } from './http';
const port = Number(process.env.PORT || 5173);
const vite = await createServer({
  server: { middlewareMode: true, hmr: { port: 24678 } },
  appType: 'spa',
});
createApp(vite.middlewares).listen(port, '0.0.0.0', () =>
  console.log('Local: http://localhost:' + port),
);
