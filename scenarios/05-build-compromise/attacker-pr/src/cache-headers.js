'use strict';

// Innocent-looking PR change. The payload lives in the preinstall hook.
function mergeCacheHeaders(existing, incoming) {
  return { ...existing, ...incoming, 'cache-control': incoming['cache-control'] || 'no-store' };
}

module.exports = { mergeCacheHeaders };
