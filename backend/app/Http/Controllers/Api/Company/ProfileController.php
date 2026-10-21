<?php

namespace App\Http\Controllers\Api\Company;

use App\Http\Controllers\Controller;
use App\Http\Requests\CompanyProfileRequest;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;

class ProfileController extends Controller
{
    public function show(Request $request): JsonResponse
    {
        return $this->success($request->user()->load('companyProfile')->companyProfile);
    }

    public function update(CompanyProfileRequest $request): JsonResponse
    {
        $user = $request->user();
        $user->companyProfile()->updateOrCreate([], $request->validated());

        return $this->success($user->load('companyProfile')->companyProfile, 'Company profile updated');
    }
}
