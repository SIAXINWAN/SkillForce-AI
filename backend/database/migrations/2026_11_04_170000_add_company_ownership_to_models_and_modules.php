<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::table('ai_models', function (Blueprint $table) {
            $table->foreignId('owner_company_id')
                ->nullable()
                ->after('id')
                ->constrained('users')
                ->nullOnDelete();
            $table->string('source')->default('uploaded')->after('status');
            $table->index(['owner_company_id', 'status']);
        });

        Schema::table('assessment_modules', function (Blueprint $table) {
            $table->foreignId('owner_company_id')
                ->nullable()
                ->after('id')
                ->constrained('users')
                ->nullOnDelete();
            $table->index(['owner_company_id', 'status']);
        });
    }

    public function down(): void
    {
        Schema::table('assessment_modules', function (Blueprint $table) {
            $table->dropForeign(['owner_company_id']);
            $table->dropIndex(['owner_company_id', 'status']);
            $table->dropColumn('owner_company_id');
        });

        Schema::table('ai_models', function (Blueprint $table) {
            $table->dropForeign(['owner_company_id']);
            $table->dropIndex(['owner_company_id', 'status']);
            $table->dropColumn(['owner_company_id', 'source']);
        });
    }
};
