import { randomBytes, timingSafeEqual } from 'node:crypto';
import { createServer } from 'node:http';
import { isIPv4 } from 'node:net';
import { networkInterfaces } from 'node:os';

function privateIPv4(address) {
  const [first, second] = address.split('.').map(Number);
  return first === 10 || (first === 172 && second >= 16 && second <= 31)
    || (first === 192 && second === 168);
}

function localNetworks() {
  const networks = new Map();
  for (const [name, addresses] of Object.entries(networkInterfaces())) {
    // macOS bridges and tunnels can report private addresses without serving the local Wi-Fi/LAN.
    if (process.platform === 'darwin' && !/^en\d+$/.test(name)) continue;
    for (const info of addresses ?? []) {
      if (!info.internal && isIPv4(info.address) && privateIPv4(info.address)) networks.set(info.address, info);
    }
  }
  return networks;
}

function ipv4Number(address) {
  return address.split('.').reduce((result, part) => (result << 8) | Number(part), 0);
}

export function sameNetwork(peer, { address, netmask }) {
  if (!isIPv4(peer)) return false;
  const mask = ipv4Number(netmask);
  return (ipv4Number(peer) & mask) === (ipv4Number(address) & mask);
}

export function createPhoneAccess(handleRequest) {
  const key = randomBytes(16).toString('hex');
  const listeners = new Map();

  function matches(value) {
    return typeof value === 'string' && /^[0-9a-f]{32}$/.test(value)
      && timingSafeEqual(Buffer.from(key), Buffer.from(value));
  }

  return {
    listen(port) {
      function sync() {
        const networks = localNetworks();
        for (const [address, entry] of listeners) {
          const network = networks.get(address);
          if (!network) {
            entry.server.close();
            listeners.delete(address);
          } else {
            entry.network = network;
          }
        }
        for (const [address, network] of networks) {
          if (listeners.has(address)) continue;
          const entry = { network };
          entry.server = createServer((req, res) => handleRequest(req, res, entry.network));
          entry.server.on('error', () => {
            if (listeners.get(address) === entry) listeners.delete(address);
          });
          listeners.set(address, entry);
          entry.server.listen(port, address);
        }
      }
      sync();
      setInterval(sync, 5000).unref();
    },
    links(port) {
      return Array.from(listeners)
        .filter(([, entry]) => entry.server.listening)
        .map(([address]) => `http://${address}:${port}/?phone=${key}`);
    },
    authorized(cookie = '') {
      return cookie.split(';').some((part) => {
        const [name, value] = part.trim().split('=');
        return name === 'wardrobe-phone' && matches(value);
      });
    },
    pair(token, res) {
      if (!matches(token)) return false;
      res.writeHead(303, {
        'Set-Cookie': `wardrobe-phone=${key}; HttpOnly; SameSite=Lax; Path=/`,
        'Referrer-Policy': 'no-referrer',
        'Cache-Control': 'no-store',
        Location: '/',
      });
      res.end();
      return true;
    },
  };
}
