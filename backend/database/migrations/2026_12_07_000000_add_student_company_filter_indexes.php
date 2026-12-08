<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::table('workers', function (Blueprint $table) {
            $table->index(['student_id', 'company_id'], 'workers_student_company_filter_idx');
        });

        Schema::table('expense_receipts', function (Blueprint $table) {
            $table->index(['student_id', 'created_at'], 'receipts_student_created_idx');
        });
    }

    public function down(): void
    {
        Schema::table('expense_receipts', function (Blueprint $table) {
            $table->dropIndex('receipts_student_created_idx');
        });

        Schema::table('workers', function (Blueprint $table) {
            $table->dropIndex('workers_student_company_filter_idx');
        });
    }
};
