<?php

namespace App\Http\Controllers\Api\Admin;

use App\Http\Controllers\Controller;
use App\Http\Requests\UpdateUserStatusRequest;
use App\Http\Resources\UserResource;
use App\Models\User;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;

class UserController extends Controller
{
    public function index(Request $request): JsonResponse
    {
        $query = User::query()->with(['studentProfile', 'companyProfile']);

        if ($role = $request->query('role')) {
            $query->where('role', $role);
        }
        if ($status = $request->query('status')) {
            $query->where('status', $status);
        }
        if ($search = $request->query('search')) {
            $query->where(function ($q) use ($search) {
                $q->where('name', 'like', "%{$search}%")
                    ->orWhere('email', 'like', "%{$search}%");
            });
        }

        return $this->paginated($query->latest('id')->paginate(10), UserResource::class);
    }

    public function updateStatus(UpdateUserStatusRequest $request, string $id): JsonResponse
    {
        $user = User::findOrFail($id);

        if ($user->is($request->user())) {
            return $this->error('You cannot suspend your own account.', 422);
        }

        $user->update(['status' => $request->validated()['status']]);

        return $this->success(
            (new UserResource($user->fresh()->load(['studentProfile', 'companyProfile'])))->resolve(),
            'User status updated'
        );
    }
}
