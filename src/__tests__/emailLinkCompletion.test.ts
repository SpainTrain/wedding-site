import {
  resetEmailLinkCompletions,
  runOncePerKey,
} from '../auth/emailLinkCompletion'

describe('runOncePerKey (idempotent email-link completion)', () => {
  beforeEach(() => resetEmailLinkCompletions())

  it('runs once for repeated calls with the same key, sharing the promise', async () => {
    const run = jest.fn().mockResolvedValue('user')
    const first = runOncePerKey('link-a', run)
    const second = runOncePerKey('link-a', run) // StrictMode's second effect
    expect(second).toBe(first)
    await expect(Promise.all([first, second])).resolves.toEqual([
      'user',
      'user',
    ])
    expect(run).toHaveBeenCalledTimes(1)
  })

  it('runs separately for different keys', async () => {
    const run = jest.fn().mockResolvedValue('user')
    await runOncePerKey('link-a', run)
    await runOncePerKey('link-b', run)
    expect(run).toHaveBeenCalledTimes(2)
  })

  it('shares a failure instead of retrying a spent single-use code', async () => {
    const run = jest.fn().mockRejectedValue(new Error('invalid-action-code'))
    const first = runOncePerKey('link-a', run)
    const second = runOncePerKey('link-a', run)
    await expect(first).rejects.toThrow('invalid-action-code')
    await expect(second).rejects.toThrow('invalid-action-code')
    expect(run).toHaveBeenCalledTimes(1)
  })
})
