<?php

namespace App\Http\Requests;

use Illuminate\Contracts\Validation\ValidationRule;
use Illuminate\Foundation\Http\FormRequest;

class StoreRealisasiAnggaranRequest extends FormRequest
{
    public function authorize(): bool
    {
        return $this->user() !== null;
    }

    /**
     * @return array<string, ValidationRule|array<mixed>|string>
     */
    public function rules(): array
    {
        return [
            'total_realisasi' => ['required', 'numeric', 'min:0', 'max:999999999999.99'],
            'tgl_pencairan' => ['nullable', 'date'],
            'status_pencairan' => ['required', 'string', 'max:100'],
            'nomor_sp2d' => ['nullable', 'string', 'max:100'],
            'kategori_akun' => ['nullable', 'string', 'max:150'],
            'catatan' => ['nullable', 'string', 'max:1000'],
            'draf_rekap_spj' => ['nullable', 'string'],
        ];
    }
}
