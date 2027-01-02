<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::table('ai_models', function (Blueprint $table) {
            if (!Schema::hasColumn('ai_models', 'model_type')) {
                $table->string('model_type')->default('single_action')->after('name');
            }
            $table->string('target_label')->nullable()->change();
        });
    }

    public function down(): void
    {
        Schema::table('ai_models', function (Blueprint $table) {
            if (Schema::hasColumn('ai_models', 'model_type')) {
                $table->dropColumn('model_type');
            }
        });
    }
};
