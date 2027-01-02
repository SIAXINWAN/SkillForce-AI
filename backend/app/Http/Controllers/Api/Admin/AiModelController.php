<?php

namespace App\Http\Controllers\Api\Admin;

use App\Http\Controllers\Controller;
use App\Http\Requests\AiModelRequest;
use App\Http\Resources\AiModelResource;
use App\Models\AiModel;
use App\Models\ApplicationAssessmentResult;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Storage;
use Illuminate\Validation\ValidationException;

class AiModelController extends Controller
{
    public function index(Request $request): JsonResponse
    {
        // Admin only sees global/public AI models (owner_company_id is null)
        $query = AiModel::query()->whereNull('owner_company_id')->withCount('assessmentModules');

        if ($search = $request->query('search')) {
            $query->where('name', 'like', "%{$search}%");
        }
        if ($status = $request->query('status')) {
            $query->where('status', $status);
        }

        return $this->paginated($query->latest('id')->paginate(15), AiModelResource::class);
    }

    public function store(AiModelRequest $request): JsonResponse
    {
        $data = $request->safe()->only(['name', 'description', 'model_type', 'target_label', 'status']);
        $modelType = $data['model_type'] ?? 'single_action';
        $targetLabel = $data['target_label'] ?? null;
        $this->assertValidFiles($request, null, $targetLabel, $modelType);
        $this->assertCanBeActivated($request, null, $data['status'] ?? 'inactive', $targetLabel, $modelType);

        $model = DB::transaction(function () use ($request, $data, $modelType, $targetLabel) {
            $model = AiModel::create([
                'name' => $data['name'],
                'model_type' => $modelType,
                'description' => $data['description'] ?? null,
                'target_label' => $targetLabel,
                'status' => $data['status'] ?? 'active',
                'model_path' => '',
                'metadata_path' => '',
                'weights_path' => '',
            ]);

            $this->storeFiles($request, $model);

            $dir = "ai_models/{$model->id}";
            $model->update([
                'model_path' => "$dir/model.json",
                'metadata_path' => "$dir/metadata.json",
                'weights_path' => "$dir/weights.bin",
            ]);

            return $model;
        });

        return $this->success($this->transform($model), 'AI model created', 201);
    }

    public function show(string $id): JsonResponse
    {
        return $this->success($this->transform(AiModel::whereNull('owner_company_id')->findOrFail($id)));
    }

    // Multipart requests cannot use PUT in PHP, so the update route is POST /admin/ai-models/{id}
    public function update(AiModelRequest $request, string $id): JsonResponse
    {
        $model = AiModel::whereNull('owner_company_id')->findOrFail($id);
        $data = $request->safe()->only(['name', 'description', 'target_label', 'status']);
        $targetLabel = $data['target_label'] ?? $model->target_label;
        $nextStatus = $data['status'] ?? $model->status;

        $this->assertValidFiles($request, $model, $targetLabel);
        $this->assertCanBeActivated($request, $model, $nextStatus, $targetLabel);

        if ($this->hasNewFiles($request) && $this->hasAssessmentResults($model)) {
            return $this->error(
                'This AI model already has assessment results, so its files cannot be replaced. Create a new AI model (a new version) instead.',
                422
            );
        }

        DB::transaction(function () use ($request, $model, $data, $targetLabel) {
            $model->update([
                'name' => $data['name'],
                'description' => $data['description'] ?? $model->description,
                'target_label' => $targetLabel,
                'status' => $data['status'] ?? $model->status,
            ]);

            // Only replaces the files that were uploaded
            $this->storeFiles($request, $model);

            // Seeded placeholder models have empty paths. Record the canonical
            // paths as soon as each corresponding file is uploaded.
            $dir = "ai_models/{$model->id}";
            $paths = [];
            if ($request->hasFile('model_json')) {
                $paths['model_path'] = "$dir/model.json";
            }
            if ($request->hasFile('metadata_json')) {
                $paths['metadata_path'] = "$dir/metadata.json";
            }
            if ($request->hasFile('weights_bin')) {
                $paths['weights_path'] = "$dir/weights.bin";
            }
            if ($paths) {
                $model->update($paths);
            }
        });

        return $this->success($this->transform($model), 'AI model updated');
    }

    public function destroy(string $id): JsonResponse
    {
        $model = AiModel::whereNull('owner_company_id')->findOrFail($id);

        if ($model->assessmentModules()->exists()) {
            return $this->error('Cannot delete this AI model because it is currently linked to assessment modules. Please remove or unlink those assessment modules first.', 422);
        }

        Storage::disk('local')->deleteDirectory("ai_models/{$model->id}");
        $model->delete();

        return $this->success(null, 'AI model deleted');
    }

    private function transform(AiModel $model): array
    {
        return (new AiModelResource($model->loadCount('assessmentModules')))->resolve();
    }

