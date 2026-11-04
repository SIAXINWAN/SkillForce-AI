<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration {
    public function up(): void
    {
        Schema::create('task_progress_logs', function (Blueprint $table) {
            $table->id();
            $table->foreignId('order_assignment_id')
                ->constrained('order_assignments')
                ->cascadeOnDelete();
            $table->unsignedTinyInteger('progress_percent')->nullable();
            $table->text('caption')->nullable();
            $table->text('private_note')->nullable();
            $table->timestamps();

            $table->index('order_assignment_id');
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('task_progress_logs');
    }
};
