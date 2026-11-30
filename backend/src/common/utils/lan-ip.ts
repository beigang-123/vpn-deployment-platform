import { networkInterfaces } from 'os';

function isPrivateIPv4(ip: string): boolean {
  return (
    ip.startsWith('10.') ||
    ip.startsWith('192.168.') ||
    /^172\.(1[6-9]|2\d|3[0-1])\./.test(ip)
  );
}

function isIgnoredAdapter(name: string, ip: string): boolean {
  const lower = name.toLowerCase();
  if (
    /vethernet|vmware|virtualbox|hyper-v|loopback|bluetooth|docker|wsl|vpn|tun|tap/.test(
      lower,
    )
  ) {
    return true;
  }
  if (name.includes('本地连接')) {
    return true;
  }
  if (ip.startsWith('192.168.137.') || ip.startsWith('169.254.')) {
    return true;
  }
  return false;
}

function isPreferredAdapter(name: string): boolean {
  const lower = name.toLowerCase();
  return /wlan|wi-?fi|ethernet|以太网|无线/.test(lower);
}

export function getLanIPv4(): string | null {
  const preferred: string[] = [];
  const others: string[] = [];

  for (const [name, addrs] of Object.entries(networkInterfaces())) {
    for (const net of addrs || []) {
      const family = net.family === 'IPv4' || (net.family as unknown) === 4;
      if (!family || net.internal) {
        continue;
      }
      if (isIgnoredAdapter(name, net.address) || !isPrivateIPv4(net.address)) {
        continue;
      }
      if (isPreferredAdapter(name)) {
        preferred.push(net.address);
      } else {
        others.push(net.address);
      }
    }
  }

  return preferred[0] || others[0] || null;
}
