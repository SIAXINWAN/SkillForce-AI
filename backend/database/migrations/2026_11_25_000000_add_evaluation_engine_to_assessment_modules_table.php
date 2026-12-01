<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::table('assessment_modules', function (Blueprint $table) {
            if (!Schema::hasColumn('assessment_modules', 'evaluation_engine')) {
                $table->string('evaluation_engine')->default('teachable_machine')->after('assessment_type');
            }
            $table->foreignId('ai_model_id')->nullable()->change();
        });
    }

    public function down(): void
    {
        Schema::table('assessment_modules', function (Blueprint $table) {
            $table->dropColumn(array_filter([
                Schema::hasColumn('assessment_modules', 'evaluation_engine') ? 'evaluation_engine' : null,
            ]));
        });
    }
};
