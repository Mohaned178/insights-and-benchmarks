# Changelog

Versions follow [Semantic Versioning](https://semver.org).

## 0.1.1, 28 December 2026

Documents only. The plugin itself did not change.

- The README now says that only one part is named each week, even if two fall at the same time.

## 0.1.0, 28 December 2026

The first version.

- Checks the last finished week once, by an hourly job that needs no setup.
- Names the part of the store that fell: a category at any level, a sales channel or country, or both together.
- Says when the whole store was quieter, when nothing is clear, and when there is not enough data yet.
- Shows the result on one page in the admin, "Weekly check".
- Two optional settings: `timezone` and `weekStart`.
- Works with Medusa 2.18 and newer.
