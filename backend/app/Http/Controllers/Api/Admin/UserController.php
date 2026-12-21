<?php

namespace App\Http\Controllers\Api\Admin;

use App\Http\Controllers\Controller;
use App\Http\Requests\UpdateUserStatusRequest;
use App\Http\Resources\AdminUserDetailResource;
use App\Http\Resources\AdminUserResource;
use App\Models\User;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;

class UserController extends Controller
{
    public function index(Request $request): JsonResponse
    {
        $query = $this->manageableUsers();

        if ($role = $request->query('role')) {
            $query->where('role', $role);
        }
        if ($status = $request->query('status')) {
            $query->where('status', $status);
        }
        if ($search = $request->query('search')) {
            $query->where(fn ($q) => $q
                ->where('name', 'like', "%{$search}%")
                ->orWhere('email', 'like', "%{$search}%")
                ->orWhereHas('companyProfile', fn ($c) => $c->where('company_name', 'like', "%{$search}%")));
        }

        return $this->paginated($query->latest('id')->paginate(10), AdminUserResource::class);
    }

    public function show(string $id): JsonResponse
    {
        return $this->success((new AdminUserDetailResource($this->manageableUsers()->findOrFail($id)))->resolve());
    }

    public function updateStatus(UpdateUserStatusRequest $request, string $id): JsonResponse
    {
        $user = $this->manageableUsers()->findOrFail($id);
        $status = $request->validated('status');

        DB::transaction(function () use ($user, $status) {
            $user->update(['status' => $status]);

            // A suspended user is signed out immediately
            if ($status === 'suspended') {
                $user->tokens()->delete();
                if (\Illuminate\Support\Facades\Schema::hasTable('sessions')) {
                    DB::table('sessions')->where('user_id', $user->id)->delete();
                }
            }
        });

        return $this->success(
            (new AdminUserResource($user))->resolve(),
            $status === 'suspended' ? 'User suspended' : 'User activated'
        );
    }

    // Only students and companies: superadmin accounts are not listed and cannot be changed here
    private function manageableUsers()
    {
        return User::query()
            ->whereIn('role', ['student', 'company'])
            ->with(['studentProfile', 'companyProfile'])
            ->withCount(['applications', 'jobVacancies']);
    }
}
