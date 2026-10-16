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
        Schema::create('job_assessment_modules', function (Blueprint $table) {
            $table->id();
            $table->foreignId('job_vacancy_id')->constrained('job_vacancies')->cascadeOnDelete();
            $table->foreignId('assessment_module_id')->constrained('assessment_modules');
            $table->unsignedTinyInteger('weight')->default(1);
            $table->boolean('is_required')->default(true);
            $table->timestamps();

            $table->unique(['job_vacancy_id', 'assessment_module_id'], 'job_module_unique');
        });
    }

    /**
     * Reverse the migrations.
     */
    public function down(): void
    {
        Schema::dropIfExists('job_assessment_modules');
    }
};
