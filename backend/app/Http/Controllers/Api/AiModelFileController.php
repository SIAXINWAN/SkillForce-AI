<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Models\AiModel;
use Illuminate\Support\Facades\Storage;
use Symfony\Component\HttpFoundation\StreamedResponse;

class AiModelFileController extends Controller
{
    // Public on purpose: the browser (tf.loadLayersModel) must be able to fetch the model files.
    // Only active models are served.
    public function show(string $id, string $file): StreamedResponse
    {
        $model = AiModel::where('status', 'active')->findOrFail($id);
        $path = "ai_models/{$model->id}/{$file}";

        abort_unless(Storage::disk('local')->exists($path), 404);

        $type = $file === 'weights.bin' ? 'application/octet-stream' : 'application/json';

        return Storage::disk('local')->response($path, $file, ['Content-Type' => $type]);
    }
}