    // Teachable Machine exports always use these file names (model.json references weights.bin)
    private function storeFiles(Request $request, AiModel $model): void
    {
        $files = [
            'model_json' => 'model.json',
            'metadata_json' => 'metadata.json',
            'weights_bin' => 'weights.bin',
        ];

        foreach ($files as $field => $name) {
            if ($file = $request->file($field)) {
                $file->storeAs("ai_models/{$model->id}", $name, 'local');
            }
        }
    }

    // Reject files that are not a Teachable Machine export, and labels that do not exist in the model
    private function assertValidFiles(Request $request, ?AiModel $existing, ?string $targetLabel, string $modelType = 'single_action'): void
    {
        $hasNewFiles = $this->hasNewFiles($request);

        // Metadata and target-label validation is only needed when creating a model,
        // changing its label, or replacing one of its files.
        if ($existing && ! $hasNewFiles && ! $request->has('target_label')) {
            return;
        }

        if ($file = $request->file('model_json')) {
            $json = json_decode($file->get(), true);
            $paths = $json['weightsManifest'][0]['paths'] ?? [];

            if (! is_array($json) || ! isset($json['modelTopology']) || ! in_array('weights.bin', $paths, true)) {
                throw ValidationException::withMessages([
                    'model_json' => ['Invalid model.json: it must be a Teachable Machine TensorFlow.js export that references "weights.bin".'],
                ]);
            }
        }

        $metaRaw = $request->file('metadata_json')?->get();
        if (
            $metaRaw === null && $existing && $existing->metadata_path
            && Storage::disk('local')->exists($existing->metadata_path)
        ) {
            $metaRaw = Storage::disk('local')->get($existing->metadata_path);
        }
        $meta = json_decode((string) $metaRaw, true);
        $labels = is_array($meta) ? ($meta['labels'] ?? []) : [];

        if (empty($labels)) {
            throw ValidationException::withMessages([
                'metadata_json' => ['Invalid metadata.json: no labels found.'],
            ]);
        }

        if ($modelType === 'single_action' && (! $targetLabel || ! in_array($targetLabel, $labels, true))) {
            throw ValidationException::withMessages([
                'target_label' => ['target_label must be one of: ' . implode(', ', $labels)],
            ]);
        }
    }

    private function assertCanBeActivated(Request $request, ?AiModel $existing, string $nextStatus, ?string $targetLabel, string $modelType = 'single_action'): void
    {
        if ($nextStatus !== 'active') {
            return;
        }

        if ($modelType === 'single_action' && (! $targetLabel || trim($targetLabel) === '')) {
            throw ValidationException::withMessages([
                'status' => ['An AI model cannot be activated without a valid target_label for single action mode.'],
            ]);
        }

        $hasNewFiles = $this->hasNewFiles($request);
        $hasExistingModelFiles = $existing && $existing->model_path && $existing->metadata_path && $existing->weights_path
            && Storage::disk('local')->exists($existing->model_path)
            && Storage::disk('local')->exists($existing->metadata_path)
            && Storage::disk('local')->exists($existing->weights_path);

        $metaRaw = $request->file('metadata_json')?->get();
        if ($metaRaw === null && $existing && $existing->metadata_path && Storage::disk('local')->exists($existing->metadata_path)) {
            $metaRaw = Storage::disk('local')->get($existing->metadata_path);
        }

        if (! $hasNewFiles && ! $hasExistingModelFiles && $metaRaw === null) {
            throw ValidationException::withMessages([
                'status' => ['AI model cannot be set to active until all model files and metadata are present.'],
            ]);
        }

        if (trim((string) $targetLabel) === '') {
            throw ValidationException::withMessages([
                'status' => ['AI model cannot be set to active without a valid target_label.'],
            ]);
        }

        $meta = json_decode((string) $metaRaw, true);
        $labels = is_array($meta) ? ($meta['labels'] ?? []) : [];
        if ($metaRaw !== null && empty($labels)) {
            throw ValidationException::withMessages([
                'status' => ['AI model cannot be set to active when metadata.json is missing labels.'],
            ]);
        }

        if (! empty($labels) && ! in_array($targetLabel, $labels, true)) {
            throw ValidationException::withMessages([
                'status' => ['AI model cannot be set to active because target_label is not present in metadata labels.'],
            ]);
        }
    }

    private function hasNewFiles(Request $request): bool
    {
        return $request->hasFile('model_json')
            || $request->hasFile('metadata_json')
            || $request->hasFile('weights_bin');
    }

    private function hasAssessmentResults(AiModel $model): bool
    {
        return ApplicationAssessmentResult::whereIn(
            'assessment_module_id',
            $model->assessmentModules()->pluck('id')
        )->exists();
    }
}
