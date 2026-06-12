'use client';

import { useState, useEffect, useCallback } from 'react';
import { useSession, signIn } from 'next-auth/react';
import { useRouter } from 'next/navigation';
import { useTranslations } from 'next-intl';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { Button } from '@/components/ui/button';
import { Skeleton } from '@/components/ui/skeleton';
import { Separator } from '@/components/ui/separator';
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
} from '@/components/ui/dialog';
import { Avatar, AvatarFallback, AvatarImage } from '@/components/ui/avatar';
import { Input } from '@/components/ui/input';
import { RadioGroup, RadioGroupItem } from '@/components/ui/radio-group';
import { NativeSelect, NativeSelectOption } from '@/components/ui/native-select';
import {
  Breadcrumb,
  BreadcrumbItem,
  BreadcrumbLink,
  BreadcrumbList,
  BreadcrumbSeparator,
} from '@/components/ui/breadcrumb';
import {
  Form,
  FormControl,
  FormField,
  FormItem,
  FormLabel,
  FormMessage,
} from '@/components/ui/form';
import {
  Loader2,
  Phone,
  Mail,
  Lock,
} from 'lucide-react';
import { toast } from 'sonner';

// --- Schema ---

const profileSchema = z.object({
  fullName: z.string().min(1).max(100),
  nickname: z.string().max(50).optional(),
  birthDay: z.string().optional(),
  birthMonth: z.string().optional(),
  birthYear: z.string().optional(),
  gender: z.string().optional(),
});

type ProfileFormInput = z.infer<typeof profileSchema>;

// --- Types ---

interface UserProfile {
  id: string;
  username: string;
  email: string;
  firstName?: string;
  lastName?: string;
  phone?: string;
  avatarUrl?: string;
  nickname?: string;
  dateOfBirth?: string;
  gender?: string;
  emailVerified: boolean;
}


// --- Helpers ---

function parseDateOfBirth(dateStr?: string) {
  if (!dateStr) return { day: '', month: '', year: '' };
  const date = new Date(dateStr);
  if (isNaN(date.getTime())) return { day: '', month: '', year: '' };
  return {
    day: String(date.getDate()),
    month: String(date.getMonth() + 1),
    year: String(date.getFullYear()),
  };
}

function buildDateOfBirth(day?: string, month?: string, year?: string): string | undefined {
  if (!day || !month || !year || day === '0' || month === '0' || year === '0') return undefined;
  const d = parseInt(day, 10);
  const m = parseInt(month, 10);
  const y = parseInt(year, 10);
  if (isNaN(d) || isNaN(m) || isNaN(y)) return undefined;
  return `${y}-${String(m).padStart(2, '0')}-${String(d).padStart(2, '0')}`;
}

// --- Main Page ---

