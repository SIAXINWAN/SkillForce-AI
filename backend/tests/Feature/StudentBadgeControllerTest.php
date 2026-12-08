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

    public function test_public_credential_verification_returns_record_without_personal_or_internal_data(): void
    {
        [$company, $student, $achievement] = $this->createAchievement();

        $this->getJson("http://verify.test/api/badges/{$achievement->verification_hash}/verify")
            ->assertOk()
            ->assertJsonPath('data.status', 'valid')
            ->assertJsonPath('data.file_url', 'http://verify.test/storage/badges/certificate.pdf')
            ->assertJsonPath('data.student.name', $student->name)
            ->assertJsonPath('data.company.name', $company->name)
            ->assertJsonMissingPath('data.student.email')
            ->assertJsonMissingPath('data.company.email')
            ->assertJsonMissingPath('data.feedback')
            ->assertJsonMissingPath('data.file_path');
    }

    public function test_public_portfolio_omits_personal_and_internal_achievement_data(): void
    {
        [, $student] = $this->createAchievement();

        $this->getJson("/api/public/portfolio/{$student->id}")
            ->assertOk()
            ->assertJsonPath('data.items.0.student.name', $student->name)
            ->assertJsonMissingPath('data.items.0.student.email')
            ->assertJsonMissingPath('data.items.0.company.email')
            ->assertJsonMissingPath('data.items.0.feedback')
            ->assertJsonMissingPath('data.items.0.file_path');
    }

    public function test_company_can_revoke_its_credential_and_public_verification_reports_revoked_status(): void
    {
        [$company, , $achievement] = $this->createAchievement();

        $this->actingAs($company)
            ->patchJson("/api/company/badges/{$achievement->id}/revoke")
            ->assertOk()
            ->assertJsonPath('data.status', 'revoked');

        $this->assertNotNull($achievement->refresh()->revoked_at);
        $revokedAt = $achievement->revoked_at->toISOString();

        $this->actingAs($company)
            ->patchJson("/api/company/badges/{$achievement->id}/revoke")
            ->assertOk()
            ->assertJsonPath('message', 'Credential is already revoked.');
        $this->assertSame($revokedAt, $achievement->refresh()->revoked_at->toISOString());

        $this->getJson("/api/badges/{$achievement->verification_hash}/verify")
            ->assertOk()
            ->assertJsonPath('data.status', 'revoked')
            ->assertJsonPath('message', 'Credential record retrieved successfully.');
    }

    public function test_company_cannot_revoke_another_companys_credential(): void
    {
        [, , $achievement] = $this->createAchievement();
        $otherCompany = User::create([
            'name' => 'Other Company',
            'email' => 'other-company@test.com',
            'password' => 'secret123',
            'role' => 'company',
            'status' => 'active',
        ]);

        $this->actingAs($otherCompany)
            ->patchJson("/api/company/badges/{$achievement->id}/revoke")
            ->assertNotFound();

        $this->assertSame('valid', $achievement->refresh()->status);
    }

    private function createAchievement(): array
    {
        $company = User::create([
            'name' => 'Issuing Company',
            'email' => 'issuer@test.com',
            'password' => 'secret123',
            'role' => 'company',
            'status' => 'active',
        ]);
        $student = User::create([
            'name' => 'Credential Holder',
            'email' => 'holder@test.com',
            'password' => 'secret123',
            'role' => 'student',
            'status' => 'active',
        ]);
        $worker = Worker::create([
            'company_id' => $company->id,
            'student_id' => $student->id,
            'employment_type' => 'full_time',
        ]);
        $achievement = Achievement::create([
            'worker_id' => $worker->id,
            'title' => 'Electrical Safety',
            'description' => 'Completed practical safety assessment.',
            'feedback' => 'Internal issuer feedback.',
            'type' => 'certificate',
            'file_type' => 'pdf',
            'file_path' => 'badges/certificate.pdf',
            'verification_hash' => 'verification-token-'.$student->id,
            'issued_at' => now(),
        ]);

        return [$company, $student, $achievement];
    }
}
