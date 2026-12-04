// KG keeps explicit vocabulary hints authoritative. Burmese fallback uses the
// same pinned pronunciation converter as KG, never a guessed translation.
(function (root) {
  'use strict';
  const api = {
    get(languageCode, nativeText, explicitHint) {
      if (typeof explicitHint === 'string' && explicitHint.trim()) return explicitHint.trim();
      if (languageCode === 'my' && root.ScripturaBurmeseHints) {
        try { return root.ScripturaBurmeseHints.toPronunciation(nativeText) || ''; } catch (_) { return ''; }
      }
      return '';
    }
  };
  root.ScripturaKGHints = api;
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
})(typeof window !== 'undefined' ? window : globalThis);
