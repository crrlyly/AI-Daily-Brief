import dns from 'node:dns/promises';
import type { IncomingMessage } from 'node:http';
import https from 'node:https';
import { BlockList, isIP } from 'node:net';

const downloadTimeoutMs = 10_000;
const maxDownloadBytes = 1024 * 1024;
const maxRedirects = 3;
const redirectStatuses = new Set([301, 302, 303, 307, 308]);

// Exclude special-purpose ranges, including private networks, loopback, and multicast.
// Reference: the IANA IPv4 and IPv6 Special-Purpose Address Registries.
const reservedIpv4 = new BlockList();
const reservedIpv4Ranges = [
  ['0.0.0.0', 8], ['10.0.0.0', 8], ['100.64.0.0', 10], ['127.0.0.0', 8],
  ['169.254.0.0', 16], ['172.16.0.0', 12], ['192.0.0.0', 24], ['192.0.2.0', 24],
  ['192.31.196.0', 24], ['192.52.193.0', 24], ['192.88.99.0', 24], ['192.168.0.0', 16],
  ['192.175.48.0', 24], ['198.18.0.0', 15], ['198.51.100.0', 24], ['203.0.113.0', 24],
  ['224.0.0.0', 4], ['240.0.0.0', 4],
] as const;
for (const [address, prefix] of reservedIpv4Ranges) reservedIpv4.addSubnet(address, prefix, 'ipv4');

// Ordinary public IPv6 lives in 2000::/3. Exclude special ranges inside it too.
const publicIpv6 = new BlockList();
publicIpv6.addSubnet('2000::', 3, 'ipv6');
const reservedIpv6 = new BlockList();
const reservedIpv6Ranges = [
  ['2001::', 23], ['2001:db8::', 32], ['2002::', 16], ['2620:4f:8000::', 48], ['3fff::', 20],
] as const;
for (const [address, prefix] of reservedIpv6Ranges) reservedIpv6.addSubnet(address, prefix, 'ipv6');

/**
 * Check whether an IP address is suitable for a public HTTPS connection.
 *
 * @param address The numeric IPv4 or IPv6 address, without URL brackets.
 * @returns True if the address is public under the public download rules.
 */
function isPublicAddress(address: string) {
  if (address.includes('%')) return false;
  const family = isIP(address);
  if (family === 4) return !reservedIpv4.check(address, 'ipv4');
  if (family === 6) return publicIpv6.check(address, 'ipv6') && !reservedIpv6.check(address, 'ipv6');
  return false;
}

/**
 * Read an HTTPS address or resolve a redirect relative to the current page.
 *
 * @param location The starting address or the redirect's destination.
 * @param base The current address when following a redirect.
 * @returns The parsed address to check before connecting.
 * @throws A safe error if the address is invalid or contains sign-in details.
 */
function readHttpsUrl(location: string, base?: URL) {
  const url = URL.parse(location, base?.href);
  if (!url || url.protocol !== 'https:' || url.username || url.password) {
    throw new Error('Use a public HTTPS feed URL without sign-in details.');
  }
  return url;
}

/**
 * Look up a host's addresses and select one the HTTPS request can use.
 *
 * @param hostname The hostname from the checked HTTPS URL.
 * @returns A promise that gives one verified public IP address.
 * @throws A safe error if the host has no addresses or any address fails the public check.
 */
async function findPublicAddress(hostname: string) {
  const ip = hostname.replace(/^\[|\]$/g, '');
  let addresses: string[];
  if (isIP(ip)) {
    addresses = [ip];
  } else {
    try {
      const results = await dns.lookup(hostname, { all: true });
      addresses = results.map(({ address }) => address);
    } catch {
      throw new Error('Could not find the feed server.');
    }
  }

  if (!addresses.length || addresses.some((address) => !isPublicAddress(address))) {
    throw new Error('The feed must use a public network address.');
  }
  return addresses[0];
}

/**
 * Open a fresh HTTPS connection to a verified IP and wait for the reply headers.
 *
 * @param url The original URL, which supplies the website name and request path.
 * @param address The public IP selected for this request.
 * @param accept The response formats the caller can read.
 * @param signal Stops the request when the shared download time runs out.
 * @returns A promise that gives the status, headers, and readable reply body.
 * @throws A safe error if the connection fails.
 */
