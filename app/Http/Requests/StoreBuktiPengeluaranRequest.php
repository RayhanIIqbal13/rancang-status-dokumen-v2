<?php

namespace App\Http\Requests;

use Illuminate\Contracts\Validation\ValidationRule;
use Illuminate\Foundation\Http\FormRequest;

class StoreBuktiPengeluaranRequest extends FormRequest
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
            'standar_biaya_id' => ['nullable', 'exists:standar_biayas,id'],
            'jenis_bukti' => ['required', 'string', 'max:255'],
            'nominal' => ['required', 'numeric', 'min:0', 'max:999999999999.99'],
            'file_digital' => ['nullable', 'file', 'mimes:pdf,jpg,jpeg,png', 'max:15360'],
            'status_fisik' => ['nullable', 'string', 'max:100'],
            'status_validasi_sbm' => ['nullable', 'string', 'max:100'],
        ];
    }

    /**
     * Custom validation messages.
     *
     * @return array<string, string>
     */
    public function messages(): array
    {
        return [
            'jenis_bukti.required' => 'Jenis dan uraian bukti SPJ / kuitansi wajib diisi.',
            'nominal.required' => 'Nominal kuitansi pengeluaran wajib diisi.',
            'nominal.numeric' => 'Nominal kuitansi harus berupa angka.',
            'nominal.min' => 'Nominal kuitansi pengeluaran tidak boleh negatif.',
            'nominal.max' => 'Nominal kuitansi pengeluaran melebihi batas maksimal sistem (maksimal Rp 999.999.999.999).',
            'file_digital.file' => 'Berkas bukti kuitansi tidak valid.',
            'file_digital.mimes' => 'Format berkas tidak valid! Berkas bukti kuitansi SPJ wajib berformat PDF, JPG, JPEG, atau PNG. Pastikan foto atau scan terlihat jelas.',
            'file_digital.max' => 'Ukuran berkas bukti SPJ maksimal 15 MB.',
        ];
    }
}
