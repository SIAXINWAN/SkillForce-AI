<?php

namespace App\Http\Controllers\Api\Student;

use App\Http\Controllers\Controller;
use App\Http\Resources\PortfolioResource;
use App\Models\PortfolioEntry;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;

class PortfolioController extends Controller
{
    public function index(Request $request): JsonResponse
    {
        $query = PortfolioEntry::query()
            ->where('student_id', $request->user()->id)
            ->with(['company', 'orderAssignment'])
            ->latest('completed_at');

        return $this->paginated($query->paginate(10), PortfolioResource::class);
    }
}
