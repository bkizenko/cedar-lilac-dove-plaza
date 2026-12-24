import { createServer } from 'node:http';
import { resolve } from 'node:path';
import { pathToFileURL } from 'node:url';

/**
 * Serves the built game (static files + Nitro function) on 127.0.0.1 with no
 * network access needed. Reuses the same request handler as scripts/play.mjs
 * (staged by desktop/scripts/stage-game.mjs next to the build output).
 */
export async function startLocalServer({ gameRoot, host, port }) {
  const root = resolve(gameRoot);
  const { createPlayServer } = await import(pathToFileURL(resolve(root, 'play-server.mjs')).href);
  const { default: app } = await import(pathToFileURL(resolve(root, 'functions/__server.func/index.mjs')).href);
  const handler = createPlayServer(root, app).listeners('request')[0];
  const server = createServer(handler);
  await new Promise((ok, fail) => { server.once('error', fail); server.listen(port, host, ok); });
  return { url: `http://${host}:${port}/`, close: () => new Promise((ok) => server.close(ok)) };
}
