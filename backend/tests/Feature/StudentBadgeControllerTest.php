<?php

namespace Tests\Feature;

use App\Models\Achievement;
use App\Models\User;
use App\Models\Worker;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Tests\TestCase;

class StudentBadgeControllerTest extends TestCase
{
    use RefreshDatabase;

    public function test_student_not_worker_returns_empty_paginated_badges(): void
    {
        $student = User::create([
            'name' => 'Regular Student',
            'email' => 'regular@test.com',
            'password' => 'secret123',
            'role' => 'student',
            'status' => 'active',
        ]);

        $response = $this->actingAs($student)->getJson('/api/student/badges');

        $response->assertStatus(200)
            ->assertJsonPath('data.items', [])
            ->assertJsonPath('data.pagination.total', 0);
    }

    public function test_public_portfolio_returns_empty_when_student_not_worker(): void
    {
        $student = User::create([
            'name' => 'Regular Student',
            'email' => 'regular2@test.com',
            'password' => 'secret123',
            'role' => 'student',
            'status' => 'active',
        ]);

        $response = $this->getJson("/api/public/portfolio/{$student->id}");

        $response->assertStatus(200)
            ->assertJsonPath('data.items', [])
            ->assertJsonPath('data.pagination.total', 0);
    }
}
