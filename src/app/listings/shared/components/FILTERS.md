# Report filters

- Filter controllers own interaction handlers, collapsed badges, active summaries and
  analytics. They emit analytics once, after `onChange`, using `filterAnalytics` and
  `selectedLabels`.
- Filter content components are presentational.
- URL/state hooks own URL sync and local state, and never emit analytics.
- Reuse `FilterSidebarShell`, `CollapsedBadges`, `ActiveFiltersSummary`, `MobileFilterSheet` and
  the option mappers in `src/utils/options.ts`.
