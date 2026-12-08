# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## What this is

Ortho Dictate is voice dictation for orthodontic chart notes, built on the browser's Web Speech API in Chrome or Edge. The user picks an appointment template (consult, recall, adjustment, bonding, repositioning, appliance delivery/removal, debond) and dictates. Spoken field names route text into fields, and ortho terms are normalized ("sixteen by twenty-two NiTi" → `.016x.022 NiTi`, "upper right two" → `UR2`). The app then builds a "Label: text" note. `SETUP.md` is the user guide and lists the dictation behaviour users rely on; keep it in sync with changes.

There is no build, no package.json and no dependencies. The repo has two hand-maintained files:

- **`ortho-dictate-smilecloud.user.js`**: a Tampermonkey userscript that runs inside SmileCloud as a floating panel and inserts the note into the note box the user last focused.
- **`OrthoDictate.html`**: the standalone version (copy, paste or save as .txt).

## The core is duplicated

Both files contain the **same core IIFE**. It runs from the `/* OrthoDictate core … */` comment to `})(typeof window !== 'undefined' ? window : globalThis);`. **A change to the core must be made identically in both files.** Check that they match:

```bash
diff <(sed -n '/OrthoDictate core/,/^})(/p' OrthoDictate.html) <(sed -n '/OrthoDictate core/,/^})(/p' ortho-dictate-smilecloud.user.js)
```

Only the wrappers differ:
- The userscript has a metadata header and a second IIFE. That IIFE remembers the last editable element or contentEditable range in the host page, and `insert()` types into it with `execCommand('insertText')` or falls back to the native value setter plus input/change events. It also handles dragging, Alt+O to hide, and the launcher button.
- The HTML calls `OrthoDictate.mount(el, { mode: 'standalone' })`.

## Releasing

Tampermonkey auto-updates from `@updateURL`/`@downloadURL`, the raw GitHub URL on `main`. **Pushing to `main` ships to every installed browser.** For each release, bump **both** `// @version` in the userscript header and `const VERSION` in the core, in both files. Tampermonkey only updates when `@version` increases, and the panel header shows `VERSION`. Commits are titled `vX.Y: summary`.

## Core structure

The core is organized in banner-commented sections, in pipeline order:
- **TEMPLATES** (`DEFAULT_TEMPLATES`): fields with `key`, `label`, `short` label, spoken `aliases` (strings, or `{ say, put, mid }` objects: `put` fills a value, as in "no tmj" → None; `mid` allows a match mid-phrase), `optional`, and `guard`, which stops arch aliases from firing before right/left/and.
- **NORMALIZER** (`normalize`, `postField`): teeth, wires, elastics, units.
- **SEGMENT ROUTER** (`routeSegment`): detects field names and voice commands, including slightly misheard field names.
- **MISHEARD PHRASES** (`preFix`): fixes the raw transcript.
- **AUTO-PLACEMENT**: sends findings to their field without a field name.
- `applySegment`: a pure state reducer over `{values, active, history, justLabeled}`.
- **AI TIDY-UP** (`AI_PROMPT`, `parseNote`).
- **PRE-SET CHOICES** (`FIELD_OPTIONS`, `snapToOptions`).
- `buildNote`: builds the final text.
- Bias phrases for on-device recognition.
- **UI** (`mount`): all DOM and speech-recognition code lives in here.

Everything outside `mount` is pure and exported on `globalThis.OrthoDictate`. That lets you check behaviour in Node without a browser by loading only the core:

```bash
node -e "
const s=require('fs').readFileSync('ortho-dictate-smilecloud.user.js','utf8');const e=s.indexOf('})(typeof window');eval(s.slice(0,s.indexOf('\n',e)));
const O=globalThis.OrthoDictate; console.log(O.normalize('sixteen by twenty-two NiTi'));"
```

There are no tests in the repo, so use this to check normalizer and router changes against example phrases from `SETUP.md`.

## Constraints

- The userscript runs on SmileCloud pages with `@grant none`, and the standalone file must work when opened from disk. Make no network calls, except Chrome's built-in on-device AI for "Tidy up".
- Only settings are persisted (`localStorage` key `orthoDictate.settings`). Draft notes, which contain patient information, are never stored.
- Users add custom word fixes in ⚙ settings and send them to be built into the script. Built-in fixes go in the MISHEARD PHRASES or NORMALIZER sections.

## Background & decisions
- "Ortho Dictate": voice dictation for orthodontic clinical notes, used with Boya mini wireless mics.
- Two versions: a Tampermonkey userscript that adds a panel inside SmileCloud Israel (freilich.smilecloud.app) and inserts the note into the chart, and a standalone OrthoDictate.html for the "Doctor" desktop program and its online version "Dr. Say".
- This repo is PUBLIC: never commit patient info or colleagues' names. Tampermonkey auto-updates from the raw GitHub URL of the .user.js, so bump `@version` with every change, and bump `const VERSION` to match in both files (see Releasing). The HTML page is served via GitHub Pages.
- Templates: Consult, Recall, Adjustment, Bonding, Repositioning, Appliance Delivery, Appliance Removal, Debond. Field order follows his exam sequence (Crossbite before Overbite; TMJ and Sleep near the end).
- Normalization engine fixes known misrecognitions (Midland→midline, self→ceph, Maxway→mandibular, sees/disease→C/D/E primary teeth), handles Palmer notation, wire/elastic terms, out-of-order fields and continuous dictation. Most exam fields snap to preset standard wording chips.
