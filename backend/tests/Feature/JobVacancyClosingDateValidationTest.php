<?php

namespace Tests\Feature;

use App\Models\CompanyProfile;
use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\Hash;
use Tests\TestCase;

class JobVacancyClosingDateValidationTest extends TestCase
{
    use RefreshDatabase;

    private User $company;

    protected function setUp(): void
    {
        parent::setUp();

        $this->company = User::create([
            'name' => 'Fight Till End Engineering',
            'email' => 'company_test@skillforce.test',
            'password' => Hash::make('password'),
            'role' => 'company',
            'status' => 'active',
        ]);

        CompanyProfile::create([
            'user_id' => $this->company->id,
            'company_name' => 'Fight Till End Engineering Sdn Bhd',
        ]);
    }

    public function test_cannot_post_job_with_today_as_closing_date(): void
    {
        $response = $this->actingAs($this->company, 'sanctum')->postJson('/api/company/jobs', [
            'title' => 'Electrical Engineer',
            'description' => 'Test description',
            'employment_type' => 'full_time',
            'status' => 'open',
            'closing_date' => now()->toDateString(), // today
        ]);

        $response->assertStatus(422);
        $response->assertJsonValidationErrors(['closing_date']);
    }

    public function test_cannot_post_job_with_past_closing_date(): void
    {
        $response = $this->actingAs($this->company, 'sanctum')->postJson('/api/company/jobs', [
            'title' => 'Electrical Engineer',
            'description' => 'Test description',
            'employment_type' => 'full_time',
            'status' => 'open',
            'closing_date' => now()->subDays(2)->toDateString(), // past
        ]);

        $response->assertStatus(422);
        $response->assertJsonValidationErrors(['closing_date']);
    }

    public function test_can_post_job_with_tomorrow_or_future_closing_date(): void
    {
        $tomorrow = now()->addDay()->toDateString();

        $response = $this->actingAs($this->company, 'sanctum')->postJson('/api/company/jobs', [
            'title' => 'Electrical Engineer',
            'description' => 'Test description',
            'employment_type' => 'full_time',
            'status' => 'open',
            'closing_date' => $tomorrow,
        ]);

        $response->assertStatus(201);
        $this->assertDatabaseHas('job_vacancies', [
            'title' => 'Electrical Engineer',
            'closing_date' => $tomorrow,
        ]);
    }
}
