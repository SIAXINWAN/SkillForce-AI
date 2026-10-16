<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    /**
     * Run the migrations.
     */
    public function up(): void
    {
        Schema::create('applications', function (Blueprint $table) {
            $table->id();
            $table->foreignId('job_vacancy_id')->constrained('job_vacancies')->cascadeOnDelete();
            $table->foreignId('student_id')->constrained('users');
            $table->string('status')->default('pending');
            $table->text('cover_note')->nullable();
            $table->decimal('job_match_percent', 5, 2)->nullable();
            $table->text('company_notes')->nullable();
            $table->timestamps();

            $table->unique(['job_vacancy_id', 'student_id']);
        });
    }

    /**
     * Reverse the migrations.
     */
    public function down(): void
    {
        Schema::dropIfExists('applications');
    }
};
