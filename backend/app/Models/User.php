<?php

namespace App\Models;

use Illuminate\Foundation\Auth\User as Authenticatable;
use Illuminate\Notifications\Notifiable;
use Laravel\Sanctum\HasApiTokens;

class User extends Authenticatable
{
    use HasApiTokens, Notifiable;

    protected $fillable = ['name', 'email', 'password', 'role', 'status', 'email_verified_at', 'terms_accepted_at', 'terms_version'];

    protected $hidden = ['password', 'remember_token'];

    protected $appends = ['is_worker'];

    protected function casts(): array
    {
        return [
            'email_verified_at' => 'datetime',
            'terms_accepted_at' => 'datetime',
            'skillcam_consent_at' => 'datetime',
            'password' => 'hashed',
        ];
    }

    public function getIsWorkerAttribute(): bool
    {
        if ($this->role !== 'student') {
            return false;
        }
        if ($this->relationLoaded('worker')) {
            return $this->worker !== null && $this->worker->status === 'active';
        }
        return Worker::where('student_id', $this->id)->where('status', 'active')->exists();
    }

    public function worker()
    {
        return $this->hasOne(Worker::class, 'student_id');
    }

    public function workers()
    {
        return $this->hasMany(Worker::class, 'student_id');
    }

    public function isSuperadmin(): bool
    {
        return $this->role === 'superadmin';
    }
    public function isCompany(): bool
    {
        return $this->role === 'company';
    }
    public function isStudent(): bool
    {
        return $this->role === 'student';
    }

    public function studentProfile()
    {
        return $this->hasOne(StudentProfile::class);
    }
    public function companyProfile()
    {
        return $this->hasOne(CompanyProfile::class);
    }
    public function jobVacancies()
    {
        return $this->hasMany(JobVacancy::class, 'company_id');
    }

    public function ownedAiModels()
    {
        return $this->hasMany(AiModel::class, 'owner_company_id');
    }

    public function ownedAssessmentModules()
    {
        return $this->hasMany(AssessmentModule::class, 'owner_company_id');
    }
    public function applications()
    {
        return $this->hasMany(Application::class, 'student_id');
    }
    public function portfolioEntries()
    {
        return $this->hasMany(PortfolioEntry::class, 'student_id');
    }
}
