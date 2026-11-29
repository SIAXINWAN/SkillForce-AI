<?php

namespace App\Services;

final class SopSequenceEvaluator
{
    public static function evaluate(array $expected, array $timeline): array
    {
        $segments = [];
        foreach ($timeline as $entry) {
            $label = $entry['label'] ?? null;
            $time = isset($entry['t']) ? (float) $entry['t'] : 0.0;
            if (! is_string($label) || $label === '') {
                continue;
            }

            $lastIndex = count($segments) - 1;
            if ($lastIndex >= 0 && $segments[$lastIndex]['label'] === $label) {
                $segments[$lastIndex]['end_t'] = $time;
                $segments[$lastIndex]['frames']++;
            } else {
                $segments[] = [
                    'label' => $label,
                    'start_t' => $time,
                    'end_t' => $time,
                    'frames' => 1,
                ];
            }
        }

        $validSegments = array_values(array_filter(
            $segments,
            fn ($segment) => $segment['frames'] >= 3
                || ($segment['end_t'] - $segment['start_t']) >= 0.25
        ));
        if ($validSegments === []) {
            $validSegments = $segments;
        }

        $observed = [];
        foreach ($validSegments as $segment) {
            if ($observed === [] || end($observed) !== $segment['label']) {
                $observed[] = $segment['label'];
            }
        }

        $searchIndex = 0;
        $completed = [];
        foreach ($expected as $step) {
            for ($index = $searchIndex; $index < count($validSegments); $index++) {
                if ($validSegments[$index]['label'] === $step) {
                    $completed[] = $step;
                    $searchIndex = $index + 1;
                    break;
                }
            }
        }

        $compliant = count($completed) === count($expected);
        $violations = [];
        if (! $compliant) {
            $missing = array_diff($expected, $completed);
            if ($missing !== []) {
                $violations[] = 'Incomplete SOP: missing step(s) '.implode(', ', $missing);
            } else {
                $violations[] = 'SOP steps were performed out of required sequence';
            }
        }

        return [
            'expected' => $expected,
            'observed' => $observed,
            'completed' => $completed,
            'compliant' => $compliant,
            'violations' => $violations,
        ];
    }
}
