<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

class PaguUnit extends Model
{
    use HasFactory;

    protected $fillable = [
        'unit',
        'tahun',
        'nominal_pagu',
        'keterangan',
        'updated_by',
    ];

    protected function casts(): array
    {
        return [
            'nominal_pagu' => 'decimal:2',
            'tahun' => 'integer',
        ];
    }

    /**
     * @return BelongsTo<User, $this>
     */
    public function updatedBy(): BelongsTo
    {
        return $this->belongsTo(User::class, 'updated_by');
    }
}
