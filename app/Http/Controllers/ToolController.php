<?php

namespace App\Http\Controllers;

use App\Services\PhpSerializedConverter;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Validation\ValidationException;
use InvalidArgumentException;

class ToolController extends Controller
{
    /**
     * Convert a PHP serialized string into JSON.
     */
    public function phpToJson(Request $request, PhpSerializedConverter $converter): JsonResponse
    {
        return response()->json(['json' => $this->convertInput($request, $converter->toJson(...))]);
    }

    /**
     * Convert JSON into a PHP serialized string.
     */
    public function jsonToPhp(Request $request, PhpSerializedConverter $converter): JsonResponse
    {
        return response()->json(['php' => $this->convertInput($request, $converter->fromJson(...))]);
    }

    /**
     * Validate the "input" field and run it through the converter, reporting conversion errors as validation errors.
     *
     * @param  callable(string): string  $convert
     */
    private function convertInput(Request $request, callable $convert): string
    {
        $validated = $request->validate([
            'input' => ['required', 'string', 'max:1000000'],
        ]);

        try {
            return $convert($validated['input']);
        } catch (InvalidArgumentException $exception) {
            throw ValidationException::withMessages(['input' => $exception->getMessage()]);
        }
    }
}
