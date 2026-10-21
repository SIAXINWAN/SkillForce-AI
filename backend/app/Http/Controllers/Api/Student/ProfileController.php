<?php

namespace App\Http\Controllers\Api\Student;

use App\Http\Controllers\Controller;
use App\Http\Requests\StudentProfileRequest;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;

class ProfileController extends Controller
{
    public function show(Request $request): JsonResponse
    {
        return $this->success($request->user()->load('studentProfile')->studentProfile);
    }

    public function update(StudentProfileRequest $request): JsonResponse
    {
        $user = $request->user();
        $user->studentProfile()->updateOrCreate([], $request->validated());

        return $this->success($user->load('studentProfile')->studentProfile, 'Student profile updated');
    }
}