function requestHttps(url: URL, address: string, accept: string, signal: AbortSignal) {
  return new Promise<IncomingMessage>((resolve, reject) => {
    const request = https.get({
      // Connect to the exact IP we checked so Node never looks up the hostname again.
      // Keep the website name for choosing and verifying its HTTPS certificate.
      hostname: address,
      servername: isIP(url.hostname) || url.hostname.startsWith('[') ? '' : url.hostname,
      port: url.port || 443,
      path: url.pathname + url.search,
      agent: false,
      rejectUnauthorized: true,
      signal,
      headers: { Host: url.host, Accept: accept, 'Accept-Encoding': 'identity' },
    }, (response) => {
      response.once('error', () => reject(new Error('Could not read the feed response.')));
      resolve(response);
    });
    request.once('error', () => reject(new Error('Could not reach the feed server.')));
  });
}

/**
 * Read the reply in chunks so a large download can be stopped before it fills memory.
 *
 * @param response The HTTPS reply after its status was checked.
 * @returns A promise that gives the complete reply as bytes, up to one MiB.
 * @throws A safe error if the reply is oversized, compressed, or interrupted.
 */
async function readResponseBody(response: IncomingMessage) {
  const encoding = response.headers['content-encoding'];
  if (encoding && encoding.toLowerCase() !== 'identity') {
    throw new Error('The feed server sent a compressed response.');
  }
  if (Number(response.headers['content-length']) > maxDownloadBytes) {
    throw new Error('The feed exceeds the 1 MiB download limit.');
  }

  const chunks: Buffer[] = [];
  let size = 0;
  try {
    for await (const chunk of response) {
      size += chunk.length;
      if (size > maxDownloadBytes) break;
      chunks.push(chunk);
    }
  } catch {
    throw new Error('Could not read the feed response.');
  }
  if (size > maxDownloadBytes) throw new Error('The feed exceeds the 1 MiB download limit.');
  return Buffer.concat(chunks, size);
}

/**
 * Download the response, checking the actual destination again at every redirect.
 *
 * @param location The public HTTPS URL.
 * @param accept The response formats the caller can read.
 * @param signal The shared cancellation signal for the whole download.
 * @returns A promise that gives the successful reply body as bytes.
 * @throws A safe error if the feed cannot be retrieved within the limits.
 */
async function download(location: string, accept: string, signal: AbortSignal) {
  let url = readHttpsUrl(location);
  for (let redirects = 0; ; redirects++) {
    const address = await findPublicAddress(url.hostname);
    // The system may finish a slow DNS lookup after the caller has timed out.
    signal.throwIfAborted();
    const response = await requestHttps(url, address, accept, signal);
    try {
      const status = response.statusCode ?? 0;
      if (redirectStatuses.has(status)) {
        if (redirects === maxRedirects) throw new Error('The feed redirected too many times.');
        const destination = response.headers.location;
        if (!destination) throw new Error('The feed redirected without a destination.');
        url = readHttpsUrl(destination, url);
        continue;
      }
      if (status !== 200) throw new Error(`The feed server returned HTTP ${status}.`);
      return await readResponseBody(response);
    } finally {
      response.destroy();
    }
  }
}

/**
 * Download bytes from a public HTTPS URL within the shared time and size limits.
 *
 * @param location The HTTPS URL to download.
 * @param accept The response formats the caller can read.
 * @returns A promise that gives the downloaded bytes.
 * @throws A short error if the address is unsafe, the request fails, or a limit is reached.
 */
export async function downloadPublicHttps(location: string, accept: string): Promise<Buffer> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), downloadTimeoutMs);
  // Race the download against the deadline because the system's DNS lookup cannot be stopped.
  try {
    const deadline = new Promise<never>((_resolve, reject) => {
      controller.signal.addEventListener('abort', () => reject(new Error('The feed download timed out.')), { once: true });
    });
    return await Promise.race([download(location, accept, controller.signal), deadline]);
  } finally {
    clearTimeout(timer);
  }
}
