<?php

namespace App\Http\Resources;

use Illuminate\Http\Request;

class AdminUserDetailResource extends AdminUserResource
{
    public function toArray(Request $request): array
    {
        $profile = $this->role === 'company'
            ? [
                'company_name' => $this->companyProfile?->company_name,
                'industry' => $this->companyProfile?->industry,
                'address' => $this->companyProfile?->address,
                'phone' => $this->companyProfile?->phone,
                'website' => $this->companyProfile?->website,
                'description' => $this->companyProfile?->description,
            ]
            : [
                'phone' => $this->studentProfile?->phone,
                'institution' => $this->studentProfile?->institution,
                'programme' => $this->studentProfile?->programme,
                'graduation_year' => $this->studentProfile?->graduation_year,
                'bio' => $this->studentProfile?->bio,
                'skills' => $this->studentProfile?->skills ?? [],
            ];

        return [...parent::toArray($request), 'profile' => $profile];
    }
}