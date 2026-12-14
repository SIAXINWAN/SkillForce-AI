# Talentry UI Guide

This guide describes the current product UI conventions and accessibility expectations. It intentionally avoids fixed pixel dimensions where the application uses responsive layouts. Existing shared components, CSS tokens, and established patterns in the relevant role workspace are the implementation source of truth.

## Product shell

- The public site uses a responsive header/navigation. On narrow screens, navigation collapses into a menu; authentication and primary calls to action must remain reachable without overlapping the brand or being clipped.
- Admin and Company/Student workspaces use a branded top bar, role-specific sidebar navigation, and a scrollable main content region. On small screens, navigation must collapse or otherwise remain usable without forcing horizontal page scrolling.
- Page titles, section hierarchy, spacing, and card/table treatments should be consistent within a workspace. Do not introduce a one-off visual system for a single page.
- Data export, maintenance, and other operational features belong in their role navigation destinations, not as unrelated dashboard-top controls.

## Visual language

- Use existing theme variables and shared UI components rather than hard-coded one-off palettes.
- Keep content surfaces readable and restrained: clear headings, comfortable spacing, subtle borders, and semantic status colors. Reserve red for errors/destructive outcomes, amber for warnings/maintenance, green for success, and blue for primary actions/information.
- Prefer existing icon conventions (Lucide where used) and accessible text labels. Do not substitute emoji or broken font glyphs for icons.
- Respect long content: notices, company names, email addresses, and score formulas should wrap or scroll inside their intended region without covering controls.

## Interaction and responsive behavior

- Every async page should expose loading, success, empty, and actionable error states where applicable.
- Buttons need a visible focus state, disabled/busy state, and descriptive verb-first label. Avoid duplicate primary actions in the same immediate context.
- Modals should have an accessible title, close control, keyboard focus behavior, and a bounded scrollable body on short viewports. Keep critical actions visible or reachable at the bottom.
- At mobile widths, preserve the primary task path and information hierarchy. Tables may use responsive overflow or a card layout, but actions and status must remain available.
- Confirm responsive behavior at minimum: desktop, tablet, and narrow mobile viewport. Check text zoom/long localized strings as well as nominal viewport width.

## Assessment presentation

- Display scores and pass/fail gates from backend results; do not recalculate them in the browser.
- Explain the chosen assessment type and engine in plain language. Single Action and Sequential SOP are different assessment types and have different scoring/compliance behavior.
- When a score is shown with a formula breakdown, show the actual inputs, weights, contributions, and result supplied by the backend diagnostics. Distinguish a failed required-step gate from a high quality score.
- Do not show a Gemini score unless a Gemini evaluation actually ran and returned a valid result.

## Accessibility and language

- User-facing interface text is English. Use semantic HTML and accessible names for icon-only controls.
- Maintain sufficient contrast, keyboard operability, and visible focus. Do not rely on color alone to convey pass/fail or maintenance state.
- Provide alternative text for meaningful images; decorative icons should be hidden from assistive technology.
