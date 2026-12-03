# legacyComponents policy

Since Builder 1.2.0 the live contract publishes a `legacyComponents` array. On
the current Monteby contract it lists compatibility-only names such as
`ButtonLink`, `FeatureCard`, `LoopGrid`, `SearchShell`, `HTMLEmbed`,
`TextBlock`, `SpacerBlock`, `FormContainer` with its field nodes, and legacy
WooCommerce shells. (`WPBridge` is an active, schema-backed component in
`components` in Builder 1.6.0, not a legacy component.) Always read the array
from the live contract; the exact list is site-specific and changes between
releases.

## What the flag means

A name in `legacyComponents` has **no published authoring schema** (no typed
props, controls, `aiProps`, or `allowedParents`). Since Builder 1.6.0,
`/monteby/v1/validate`, `PUT /monteby/v1/pages/{id}/layout`, and `/operations`
reject newly added or modified `legacyComponents` nodes with
`legacy_component_not_authorable`, while non-persisting `/monteby/v1/preview`
tolerates stored legacy nodes so existing pages remain inspectable.

## Rules

1. **Editing an existing page**: untouched legacy nodes already present in a
   saved layout may be preserved as-is during narrow edits. Do not rebuild them
   opportunistically; an untouched legacy subtree is cheaper and safer than a
   speculative migration. When the task explicitly asks to restyle or extend a
   legacy node, migrate that node to its full-schema replacement in the same
   change — mutating a legacy node directly is rejected with
   `legacy_component_not_authorable`.
2. **New trees**: never author a `legacyComponents` name in a new page, a new
   section, or a template. New composition uses only components with a full
   published schema (typed props, controls, `allowedParents`).
3. **Not "modern"**: treat `LoopGrid`, `SearchShell`, `HTMLEmbed`, and the other
   listed names as compatibility surface, and use their schema-backed
   counterparts (`QueryLoop`, `SearchForm`, typed widgets) for new work.
4. **Reporting**: when a run preserves legacy nodes, list them in the final
   report (component name and count) so the site owner can plan migration. When
   a needed behavior exists only in a legacy component, that is a product gap
   (`monteby-widget-development`), not a reason to author the legacy name.
