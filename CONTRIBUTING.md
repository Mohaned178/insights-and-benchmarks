# Working on this project

Found a wrong result or a bug? Open an [issue](https://github.com/Mohaned178/insights-and-benchmarks/issues) with your Medusa version and what the page says. Never include customer data.

For a larger change, open an issue first. The first version is small on purpose.

## Set up

You need Node.js 22.22 or newer, pnpm 12 and a local PostgreSQL.

```bash
git clone https://github.com/Mohaned178/insights-and-benchmarks.git
cd insights-and-benchmarks
pnpm install
```

Create a file `.env` with the user of your PostgreSQL. It must be allowed to create databases:

```
DB_USERNAME=postgres
DB_PASSWORD=your-password
```

The tests and the preview make their own temporary databases and delete them.

## Commands

| Command | What it does |
|---|---|
| `pnpm preview` | Starts a store with invented results on port 9000 and prints the address and the login. Press Enter for the next state of the page |
| `pnpm test` | Unit tests |
| `pnpm typecheck` | Type check |
| `pnpm test:accuracy` | The engine on simulated stores and on the real store. Also checks the README's table of store sizes |
| `pnpm test:integration` | Job, table and route inside Medusa. A few minutes |
| `pnpm test:large` | The real store's orders inside Medusa |
| `npm pack --dry-run` | Builds the package and lists its files. It first prints an error about `ts-node`, which is harmless |

The real store tests are skipped without their sales file. To run them, download [Online Retail II](https://doi.org/10.24432/C5CG6D) and unpack it to `docs/online+retail+ii/online_retail_II.xlsx`. Git ignores it. Never commit its rows.

GitHub runs all of these on every push to `main` and every pull request, except the preview and the real store tests.

## Where things are

| Folder | What it does |
|---|---|
| `src/engine` | Weekly numbers in, one result out. Plain TypeScript without Medusa, database, network or clock |
| `src/check` | Reads the orders, counts them by week and part, calls the engine |
| `src/jobs` | Starts the check every hour |
| `src/modules/weekly-check` | The table `weekly_check` and the settings |
| `src/api` | The one admin route |
| `src/admin` | The page |
| `accuracy` | How often the engine is right |
| `integration-tests` | The plugin inside Medusa, and the preview |
| `docs` | The design, the plans of each step, and drafts of a later hosted service with benchmarks, which is not built |

The formula and the reasons behind it are in [the design](docs/superpowers/specs/2026-12-28-medusa-plugin-design.md).

## Rules

- Write the failing test first.
- Expected numbers in engine tests are worked out by hand, never copied from the output.
- Do not change a test to make it pass.
- The accuracy must not get worse: at least 90% of stopped parts found on the real store, and at most 1 alert in its 75 weeks.
- The plugin has no dependencies of its own, sends nothing out of the store, and never saves customer or product names.
