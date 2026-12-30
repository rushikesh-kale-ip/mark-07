if (self.location.pathname.endsWith('/session-bridge.js')) importScripts('./push-events.js');
// Temporary in-memory token storage
const handoffs = new Map();

self.addEventListener('message', event => {

    const msg = event.data;
    const client = event.source;

    if (
        !client ||
        client.type !== 'window' ||
        client.frameType !== 'top-level'
    ) return;

    const url = new URL(client.url);

    if (url.origin + url.pathname !== self.registration.scope) {
        return;
    }

    if (
        !msg ||
        typeof msg.key !== 'string' ||
        !/^[\w-]{43}$/.test(msg.key)
    ) return;

    const now = Date.now();

    // Remove expired tokens
    for (const [id, item] of handoffs) {
        if (item.until <= now) {
            handoffs.delete(id);
        }
    }

    // Receive token before refresh
    if (
        msg.type === 'mark07:leave' &&
        typeof msg.token === 'string' &&
        msg.token
    ) {

        handoffs.set(msg.key, {
            token: msg.token,
            until: now + 15000
        });

        setTimeout(() => {
            handoffs.delete(msg.key);
        }, 15000);

    }

    else if (msg.type === 'mark07:forget') {
        handoffs.delete(msg.key);
    }

    // Return token after refresh
    else if (
        msg.type === 'mark07:resume' &&
        event.ports[0]
    ) {

        const item = handoffs.get(msg.key);

        handoffs.delete(msg.key);

        event.ports[0].postMessage(item?.token || null);
    }
});