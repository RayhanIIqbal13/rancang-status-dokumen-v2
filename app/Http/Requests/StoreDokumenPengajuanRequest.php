<?php

namespace App\Http\Requests;

use Illuminate\Contracts\Validation\ValidationRule;
use Illuminate\Foundation\Http\FormRequest;

class StoreDokumenPengajuanRequest extends FormRequest
{
    /**
     * Determine if the user is authorized to make this request.
     */
    public function authorize(): bool
    {
        return $this->user() !== null;
    }

    /**
     * Prepare the data for validation.
     */
    protected function prepareForValidation(): void
    {
        $unit = $this->input('unit_pengusul') ?: $this->input('jenis_anggaran') ?: $this->user()?->unit ?: 'Program Studi Sistem Informasi';
        $this->merge([
            'unit_pengusul' => $unit,
            'jenis_anggaran' => $this->input('jenis_anggaran') ?: $unit,
        ]);
    }

    /**
     * Get the validation rules that apply to the request.
     *
     * @return array<string, ValidationRule|array<mixed>|string>
     */
    public function rules(): array
    {
        return [
            'nama_kegiatan' => ['required', 'string', 'max:255'],
            'unit_pengusul' => ['required', 'string', 'max:150'],
            'jenis_anggaran' => ['nullable', 'string', 'max:100'],
            'kode_akun' => ['nullable', 'string', 'max:255'],
            'iku_target' => ['nullable', 'string', 'max:255'],
            'uraian' => ['required', 'string'],
            'tgl_pelaksanaan' => ['required', 'date', 'before_or_equal:today'],
            'total_usulan' => ['required', 'numeric', 'min:0', 'max:999999999999.99'],
            'rab_items' => ['nullable'],
            'file_proposal' => ['nullable', 'file', 'mimes:pdf', 'max:10240'],
            'file_pendukung' => ['nullable', 'file', 'mimes:pdf,doc,docx,xls,xlsx,csv', 'max:10240'],
        ];
    }

    /**
     * Custom error messages for validator.
     *
     * @return array<string, string>
     */
    public function messages(): array
    {
        return [
            'nama_kegiatan.required' => 'Nama kegiatan / usulan wajib diisi.',
            'unit_pengusul.required' => 'Unit / Program Studi pengusul wajib dipilih.',
            'uraian.required' => 'Uraian kegiatan dan target luaran wajib diisi.',
            'tgl_pelaksanaan.required' => 'Tanggal pelaksanaan kegiatan wajib ditentukan.',
            'tgl_pelaksanaan.before_or_equal' => 'Tanggal pelaksanaan kegiatan hanya bisa tanggal mundur (hari ini atau tanggal sebelumnya). Tidak diperkenankan memilih tanggal di masa depan.',
            'total_usulan.required' => 'Estimasi total usulan biaya wajib diisi.',
            'total_usulan.numeric' => 'Estimasi total biaya harus berupa angka.',
            'file_proposal.file' => 'Berkas proposal yang diunggah tidak valid.',
            'file_proposal.mimes' => 'Format berkas tidak valid! Berkas KAK/TOR/Proposal Kegiatan wajib berformat PDF (.pdf). Format lain tidak diperkenankan.',
            'file_proposal.max' => 'Ukuran berkas KAK/TOR/Proposal Kegiatan melebihi batas maksimal 10 MB.',
            'file_pendukung.file' => 'Berkas dokumen pendukung yang diunggah tidak valid.',
            'file_pendukung.mimes' => 'Format berkas dokumen pendukung harus berupa PDF, dokumen (DOC, DOCX), atau spreadsheet (XLS, XLSX, CSV). Berkas gambar dan ZIP tidak diperkenankan.',
            'file_pendukung.max' => 'Ukuran berkas dokumen pendukung melebihi batas maksimal 10 MB.',
        ];
    }

    /**
     * Configure the validator instance.
     */
    public function withValidator($validator): void
    {
        $validator->after(function ($validator) {
            $rabItems = $this->input('rab_items');
            if (is_string($rabItems)) {
                $rabItems = json_decode($rabItems, true);
            }

            if (is_array($rabItems)) {
                $exceededItems = [];
                foreach ($rabItems as $item) {
                    $harga = isset($item['hargaSatuan']) ? (float) $item['hargaSatuan'] : 0;
                    $pagu = isset($item['batasPaguSBM']) && $item['batasPaguSBM'] !== null ? (float) $item['batasPaguSBM'] : null;

                    if ($pagu !== null && $pagu > 0 && $harga > $pagu) {
                        $exceededItems[] = ($item['uraian'] ?? 'Item belanja') . ' (Diajukan: Rp ' . number_format($harga, 0, ',', '.') . ' > Pagu: Rp ' . number_format($pagu, 0, ',', '.') . ')';
                    }
                }

                if (! empty($exceededItems)) {
                    $validator->errors()->add(
                        'rab_items',
                        'Pengajuan tidak dapat dikirim karena terdapat item belanja yang melebihi batas SBM: ' . implode('; ', $exceededItems) . '. Harap lakukan revisi tarif terlebih dahulu sebelum mengirim usulan.'
                    );
                }
            }
        });
    }
}
