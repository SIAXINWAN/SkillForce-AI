<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::table('assessment_modules', function (Blueprint $table) {
            $table->text('evaluation_scope')->nullable()->after('instruction');
        });
    }

    public function down(): void
    {
        Schema::table('assessment_modules', function (Blueprint $table) {
            $table->dropColumn('evaluation_scope');
        });
    }
};
