'use strict';

/**
 * Provider-neutral delivery seam. Supply an adapter with send({ to, subject, text })
 * when an approved mail service is configured; until then no message is sent.
 */
function createEmailDelivery(provider = null) {
  return {
    get configured() { return Boolean(provider && typeof provider.send === 'function'); },
    async send(message) {
      if (!provider || typeof provider.send !== 'function') return { sent: false, reason: 'provider_not_configured' };
      await provider.send(message);
      return { sent: true };
    },
  };
}

module.exports = { createEmailDelivery };
