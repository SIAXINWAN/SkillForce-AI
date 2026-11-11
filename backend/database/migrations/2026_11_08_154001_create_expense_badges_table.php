<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration {
    public function up(): void
    {
        Schema::create('expense_badges', function (Blueprint $table) {
            $table->id();
            $table->foreignId('assignment_id')
                ->constrained('order_assignments')
                ->cascadeOnDelete();
            $table->foreignId('student_id')
                ->constrained('users')
                ->cascadeOnDelete();
            $table->foreignId('company_id')
                ->constrained('users')
                ->cascadeOnDelete();
            $table->string('title');
            $table->text('description');
            $table->string('badge_image');
            $table->timestamp('issued_at');
            $table->timestamps();
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('expense_badges');
    }
};
