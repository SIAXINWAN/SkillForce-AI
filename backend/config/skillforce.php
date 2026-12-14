<?php

return [
    // A frame counts as "correct" when the target label confidence is at least this value (0-100)
    'frame_pass_confidence' => 80,
    'skillcam_node_binary' => env('SKILLCAM_NODE_BINARY', 'node'),
    'mysqldump_binary' => env('MYSQLDUMP_BINARY'),

    // Feature flags
    'features' => [
        'model_trainer' => env('FEATURE_MODEL_TRAINER', true),
    ],

    // Google Gemini API for Phase 2 Multimodal VLM Evaluation
    'gemini' => [
        'api_key' => env('GEMINI_API_KEY'),
        'model' => env('GEMINI_MODEL', 'gemini-3.5-flash'),
    ],
];
