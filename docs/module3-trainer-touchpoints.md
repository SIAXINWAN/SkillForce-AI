# Module 3 Trainer Touchpoints

This file is the rollback inventory for the experimental trainer. New trainer
code belongs in the folders listed below. Every existing-file touchpoint must
be added here with its reason and rollback action.

## Approved new-code locations

- `frontend/src/pages/trainer/`
- `frontend/src/components/trainer/`
- `frontend/src/utils/trainer/`
- `frontend/public/base-models/`
- `backend/app/Http/Controllers/Api/Trainer/`
- `backend/app/Services/Trainer/`
- `backend/routes/api/trainer.php`

## Existing-file touchpoints

| File | Change | Reason | Rollback |
| --- | --- | --- | --- |
| `frontend/src/utils/skillcam.js` | Export the shared frame preprocessing helper and use it from `predictFrame` | Training and live testing must use exactly the SkillCam preprocessing path | Revert the helper extraction and restore the inline preprocessing |
| `frontend/src/routes/adminRoutes.jsx` | Add the trainer route only when `FEATURES.modelTrainer` is enabled | Keep the experimental page absent with the flag off | Remove the conditional route |
| `frontend/src/utils/roles.js` | Add the experimental trainer menu item only when the frontend flag is enabled | Keep navigation unchanged with the flag off | Remove the conditional menu item |
| `frontend/src/pages/trainer/TrainerPage.jsx` | Add a stoppable 200ms continuous exported-model prediction loop | Match Teachable Machine-style live testing and verify predictions over multiple frames | Revert to the one-frame exported-model test |
| `frontend/package.json` / `frontend/package-lock.json` | Add the existing TensorFlow.js runtime as an explicit dependency | The trainer loads and exports LayersModels in the browser | Remove the dependency after removing trainer code |

## Removal rule

When the experiment is cancelled, remove the trainer folders and the vendored
base model, then revert only the explicitly listed existing-file touchpoints.
The flag-off baseline must continue to behave exactly as it did before the
experiment.
