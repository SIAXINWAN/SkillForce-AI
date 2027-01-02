<?php

namespace App\Http\Resources;

use Illuminate\Http\Request;
use Illuminate\Http\Resources\Json\JsonResource;

class UserResource extends JsonResource
{
    public function toArray(Request $request): array
    {
        return [
            'id' => $this->id,
            'name' => $this->name,
            'email' => $this->email,
            'role' => $this->role,
            'is_worker' => (bool) $this->is_worker,
            'status' => $this->status,
            'profile' => $this->when(
                $this->role === 'student',
                fn() => $this->studentProfile
            ),
            'company_profile' => $this->when(
                $this->role === 'company',
                fn() => $this->companyProfile
            ),
            'created_at' => $this->created_at?->toISOString(),
        ];
    }
}
