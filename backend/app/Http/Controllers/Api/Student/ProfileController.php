<?php

namespace App\Http\Controllers\Api\Student;

use App\Http\Controllers\Controller;
use App\Http\Requests\StudentProfileRequest;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Arr;

class ProfileController extends Controller
{
    public function show(Request $request): JsonResponse
    {
        $user = $request->user()->load('studentProfile');
        $profile = $user->studentProfile;

        return $this->success([
            ...($profile ? $profile->toArray() : []),
            'name' => $user->name,
            'email' => $user->email,
        ]);
    }

    public function update(StudentProfileRequest $request): JsonResponse
    {
        $user = $request->user();
        $validated = $request->validated();

        $user->update(['name' => $validated['name']]);
        $user->studentProfile()->updateOrCreate([], Arr::except($validated, ['name']));

        $profile = $user->fresh('studentProfile')->studentProfile;

        return $this->success([
            ...($profile ? $profile->toArray() : []),
            'name' => $user->name,
            'email' => $user->email,
        ], 'Student profile updated');
    }
}
