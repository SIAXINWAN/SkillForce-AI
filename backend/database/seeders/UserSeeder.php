<?php

namespace Database\Seeders;

use App\Models\CompanyProfile;
use App\Models\StudentProfile;
use App\Models\User;
use Illuminate\Database\Seeder;

class UserSeeder extends Seeder
{
    public function run(): void
    {
        User::create([
            'name' => 'Super Admin',
            'email' => 'admin@skillforce.test',
            'password' => 'password',
            'role' => 'superadmin',
        ]);

        $company = User::create([
            'name' => 'Demo Company',
            'email' => 'company@skillforce.test',
            'password' => 'password',
            'role' => 'company',
        ]);

        CompanyProfile::create([
            'user_id' => $company->id,
            'company_name' => 'Demo Electrical Sdn Bhd',
            'industry' => 'Electrical Services',
            'address' => 'Demo Street 1',
            'phone' => '0123456789',
            'description' => 'Demo company for development.',
        ]);

        foreach ([1, 2] as $i) {
            $student = User::create([
                'name' => "Demo Student $i",
                'email' => $i === 1 ? 'student@skillforce.test' : 'student2@skillforce.test',
                'password' => 'password',
                'role' => 'student',
            ]);

            StudentProfile::create([
                'user_id' => $student->id,
                'phone' => '0129999999',
                'institution' => 'Demo TVET College',
                'programme' => 'Electrical Wiring',
                'graduation_year' => 2027,
                'skills' => ['wiring', 'safety'],
            ]);
        }

        // Dedicated live-testing accounts for real email notifications
        $liveCompany = User::create([
            'name' => 'Fight Till End Engineering',
            'email' => 'fightillendx7@gmail.com',
            'password' => 'password',
            'role' => 'company',
            'status' => 'active',
        ]);

        CompanyProfile::create([
            'user_id' => $liveCompany->id,
            'company_name' => 'Fight Till End Engineering Sdn Bhd',
            'industry' => 'Industrial Automation & Robotics',
            'address' => '12, Jalan Cyber 5, Cyberjaya, Selangor',
            'phone' => '0123456788',
            'description' => 'Specialized engineering firm partnering with TVET graduates.',
        ]);

        $liveStudent = User::create([
            'name' => 'Happy Sia',
            'email' => 'happysia7@gmail.com',
            'password' => 'password',
            'role' => 'student',
            'status' => 'active',
        ]);

        StudentProfile::create([
            'user_id' => $liveStudent->id,
            'phone' => '0128888888',
            'institution' => 'National TVET Institute',
            'programme' => 'Electrical Installation & Maintenance',
            'graduation_year' => 2027,
            'skills' => ['wiring', 'safety', 'industrial automation'],
        ]);
    }
}
