/**
 * Offline stand-ins for the only two third-party assets the Auth emulator's
 * Google sign-in popup needs. Every other non-local request stays aborted.
 *
 *  - https://apis.google.com/js/api.js  ("gapi"): the Firebase Auth SDK loads
 *    gapi.iframes to talk to a hidden helper iframe (served by the emulator at
 *    /emulator/auth/iframe), and the emulator's iframe loads the same script
 *    to talk back to the SDK. Only a tiny subset of the API is used (open /
 *    ping / restyle / register / send), reimplemented below over postMessage.
 *    The SDK's real sign-in logic is untouched; this is only the transport.
 *  - https://unpkg.com/material-components-web: styling/ripples for the
 *    emulator's account chooser. Not needed for it to function.
 *
 * If a future firebase-js-sdk changes how popups reach the iframe, this shim
 * is the first thing to look at when admin login breaks.
 */

export const GAPI_STUB = `
(function () {
  var MARK = '__gapiStub';
  var CROSS_ORIGIN_IFRAMES_FILTER = function () { return true; };

  // One end of a postMessage "channel" to a specific window
  function endpoint(getTarget) {
    var handlers = {};
    var queued = {}; // messages that arrived before their handler registered
    var pending = {};
    var nextId = 0;

    function deliver(m, source) {
      var result;
      try { result = handlers[m.name](m.data); } catch (err) { console.debug('gapi stub handler threw', err); }
      source.postMessage({ __gapiStub: true, kind: 'reply', id: m.id, responses: [result] }, '*');
    }

    window.addEventListener('message', function (e) {
      var m = e.data;
      if (!m || !m[MARK] || e.source !== getTarget()) return;
      if (m.kind === 'send') {
        if (handlers[m.name]) deliver(m, e.source);
        else (queued[m.name] = queued[m.name] || []).push({ m: m, source: e.source });
      } else if (m.kind === 'reply' && pending[m.id]) {
        var cb = pending[m.id];
        delete pending[m.id];
        // Real gapi contains exceptions thrown by callbacks; so do we
        // (the SDK's webStorageSupport callback deliberately ends in _fail).
        try { cb(m.responses); } catch (err) { console.debug('gapi stub callback threw', err); }
      }
    });
    return {
      register: function (name, fn) {
        handlers[name] = fn;
        (queued[name] || []).splice(0).forEach(function (q) { deliver(q.m, q.source); });
      },
      send: function (name, data, cb) {
        var id = ++nextId;
        if (cb) pending[id] = cb;
        getTarget().postMessage({ __gapiStub: true, kind: 'send', id: id, name: name, data: data }, '*');
      },
    };
  }

  var iframesApi = {
    CROSS_ORIGIN_IFRAMES_FILTER: CROSS_ORIGIN_IFRAMES_FILTER,
    Iframe: function () {},
    getContext: function () {
      return {
        // SDK side: create the hidden helper iframe
        open: function (params, onOpen) {
          var el = document.createElement('iframe');
          var attrs = params.attributes || {};
          Object.keys(attrs).forEach(function (k) {
            if (k === 'style') Object.assign(el.style, attrs[k]);
            else el.setAttribute(k, attrs[k]);
          });
          var loaded = new Promise(function (resolve) { el.addEventListener('load', function () { resolve(); }); });
          el.src = params.url;
          (params.where || document.body).appendChild(el);
          var ep = endpoint(function () { return el.contentWindow; });
          var handle = {
            restyle: function () { return Promise.resolve(); },
            ping: function (cb) { return loaded.then(function () { if (cb) cb(); }); },
            register: ep.register,
            send: ep.send,
          };
          return Promise.resolve(onOpen(handle));
        },
        // Helper iframe side: talk to the SDK in the parent window
        getParentIframe: function () {
          return endpoint(function () { return window.parent; });
        },
      };
    },
  };

  window.gapi = {
    load: function (_name, opts) {
      var cb = typeof opts === 'function' ? opts : opts && opts.callback;
      setTimeout(function () { cb && cb(); }, 0);
    },
    iframes: iframesApi,
  };

  // Mimic api.js: run ?onload=<globalFn>, and the emulator iframe's gapi_onload
  var src = (document.currentScript && document.currentScript.src) || '';
  var m = /[?&]onload=([^&]+)/.exec(src);
  if (m && typeof window[m[1]] === 'function') window[m[1]]();
  if (typeof window.gapi_onload === 'function') window.gapi_onload();
})();
`
