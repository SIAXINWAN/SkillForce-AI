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
        Schema::create('application_assessment_results', function (Blueprint $table) {
            $table->id();
            $table->foreignId('application_id')->constrained('applications')->cascadeOnDelete();
            $table->foreignId('assessment_module_id')->constrained('assessment_modules');
            $table->decimal('prediction_confidence', 5, 2);
            $table->decimal('skillcam_score', 5, 2);
            $table->boolean('passed')->default(false);
            $table->string('evidence_path')->nullable();
            $table->json('raw_result')->nullable();
            $table->timestamp('completed_at')->nullable();
            $table->timestamps();

            $table->unique(['application_id', 'assessment_module_id'], 'app_module_unique');
        });
    }

    /**
     * Reverse the migrations.
     */
    public function down(): void
    {
        Schema::dropIfExists('application_assessment_results');
    }
};
