<?php

namespace App\Http\Resources;

use Illuminate\Http\Request;
use Illuminate\Http\Resources\Json\JsonResource;
use Illuminate\Support\Facades\Storage;

class PublicBadgeResource extends JsonResource
{
    public function toArray(Request $request): array
    {
        return [
            'id' => $this->id,
            'title' => $this->title,
            'description' => $this->description,
            'type' => $this->type,
            'file_type' => $this->file_type,
            'file_url' => $this->file_path
                ? $request->getSchemeAndHttpHost().(parse_url(Storage::disk('public')->url($this->file_path), PHP_URL_PATH) ?: "/storage/{$this->file_path}")
                : null,
            'verification_hash' => $this->verification_hash,
            'status' => $this->status,
            'issued_at' => $this->issued_at?->toISOString(),
            'revoked_at' => $this->revoked_at?->toISOString(),
            'company' => [
                'name' => $this->worker->company?->name,
            ],
            'student' => [
                'name' => $this->worker->student?->name,
            ],
        ];
    }
}
