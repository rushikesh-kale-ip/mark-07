import config from '../config/salesforce.config.js';

// Convert binary data into URL-safe Base64
function base64UrlEncode(buffer) {
    return btoa(String.fromCharCode(...new Uint8Array(buffer)))
        .replace(/\+/g, '-')
        .replace(/\//g, '_')
        .replace(/=+$/, '');
}

// Generate a cryptographically secure random string
function generateRandomString() {
    const randomBytes = crypto.getRandomValues(new Uint8Array(32));
    return base64UrlEncode(randomBytes);
}

// Generate PKCE challenge using SHA-256
async function generateCodeChallenge(verifier) {
    const encoder = new TextEncoder();
    const data = encoder.encode(verifier);

    const hash = await crypto.subtle.digest('SHA-256', data);

    return base64UrlEncode(hash);
}

export async function login() {

    const codeVerifier = generateRandomString();
    const codeChallenge = await generateCodeChallenge(codeVerifier);
    const state = generateRandomString();

    sessionStorage.setItem('mark07_code_verifier', codeVerifier);
    sessionStorage.setItem('mark07_oauth_state', state);

    const params = new URLSearchParams({
        response_type: 'code',
        client_id: config.clientId,
        redirect_uri: config.redirectUri,
        scope: config.scope,
        state: state,
        code_challenge: codeChallenge,
        code_challenge_method: 'S256'
    });

    const authorizationUrl =
        `${config.domain}${config.endpoints.authorize}?${params}`;

    window.location.assign(authorizationUrl);
}

let accessToken = null;

export async function handleCallback() {

    const params = new URLSearchParams(window.location.search);

    const code = params.get('code');
    const state = params.get('state');
    const error = params.get('error');

    if (!code && !error) return false;

    const savedState =
        sessionStorage.getItem('mark07_oauth_state');

    const codeVerifier =
        sessionStorage.getItem('mark07_code_verifier');

    // Remove OAuth parameters from browser URL
    window.history.replaceState(
        {},
        document.title,
        window.location.pathname
    );

    // Validate OAuth state
    if (!savedState || state !== savedState || !codeVerifier) {
        throw new Error('Invalid OAuth state');
    }

    // Remove temporary authentication data
    sessionStorage.removeItem('mark07_oauth_state');
    sessionStorage.removeItem('mark07_code_verifier');

    if (error) {
        throw new Error('Salesforce authorization failed');
    }

    const response = await fetch(
        `${config.domain}${config.endpoints.token}`,
        {
            method: 'POST',
            cache: 'no-store',
            headers: {
                'Content-Type': 'application/x-www-form-urlencoded'
            },
            body: new URLSearchParams({
                grant_type: 'authorization_code',
                client_id: config.clientId,
                redirect_uri: config.redirectUri,
                code: code,
                code_verifier: codeVerifier
            })
        }
    );

    if (!response.ok) {
        throw new Error(`Token exchange failed: ${response.status}`);
    }

    const data = await response.json();

    if (!data.access_token) {
        throw new Error('Access token missing');
    }

    accessToken = data.access_token;

    return true;
}