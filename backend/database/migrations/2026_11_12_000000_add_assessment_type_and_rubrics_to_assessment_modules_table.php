<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::table('assessment_modules', function (Blueprint $table) {
            if (!Schema::hasColumn('assessment_modules', 'assessment_type')) {
                $table->string('assessment_type')->default('single_action')->after('ai_model_id');
            }
            if (!Schema::hasColumn('assessment_modules', 'scoring_rubrics')) {
                $table->json('scoring_rubrics')->nullable()->after('evaluation_scope');
            }
        });
    }

    public function down(): void
    {
        Schema::table('assessment_modules', function (Blueprint $table) {
            $table->dropColumn(array_filter([
                Schema::hasColumn('assessment_modules', 'assessment_type') ? 'assessment_type' : null,
                Schema::hasColumn('assessment_modules', 'scoring_rubrics') ? 'scoring_rubrics' : null,
            ]));
        });
    }
};
