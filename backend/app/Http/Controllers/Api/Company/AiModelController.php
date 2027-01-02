<?php

namespace App\Http\Controllers\Api\Company;

use App\Http\Controllers\Controller;
use App\Http\Requests\AiModelRequest;
use App\Http\Resources\AiModelResource;
use App\Models\AiModel;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Storage;
use Illuminate\Validation\ValidationException;

class AiModelController extends Controller
{
    public function index(Request $request): JsonResponse
    {
        $query = AiModel::query()->withCount('assessmentModules')->latest('id');

        if ($request->boolean('include_global')) {
            $query->where(function ($q) use ($request) {
                $q->where('owner_company_id', $request->user()->id)
                    ->orWhere(function ($sub) {
                        $sub->whereNull('owner_company_id')->where('status', 'active');
                    });
            });
        } else {
            $query->where('owner_company_id', $request->user()->id);
        }

        return $this->success(AiModelResource::collection($query->get()));
    }

    public function store(AiModelRequest $request): JsonResponse
    {
        $data = $request->validated();
        $modelType = $data['model_type'] ?? 'single_action';
        $targetLabel = $data['target_label'] ?? null;
        $this->validateExport($request, $targetLabel, $modelType);

        $model = DB::transaction(function () use ($request, $data, $modelType, $targetLabel) {
            $model = AiModel::create([
                'owner_company_id' => $request->user()->id,
                'name' => $data['name'],
                'model_type' => $modelType,
                'description' => $data['description'] ?? null,
                'target_label' => $targetLabel,
                'status' => $data['status'] ?? 'active',
                'source' => 'trained',
                'model_path' => '',
                'metadata_path' => '',
                'weights_path' => '',
            ]);

            $this->storeFiles($request, $model);
            return $model->fresh();
        });

        return $this->success((new AiModelResource($model))->resolve(), 'AI model created', 201);
    }

    public function show(Request $request, string $id): JsonResponse
    {
        $model = $request->user()->ownedAiModels()->withCount('assessmentModules')->findOrFail($id);

        return $this->success((new AiModelResource($model))->resolve());
    }

    public function update(AiModelRequest $request, string $id): JsonResponse
    {
        $model = $request->user()->ownedAiModels()->findOrFail($id);
        $data = $request->validated();

        if ($request->hasFile('model_json') || $request->hasFile('metadata_json') || $request->hasFile('weights_bin')) {
            if ($model->assessmentModules()->whereHas('jobVacancies')->exists()) {
                return $this->error('A model used by a job cannot have its files replaced.', 422);
            }
            $this->validateExport($request, $data['target_label'] ?? $model->target_label);
            $this->storeFiles($request, $model);
        }

        $nextStatus = $data['status'] ?? $model->status;
        if ($nextStatus === 'active') {
            $this->assertComplete($model, $data['target_label'] ?? $model->target_label);
        }

        $model->update([
            'name' => $data['name'],
            'description' => $data['description'] ?? $model->description,
            'target_label' => $data['target_label'] ?? $model->target_label,
            'status' => ($data['status'] ?? $model->status) === 'active' ? 'active' : 'inactive',
        ]);

        return $this->success((new AiModelResource($model->fresh()))->resolve(), 'AI model updated');
    }

    public function destroy(Request $request, string $id): JsonResponse
    {
        $model = $request->user()->ownedAiModels()->findOrFail($id);
        if ($model->assessmentModules()->exists()) {
            return $this->error('Cannot delete this AI model because it is currently linked to assessment modules. Please remove or unlink those assessment modules first.', 422);
        }

        Storage::disk('local')->deleteDirectory("ai_models/{$model->id}");
        $model->delete();

        return $this->success(null, 'AI model deleted');
    }

    private function validateExport(AiModelRequest $request, ?string $targetLabel, string $modelType = 'single_action'): void
    {
        $modelJson = json_decode($request->file('model_json')->get(), true);
        $metadata = json_decode($request->file('metadata_json')->get(), true);
        $labels = is_array($metadata) ? ($metadata['labels'] ?? []) : [];

        if (!is_array($modelJson) || !isset($modelJson['modelTopology'])
            || ($modelJson['weightsManifest'][0]['paths'] ?? []) !== ['weights.bin']) {
            throw ValidationException::withMessages([
                'model_json' => ['Invalid model export.'],
            ]);
        }
        if (!is_array($labels) || count($labels) < 2) {
            throw ValidationException::withMessages([
                'metadata_json' => ['Model must contain at least 2 classes.'],
            ]);
        }
        if ($modelType === 'single_action' && (!$targetLabel || !in_array($targetLabel, $labels, true))) {
            throw ValidationException::withMessages([
                'target_label' => ['target_label must be one of the metadata labels for single action models.'],
            ]);
        }
    }

    private function storeFiles(AiModelRequest $request, AiModel $model): void
    {
        $dir = "ai_models/{$model->id}";
        foreach ([
            'model_json' => ['model.json', 'model_path'],
            'metadata_json' => ['metadata.json', 'metadata_path'],
            'weights_bin' => ['weights.bin', 'weights_path'],
        ] as $field => [$filename, $column]) {
            $request->file($field)->storeAs($dir, $filename, 'local');
            $model->update([$column => "{$dir}/{$filename}"]);
        }
    }

    private function assertComplete(AiModel $model, ?string $targetLabel): void
    {
        if (!Storage::disk('local')->exists($model->model_path)
            || !Storage::disk('local')->exists($model->metadata_path)
            || !Storage::disk('local')->exists($model->weights_path)) {
            throw ValidationException::withMessages([
                'status' => ['AI model cannot be active until all model files are present.'],
            ]);
        }

        $metadata = json_decode(Storage::disk('local')->get($model->metadata_path), true);
        $labels = is_array($metadata) ? ($metadata['labels'] ?? []) : [];
        if (!is_array($labels) || empty($labels)) {
            throw ValidationException::withMessages([
                'status' => ['AI model cannot be active without trained classes.'],
            ]);
        }
        if ($model->model_type === 'single_action' && (!$targetLabel || !in_array($targetLabel, $labels, true))) {
            throw ValidationException::withMessages([
                'status' => ['AI model cannot be active until target_label is present in metadata.json.'],
            ]);
        }
    }
}
