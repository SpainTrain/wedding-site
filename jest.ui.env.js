// jsdom has no fetch API, but firebase 11+ (auth, functions, ...) reads the
// global `fetch`/`Response`/... at import time. Share Node's own with the
// jsdom test global. Tests never hit the network.
const JSDOMEnvironment = require('jest-environment-jsdom').default

class JSDOMWithFetchEnvironment extends JSDOMEnvironment {
  constructor(...args) {
    super(...args)
    for (const name of ['fetch', 'Headers', 'Request', 'Response']) {
      this.global[name] = globalThis[name]
    }
  }
}

module.exports = JSDOMWithFetchEnvironment
