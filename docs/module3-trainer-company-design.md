# Stage C Company-Owned Models Design

## Scope

Stage C implements private company-owned models and modules. There is no public
share request, publish approval, or company-to-company sharing workflow.
Global resources have a null `owner_company_id` and remain managed by the
Superadmin.

## Ownership

- `ai_models.owner_company_id = null`: global model.
- `ai_models.owner_company_id = company user id`: private company model.
- `assessment_modules.owner_company_id = null`: global module.
- `assessment_modules.owner_company_id = company user id`: private company module.

Company catalogues return global active modules and the current company's
active modules only. Job validation applies the same ownership rule.

## Authorization

- Superadmin can manage global models/modules and view or deactivate company
  models for support.
- A company can create and manage its own trained models and modules only.
- A company cannot read another company's resources; those lookups return 404.
- Students can load an active private model only when it is used by a module on
  a job attached to one of their applications.
- Global active model files remain compatible with the existing public route.

Private model files use the Sanctum bearer token. The frontend passes the token
through `tf.loadLayersModel(..., { requestInit })`; this must be verified for
`model.json`, `metadata.json`, and the relative `weights.bin` request.

## Data and limits

- Company-trained models use `source = trained` and are limited to five per
  company.
- Model files cannot be replaced after the model is used by a job or has
  assessment results.
- Deleting a model or module that is in use returns 422; deactivate it instead.
- Existing global rows remain valid through nullable additive columns.

## Verification plan

1. Company A cannot list, show, update, delete, or download Company B resources.
2. Company catalogue contains global active modules and Company A modules only.
3. A student without an application receives 404 for a private model file.
4. An eligible student receives all model files with the bearer token, including
   the tfjs weights request.
5. Incomplete models remain inactive and never appear in a job catalogue.
6. Existing global model, SkillCam hold mode, and Superadmin upload flows pass
   unchanged.
