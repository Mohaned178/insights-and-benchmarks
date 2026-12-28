# Package and README Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

Status: on 28 December 2026 Mohanad asked for this plan and said to start building when it is finished. So the proposed answers below are used, and he can still change each one. **Publishing is not included in that yes.**

**Goal:** `npm install` of one file adds the plugin to a real Medusa store, and a README tells the developer everything the design asks for.

**Architecture:** `medusa plugin:build` compiles `src` into `.medusa/server`. `package.json` decides what goes into the package and what the store must already have. The package is tested as a store would get it: packed into a `.tgz` file and installed in new stores outside this project.

**Tech Stack:** Medusa's own CLI, npm, pnpm. No new package.

**Spec:** `docs/superpowers/specs/2026-12-28-medusa-plugin-design.md`: sections 9, 10 (points 6 and 7) and 11 (step 5).

## Questions for Mohanad

**Only you can decide these. They stop the publishing, not the building**

| # | Question | Until you answer |
|---|---|---|
| 1 | The final package name | **Answered on 28 December:** `medusa-plugin-weekly-check` |
| 2 | The licence. The GitHub repository is public and has none, so today nobody may legally use the code. Medusa's own plugins use MIT, and I recommend it. Which name goes in it? | **Answered on 28 December:** MIT, in Mohanad's name |
| 3 | When to publish, and with which npm account | **Answered on 28 December:** after his own review, with his own npm account |

**With a proposed answer**

| # | Question | Proposed answer |
|---|---|---|
| 4 | First version number | `0.1.0` |
| 5 | Medusa's guide says to declare its packages with one exact version. Then every other Medusa version gives a warning or an error | Ranges, because the design promises "2.18 or newer". See the table below |
| 6 | The newest Medusa is now 2.25.6. We develop on 2.25.5 | Keep 2.25.5 here. Test the installed package on 2.25.6, because a new store gets that |
| 7 | The picture in the README | `docs/weekly-check.png`: the preview's example store, in light colours. The README says that the store is invented |

## What the package contains

A trial build on 28 December showed that Medusa also compiles our unit tests, the accuracy scripts and `medusa-config.ts`. The design keeps them out of the package, so `package.json` lists only what a store needs.

| Field | Value | Why |
|---|---|---|
| `files` | `.medusa/server/src`, without `__tests__` | 22 files. npm adds `package.json` and the README itself |
| `exports` | `./package.json`, `./.medusa/server/src/modules/*`, `./admin` | The three that Medusa looks up (source). Its template has more, for code that other projects import. We have none |
| `peerDependencies` | `@medusajs/framework` `^2.18.0` | The store's own copy must be used |
| The same, marked optional | `@medusajs/admin-sdk` `^2.18.0`, `@medusajs/js-sdk` `^2.18.0`, `@medusajs/ui` `^4.2.0`, `react` `^18.3.1 \|\| ^19.0.0` | The page imports them. `admin-sdk` is in the `package.json` of Medusa's template, and the others come with its dashboard. Medusa's own draft order plugin marks them as optional too. So npm never adds a second React |
| `keywords` | `medusa-v2`, `medusa-plugin-integration`, `medusa-plugin-analytics` | Design, call 21 |
| `prepack` script | `medusa plugin:build` | Every package is built just before it is packed, so an old build can never be published |

