<?php

namespace Database\Seeders;

use App\Models\AiModel;
use App\Models\AssessmentModule;
use Illuminate\Database\Seeder;

class AiModelSeeder extends Seeder
{
    public function run(): void
    {
        $items = [
            ['Safety Gloves Detection', 'safety_gloves', 'Gloves On', 'Wear protective gloves and show both hands to the camera.'],
            ['Safety Goggles Detection', 'safety_goggles', 'Goggles On', 'Wear safety goggles and face the camera.'],
            ['Standard Wiring Recognition', 'standard_wiring', 'Correct Wiring', 'Show the completed wiring to the camera.'],
        ];

        foreach ($items as [$name, $folder, $label, $instruction]) {
            $model = AiModel::create([
                'name' => $name,
                'description' => "Placeholder model: $name",
                'model_path' => "ai_models/$folder/model.json",
                'metadata_path' => "ai_models/$folder/metadata.json",
                'weights_path' => "ai_models/$folder/weights.bin",
                'target_label' => $label,
                'status' => 'active',
            ]);

            AssessmentModule::create([
                'ai_model_id' => $model->id,
                'name' => $name,
                'description' => "Assessment for $name",
                'instruction' => $instruction,
                'duration_seconds' => 10,
                'pass_threshold' => 70,
                'status' => 'active',
            ]);
        }
    }
}
