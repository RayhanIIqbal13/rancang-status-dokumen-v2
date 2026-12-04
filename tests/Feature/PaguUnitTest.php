<?php

use App\Enums\UserRole;
use App\Models\PaguUnit;
use App\Models\User;

beforeEach(function () {
    $this->financeStaff = User::factory()->create([
        'name' => 'Siti Rahmawati, S.E.',
        'role' => UserRole::StafKeuangan,
        'unit' => 'Subbag Keuangan Fakultas',
    ]);

    $this->leader = User::factory()->create([
        'name' => 'Prof. Dr. Bambang Sutrisno',
        'role' => UserRole::Pimpinan,
        'unit' => 'Dekanat',
    ]);

    $this->applicant = User::factory()->create([
        'name' => 'Dr. Ahmad Hidayat',
        'role' => UserRole::Pengusul,
        'unit' => 'Program Studi Sistem Informasi',
    ]);
});

test('authenticated user can access pagu unit page', function () {
    $response = $this->actingAs($this->applicant)
        ->get(route('pagu-unit.index'));

    $response->assertOk();
    $response->assertInertia(fn ($page) => $page
        ->component('pagu-unit/index')
        ->has('unitReports')
        ->has('overallSummary')
        ->has('monthlyAggregates')
        ->where('canManagePagu', false)
    );
});

test('finance staff sees canManagePagu true and can store or update pagu ceiling', function () {
    $indexResponse = $this->actingAs($this->financeStaff)
        ->get(route('pagu-unit.index'));

    $indexResponse->assertOk();
    $indexResponse->assertInertia(fn ($page) => $page
        ->component('pagu-unit/index')
        ->where('canManagePagu', true)
    );

    $payload = [
        'unit' => 'Program Studi Sistem Informasi',
        'tahun' => 2026,
        'nominal_pagu' => 95000000,
        'keterangan' => 'Alokasi Pagu DIPA FSTI 2026 Revisi 1',
    ];

    $storeResponse = $this->actingAs($this->financeStaff)
        ->post(route('pagu-unit.store'), $payload);

    $storeResponse->assertRedirect();
    $storeResponse->assertSessionHas('success');

    $this->assertDatabaseHas('pagu_units', [
        'unit' => 'Program Studi Sistem Informasi',
        'tahun' => 2026,
        'nominal_pagu' => 95000000,
        'keterangan' => 'Alokasi Pagu DIPA FSTI 2026 Revisi 1',
        'updated_by' => $this->financeStaff->id,
    ]);

    // Updating existing record should updateOrCreate smoothly
    $updatedPayload = [
        'unit' => 'Program Studi Sistem Informasi',
        'tahun' => 2026,
        'nominal_pagu' => 110000000,
        'keterangan' => 'Penyesuaian Pagu Tahap Akhir',
    ];

    $updateResponse = $this->actingAs($this->financeStaff)
        ->post(route('pagu-unit.store'), $updatedPayload);

    $updateResponse->assertRedirect();
    $updateResponse->assertSessionHas('success');
    expect(PaguUnit::where('unit', 'Program Studi Sistem Informasi')->where('tahun', 2026)->count())->toBe(1);
    expect((float) PaguUnit::where('unit', 'Program Studi Sistem Informasi')->first()->nominal_pagu)->toBe(110000000.0);
});

test('leader cannot store or update pagu ceiling and receives 403 forbidden', function () {
    $indexResponse = $this->actingAs($this->leader)
        ->get(route('pagu-unit.index'));

    $indexResponse->assertOk();
    $indexResponse->assertInertia(fn ($page) => $page
        ->component('pagu-unit/index')
        ->where('canManagePagu', false)
    );

    $payload = [
        'unit' => 'Program Studi Teknik Informatika',
        'tahun' => 2026,
        'nominal_pagu' => 120000000,
        'keterangan' => 'Pagu Program Studi Unggulan',
    ];

    $response = $this->actingAs($this->leader)
        ->post(route('pagu-unit.store'), $payload);

    $response->assertForbidden();
});

test('applicant cannot store or update pagu ceiling and receives 403 forbidden', function () {
    $payload = [
        'unit' => 'Program Studi Sistem Informasi',
        'tahun' => 2026,
        'nominal_pagu' => 999000000,
    ];

    $response = $this->actingAs($this->applicant)
        ->post(route('pagu-unit.store'), $payload);

    $response->assertForbidden();
});

test('pagu ceiling input validation rejects invalid values', function () {
    $invalidPayload = [
        'unit' => '',
        'tahun' => 1999,
        'nominal_pagu' => -5000,
    ];

    $response = $this->actingAs($this->financeStaff)
        ->post(route('pagu-unit.store'), $invalidPayload);

    $response->assertSessionHasErrors(['unit', 'tahun', 'nominal_pagu']);
});
