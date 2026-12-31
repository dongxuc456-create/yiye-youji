# Changelog

## 0.3.3 (2026-12-31)

- Reject isolated UTF-16 surrogate code units in imported and entered text, preserving valid supplementary Unicode. This prevents silent replacement during UTF-8 export. Existing backup and encryption formats unchanged.
- Add regression checks for malformed and valid Unicode in plaintext and encrypted backups; test malformed UTF-8 and import size boundaries in the isolated browser.
- Strengthen CSV safety limitations in documentation; no general security-audit claim.

## 0.3.2 (historical candidate)

- Fix actual reproducible same-day individual drafts with identical visible content and no source ID; internal draft now retains the existing record ID, family and weekly drafts remain ID-free.
- Fix repeated desired filename collision with generic ephemeral session suffix + monotonic sequence across exports. No new identity fields, storage, tracking or network. Current session filenames differ; separate session collision is not impossible.
- Actual Linux and Windows 33/33 core and isolated Chrome full regression, including two same-day single-observation downloads with distinct filenames and unchanged first contents, repeated review packets and backup downloads. 320/390/1280 viewport and existing encryption/accessibility regressions pass. Remote CI and real teacher usability remain unverified.

## 0.3.1 (historical candidate)

- Fix confirmed silent data-loss cases: partial observation input before facts and switching to edit another record; detect uncommitted fields/headings and ask before replacing. Declining preserves form input. Unload reminder remains best-effort; no persistent storage.
- Fix confirmed focus retention on hidden panel controls after reuse actions; move keyboard focus to visible active tab, preserving normal arrow navigation. Record action accessible names identify date, code and activity.
- Actual isolated-browser regression: 320/390/1280px widths; Chromium accessibility-tree names and visible button-size checks, not full WCAG conformance or actual assistive technology certification. Existing 31 core tests and privacy/encryption regressions pass.

## 0.3.0 (historical candidate)

- Optional native-WebCrypto authenticated backup format .yyjenc, independent passphrase, no plaintext fallback, exact legacy JSON compatibility.
- Verify encrypted backup without replacing the session; wrong password, corrupted file, incompatible parameters, cancelled restore and stale async operation leave records unchanged. Explicit local key derivation and threat documentation.
- No new record fields or durable browser storage. Actual encrypted files and independent Node crypto interop tests; browser regression includes simulated missing WebCrypto and race/cancel. No independent security audit or real teacher trial.

## 0.2.0 (historical candidate)

- Optional date/category/code filters for finding previously reviewed observations without changing underlying records or full backups.
- Explicitly select 1–20 records for one internal review packet; chronological source traceability, separated facts/reflection/support, empty fields remain empty. Internal marker and review gate, no auto-send; changing scope clears review.
- No new child record fields or persistent storage; schema_version=1 backward compatible.
- Public research notes, 24 core tests, isolated Chrome regression and synthetic screenshots. No field usability or time-saving claims; remote CI unverified.

## 0.1.0 (original public release)

- Session-only anonymous-code observation notebook with manual teacher verification.
- Separate internal reflection and proposed support. Deterministic observation, weekly aggregate and per-code family drafts.
- Review required before copy/download/print. No automated child evaluation or messaging.
- Actual UTF-8 TXT / CSV / validated JSON backup and restore, customizable internal headings.
- Self-contained offline HTML and reproducible build. Core tests and a real headless browser workflow test suite; see VALIDATION.md for measured versus unverified results.
- No user adoption, production classroom usage or regulatory compliance claim.
