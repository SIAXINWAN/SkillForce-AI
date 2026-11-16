# Module 3 Trainer — Stage A Track

**Branch:** `feature/m3-trainer-a`  
**Stage:** A complete; Stage B implementation started  
**Feature flag:** `VITE_FEATURE_MODEL_TRAINER=false` / `FEATURE_MODEL_TRAINER=false` by default  
**Status:** Stage A behavior has been exercised manually; Stage B trainer UX and metrics are in progress

## Stage B scope

Stage B extends the browser trainer without changing the existing model upload
contract or the default feature flags. The first implementation batch covers:

- continuous capture with an explicit stop control;
- countdown-based hands-free capture;
- configurable class count (two to eight classes);
- per-class image counts, remove-last, and clear controls;
- required target-label selection before training/export;
- per-epoch training and validation accuracy/loss visibility;
- inactive draft version labels when saving trainer output;
- capture-loop cleanup and tensor lifecycle checks.

The T1–T9 pages are a separate frontend delivery stream, not part of the
Trainer Stage A/B/C implementation. They are currently present on this branch
only as downstream verification UI. Keep them in a separate commit or branch
when preparing the trainer pull request; do not merge them with the Trainer
policy changes unless the frontend lead explicitly wants the end-to-end demo
flow together.

## Objective

Prove that a Superadmin can capture two classes of webcam images in the browser,
train a small classification head on local MobileNet embeddings, export the
baseline-compatible `model.json`, `metadata.json`, and single `weights.bin`,
reload those files, and test them live using the same preprocessing and
prediction path as SkillCam.

Training images must remain in browser memory. They must never be uploaded,
stored, or logged.

## Scope and gates

| Item | Status | Evidence / next action |
| --- | --- | --- |
| Confirm existing AI model upload and SkillCam baseline | Done | Existing admin upload requires the three baseline files; `skillcam.js` owns model loading and frame preprocessing |
| Confirm feature flag defaults to off | Done | `frontend/src/utils/features.js` and `backend/config/skillforce.php` |
| Confirm trainer route isolation | Done | `backend/routes/api/trainer.php` is loaded only when the backend flag is enabled |
| Verify an offline MobileNet v1 alpha 0.25 / 224 asset | Done | Official TensorFlow.js bucket; 55 shards, 1,902,176 weight bytes, input 224x224x3 |
| Vendor base model and record source/licence | Done | `frontend/public/base-models/mobilenet_v1_0.25_224/README.md` |
| Build Stage A trainer page | Done | `frontend/src/pages/trainer/TrainerPage.jsx` |
| Stage B hold-to-capture and capture management | Implemented | Hold the capture control to collect frames; release, remove the last frame, or clear a class |
| Stage B training metrics | Implemented | Per-epoch accuracy/loss and validation metrics are available after training |
| Stage B draft versioning | Implemented | Saved drafts include an in-app trainer version label and remain inactive |
| Export and reload the three files | Done | Export uses one `weights.bin`; browser reload test passed with `Pen (92.8%)` |
| Run continuous live test | Implemented | Test loop uses shared `predictFrame` every 200ms and can be stopped |
| Run real SkillCam integration check | Pending | Upload exported files through the existing admin form and test a real assessment |
| Confirm downstream UI availability | Done | T1-T9 frontend pages and routes are present, but belong to the separate frontend task stream |
| Prepare Stage A gate report | Pending | Record file size, training time, backend, tensor counts, confidence, and label order |

## Acceptance checklist

- [ ] With the flag off, `/admin/ai-models/train` is unavailable and no trainer
  navigation item is shown.
- [ ] With the flag on, only a Superadmin can access the trainer.
- [x] The base model loads from `frontend/public/base-models/` without a
  third-party runtime download.
- [x] Two classes can be captured with about 60 images each.
- [x] The UI reports the camera/training error states and stops the camera on
  page cleanup.
- [x] Training disposes temporary tensors and reports the tensor count before
  and after training and page cleanup.
- [x] Exported files are generated with the existing backend validation contract.
- [x] The exported model reloads in the browser and uses the same preprocessing
  function as SkillCam.
- [x] The exported model passes a one-frame live test in a real browser session.
- [ ] Continuous live test remains to be exercised after the latest UI change.
- [x] Stage B hold-to-capture stops on pointer release, pointer leave, or page cleanup.
- [x] Stage B class image management can remove the last embedding or clear a class.
- [x] Stage B training reports accuracy, validation accuracy, loss, and validation loss.
- [ ] The existing admin upload, assessment module, job, application, and
  SkillCam flow work with the exported files.
- [x] Student job browsing and application submission can be completed through
  the T1/T2/T5/T6/T7 pages.
- [x] Company applicant review can be completed through the T8/T9 pages.
- [x] Changed frontend files pass ESLint and the production build.
- [ ] Existing tests pass with the feature flag off and on.

## Validation notes

The first download probe was incomplete because the model uses 55 relative
weight shard paths. The complete official TensorFlow.js asset was subsequently
downloaded and verified against every path in `weightsManifest`. The frontend
build passes. The repository-wide lint command still reports two pre-existing
`react-hooks/set-state-in-effect` errors in unrelated files.

## Gate decision

**Stage A gate:** Not ready for Tech Lead review.  
**Reason:** The real-browser SkillCam integration evidence still needs to be
captured using the newly completed T1-T9 frontend flow.
