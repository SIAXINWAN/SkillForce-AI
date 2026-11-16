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
| `frontend/src/utils/skillcam.js` | Send the Sanctum token to model and metadata requests, including tfjs weight requests for private models | Keep company-owned models private while preserving global-model compatibility | Restore unauthenticated model loading |
| `backend/app/Models/AiModel.php` / `backend/app/Models/AssessmentModule.php` / `backend/app/Models/User.php` | Add ownership relationships for global and company-private models/modules | Enforce Stage C ownership and isolation | Remove the relationships and ownership migration |
| `backend/app/Http/Controllers/Api/Company/` | Add company-owned model/module CRUD and ownership checks | Allow a company to manage only its own private resources | Remove the company controllers and routes |
| `backend/app/Http/Controllers/Api/AiModelFileController.php` | Authorize private model files for owner, Superadmin, or an eligible student | Prevent cross-company model access while keeping global files public | Restore the previous public-only status check |
| `backend/app/Http/Requests/JobVacancyRequest.php` / `backend/app/Http/Controllers/Api/Company/AssessmentModuleController.php` | Restrict company catalog and job selection to global modules plus the current company's modules | Prevent cross-company module selection | Restore status-only catalogue filtering |

## Removal rule

When the experiment is cancelled, remove the trainer folders and the vendored
base model, then revert only the explicitly listed existing-file touchpoints.
The flag-off baseline must continue to behave exactly as it did before the
experiment.
