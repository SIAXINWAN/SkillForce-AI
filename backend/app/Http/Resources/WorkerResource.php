<?php

namespace App\Http\Resources;

use Illuminate\Http\Request;
use Illuminate\Http\Resources\Json\JsonResource;

class WorkerResource extends JsonResource
{
    public function toArray(Request $request): array
    {
        return [
            'id' => $this->id,
            'status' => $this->status,
            'availability' => $this->availability,
            'employment_type' => $this->employment_type,
            'start_date' => $this->start_date?->format('Y-m-d'),
            'student' => $this->whenLoaded('student', fn() => [
                'id' => $this->student->id,
                'name' => $this->student->name,
                'email' => $this->student->email,
                'phone' => $this->student->studentProfile?->phone,
                'institution' => $this->student->studentProfile?->institution,
                'programme' => $this->student->studentProfile?->programme,
                'skills' => $this->student->studentProfile?->skills ?? [],
            ]),
            'active_assignments_count' => $this->when(
                isset($this->active_assignments_count),
                fn() => (int)$this->active_assignments_count
            ),
            'assignments' => $this->whenLoaded(
                'assignments',
                fn() => AssignmentResource::collection($this->assignments)->resolve()
            ),
            'graduation_year' => $this->whenLoaded('student.studentProfile', fn() => $this->student->studentProfile?->graduation_year),
            'end_date' => function () {
                if ($this->employment_type !== 'contract' || !$this->start_date || !$this->contract_duration) {
                    return null;
                }
                return $this->start_date->copy()->addMonths($this->contract_duration)->format('Y-m-d');
            },
            'created_at' => $this->created_at?->toISOString(),
        ];
    }
}
