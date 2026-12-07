/* Detects the host machine's reachable LAN IPv4 addresses so a 2nd player
 * on iOS or Android (same Wi-Fi) gets a working link instead of localhost. */
import os from 'node:os';

const VIRTUAL_RE = /vethernet|hyper-v|wsl|virtualbox|vmware|docker|loopback|tailscale|zerotier|hamachi|bluetooth/i;
const WIFI_RE = /wi-?fi|wlan|wireless|en0/i;

export function getLanInfo(port = 3000) {
  const ifaces = os.networkInterfaces();
  const candidates = [];

  for (const [name, list] of Object.entries(ifaces)) {
    for (const info of list || []) {
      if (!info || info.internal) continue;
      const isV4 = info.family === 'IPv4' || info.family === 4;
      if (!isV4 || !info.address || info.address.startsWith('169.254.')) continue;
      let score = 0;
      if (WIFI_RE.test(name)) score += 30;
      if (!VIRTUAL_RE.test(name)) score += 20;
      if (info.address.startsWith('192.168.')) score += 15;
      else if (info.address.startsWith('10.')) score += 10;
      else if (/^172\.(1[6-9]|2\d|3[0-1])\./.test(info.address)) score += 5;
      candidates.push({ name, address: info.address, score });
    }
  }

  candidates.sort((a, b) => b.score - a.score);
  const lanUrls = candidates.map(c => `http://${c.address}:${port}`);
  return {
    port,
    hostIp: candidates[0]?.address || null,
    lanUrl: lanUrls[0] || `http://localhost:${port}`,
    lanUrls
  };
}
