# Security policy

Do not use this independent relay as your only warning channel. No government authority or guaranteed delivery is claimed.

Report vulnerabilities privately through the repository owner's GitHub contact or private vulnerability reporting if enabled. Do not post credentials, private source records or exploit payloads against the public deployment. Include the affected commit, expected/actual behaviour and a sanitized local reproduction.

Release blockers include executable upstream content, TLS bypass, unsafe redirects, missing status/scope filtering, cross-issuer cancellation, false severity/instructions, source failures displayed as an all clear, and persisted snapshots regressing after concurrent ingestion.

Bulletin API routes are read-only. `POST /api/explain` is the public exception: it checks content type, origin, and body size before calling Gemini, rate-limits callers, ignores caller-supplied keys, and does not store the pasted text. A future notification or report mutation API still requires separate authentication, abuse controls, and a reviewed privacy policy. New sources must have bounded response sizes and deadlines, approved hosts/paths, validated schema and deterministic outage tests.

## Security review guidelines

- Verify official link destinations and keep location permissions optional where applicable.
- Check that changes preserve access controls and keep each user's data isolated. For permission changes, look for tests covering both allowed and denied requests.
- Check how new inputs reach file operations, queries, rendered output, and external services. Use the project's validation and safe handling patterns.
- Keep credentials and personal data out of logs, examples, fixtures, and build artifacts. Review changes to dependencies and CI permissions for unnecessary access.
- Use synthetic data for verification. If a finding involves sensitive information, describe the impact privately through the project's reporting process and omit confidential details from public comments.
