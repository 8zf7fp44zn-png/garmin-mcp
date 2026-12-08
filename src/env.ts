import type { OAuthHelpers } from "@cloudflare/workers-oauth-provider";

export interface Env {
  OAUTH_KV: KVNamespace;
  OAUTH_PROVIDER: OAuthHelpers;
  /** The only GitHub account allowed to sign in. Set as a secret, like the three below. */
  ALLOWED_GITHUB_LOGIN?: string;
  /** Optional. Only needed to pin one address when the Worker answers on several. */
  PUBLIC_URL?: string;
  /** Optional. Comma-separated hosts allowed to receive the OAuth redirect. Default: claude.ai, claude.com. */
  ALLOWED_REDIRECT_HOSTS?: string;
  GARMIN_API_KEY: string;
  GITHUB_CLIENT_ID: string;
  GITHUB_CLIENT_SECRET: string;
}

/** What the OAuth provider stores in each grant and hands to the MCP handler. */
export interface Props extends Record<string, unknown> {
  login: string;
}

/** The Worker's public address: PUBLIC_URL if set, otherwise the address this request came in on. */
export function publicOrigin(request: Request, env: Env): string {
  return new URL(env.PUBLIC_URL || request.url).origin;
}

/** The allowed GitHub login, lowercased, or undefined if it isn't set (then nobody gets in). */
export function allowedLogin(env: Env): string | undefined {
  const login = env.ALLOWED_GITHUB_LOGIN?.trim().replace(/^@/, "").toLowerCase();
  return login || undefined;
}

const DEFAULT_REDIRECT_HOSTS = ["claude.ai", "claude.com"];

/**
 * Only Claude may receive the authorization code. Without this, anyone could register an OAuth client
 * that redirects to their own site and trick the owner into approving it with a link.
 * localhost (http) is allowed only if listed in ALLOWED_REDIRECT_HOSTS, for local testing.
 */
export function redirectAllowed(uri: string, env: Env): boolean {
  const listed = (env.ALLOWED_REDIRECT_HOSTS ?? "").split(",").map((h) => h.trim().toLowerCase()).filter(Boolean);
  const hosts = listed.length ? listed : DEFAULT_REDIRECT_HOSTS;
  let url: URL;
  try {
    url = new URL(uri);
  } catch {
    return false;
  }
  const host = url.hostname.toLowerCase();
  if (!hosts.includes(host)) return false;
  const local = host === "localhost" || host === "127.0.0.1";
  return url.protocol === "https:" || (local && url.protocol === "http:");
}
