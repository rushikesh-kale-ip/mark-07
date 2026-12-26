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

export async function login(silent = false) {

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

    if (silent) {
        params.set('immediate', 'true');
    }

    window.location.assign(authorizationUrl);
}

let accessToken = null;

export async function handleCallback() {

    const params = new URLSearchParams(window.location.search);

    const code = params.get('code');
    const state = params.get('state');
    const error = params.get('error');

    if (!code && !error) return resumeAfterReload();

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

const handoffKey = 'mark07:handoff';

let worker;

if ('serviceWorker' in navigator) {

    const register = import.meta.env.DEV
        ? navigator.serviceWorker.register('./session-bridge.js')
        : Promise.resolve();

    register
        .then(() => navigator.serviceWorker.ready)
        .then(reg => {
            if (reg.scope === new URL('./', location.href).href) {
                worker = reg.active;
            }
        })
        .catch(() => {});
}

// Temporarily transfer token before page reload
window.addEventListener('pagehide', event => {

    if (!accessToken || event.persisted || !worker) return;

    try {
        const key = generateRandomString();

        sessionStorage.setItem(handoffKey, key);

        worker.postMessage({
            type: 'mark07:leave',
            key,
            token: accessToken
        });

    } catch {
        // Fall back to normal OAuth authentication
    }
});

// Restore session after refresh
async function resumeAfterReload() {

    const key = sessionStorage.getItem(handoffKey);

    sessionStorage.removeItem(handoffKey);

    if (
        !key ||
        !('serviceWorker' in navigator) ||
        performance.getEntriesByType('navigation')[0]?.type !== 'reload'
    ) {
        return false;
    }

    const token = await new Promise(resolve => {

        const channel = new MessageChannel();

        const finish = value => {
            clearTimeout(timeout);
            channel.port1.close();
            resolve(value);
        };

        const timeout = setTimeout(() => finish(null), 1200);

        channel.port1.onmessage = event => finish(event.data);

        navigator.serviceWorker.getRegistration('./')
            .then(reg => {

                if (
                    !reg?.active ||
                    reg.scope !== new URL('./', location.href).href
                ) {
                    return finish(null);
                }

                reg.active.postMessage(
                    {
                        type: 'mark07:resume',
                        key
                    },
                    [channel.port2]
                );
            })
            .catch(() => finish(null));
    });

    if (!token) return false;

    // Validate existing token with Salesforce
    const url =
        `${config.domain}${config.endpoints.data}/${config.apiVersion}/`;

    const response = await fetch(url, {
        headers: {
            Authorization: `Bearer ${token}`
        },
        credentials: 'omit',
        redirect: 'error',
        cache: 'no-store',
        signal: AbortSignal.timeout(12000)
    });

    if (response.status === 401) return false;

    if (!response.ok) {
        throw new Error(
            `Salesforce session check failed: ${response.status}`
        );
    }

    const resources = await response.json();

    if (!resources.sobjects) {
        throw new Error('Unexpected Salesforce response');
    }

    accessToken = token;

    return true;
}

// Keep the bearer token private to this module and restrict its destination.
export async function getDashboard(signal) {
    if (!accessToken) throw new Error('SESSION_EXPIRED');
    const response = await fetch(new URL(config.endpoints.dashboard, config.domain), {
        headers: { Authorization: 'Bearer ' + accessToken, Accept: 'application/json' },
        cache: 'no-store', credentials: 'omit', redirect: 'error', signal
    });
    if (response.status === 401) throw new Error('SESSION_EXPIRED');
    const body = await response.json().catch(() => null);
    if (!response.ok || body?.ok !== true || !body.data?.profile) {
        const code = typeof body?.error === 'string' ? body.error : 'HTTP ' + response.status;
        throw new Error(response.status === 403 ? 'CHECK_READ_ACCESS' : code);
    }
    return body.data;
}
