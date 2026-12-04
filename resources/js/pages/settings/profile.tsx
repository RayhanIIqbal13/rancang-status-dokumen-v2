import { type BreadcrumbItem, type SharedData } from '@/types';
import { Transition } from '@headlessui/react';
import { Head, Link, useForm, usePage } from '@inertiajs/react';
import { FormEventHandler } from 'react';

import DeleteUser from '@/components/delete-user';
import HeadingSmall from '@/components/heading-small';
import InputError from '@/components/input-error';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Select, SelectContent, SelectGroup, SelectItem, SelectLabel, SelectTrigger, SelectValue } from '@/components/ui/select';
import { ALL_FSTI_UNITS, USER_UNITS_STRUCTURE, detectProdiFromNim } from '@/constants/units';
import AppLayout from '@/layouts/app-layout';
import SettingsLayout from '@/layouts/settings/layout';
import { Sparkles } from 'lucide-react';

const breadcrumbs: BreadcrumbItem[] = [
    {
        title: 'Profile settings',
        href: '/settings/profile',
    },
];

export default function Profile({ mustVerifyEmail, status }: { mustVerifyEmail: boolean; status?: string }) {
    const { auth } = usePage<SharedData>().props;

    const { data, setData, patch, errors, processing, recentlySuccessful } = useForm({
        name: auth.user.name,
        email: auth.user.email,
        nip_nim: auth.user.nip_nim || '',
        unit: auth.user.unit || 'Program Studi Sistem Informasi',
    });

    const handleNimChange = (val: string) => {
        const detected = detectProdiFromNim(val);
        setData((prev) => ({
            ...prev,
            nip_nim: val,
            unit: detected || prev.unit,
        }));
    };

    const submit: FormEventHandler = (e) => {
        e.preventDefault();

        patch(route('profile.update'));
    };

    return (
        <AppLayout breadcrumbs={breadcrumbs}>
            <Head title="Profile settings" />

            <SettingsLayout>
                <div className="space-y-6">
                    <HeadingSmall title="Profile information" description="Update your name, email address, NIM, and Program Studi" />

                    <form onSubmit={submit} className="space-y-6">
                        <div className="grid gap-2">
                            <Label htmlFor="name">Name</Label>

                            <Input
                                id="name"
                                className="mt-1 block w-full"
                                value={data.name}
                                onChange={(e) => setData('name', e.target.value)}
                                required
                                autoComplete="name"
                                placeholder="Full name"
                            />

                            <InputError className="mt-2" message={errors.name} />
                        </div>

                        <div className="grid gap-2">
                            <div className="flex items-center justify-between">
                                <Label htmlFor="email">Email address</Label>
                                <span className="text-[11px] text-muted-foreground">Format Mahasiswa: [NIM]@student.itk.ac.id</span>
                            </div>

                            <Input
                                id="email"
                                type="email"
                                className="mt-1 block w-full"
                                value={data.email}
                                onChange={(e) => setData('email', e.target.value)}
                                required
                                autoComplete="username"
                                placeholder="contoh: 10231080@student.itk.ac.id"
                            />

                            <InputError className="mt-2" message={errors.email} />
                        </div>

                        {/* NIP / NIM */}
                        <div className="grid gap-2">
                            <div className="flex items-center justify-between">
                                <Label htmlFor="nip_nim">NIM / NIP / Identitas</Label>
                                <span className="text-[11px] text-muted-foreground">Contoh: 10231080 (Awalan 10 = Sistem Informasi)</span>
                            </div>

                            <Input
                                id="nip_nim"
                                className="mt-1 block w-full font-mono text-sm"
                                value={data.nip_nim}
                                onChange={(e) => handleNimChange(e.target.value)}
                                placeholder="Masukkan NIM Mahasiswa / NIP Dosen / Tendik"
                            />

                            {detectProdiFromNim(data.nip_nim) && (
                                <p className="text-[11px] text-emerald-600 dark:text-emerald-400 flex items-center gap-1 font-medium">
                                    <Sparkles className="size-3.5 shrink-0" />
                                    <span>Terdeteksi otomatis: <strong>{detectProdiFromNim(data.nip_nim)}</strong></span>
                                </p>
                            )}

                            <InputError className="mt-2" message={errors.nip_nim} />
                        </div>

                        {/* Program Studi / Unit Dropdown */}
                        <div className="grid gap-2">
                            <div className="flex items-center justify-between">
                                <Label htmlFor="unit">Program Studi / Unit Kerja FSTI</Label>
                                <span className="text-[11px] text-muted-foreground">Pilih Program Studi Asal Pengusul</span>
                            </div>

                            <Select value={data.unit} onValueChange={(val) => setData('unit', val)}>
                                <SelectTrigger id="unit" className="mt-1 w-full bg-background">
                                    <SelectValue placeholder="Pilih Program Studi / Unit" />
                                </SelectTrigger>
                                <SelectContent className="max-h-72">
                                    {data.unit && !ALL_FSTI_UNITS.includes(data.unit) && (
                                        <SelectItem value={data.unit} className="text-xs font-medium text-amber-600">
                                            {data.unit}
                                        </SelectItem>
                                    )}
                                    {USER_UNITS_STRUCTURE.map((group) => (
                                        <SelectGroup key={group.group}>
                                            <SelectLabel className="text-[11px] font-bold text-primary">{group.group}</SelectLabel>
                                            {group.units.map((u) => (
                                                <SelectItem key={u.name} value={u.name} className="text-xs">
                                                    <span>{u.name}</span>
                                                    {u.desc && <span className="text-muted-foreground ml-1.5 font-normal">({u.desc})</span>}
                                                </SelectItem>
                                            ))}
                                        </SelectGroup>
                                    ))}
                                </SelectContent>
                            </Select>

                            <InputError className="mt-2" message={errors.unit} />
                        </div>

                        {mustVerifyEmail && auth.user.email_verified_at === null && (
                            <div>
                                <p className="mt-2 text-sm text-neutral-800">
                                    Your email address is unverified.
                                    <Link
                                        href={route('verification.send')}
                                        method="post"
                                        as="button"
                                        className="rounded-md text-sm text-neutral-600 underline hover:text-neutral-900 focus:ring-2 focus:ring-offset-2 focus:outline-hidden"
                                    >
                                        Click here to re-send the verification email.
                                    </Link>
                                </p>

                                {status === 'verification-link-sent' && (
                                    <div className="mt-2 text-sm font-medium text-green-600">
                                        A new verification link has been sent to your email address.
                                    </div>
                                )}
                            </div>
                        )}

                        <div className="flex items-center gap-4">
                            <Button disabled={processing}>Save</Button>

                            <Transition
                                show={recentlySuccessful}
                                enter="transition ease-in-out"
                                enterFrom="opacity-0"
                                leave="transition ease-in-out"
                                leaveTo="opacity-0"
                            >
                                <p className="text-sm text-neutral-600">Saved</p>
                            </Transition>
                        </div>
                    </form>
                </div>

                <DeleteUser />
            </SettingsLayout>
        </AppLayout>
    );
}
