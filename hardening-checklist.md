# Deferred database improvements

- Revisit pool connection and queue limits when usage requires tuning.
- Add graceful server shutdown so active requests can finish before the pool closes.
- Add a shared transaction helper if multiple features need it. Source editing already keeps its transaction locally.

## Environment settings

- Revisit detailed authentication-header checks and dependent-setting validation if deployment needs them. For the local MVP, Headers and MySQL report invalid authentication settings when used.

- Validate environment config at startup with Zod. Restore port, timeout, time-zone, URL, authentication-header, and dependent-setting checks. Use the earlier `env.ts` implementation from chat history as a starting point.
