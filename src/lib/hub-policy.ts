/**
 * One manifest for the Hub.
 *
 * The renderer builds its tabs from `HUB_PANES`, and the Electron guest guard
 * uses the same allowlist for attachment, navigation, and redirects. Keeping
 * both in one module stops the two lists from drifting apart.
 */

export interface HubPaneDefinition {
  id: string;
  label: string;
  kind: 'gui' | 'studio';
  url: string;
  note: string;
  /** The address is user-editable (the OpenBot GUI), so it is checked on load. */
  editableUrl?: boolean;
}

export const HUB_PANES: HubPaneDefinition[] = [
  {
    id: 'claude',
    label: 'Claude web',
    kind: 'gui',
    url: 'https://claude.ai/new',
    note: 'Claude web. Scripted and API work runs on the Claude console lane below, not on this tab',
  },
  {
    id: 'github',
    label: 'GitHub',
    kind: 'gui',
    url: 'https://github.com/notifications',
    note: 'Issues, PRs and reviews without leaving the app',
  },
  {
    id: 'freebuff',
    label: 'Freebuff',
    kind: 'gui',
    url: 'https://freebuff.com',
    note: 'Freebuff GUI',
  },
  {
    id: 'openbot',
    label: 'OpenBot',
    kind: 'gui',
    url: 'http://127.0.0.1:8080',
    note: 'OpenBot controller GUI on the LAN — set the robots address below',
    editableUrl: true,
  },
  {
    id: 'studio',
    label: '3D Studio',
    kind: 'studio',
    url: '',
    note: 'Creation happens in the Studio. Nothing is authored anywhere else.',
  },
];

/** The lanes the Hub is for; these must be https. */
const LANE_HOSTS = ['claude.ai', 'github.com', 'freebuff.com'];

/** Sign-in pages the lanes legitimately redirect to. */
const AUTH_HOSTS = [
  'accounts.google.com',
  'appleid.apple.com',
  'login.microsoftonline.com',
  'github.com',
  'claude.ai',
  'freebuff.com',
];

function hostMatches(host: string, domain: string): boolean {
  return host === domain || host.endsWith(`.${domain}`);
}

/** Loopback, link-local is deliberately excluded, and RFC 1918 addresses. */
export function isPrivateHubHost(host: string): boolean {
  const value = String(host ?? '').toLowerCase();
  if (value === 'localhost' || value === '127.0.0.1' || value === '::1' || value === '[::1]') return true;
  if (value.endsWith('.local')) return true;
  return /^(10\.|192\.168\.|172\.(1[6-9]|2\d|3[01])\.)/.test(value);
}

/**
 * The Hub may show only the lane hosts, their sign-in hosts, and a loopback or
 * private OpenBot address. Embedded credentials, javascript:, file:, bare
 * lookalike domains, and link-local metadata addresses are refused.
 */
export function isAllowedHubUrl(raw: string): boolean {
  let url: URL;
  try {
    url = new URL(String(raw ?? '').trim());
  } catch {
    return false;
  }
  if (url.username || url.password) return false;
  const host = url.hostname.toLowerCase();
  if (!host) return false;
  if (url.protocol === 'https:') {
    if (LANE_HOSTS.some((domain) => hostMatches(host, domain))) return true;
    if (AUTH_HOSTS.some((domain) => hostMatches(host, domain))) return true;
  }
  return ['http:', 'https:'].includes(url.protocol) && isPrivateHubHost(host);
}
