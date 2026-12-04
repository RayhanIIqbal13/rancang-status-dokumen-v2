<?php

namespace App\Http\Requests;

use App\Enums\DocumentStatus;
use Illuminate\Contracts\Validation\ValidationRule;
use Illuminate\Foundation\Http\FormRequest;
use Illuminate\Validation\Rule;
use Illuminate\Validation\Rules\Enum;

class UpdateStatusTrackingRequest extends FormRequest
{
    /**
     * Determine if the user is authorized to make this request.
     */
    public function authorize(): bool
    {
        return $this->user() !== null;
    }

    /**
     * Get the validation rules that apply to the request.
     *
     * @return array<string, ValidationRule|array<mixed>|string>
     */
    public function rules(): array
    {
        return [
            'tahap' => ['required', new Enum(DocumentStatus::class)],
            'posisi_berkas' => ['required', 'string', 'max:255'],
            'catatan' => [
                Rule::requiredIf(fn () => in_array($this->input('tahap'), [
                    DocumentStatus::PerluRevisi->value,
                    DocumentStatus::Ditolak->value,
                ])),
                'nullable',
                'string',
                'max:2000',
            ],
            'file_proposal' => ['nullable', 'file', 'mimes:pdf,doc,docx,zip', 'max:10240'],
            'file_pendukung' => ['nullable', 'file', 'mimes:pdf,doc,docx,xls,xlsx,csv', 'max:10240'],
        ];
    }

    /**
     * Custom message for validation errors.
     *
     * @return array<string, string>
     */
    public function messages(): array
    {
        return [
            'catatan.required' => 'Catatan revisi wajib diisi apabila status diubah menjadi Perlu Revisi.',
            'file_proposal.file' => 'Berkas perbaikan proposal tidak valid.',
            'file_proposal.mimes' => 'Format berkas harus PDF, DOCX, DOC, atau ZIP.',
            'file_proposal.max' => 'Ukuran berkas perbaikan tidak boleh melebihi 10 MB.',
            'file_pendukung.file' => 'Berkas dokumen pendukung tidak valid.',
            'file_pendukung.mimes' => 'Format berkas dokumen pendukung harus berupa PDF, dokumen (DOC, DOCX), atau spreadsheet (XLS, XLSX, CSV). Berkas gambar dan ZIP tidak diperkenankan.',
            'file_pendukung.max' => 'Ukuran berkas dokumen pendukung tidak boleh melebihi 10 MB.',
        ];
    }
}
