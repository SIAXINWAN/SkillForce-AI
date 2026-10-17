# UI Style Guide (SkillForce AI)

Principle: **Practical, consistent, and clear information.** Refer to enterprise admin dashboards: neutral colors, high information density, no gradients or flashy animations.

## 1. Colors (Only use variables from `theme.css`; do not define your own color values)

| Purpose                                                 | Variable                | Hex Color |
| ------------------------------------------------------- | ----------------------- | --------- |
| Primary color (primary buttons, links, selected states) | `--color-primary`       | `#2563EB` |
| Primary hover                                           | `--color-primary-hover` | `#1D4ED8` |
| Sidebar background                                      | `--color-sidebar`       | `#1F2937` |
| Page background                                         | `--color-bg`            | `#F3F4F6` |
| Card/table background                                   | `--color-surface`       | `#FFFFFF` |
| Border                                                  | `--color-border`        | `#E5E7EB` |
| Body text                                               | `--color-text`          | `#111827` |
| Secondary text                                          | `--color-text-muted`    | `#6B7280` |
| Success                                                 | `--color-success`       | `#16A34A` |
| Warning                                                 | `--color-warning`       | `#D97706` |
| Danger                                                  | `--color-danger`        | `#DC2626` |
| Information                                             | `--color-info`          | `#0284C7` |

## 2. Typography and Spacing

- Font: system font; body text 14px, table text 13px, page titles 20px, card titles 16px.
- Use only these spacing values: 4 / 8 / 12 / 16 / 24 px.
- Border radius: 4px. Use shadows only for modals. Animation duration must not exceed 150ms.

## 3. Page Layout (Consistent Across All Pages)

- Top bar height: 48px. System name on the left; username, role, and logout on the right.
- Sidebar width: 220px, dark background, with the current page highlighted by a 3px primary-color line on the left.
- Content area: gray background with 16px padding.
- At the top of each page, use a `PageHeader`: title on the left and one primary action button on the right (e.g., "+ New Job").
- Place page content inside a white `Card`.

## 4. Buttons

- Primary button (solid blue): **at most one per page**.
- Secondary button (white background, gray border): for cancel, back, and filter actions.
- Danger button (red): for deletion; must show a confirmation dialog.
- Small (`sm`) buttons: for row-level table actions.
- Button labels must start with a verb and use English Title Case (e.g., `Save`, `Create Job`, `Approve`).

## 5. Tables

- Gray, bold table header, sticky at the top; row height: 36px; highlight rows on hover.
- Always use a `Badge` for statuses instead of plain text.
- Place the actions column at the far right, with no more than 3 buttons.
- Every list page must include a search box, pagination (10 items per page), and an empty state.

## 6. Forms

- Labels must appear above inputs; add a red `*` after required field labels.
- Input height: 34px; width: 100% of the container.
- Display validation errors below their fields in red, 12px text. Use the `errors` returned by the backend.
- Place the submit button at the bottom-right of the form. While submitting, disable the button and display "Saving...".

## 7. Status Badge Colors

| Status                                                   | Color  |
| -------------------------------------------------------- | ------ |
| `pending` / `draft` / `new` / `assigned`                 | Gray   |
| `shortlisted` / `open` / `in_progress`                   | Blue   |
| `interviewing` / `submitted`                             | Purple |
| `hold_kiv` / `needs_correction` / `correction_requested` | Orange |
| `hired` / `approved` / `completed` / `active`            | Green  |
| `rejected` / `cancelled` / `suspended` / `closed`        | Red    |

## 8. Every Page Must Handle Three States

1. **Loading:** Display "Loading..." or a skeleton.
2. **Empty:** Display "No records found" and an explanation.
3. **Error:** Display a red alert bar with the message from the backend.

## 9. Language and Formatting

- All interface text must be in English.
- Date format: `16 Oct 2026`; percentage format: `85.5%`.
- Notifications: show successful messages in a green bar and failures in a red bar. Automatically dismiss them after 3 seconds.

## 10. Shared Components (`frontend/src/components/ui/`)

`Button`, `Input`, `Select`, `Textarea`, `Badge`, `Card`, `Table`, `Modal`, `PageHeader`, `Alert`, `EmptyState`

**Rule: Teammates must use only these components when building pages. If a component is missing, ask the Tech Lead to add it instead of writing custom styles.**
