# Security

Current locally verified version: 0.3.x. This is a local educational-documentation prototype, not a security-audited record management system.

Report vulnerabilities using a minimal synthetic reproduction. If the hosting repository provides GitHub private vulnerability reporting, use that. Never include real children's information, a live institution's backup, login credentials or screenshots with personal data. Do not attempt to test another person's system or records.

Local threat limits: no account/authentication, persistent encrypted-at-rest store, multi-user isolation, policy enforcement or secure erasure. Optional v0.3 AES-GCM encrypted backup export does not protect live memory, device, other exports or a weak password. Users must use institution-approved protected devices and storage; avoid untrusted modified HTML, scripts/extensions and public file sharing. See PRIVACY.md.

For encryption specifics, protocol and test boundaries, see [CRYPTO_BACKUP.md](CRYPTO_BACKUP.md). No independent cryptographic or privacy audit is claimed. Never submit genuine backups, encrypted or plaintext, or any real passphrase in issues or logs.

The app deliberately has no telemetry, remote AI or network use in its runtime. If a future change adds any data communication, account system or persistent browser data, document the model and require a separate privacy/security review before release.
