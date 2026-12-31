# One-page Kindergarten Notes (一页幼记)

**Record one real observation, reuse it in four editable drafts.**

A small Chinese-language, offline prototype for early-years educators. Enter observation facts once and reuse them in an internal observation sheet, an aggregate class/week summary, an internal review packet of selected observations, or a draft for one child's family. Facts, teacher reflection and proposed next support are separate fields. The tool generates no invented observations, child scores, diagnoses or automated judgments.

[中文说明](README.md) · [Privacy and limits](PRIVACY.md)

## Getting started

Download the [GitHub source ZIP](https://github.com/dongxuc456-create/yiye-youji/archive/refs/heads/main.zip), extract it, and open the checked-in `index.html` in a modern browser with JavaScript enabled. No login, server, API, network, or installed Node/Python is required to use it. On some mobile file viewers HTML scripts may not run; physical iOS/Android compatibility is not yet verified. A desktop browser is the fallback.

- Start blank or load three clearly labelled **fictional demo observations**.
- Use a temporary code (not a name or initials/pinyin identifying a child), an activity type, a date, and the facts you actually observed. Teacher-authored reflection and next support remain optional.
- Confirm the record; family-draft use is an explicit per-record opt-in.
- Select a draft type, generate, edit and review. Nothing is automatically sent. Family drafts use one selected code and only opted-in records, omit internal reflection, and still require a human to remove identifying free text and check the recipient. The class roll-up omits all codes and source prose and counts records, not child abilities or coverage.
- Manually export a passphrase-encrypted backup (recommended) or an explicitly approved plaintext JSON backup. Verify the encrypted file by selecting it and choosing verification without restoring. Refresh/close loses the in-memory session. v0.3.1 protects partial observation inputs and uncommitted headings with a discard confirmation and moves keyboard focus to visible tabs on cross-panel navigation. Before-unload reminders depend on the browser; they are not autosave. Restore replaces, rather than merges, current data.

Actual exports: UTF-8 TXT draft; UTF-8 BOM/CRLF CSV for strictly authorized internal records (quoted cells with formula-like strings prefixed with an apostrophe; best-effort only, not universally safe across spreadsheet programs or re-saving CSV in Excel; import trusted files as text, do not enable external links or formulas; see [OWASP CSV Injection](https://owasp.org/www-community/attacks/CSV_Injection)); passphrase-encrypted .yyjenc backup or legacy validated plaintext JSON including headings. Print invokes the local browser print dialog; PDF export is handled by that browser. No false DOCX/XLSX files. The current limits are 500 records and 6 MiB of underlying JSON, with a larger bounded encrypted envelope.

### Windows and Linux

On Windows, double-click the extracted `index.html` or right-click it and choose an installed JavaScript-enabled browser such as Chrome/Edge. From PowerShell in the extracted directory:

~~~powershell
Start-Process -FilePath (Resolve-Path .\index.html).Path
~~~

On a Linux desktop with a JavaScript-capable browser, open `index.html` in the file manager or run:

~~~bash
xdg-open "$PWD/index.html"
~~~

Start with the labelled synthetic demo. No API key, account, server, Node or Python is required at runtime. Use real observations only with institution approval and the required authorizations.

## New in v0.2: retrieve and reuse selected observations

Use optional date/activity/code filters to find records. Select **Internal teaching review**, choose a date range (up to 31 days) and optionally an activity, and manually select 1–20 relevant reviewed records. An editable text draft preserves record IDs and source facts, teacher reflection and planned support in date order. Unfilled fields remain empty; no default select-all, coverage targets or ratings. Changing scope, selection or source observations clears the draft review. The draft includes source codes and internal notes: use only for authorized internal work, never for a family message.

Old v0.1 backups are compatible (schema_version=1). Filters change only the visible list; JSON/CSV still include the entire session. Use one authorized observation scope per session; avoid mixing codes from different classes.

See [RESEARCH.md](RESEARCH.md) for public workflow evidence and explicitly unverified benefit hypotheses.

## New in v0.3: local encrypted backup and recovery check

Choose the encrypted backup option, enter an independent long passphrase twice (16–128 characters, preferably multiple random words), download and verify the file without replacing your live records. The passphrase is not persisted by application code. Wrong passwords, tampering, cancellation and incompatible parameters do not restore data. Export and verification operate locally with no external keys, provider or account. Legacy schema_version=1 plaintext files remain supported with explicit consent, and older releases do not read the encrypted format. [Cryptographic format and limitations](CRYPTO_BACKUP.md).

![Real isolated-browser encrypted backup verification (synthetic)](docs/demo-encrypted-verify.png)

## v0.3.3: import integrity

Reject malformed UTF-16 surrogate code units before normalization to prevent silent replacement during TXT/CSV export. Valid supplementary characters remain supported. The backup format is unchanged and invalid imports do not replace active records.

## v0.3.2: traceability and distinct downloads

Individual internal observation drafts include existing record IDs; family drafts and aggregate weekly summaries do not. Repeated export filenames add an ephemeral per-page random suffix and increasing sequence, reducing collisions without child codes or record IDs in filenames. Generated names are distinct within one running page sequence, not guaranteed across all sessions or user-selected save paths. Encrypted backup filenames contain no date, mode or child identity; manually verify saved files.

## Actual screenshots (synthetic demo only)

![Desktop in isolated Chrome](docs/demo-desktop.png)

![Mobile viewport: editable reviewed draft](docs/demo-mobile-draft.png)

![Mobile viewport: selecting records for an internal review](docs/demo-mobile-packet.png)

## Why this scope?

Existing early-years learning journals, such as [Learning Journals](https://learningjournals.co.uk/products/learning-journals/) and [Tapestry](https://tapestry.info/features/online-learning-journals/), provide richer observation and family collaboration tools. This project is not a replacement or reimplementation. Its narrower focus is Chinese-language, local-only deterministic reuse with no account, server or AI-generated child appraisal.

Design references: China's Ministry of Education [Kindergarten Care and Education Quality Assessment Guidelines (2022)](https://www.moe.gov.cn/srcsite/A06/s3327/202202/t20220214_599198.html); [OECD TALIS Starting Strong 2024 report, time use](https://www.oecd.org/en/publications/results-from-talis-starting-strong-2024_20af08c0-en/full-report/staff-practices-with-children-and-time-use-in-early-childhood-education-and-care-settings_b593b971.html). These references motivate process-based observation and reducing repeated documentation; they do not establish that this app meets any regulatory requirement or achieves measurable time savings.

## Data boundaries

No personal names, pictures, medical/diagnostic information, family identities or contact details. A code can still be linked to an individual, so it is not automatically anonymous. Only use real observations with appropriate institution authorization, a lawful basis/permissions as applicable, and protected devices. v0.3 offers optional locally authenticated encryption of backup files only. Plaintext JSON/CSV/TXT, print, clipboard and the live page remain unencrypted; long passphrases do not guarantee strength. Forgotten passphrases cannot be recovered. If Web Crypto is unavailable, the app will not silently fall back to plaintext. No cloud backup. The app does not securely erase device memory or any files already exported. See [PRIVACY.md](PRIVACY.md).

**This is an initial technical prototype**, not an official assessment tool, a clinical system, a compliance certification, a replacement for professional judgment, or an application proven in classrooms. No verified teacher usability study or time-saving metric is claimed.

## Development

```bash
python scripts/build.py
python scripts/build.py --check
node --test tests/core.test.cjs tests/encrypted-backup.test.cjs
```

Optional development-only browser test:

```bash
python -m pip install -r requirements-dev.txt
python -m playwright install chromium
python tests/browser_test.py
```

A standalone Chromium test requiring only Node 22+ and an installed Chrome/Chromium browser is also available: set `CHROME_PATH` if necessary, then run `node tests/chromium_offline_test.cjs`. It uses an entirely new temporary browser profile and synthetic records. See [VALIDATION.md](VALIDATION.md) for verified results and blocked/unverified checks, and [CONTRIBUTING.md](CONTRIBUTING.md) for synthetic-only issue reports. See [MAINTAINERS.md](MAINTAINERS.md) for release checks. License: MIT.
