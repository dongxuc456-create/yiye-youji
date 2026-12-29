# One-page Kindergarten Notes (一页幼记)

**Record one real observation, reuse it in three editable drafts.**

A small Chinese-language, offline prototype for early-years educators. Enter observation facts once and reuse them in an internal observation sheet, an aggregate class/week summary, or a draft for one child's family. Facts, teacher reflection and proposed next support are separate fields. The tool generates no invented observations, child scores, diagnoses or automated judgments.

[中文说明](README.md) · [Privacy and limits](PRIVACY.md)

## Getting started

Open the checked-in `index.html` in a modern browser with JavaScript enabled. No login, server, API, network, or installed Node/Python is required to use it. On some mobile file viewers HTML scripts may not run; physical iOS/Android compatibility is not yet verified. A desktop browser is the fallback.

- Start blank or load three clearly labelled **fictional demo observations**.
- Use a temporary code (not a name or initials/pinyin identifying a child), an activity type, a date, and the facts you actually observed. Teacher-authored reflection and next support remain optional.
- Confirm the record; family-draft use is an explicit per-record opt-in.
- Select a draft type, generate, edit and review. Nothing is automatically sent. Family drafts use one selected code and only opted-in records, omit internal reflection, and still require a human to remove identifying free text and check the recipient. The class roll-up omits all codes and source prose and counts records, not child abilities or coverage.
- Manually export a JSON backup and verify that the file was saved. Refresh/close loses the in-memory session. Restore replaces, rather than merges, current data.

Actual exports: UTF-8 TXT draft; UTF-8 BOM/CRLF CSV for strictly authorized internal records (quoted cells with formula-like strings prefixed with an apostrophe); validated JSON backup, including headings. Print invokes the local browser print dialog; PDF export is handled by that browser. No false DOCX/XLSX files. The current limits are 500 records and 6 MiB for backup files.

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

## Actual screenshots (synthetic demo only)

![Desktop in isolated Chrome](docs/demo-desktop.png)

![Mobile viewport: editable reviewed draft](docs/demo-mobile-draft.png)

## Why this scope?

Existing early-years learning journals, such as [Learning Journals](https://learningjournals.co.uk/products/learning-journals/) and [Tapestry](https://tapestry.info/features/online-learning-journals/), provide richer observation and family collaboration tools. This project is not a replacement or reimplementation. Its narrower focus is Chinese-language, local-only deterministic reuse with no account, server or AI-generated child appraisal.

Design references: China's Ministry of Education [Kindergarten Care and Education Quality Assessment Guidelines (2022)](https://www.moe.gov.cn/srcsite/A06/s3327/202202/t20220214_599198.html); [OECD TALIS Starting Strong 2024 report, time use](https://www.oecd.org/en/publications/results-from-talis-starting-strong-2024_20af08c0-en/full-report/staff-practices-with-children-and-time-use-in-early-childhood-education-and-care-settings_b593b971.html). These references motivate process-based observation and reducing repeated documentation; they do not establish that this app meets any regulatory requirement or achieves measurable time savings.

## Data boundaries

No personal names, pictures, medical/diagnostic information, family identities or contact details. A code can still be linked to an individual, so it is not automatically anonymous. Only use real observations with appropriate institution authorization, a lawful basis/permissions as applicable, and protected devices. All exports are unencrypted. No cloud backup. The app does not securely erase device memory or any files already exported. See [PRIVACY.md](PRIVACY.md).

**This is an initial technical prototype**, not an official assessment tool, a clinical system, a compliance certification, a replacement for professional judgment, or an application proven in classrooms. No verified teacher usability study or time-saving metric is claimed.

## Development

```bash
python scripts/build.py
python scripts/build.py --check
node --test tests/core.test.cjs
```

Optional development-only browser test:

```bash
python -m pip install -r requirements-dev.txt
python -m playwright install chromium
python tests/browser_test.py
```

A standalone Chromium test requiring only Node 22+ and an installed Chrome/Chromium browser is also available: set `CHROME_PATH` if necessary, then run `node tests/chromium_offline_test.cjs`. It uses an entirely new temporary browser profile and synthetic records. See [VALIDATION.md](VALIDATION.md) for verified results and blocked/unverified checks, and [CONTRIBUTING.md](CONTRIBUTING.md) for synthetic-only issue reports. See [MAINTAINERS.md](MAINTAINERS.md) for release checks. License: MIT.