export default function ProfilePage() {
  const { data: session, status } = useSession();
  const router = useRouter();
  const t = useTranslations('profile');

  const [profile, setProfile] = useState<UserProfile | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [isSaving, setIsSaving] = useState(false);
  const [isPhoneDialogOpen, setIsPhoneDialogOpen] = useState(false);
  const [phoneInput, setPhoneInput] = useState('');
  const [isSavingPhone, setIsSavingPhone] = useState(false);

  const form = useForm<ProfileFormInput>({
    resolver: zodResolver(profileSchema),
    defaultValues: {
      fullName: '',
      nickname: '',
      birthDay: '0',
      birthMonth: '0',
      birthYear: '0',
      gender: '',
    },
  });

  useEffect(() => {
    if (status === 'unauthenticated') {
      router.push('/api/signin');
      return;
    }

    if (status === 'authenticated') {
      fetch('/api/user/profile')
        .then((r) => r.json())
        .then((profileData) => {
          if (profileData?.data) {
            const p = profileData.data as UserProfile;
            setProfile(p);
            const dob = parseDateOfBirth(p.dateOfBirth);
            const fullName = [p.firstName, p.lastName].filter(Boolean).join(' ');
            form.reset({
              fullName: fullName || '',
              nickname: p.nickname || '',
              birthDay: dob.day || '0',
              birthMonth: dob.month || '0',
              birthYear: dob.year || '0',
              gender: p.gender || '',
            });
          }
        })
        .catch(() => null)
        .finally(() => setIsLoading(false));
    }
  }, [status, router, form]);

  const onSubmit = useCallback(
    async (data: ProfileFormInput) => {
      setIsSaving(true);
      try {
        // Split fullName back into firstName / lastName
        const nameParts = data.fullName.trim().split(/\s+/);
        const firstName = nameParts.length > 1 ? nameParts.slice(0, -1).join(' ') : data.fullName;
        const lastName = nameParts.length > 1 ? nameParts[nameParts.length - 1] : '';

        const body: Record<string, unknown> = {
          firstName,
          lastName,
        };

        if (data.nickname) body.nickname = data.nickname;

        const dob = buildDateOfBirth(data.birthDay, data.birthMonth, data.birthYear);
        if (dob) body.dateOfBirth = dob;

        if (data.gender) body.gender = data.gender;

        const response = await fetch('/api/user/profile', {
          method: 'PATCH',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(body),
        });

        const result = await response.json();

        if (!response.ok) {
          toast.error(result.error?.message || t('profileUpdateError'));
          return;
        }

        setProfile((prev) =>
          prev
            ? {
                ...prev,
                firstName,
                lastName,
                nickname: data.nickname,
                dateOfBirth: dob,
                gender: data.gender,
              }
            : null
        );

        toast.success(t('profileUpdated'));
      } catch {
        toast.error(t('profileUpdateError'));
      } finally {
        setIsSaving(false);
      }
    },
    [t]
  );

  const handleSavePhone = async () => {
    if (!phoneInput.trim()) return;
    setIsSavingPhone(true);
    try {
      const response = await fetch('/api/user/profile', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ phone: phoneInput.trim() }),
      });
      if (!response.ok) {
        toast.error('Không thể cập nhật số điện thoại');
        return;
      }
      setProfile((prev) => prev ? { ...prev, phone: phoneInput.trim() } : null);
      setIsPhoneDialogOpen(false);
      toast.success('Cập nhật số điện thoại thành công');
    } catch {
      toast.error('Không thể cập nhật số điện thoại');
    } finally {
      setIsSavingPhone(false);
    }
  };

  // --- Loading state ---
  if (status === 'loading' || isLoading) {
    return (
      <>
        <Skeleton className="h-5 w-64 mb-6" />
        <Skeleton className="h-6 w-48 mb-4" />
        <Skeleton className="h-[460px] w-full rounded-lg" />
      </>
    );
  }

  const userFullName = profile
    ? [profile.firstName, profile.lastName].filter(Boolean).join(' ') ||
      profile.username || session?.user?.name || ''
    : session?.user?.name || '';

  const userInitials = userFullName
    .split(' ')
    .map((n) => n[0])
    .join('')
    .toUpperCase()
    .slice(0, 2) || '?';

  const currentYear = new Date().getFullYear();

  return (
    <>
      {/* Breadcrumb */}
      <Breadcrumb className="mb-4">
        <BreadcrumbList>
          <BreadcrumbItem>
            <BreadcrumbLink href="/">Trang chủ</BreadcrumbLink>
          </BreadcrumbItem>
          <BreadcrumbSeparator />
          <BreadcrumbItem>
            <span className="text-foreground font-medium">{t('title')}</span>
          </BreadcrumbItem>
        </BreadcrumbList>
      </Breadcrumb>

      <h1 className="text-xl font-medium mb-4">{t('title')}</h1>

      <div className="bg-card rounded-lg border">
            <div className="flex flex-col lg:flex-row">
              {/* LEFT: Personal Info Form */}
              <div className="flex-1 p-6">
                <h3 className="text-sm font-medium text-muted-foreground mb-5">
                  {t('personalInfo')}
                </h3>

                <Form {...form}>
                  <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-5">
                    {/* Avatar + Name + Nickname row */}
                    <div className="flex items-start gap-4">
                      <div className="shrink-0">
                        <Avatar className="h-16 w-16">
                          <AvatarImage
                            src={profile?.avatarUrl || session?.user?.image || undefined}
                          />
                          <AvatarFallback className="text-lg">{userInitials}</AvatarFallback>
                        </Avatar>
                      </div>

                      {/* Name + Nickname */}
                      <div className="flex-1 space-y-4">
                        <FormField
                          control={form.control}
                          name="fullName"
                          render={({ field }) => (
                            <FormItem>
                              <FormLabel className="text-xs text-muted-foreground">
                                {t('fullName')}
                              </FormLabel>
                              <FormControl>
                                <Input
                                  placeholder={t('fullNamePlaceholder')}
                                  {...field}
                                  disabled={isSaving}
                                />
                              </FormControl>
                              <FormMessage />
                            </FormItem>
                          )}
                        />
                        <FormField
                          control={form.control}
                          name="nickname"
                          render={({ field }) => (
                            <FormItem>
                              <FormLabel className="text-xs text-muted-foreground">
                                {t('nickname')}
                              </FormLabel>
                              <FormControl>
                                <Input
                                  placeholder={t('nicknamePlaceholder')}
                                  {...field}
                                  disabled={isSaving}
                                />
                              </FormControl>
                              <FormMessage />
                            </FormItem>
                          )}
                        />
                      </div>
                    </div>

                    {/* Birthday */}
                    <div>
                      <label className="text-xs text-muted-foreground mb-1.5 block">
                        {t('birthday')}
                      </label>
                      <div className="flex gap-2">
                        <FormField
                          control={form.control}
                          name="birthDay"
                          render={({ field }) => (
                            <NativeSelect
                              value={field.value}
                              onChange={field.onChange}
                              disabled={isSaving}
                              className="w-full"
                            >
                              <NativeSelectOption value="0">{t('day')}</NativeSelectOption>
                              {Array.from({ length: 31 }, (_, i) => i + 1).map((d) => (
                                <NativeSelectOption key={d} value={String(d)}>
                                  {d}
                                </NativeSelectOption>
                              ))}
                            </NativeSelect>
                          )}
                        />
                        <FormField
                          control={form.control}
                          name="birthMonth"
                          render={({ field }) => (
                            <NativeSelect
                              value={field.value}
                              onChange={field.onChange}
                              disabled={isSaving}
                              className="w-full"
                            >
                              <NativeSelectOption value="0">{t('month')}</NativeSelectOption>
                              {Array.from({ length: 12 }, (_, i) => i + 1).map((m) => (
                                <NativeSelectOption key={m} value={String(m)}>
                                  {m}
                                </NativeSelectOption>
                              ))}
                            </NativeSelect>
                          )}
                        />
                        <FormField
                          control={form.control}
                          name="birthYear"
                          render={({ field }) => (
                            <NativeSelect
                              value={field.value}
                              onChange={field.onChange}
                              disabled={isSaving}
                              className="w-full"
                            >
                              <NativeSelectOption value="0">{t('year')}</NativeSelectOption>
                              {Array.from({ length: currentYear - 1900 + 1 }, (_, i) => currentYear - i).map(
                                (y) => (
                                  <NativeSelectOption key={y} value={String(y)}>
                                    {y}
                                  </NativeSelectOption>
                                )
                              )}
                            </NativeSelect>
                          )}
                        />
                      </div>
                    </div>

                    {/* Gender */}
                    <FormField
                      control={form.control}
                      name="gender"
                      render={({ field }) => (
                        <FormItem>
                          <FormLabel className="text-xs text-muted-foreground">
                            {t('gender')}
                          </FormLabel>
                          <FormControl>
                            <RadioGroup
                              value={field.value}
                              onValueChange={field.onChange}
                              disabled={isSaving}
                              className="flex items-center gap-6"
                            >
                              {(['MALE', 'FEMALE', 'OTHER'] as const).map((g) => (
                                <label key={g} className="flex items-center gap-2 cursor-pointer">
                                  <RadioGroupItem value={g} />
                                  <span className="text-sm">
                                    {g === 'MALE'
                                      ? t('genderMale')
                                      : g === 'FEMALE'
                                        ? t('genderFemale')
                                        : t('genderOther')}
                                  </span>
                                </label>
                              ))}
                            </RadioGroup>
                          </FormControl>
                        </FormItem>
                      )}
                    />

                    {/* Save button */}
                    <Button type="submit" disabled={isSaving} className="mt-2">
                      {isSaving && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
                      {t('saveChanges')}
                    </Button>
                  </form>
                </Form>
              </div>

              {/* Vertical Divider */}
              <Separator orientation="vertical" className="hidden lg:block h-auto" />
              <Separator orientation="horizontal" className="lg:hidden" />

              {/* RIGHT: Phone, Email, Security */}
              <div className="flex-1 p-6 space-y-6">
                {/* Phone & Email */}
                <div>
                  <h3 className="text-sm font-medium text-muted-foreground mb-2">
                    {t('phoneAndEmail')}
                  </h3>
                  <div className="divide-y">
                    <div className="flex items-center justify-between py-3">
                      <div className="flex items-center gap-3 min-w-0">
                        <Phone className="h-5 w-5 text-muted-foreground shrink-0" />
                        <div className="min-w-0">
                          <p className="text-sm">{t('phone')}</p>
                          <p className="text-sm">{profile?.phone || t('addPhone')}</p>
                        </div>
                      </div>
                      <Button variant="outline" size="sm" className="shrink-0 ml-3 text-xs"
                        onClick={() => { setPhoneInput(profile?.phone || ''); setIsPhoneDialogOpen(true); }}
                      >
                        {t('update')}
                      </Button>
                    </div>
                    <div className="flex items-center justify-between py-3">
                      <div className="flex items-center gap-3 min-w-0">
                        <Mail className="h-5 w-5 text-muted-foreground shrink-0" />
                        <div className="min-w-0">
                          <p className="text-sm">{t('email')}</p>
                          <p className="text-sm">{profile?.email || t('addEmail')}</p>
                        </div>
                      </div>
                      <Button variant="outline" size="sm" className="shrink-0 ml-3 text-xs"
                        onClick={() => signIn('keycloak', { callbackUrl: '/profile' }, { kc_action: 'UPDATE_EMAIL' })}
                      >
                        {t('update')}
                      </Button>
                    </div>
                  </div>
                </div>

                {/* Security */}
                <div>
                  <h3 className="text-sm font-medium text-muted-foreground mb-2">
                    {t('security.title')}
                  </h3>
                  <div className="divide-y">
                    <div className="flex items-center justify-between py-3">
                      <div className="flex items-center gap-3">
                        <Lock className="h-5 w-5 text-muted-foreground shrink-0" />
                        <p className="text-sm">{t('security.changePassword')}</p>
                      </div>
                      <Button variant="outline" size="sm" className="shrink-0 ml-3 text-xs"
                        onClick={() => signIn('keycloak', { callbackUrl: '/profile' }, { kc_action: 'UPDATE_PASSWORD' })}
                      >
                        {t('update')}
                      </Button>
                    </div>
                  </div>
                </div>
              </div>

            </div>
          </div>

      {/* Phone Update Dialog */}
      <Dialog open={isPhoneDialogOpen} onOpenChange={setIsPhoneDialogOpen}>
        <DialogContent className="sm:max-w-[400px]">
          <DialogHeader>
            <DialogTitle>Cập nhật số điện thoại</DialogTitle>
            <DialogDescription>Nhập số điện thoại mới của bạn</DialogDescription>
          </DialogHeader>
          <div className="space-y-4">
            <div className="space-y-2">
              <label htmlFor="phone-input" className="text-sm font-medium">{t('phone')}</label>
              <Input
                id="phone-input"
                type="tel"
                maxLength={10}
                placeholder="Nhập số điện thoại"
                value={phoneInput}
                onChange={(e) => setPhoneInput(e.target.value)}
              />
            </div>
            <Button onClick={handleSavePhone} disabled={isSavingPhone || !phoneInput.trim()} className="w-full">
              {isSavingPhone && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
              {t('saveChanges')}
            </Button>
          </div>
        </DialogContent>
      </Dialog>
    </>
  );
}
