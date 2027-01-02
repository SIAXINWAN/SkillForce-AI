<?php

namespace App\Http\Resources;

use Illuminate\Http\Request;
use Illuminate\Http\Resources\Json\JsonResource;
use Illuminate\Support\Facades\Storage;

class BadgeResource extends JsonResource
{
    public function toArray(Request $request): array
    {
        return [
            'id' => $this->id,
            'title' => $this->title,
            'description' => $this->description,
            'feedback' => $this->feedback,
            'type' => $this->type,
            'file_type' => $this->file_type,
            'file_path' => $this->file_path,
            'file_url' => $this->file_path
                ? $request->getSchemeAndHttpHost().(parse_url(Storage::disk('public')->url($this->file_path), PHP_URL_PATH) ?: "/storage/{$this->file_path}")
                : null,
            'verification_hash' => $this->verification_hash,
            'status' => $this->status,
            'revoked_at' => $this->revoked_at?->toISOString(),
            'issued_at' => $this->issued_at?->toISOString(),
            'created_at' => $this->created_at?->toISOString(),
            'company' => [
                'id' => $this->worker->company?->id,
                'name' => $this->worker->company?->name,
                'email' => $this->worker->company?->email,
            ],
            'student' => [
                'id' => $this->worker->student?->id,
                'name' => $this->worker->student?->name,
                'email' => $this->worker->student?->email,
            ],
            'worker' => [
                'id' => $this->worker_id,
            ],
            'assignment' => $this->assignment ? [
                'id' => $this->assignment->id,
                'title' => $this->assignment->title,
            ] : null,
        ];
    }
}
