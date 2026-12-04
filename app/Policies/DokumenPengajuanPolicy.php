<?php

namespace App\Policies;

use App\Enums\DocumentStatus;
use App\Models\DokumenPengajuan;
use App\Models\User;

class DokumenPengajuanPolicy
{
    /**
     * Determine whether the user can view any models.
     */
    public function viewAny(User $user): bool
    {
        return true;
    }

    /**
     * Determine whether the user can view the model.
     */
    public function view(User $user, DokumenPengajuan $dokumenPengajuan): bool
    {
        if ($user->isAdmin() || $user->isStafKeuangan() || $user->isPimpinan()) {
            return true;
        }

        return $dokumenPengajuan->user_id === $user->id;
    }

    /**
     * Determine whether the user can create models.
     */
    public function create(User $user): bool
    {
        return ! $user->isStafKeuangan() && ! $user->isPimpinan();
    }

    /**
     * Determine whether the user can update the model.
     */
    public function update(User $user, DokumenPengajuan $dokumenPengajuan): bool
    {
        if ($dokumenPengajuan->status_terkini === DocumentStatus::Ditolak) {
            return false;
        }

        if ($user->isAdmin()) {
            return true;
        }

        // Applicant can edit proposal details when freshly submitted or marked as revision required
        if ($dokumenPengajuan->user_id === $user->id) {
            return in_array($dokumenPengajuan->status_terkini, [
                DocumentStatus::Diajukan,
                DocumentStatus::PerluRevisi,
            ]);
        }

        return false;
    }

    /**
     * Determine whether the user can update status for this model.
     */
    public function updateStatus(User $user, DokumenPengajuan $dokumenPengajuan): bool
    {
        // Rejected documents are terminal; no further status transitions permitted
        if ($dokumenPengajuan->status_terkini === DocumentStatus::Ditolak) {
            return false;
        }

        if ($user->isAdmin() || $user->isStafKeuangan() || $user->isPimpinan()) {
            return true;
        }

        // Applicant can only update status when resubmitting a revised document
        if ($dokumenPengajuan->user_id === $user->id && $dokumenPengajuan->status_terkini === DocumentStatus::PerluRevisi) {
            return true;
        }

        // Applicant can submit SPJ to finance staff once activity is approved & running
        if ($dokumenPengajuan->user_id === $user->id && $dokumenPengajuan->status_terkini === DocumentStatus::Disetujui) {
            return true;
        }

        return false;
    }

    /**
     * Determine whether the user can delete the model.
     */
    public function delete(User $user, DokumenPengajuan $dokumenPengajuan): bool
    {
        if ($user->isAdmin()) {
            return true;
        }

        // Tendik (Staf Keuangan) can delete/cancel a document when in initial submitted stage (Diajukan)
        if ($user->isStafKeuangan() && $dokumenPengajuan->status_terkini === DocumentStatus::Diajukan) {
            return true;
        }

        return $dokumenPengajuan->user_id === $user->id && (
            $dokumenPengajuan->status_terkini === DocumentStatus::Diajukan ||
            ($dokumenPengajuan->status_terkini === DocumentStatus::PerluRevisi && ! $dokumenPengajuan->has_been_approved)
        );
    }
}