**Not added:** `dependencies` (there are none), `engines` (Medusa's own rule already applies), a changelog, automatic publishing.

## Global Constraints

- Nothing in `src` changes. If the installed plugin fails because of the code, stop, write a failing test, and tell Mohanad.
- No new package, setting, table, route or folder.
- Never publish, push or commit without a yes.
- Test stores live in the scratch folder, with their own new databases on the local PostgreSQL. Their names start with `weekly_check_store_`. Delete only those, at the end.
- Test stores send no telemetry: `MEDUSA_DISABLE_TELEMETRY=true`.
- Never print or copy the password from `.env`.
- README: English, short, plain. It never claims a cause. Only totals and percentages of the real sales file.

## Review Focus

- **A store with strict pnpm:** the page's imports are not in the store's own `package.json`. The build must still find them. Task 2.
- **Styles of the installed page:** the admin builds its styles from the packages it knows. Colours or heights could be missing, although they worked from `src`. Task 2.
- **A store that is built for production** (`medusa build`, then `medusa start`), not only `medusa develop`. Task 2.
- **A wrong setting,** passed through the plugin's `options`: the start must stop with our message. Task 3.
- **A new store without orders:** the page must not stay on "Not checked yet" for ever. Task 3.

---

### Task 1: The package

**Files:** Modify `package.json`, `pnpm-lock.yaml`

- [x] **Step 1: See it fail.** `npm pack --dry-run --json --ignore-scripts`. Expected: it lists tests, `accuracy`, `integration-tests` and `docs`.
- [x] **Step 2: Change `package.json`** as in the table, with a `description` and `repository`.
- [x] **Step 3: `pnpm install`.** Expected: no package is added or removed.
- [x] **Step 4: Pack** into the scratch folder with `npm pack --pack-destination`. Expected: exactly the 22 built files, `package.json`, and later the README. No `__tests__`, `accuracy`, `docs`, `.env` or path of this computer in any file.
- [x] **Step 5: Verify** `pnpm test` (184) and `pnpm typecheck`.

---

### Task 2: Install it in new stores

**Files:** none in the project.

| Store | Medusa | Installed with | Built like |
|---|---|---|---|
| `new-pnpm` | 2.25.6 | pnpm, as a workspace with `apps/backend` | What `create-medusa-app` makes today |
| `new-npm` | 2.25.6 | npm | The same backend, alone |
| `old-npm` | 2.18.0 | npm | Medusa's starter for 2.18.0 |
| `old-pnpm` | 2.18.0 | pnpm, with the lines of Medusa's pnpm guide | The same |

- [x] **Step 1: Make the four stores** from Medusa's published templates, and create their databases.
- [x] **Step 2: Follow the design's four steps in each:** install the `.tgz`, add the plugin to `medusa-config.ts` with `timezone: "Africa/Cairo"`, `medusa db:migrate`, `medusa build`. Expected: no error, no second copy of React, and the table `weekly_check` exists.
- [x] **Step 3: `medusa start`,** log in, click "Weekly check". Expected: "Not checked yet. The first check runs within an hour."
- [x] **Step 4: Save the preview's example row** in the store's database and reload. Expected: the same words, bars, colours and heights as in the preview, in light and dark.
- [x] **Step 5: `medusa develop`** in `new-pnpm` and, for 2.18.0, `readme-npm`. Expected: the same page.

If an optional package is not found in one of them, change only its entry in `package.json`, and repeat all four.

---

### Task 3: A result within an hour

**Files:** none in the project.

- [x] **Step 1: Give `new-pnpm` and `old-npm` old orders:** 14 weeks, about 200 lines a week, two categories and two channels. In the last finished week one category in one channel falls from 60 lines to 6. Work out by hand what the page must say.
- [x] **Step 2: Leave `new-npm` without orders.**
- [x] **Step 3: Start all three** shortly before a full hour, and touch nothing. Expected after the hour: one row in each. The first two say what was worked out. The third says "Collecting history: 0 of 12 weeks."
- [x] **Step 4: Restart one with `timezone: "Cairo"`.** Expected: the start stops, and the error names `timezone`.
- [x] **Step 5: Restart it with the right setting.** Expected: still one row.

---

### Task 4: The README

**Files:** Create `README.md`, `docs/weekly-check.png`, `LICENSE`

- [x] **Step 1: Take the picture** of the preview's second state. It was taken in `new-npm`, from the installed package.
- [x] **Step 2: Write the README.** In this order: what it does, with the picture; is it for your store (300 lines a week, not under 100); install, in the design's order, with `timezone` and old orders first; settings; what the page says; how accurate it is; what it cannot see; what it reads, saves and never does.
- [x] **Step 3: Check every sentence** against the design, sections 5, 6, 7 and 9, and every number against `docs/Real_Store_Test.md` and section 10. Both reading times are in it.
- [x] **Step 4: Follow the README** word for word in one new store. Expected: it works without any other knowledge.

---

### Task 5: Documents, review, last tests

**Files:** Modify `CLAUDE.md`, `docs/PROJECT_BRIEF.md`, the design (section 9)

- [x] **Step 1: Update the stage** in both files, and add the package decisions to section 9.
- [x] **Step 2: A reviewer that did not write this** checks the package, the README and the documents.
- [x] **Step 3: Run everything once more,** in parallel where possible. Show Mohanad the result.
- [x] **Step 4: Delete** the test stores and their databases.

---

## Results, 28 December 2026

| Check | Result |
|---|---|
| Package | 25 files, 36 KB: the 22 built files, `package.json`, `README.md`, `LICENSE` |
| New stores | Installed, built and started in five: the four of task 2, and `readme-npm` (2.18.0), made by following the README word for word |
| Result within an hour | Saved at 18:00:00 without help. Two stores: "Clothing from Marketplace fell 90%", 6 lines, usually 60, whole store 27% below, as worked out before. Two empty stores: "Collecting history: 0 of 12 weeks." |
| The check again | Three more runs, two of them at once: still one row |
| Wrong settings | `timezone: "Cairo"`, `timeZone` and `weekStart: "Montag"` each stop the start with an error that names the setting |
| Tests | 184 unit, 13 accuracy, 24 integration, 2 large, type check |
| Review | The package was fine. 14 corrections in the README |

Medusa's own template for 2.25.6 does not install with npm (two versions of `@medusajs/ui` conflict), and builds with pnpm only after adding the lines of Medusa's pnpm guide. Both also happen without our plugin. In `new-npm` the version was corrected by hand.

---

## Publishing: only with Mohanad's yes

1. Done on 28 December: `"private": true` is removed.
2. Done on 28 December: merged into `main` and pushed.
3. Done on 28 December: `npm publish --dry-run`, and read the list of files.
4. Done on 28 December: Mohanad logged in to npm himself and published 0.1.0. A published version can never be replaced, only followed by a new one.
5. Not repeated from npm: the file there has the same checksum as the one already tested in a new store.
