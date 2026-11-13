<?php

namespace Database\Seeders;

use App\Models\Application;
use App\Models\AssessmentModule;
use App\Models\JobVacancy;
use App\Models\User;
use Illuminate\Database\Seeder;

class JobSeeder extends Seeder
{
    public function run(): void
    {
        $company = User::where('email', 'fightillendx7@gmail.com')->first()
            ?? User::where('email', 'company@skillforce.test')->first()
            ?? User::where('role', 'company')->first();

        $student = User::where('email', 'happysia7@gmail.com')->first()
            ?? User::where('email', 'student@skillforce.test')->first()
            ?? User::where('role', 'student')->first();

        $job = JobVacancy::create([
            'company_id' => $company->id,
            'title' => 'Junior Electrician',
            'description' => 'Assist with residential wiring jobs.',
            'requirements' => 'Basic wiring knowledge, safety awareness.',
            'location' => 'Demo City',
            'employment_type' => 'contract',
            'contract_duration' => 6,
            'status' => 'open',
            'closing_date' => '2026-12-31',
        ]);

        $modules = AssessmentModule::whereIn('name', [
            'Safety Gloves Detection',
            'Standard Wiring Recognition',
        ])->get();

        foreach ($modules as $module) {
            $job->assessmentModules()->attach($module->id, ['weight' => 1, 'is_required' => true]);
        }

        Application::create([
            'job_vacancy_id' => $job->id,
            'student_id' => $student->id,
            'status' => 'pending',
            'cover_note' => 'I am interested in this role.',
        ]);
    }
}
