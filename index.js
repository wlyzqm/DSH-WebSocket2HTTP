import { readFile } from 'node:fs/promises';
import { HttpTransport, BASE } from './host.js';

export const name = 'dsh-websocket2http';
export const inject = ['webServer', 'connection', 'typertGateway'];

export async function apply(ctx) {
  const script = await readFile(new URL('./client.js', import.meta.url));
  function register(scope) {
    const transport = new HttpTransport(scope.connection, scope.typertGateway);
    scope.effect(() => {
      const route = scope.webServer.register({
        kind: 'prefix', path: BASE,
        auth: 'required',
        handler: (req, res, peer) => transport.handle(req, res, script, peer),
      });
      // A blocking script must install the carrier before the stock Client starts.
      const tap = scope.webServer.tapIndex(html => html.replace(/<head\b[^>]*>/i,
        match => `${match}<script src="api/http-transport/client.js" data-base="api/http-transport"></script>`));
      return async () => {
        tap();
        route();
        await transport.dispose();
      };
    }, 'dsh-websocket2http.routes');
  }

  // The modern Connection admit() calls its authentication sub-service.
  // Declare that dependency only on hosts that expose the modern bridge.
  if (ctx.get('connection.authentication') !== undefined) {
    ctx.inject(['connection.authentication'], register);
  } else {
    register(ctx);
  }
}
