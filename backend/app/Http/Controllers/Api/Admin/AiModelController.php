<?php

namespace App\Http\Controllers\Api\Admin;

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
        $query = AiModel::query()->withCount('assessmentModules');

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
        $data = $request->safe()->only(['name', 'description', 'target_label', 'status']);
        $this->assertValidFiles($request, null, $data['target_label']);

        $model = DB::transaction(function () use ($request, $data) {
            $model = AiModel::create([
                'name' => $data['name'],
                'description' => $data['description'] ?? null,
                'target_label' => $data['target_label'],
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
        return $this->success($this->transform(AiModel::findOrFail($id)));
    }

    // Multipart requests cannot use PUT in PHP, so the update route is POST /admin/ai-models/{id}
    public function update(AiModelRequest $request, string $id): JsonResponse
    {
        $model = AiModel::findOrFail($id);
        $data = $request->safe()->only(['name', 'description', 'target_label', 'status']);

        $this->assertValidFiles($request, $model, $data['target_label']);

        DB::transaction(function () use ($request, $model, $data) {
            $model->update([
                'name' => $data['name'],
                'description' => $data['description'] ?? null,
                'target_label' => $data['target_label'],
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
        $model = AiModel::findOrFail($id);

        if ($model->assessmentModules()->exists()) {
            return $this->error('This AI model is used by assessment modules. Set it to inactive instead.', 422);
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
    private function assertValidFiles(Request $request, ?AiModel $existing, string $targetLabel): void
    {
        if ($file = $request->file('model_json')) {
            $json = json_decode($file->get(), true);
            $paths = $json['weightsManifest'][0]['paths'] ?? [];

            if (! is_array($json) || ! isset($json['modelTopology']) || ! in_array('weights.bin', $paths, true)) {
                throw ValidationException::withMessages([
                    'model_json' => ['Invalid model.json: it must be a Teachable Machine TensorFlow.js export that references "weights.bin".'],
                ]);
            }
        }

        $metaRaw = $request->file('metadata_json')?->get()
            ?? ($existing ? Storage::disk('local')->get($existing->metadata_path) : null);
        $meta = json_decode((string) $metaRaw, true);
        $labels = is_array($meta) ? ($meta['labels'] ?? []) : [];

        if (empty($labels)) {
            throw ValidationException::withMessages([
                'metadata_json' => ['Invalid metadata.json: no labels found.'],
            ]);
        }

        if (! in_array($targetLabel, $labels, true)) {
            throw ValidationException::withMessages([
                'target_label' => ['target_label must be one of: ' . implode(', ', $labels)],
            ]);
        }
    }
}
