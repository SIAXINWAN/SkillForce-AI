<?php

namespace App\Http\Resources;

use Illuminate\Http\Request;
use Illuminate\Http\Resources\Json\JsonResource;

class TaskProgressLogResource extends JsonResource
{
    public function toArray(Request $request): array
    {
        return [
            'id' => $this->id,
            'progress_percent' => $this->progress_percent,
            'caption' => $this->caption,
            'private_note' => $this->private_note,
            'files' => $this->whenLoaded('proofFiles', fn() => $this->proofFiles->map(fn($f) => [
                'id' => $f->id,
                'name' => $f->original_name,
                'mime_type' => $f->mime_type,
                'size_bytes' => $f->size_bytes,
            ])),
            'created_at' => $this->created_at,
        ];
    }
}
