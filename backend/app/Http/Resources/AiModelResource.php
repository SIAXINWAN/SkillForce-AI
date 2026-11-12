<?php

namespace App\Http\Resources;

use Illuminate\Http\Request;
use Illuminate\Http\Resources\Json\JsonResource;
use Illuminate\Support\Facades\Storage;

class AiModelResource extends JsonResource
{
    public function toArray(Request $request): array
    {
        $disk = Storage::disk('local');

        $labels = [];
        if (!empty($this->metadata_path) && $disk->exists($this->metadata_path)) {
            $meta = json_decode($disk->get($this->metadata_path), true);
            if (isset($meta['labels']) && is_array($meta['labels'])) {
                $labels = $meta['labels'];
            }
        }

        return [
            'id' => $this->id,
            'name' => $this->name,
            'model_type' => $this->model_type ?? (!empty($this->target_label) ? 'single_action' : 'sop_sequence'),
            'description' => $this->description,
            'target_label' => $this->target_label,
            'labels' => $labels,
            'status' => $this->status,
            'owner_company_id' => $this->owner_company_id,
            'source' => $this->source ?? 'uploaded',
            'files' => [
                'model_url' => url("/api/ai-models/{$this->id}/files/model.json"),
                'metadata_url' => url("/api/ai-models/{$this->id}/files/metadata.json"),
                'weights_url' => url("/api/ai-models/{$this->id}/files/weights.bin"),
            ],
            // false for seeded placeholder models that have no real files yet
            'files_uploaded' => $disk->exists($this->model_path)
                && $disk->exists($this->metadata_path)
                && $disk->exists($this->weights_path),
            'assessment_modules_count' => $this->whenCounted('assessmentModules'),
            'created_at' => $this->created_at?->toISOString(),
        ];
    }
}
