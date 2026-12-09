import { once } from 'node:events';
import { request, type IncomingMessage, type Server } from 'node:http';
import { createApp } from '../../server/app.js';

/**
 * Start Express on an available local port.
 *
 * @returns A promise that gives the running server and the address to use in fetch requests.
 */
export async function startTestServer() {
  const server = createApp().listen(0, '127.0.0.1');
  await once(server, 'listening');
  const address = server.address();
  if (!address || typeof address === 'string') {
    await stopTestServer(server);
    throw new Error('The test server did not get a local port.');
  }
  const url = `http://127.0.0.1:${address.port}`;
  return { server, url };
}

/**
 * Close the test server, including connections that fetch kept open.
 *
 * @param server The running Express server from the test setup.
 * @returns A promise that finishes after the server closes, or rejects if closing fails.
 */
export function stopTestServer(server: Server) {
  return new Promise<void>((resolve, reject) => {
    server.close((error) => {
      if (error) {
        reject(error);
        return;
      }
      resolve();
    });
    server.closeAllConnections();
  });
}

/**
 * Send JSON with an explicit Host header to check that Express rejects it.
 * Node's fetch replaces this header, so this one test uses node:http.
 *
 * @param url The full address of the source endpoint.
 * @param host The Host header to send.
 * @param input The source details to send as JSON.
 * @returns A promise that gives the HTTP response.
 */
export function postSourceWithHost(url: string, host: string, input: object) {
  const body = JSON.stringify(input);
  return new Promise<IncomingMessage>((resolve, reject) => {
    const call = request(url, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Host: host },
    }, (response) => {
      response.resume();
      resolve(response);
    });
    call.on('error', reject);
    call.end(body);
  });
}
