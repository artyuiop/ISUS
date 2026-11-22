import { UAParser } from 'ua-parser-js';

export function getDeviceName(userAgent?: string): string {
  // ไม่มี User-Agent
  if (!userAgent) return 'Unknown Device';

  const parser = new UAParser(userAgent);

  const os = parser.getOS();
  const browser = parser.getBrowser();

  // รวมชื่อ OS และ Browser
  const osName = os.name ?? 'Unknown OS';
  const browserName = browser.name ?? 'Unknown Browser';

  return `${osName} · ${browserName}`;
}

// Windows 10 · Firefox
// Android · Chrome
// iOS · Safari
// macOS · Safari