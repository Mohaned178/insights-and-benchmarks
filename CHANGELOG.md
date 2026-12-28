# Changelog

Versions follow [Semantic Versioning](https://semver.org).

## 0.1.0, not published yet

The first version.

- Checks the last finished week once, by an hourly job that needs no setup.
- Names the part of the store that fell: a category at any level, a sales channel or country, or both together.
- Says when the whole store was quieter, when nothing is clear, and when there is not enough data yet.
- Shows the result on one page in the admin, "Weekly check".
- Two optional settings: `timezone` and `weekStart`.
- Works with Medusa 2.18 and newer.
