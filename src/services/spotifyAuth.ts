/**
 * Official Spotify Web API Authorization Code with PKCE helper
 * Aligns with the PKCE spec (verifier + S256 challenge, CSRF state, code exchange, refresh_token).
 */

const PKCE_VERIFIER_KEY = 'raagya_sp_pkce_verifier';
const PKCE_STATE_KEY = 'raagya_sp_pkce_state';
const PKCE_CLIENT_KEY = 'raagya_sp_pkce_client_id';
const PKCE_REDIRECT_KEY = 'raagya_sp_pkce_redirect_uri';
const TOKEN_STORAGE_KEY = 'raagya_sp_oauth_token';

export interface SpotifyOAuthToken {
  accessToken: string;
  refreshToken?: string;
  clientId: string;
  expiresAt: number;
}

function base64UrlEncode(buffer: ArrayBuffer): string {
  const bytes = new Uint8Array(buffer);
  let binary = '';
  for (let i = 0; i < bytes.byteLength; i++) {
    binary += String.fromCharCode(bytes[i]);
  }
  return btoa(binary).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}

function generateRandomString(length: number): string {
  const chars = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789-._~';
  const values = crypto.getRandomValues(new Uint8Array(length));
  return Array.from(values, (v) => chars[v % chars.length]).join('');
}

export function getSpotifyRedirectUri(): string {
  if (typeof window === 'undefined') return 'http://127.0.0.1:5173/';
  return `${window.location.origin}/`;
}

export async function startSpotifyPkceLogin(clientId: string): Promise<void> {
  const cleanClientId = clientId.trim();
  const verifier = generateRandomString(64);
  const state = generateRandomString(24);
  const data = new TextEncoder().encode(verifier);
  const digest = await crypto.subtle.digest('SHA-256', data);
  const challenge = base64UrlEncode(digest);
  const redirectUri = getSpotifyRedirectUri();

  localStorage.setItem(PKCE_VERIFIER_KEY, verifier);
  localStorage.setItem(PKCE_STATE_KEY, state);
  localStorage.setItem(PKCE_CLIENT_KEY, cleanClientId);
  localStorage.setItem(PKCE_REDIRECT_KEY, redirectUri);

  const params = new URLSearchParams({
    client_id: cleanClientId,
    response_type: 'code',
    redirect_uri: redirectUri,
    state,
    scope:
      'user-read-private playlist-read-private playlist-read-collaborative user-library-read user-top-read',
    code_challenge_method: 'S256',
    code_challenge: challenge,
  });

  window.location.href = `https://accounts.spotify.com/authorize?${params.toString()}`;
}

export async function handleSpotifyPkceCallback(): Promise<{
  token: SpotifyOAuthToken | null;
  error?: string;
}> {
  const params = new URLSearchParams(window.location.search);
  const authError = params.get('error');
  const code = params.get('code');
  const returnedState = params.get('state');

  if (authError) {
    window.history.replaceState({}, document.title, window.location.pathname);
    return { token: null, error: `Spotify login cancelled or failed: ${authError}` };
  }

  if (!code) return { token: null };

  const verifier = localStorage.getItem(PKCE_VERIFIER_KEY);
  const expectedState = localStorage.getItem(PKCE_STATE_KEY);
  const clientId = localStorage.getItem(PKCE_CLIENT_KEY);
  const redirectUri = localStorage.getItem(PKCE_REDIRECT_KEY) || getSpotifyRedirectUri();

  // Clean URL query params promptly
  window.history.replaceState({}, document.title, window.location.pathname);

  if (expectedState && returnedState !== expectedState) {
    return { token: null, error: 'Spotify OAuth state mismatch (CSRF check failed)' };
  }

  if (!verifier || !clientId) {
    return { token: null, error: 'Missing PKCE verifier or Client ID — please retry login' };
  }

  const body = new URLSearchParams({
    client_id: clientId,
    grant_type: 'authorization_code',
    code,
    redirect_uri: redirectUri,
    code_verifier: verifier,
  });

  try {
    const res = await fetch('https://accounts.spotify.com/api/token', {
      method: 'POST',
      headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
      body: body.toString(),
    });

    if (!res.ok) {
      const errText = await res.text().catch(() => '');
      return {
        token: null,
        error: `Spotify token exchange failed (${res.status}). Check Redirect URI matches ${redirectUri}${
          errText ? '' : ''
        }`,
      };
    }

    const json = (await res.json()) as {
      access_token?: string;
      refresh_token?: string;
      expires_in?: number;
    };
    if (!json.access_token) {
      return { token: null, error: 'Spotify did not return an access token' };
    }

    const tokenObj: SpotifyOAuthToken = {
      accessToken: json.access_token,
      refreshToken: json.refresh_token,
      clientId,
      expiresAt: Date.now() + ((json.expires_in || 3600) - 60) * 1000,
    };
    localStorage.setItem(TOKEN_STORAGE_KEY, JSON.stringify(tokenObj));
    localStorage.removeItem(PKCE_VERIFIER_KEY);
    localStorage.removeItem(PKCE_STATE_KEY);
    return { token: tokenObj };
  } catch {
    return { token: null, error: 'Network error during Spotify token exchange' };
  }
}

export async function refreshSpotifyOAuthToken(): Promise<SpotifyOAuthToken | null> {
  try {
    const raw = localStorage.getItem(TOKEN_STORAGE_KEY);
    if (!raw) return null;
    const stored = JSON.parse(raw) as SpotifyOAuthToken;
    if (!stored.refreshToken || !stored.clientId) return null;

    const body = new URLSearchParams({
      grant_type: 'refresh_token',
      refresh_token: stored.refreshToken,
      client_id: stored.clientId,
    });

    const res = await fetch('https://accounts.spotify.com/api/token', {
      method: 'POST',
      headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
      body: body.toString(),
    });
    if (!res.ok) return null;

    const json = (await res.json()) as {
      access_token?: string;
      refresh_token?: string;
      expires_in?: number;
    };
    if (!json.access_token) return null;

    const refreshed: SpotifyOAuthToken = {
      accessToken: json.access_token,
      refreshToken: json.refresh_token || stored.refreshToken,
      clientId: stored.clientId,
      expiresAt: Date.now() + ((json.expires_in || 3600) - 60) * 1000,
    };
    localStorage.setItem(TOKEN_STORAGE_KEY, JSON.stringify(refreshed));
    return refreshed;
  } catch {
    return null;
  }
}

export function loadStoredSpotifyOAuthToken(): SpotifyOAuthToken | null {
  try {
    const raw = localStorage.getItem(TOKEN_STORAGE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as SpotifyOAuthToken;
    if (!parsed.accessToken || Date.now() >= parsed.expiresAt) return null;
    return parsed;
  } catch {
    return null;
  }
}

export function clearSpotifyOAuthToken() {
  localStorage.removeItem(TOKEN_STORAGE_KEY);
}
