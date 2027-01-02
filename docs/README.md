# Documentation Index

Use the documents below according to their scope. When implementation details conflict, current routes, migrations, backend validation/authorization, and frontend behavior are the source of truth.

## Current implementation and test-phase references

- [API reference](./api.md) — routes, access, assessment behavior, and export requirements.
- [Database overview](./database.md) — table groups and data ownership; migrations remain authoritative.
- [UI guide](./ui-guide.md) — responsive behavior and interface conventions.
- [Engineering workflow](./workflow-rules.md) — branch, security, data, scoring, and testing conventions.
- [Testing readiness](./testing-readiness.md) — acceptance areas and test environment requirements; outcomes are not recorded until testing is performed.
- [Terms of Service and Privacy & AI Assessment Policy](./Talentry_TnC.md) — user-facing policy; changes to this document should be reviewed by the policy owner before publication.

## Supporting and historical material

- `module3-trainer-*` files describe trainer implementation/design work. They are not a complete inventory of the current platform or proof of release/test status.
- `postman/SkillForce-AI.postman_collection.json` is a legacy/manual request collection and does not currently cover all routes. Use `api.md` plus `backend/routes/api/` as the current API inventory.
- Workshop briefs and task trackers, when present in a local checkout, may be historical or excluded from version control. Check their date and branch before using them as current requirements.

## Updating docs

For a product or API change, update the relevant current reference and testing checklist in the same change. Keep planned, implemented, automated-test-passing, manually accepted, and production-ready states distinct. Do not publish credentials, private test identities, secrets, or personal data in examples.
