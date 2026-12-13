<?php

namespace App\Casts;

use App\Enums\DocumentStatus;
use Illuminate\Contracts\Database\Eloquent\CastsAttributes;
use Illuminate\Contracts\Database\Eloquent\SerializesCastableAttributes;
use Illuminate\Database\Eloquent\Model;

/**
 * @implements CastsAttributes<DocumentStatus|null, DocumentStatus|string|null>
 */
class DocumentStatusCast implements CastsAttributes, SerializesCastableAttributes
{
    private const LEGACY_ALIASES = [
        'Menunggu SK / Penetapan Universitas' => DocumentStatus::MenungguSK,
    ];

    /**
     * Cast the given value from database storage.
     *
     * @param  array<string, mixed>  $attributes
     */
    public function get(Model $model, string $key, mixed $value, array $attributes): ?DocumentStatus
    {
        if ($value === null || $value === '') {
            return null;
        }

        if ($value instanceof DocumentStatus) {
            return $value;
        }

        $stringValue = (string) $value;

        if (isset(self::LEGACY_ALIASES[$stringValue])) {
            return self::LEGACY_ALIASES[$stringValue];
        }

        return DocumentStatus::from($stringValue);
    }

    /**
     * Prepare the given value for database storage.
     *
     * @param  array<string, mixed>  $attributes
     */
    public function set(Model $model, string $key, mixed $value, array $attributes): ?string
    {
        if ($value === null || $value === '') {
            return null;
        }

        if ($value instanceof DocumentStatus) {
            return $value->value;
        }

        $stringValue = (string) $value;

        if (isset(self::LEGACY_ALIASES[$stringValue])) {
            return self::LEGACY_ALIASES[$stringValue]->value;
        }

        return DocumentStatus::from($stringValue)->value;
    }

    /**
     * Serialize the attribute when converting the model to an array / JSON.
     *
     * @param  array<string, mixed>  $attributes
     */
    public function serialize(Model $model, string $key, mixed $value, array $attributes): ?string
    {
        if ($value instanceof DocumentStatus) {
            return $value->value;
        }

        return $value !== null ? (string) $value : null;
    }
}
