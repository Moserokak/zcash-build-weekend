// "Sign in with ZcashMe": OpenID Connect authorization-code flow with PKCE (public client, no secret).
// ZcashMe proves wallet ownership with an on-chain shielded payment + one-time code in a memo
// (Applied Zcash "Log in with Zcash" pattern). We receive the verified unified address as `sub`.
import { createHash, randomBytes } from 'node:crypto';

export const b64url = (buf) => Buffer.from(buf).toString('base64url');
export const randomToken = (bytes = 32) => b64url(randomBytes(bytes));
export const pkceChallenge = (verifier) => b64url(createHash('sha256').update(verifier).digest());

export function createOidcClient({ issuer, clientId, redirectUri, fetchImpl = fetch }) {
  let discovery = null;

  async function discover() {
    if (discovery) return discovery;
    const res = await fetchImpl(new URL('/.well-known/openid-configuration', issuer));
    if (!res.ok) throw new Error(`OIDC discovery failed (${res.status})`);
    const d = await res.json();
    if (d.issuer !== issuer) throw new Error('OIDC issuer mismatch');
    for (const k of ['authorization_endpoint', 'token_endpoint', 'userinfo_endpoint'])
      if (!d[k] || !String(d[k]).startsWith(issuer)) throw new Error(`OIDC discovery: bad ${k}`);
    discovery = d;
    return d;
  }

  return {
    enabled: Boolean(clientId),

    /** Step 1: build the authorization URL. Store {state, verifier} in the user's session. */
    async start() {
      const d = await discover();
      const verifier = randomToken(32);
      const state = randomToken(16);
      const url = new URL(d.authorization_endpoint);
      url.search = new URLSearchParams({
        client_id: clientId,
        redirect_uri: redirectUri,
        response_type: 'code',
        scope: 'openid profile',
        code_challenge: pkceChallenge(verifier),
        code_challenge_method: 'S256',
        state,
      }).toString();
      return { url: url.toString(), state, verifier };
    },

    /** Step 2: validate the callback, exchange the code, fetch verified claims. */
    async finish({ query, expectedState, verifier }) {
      if (query.error) throw new Error(`Sign-in cancelled or failed: ${query.error}`);
      if (!expectedState || query.state !== expectedState) throw new Error('Invalid sign-in state (possible CSRF)');
      if (query.iss && query.iss !== issuer) throw new Error('Unexpected issuer in callback');
      if (!query.code) throw new Error('Missing authorization code');
      const d = await discover();

      const tokenRes = await fetchImpl(d.token_endpoint, {
        method: 'POST',
        headers: { 'content-type': 'application/x-www-form-urlencoded', accept: 'application/json' },
        body: new URLSearchParams({
          grant_type: 'authorization_code',
          code: query.code,
          redirect_uri: redirectUri,
          client_id: clientId,
          code_verifier: verifier,
        }),
      });
      const tokens = await tokenRes.json().catch(() => ({}));
      if (!tokenRes.ok || !tokens.access_token) throw new Error(`Token exchange failed (${tokenRes.status})`);

      // Claims come straight from the provider's userinfo endpoint over TLS, using a token
      // we obtained ourselves with PKCE, so we do not need to trust anything the browser sent.
      const meRes = await fetchImpl(d.userinfo_endpoint, {
        headers: { authorization: `Bearer ${tokens.access_token}`, accept: 'application/json' },
      });
      const me = await meRes.json().catch(() => ({}));
      if (!meRes.ok || typeof me.sub !== 'string') throw new Error(`Userinfo failed (${meRes.status})`);

      return {
        address: me.zcash_unified_address || me.sub,
        username: me.preferred_username || me.username || null,
        name: me.name || null,
        picture: me.picture || null,
      };
    },
  };
}
