<?php

namespace App\Http\Controllers\Api\Company;

use App\Http\Controllers\Controller;
use App\Http\Requests\CompanyProfileRequest;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Arr;

class ProfileController extends Controller
{
    public function show(Request $request): JsonResponse
    {
        $user = $request->user()->load('companyProfile');
        $profile = $user->companyProfile;

        return $this->success([
            ...($profile ? $profile->toArray() : []),
            'name' => $user->name,
            'email' => $user->email,
        ]);
    }

    public function update(CompanyProfileRequest $request): JsonResponse
    {
        $user = $request->user();
        $validated = $request->validated();

        $user->update(['name' => $validated['name']]);
        $user->companyProfile()->updateOrCreate([], Arr::except($validated, ['name']));

        $profile = $user->fresh('companyProfile')->companyProfile;

        return $this->success([
            ...($profile ? $profile->toArray() : []),
            'name' => $user->name,
            'email' => $user->email,
        ], 'Company profile updated');
    }
}
