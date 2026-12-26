# Contributing to Inbox Thunai

Try a small change first, such as improving Tamil help text, adding a fictional test for an important subject in another language, or clarifying an error message. For a larger change, open an issue describing who needs it and how to reproduce the problem with made-up messages.

1. Fork the project and make a branch, for example `fix/protect-receipts`.
2. Reproduce the problem using `tests/mock.cjs`. Add a test to `tests/inbox.test.cjs`.
3. Make the smallest change and run `npm test` and `npm run demo` with Node 20 or later. Keep tests offline. Use no personal account data.
4. Include the problem, expected behavior, test result, and any permission changes in your pull request. Acknowledge any remaining limitations. Update both guides for UI changes.

Keep cleanup opt-in, message-level and reversible while Trash is retained. Preserve Preview without Gmail writes, the review period, final eligibility checks, and stop controls. Do not add forwarding, tracking or new OAuth scopes without explicit design review.

See [SECURITY.md](SECURITY.md) for private reports. Contributions are under the project's MIT license.
