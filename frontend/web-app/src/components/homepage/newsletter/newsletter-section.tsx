'use client';

import { useState } from 'react';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { Mail, Send, CheckCircle2, Loader2 } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import {
  Form,
  FormControl,
  FormField,
  FormItem,
  FormMessage,
} from '@/components/ui/form';
import { cn } from '@/lib/utils';

const newsletterSchema = z.object({
  email: z
    .string()
    .min(1, 'Vui lòng nhập email')
    .email('Email không hợp lệ'),
  // Honeypot field for anti-spam
  website: z.string().max(0).optional(),
});

type NewsletterFormData = z.infer<typeof newsletterSchema>;

interface NewsletterSectionProps {
  title?: string;
  description?: string;
  onSubmit?: (email: string) => Promise<void>;
  className?: string;
}

export function NewsletterSection({
  title = 'Đăng ký nhận tin',
  description = 'Nhận thông tin khuyến mãi và sản phẩm mới nhất từ TechHub',
  onSubmit,
  className,
}: NewsletterSectionProps) {
  const [isSubmitted, setIsSubmitted] = useState(false);

  const form = useForm<NewsletterFormData>({
    resolver: zodResolver(newsletterSchema),
    defaultValues: {
      email: '',
      website: '',
    },
  });

  const handleSubmit = async (data: NewsletterFormData) => {
    // Check honeypot
    if (data.website) {
      // Bot detected, silently fail
      setIsSubmitted(true);
      return;
    }

    try {
      if (onSubmit) {
        await onSubmit(data.email);
      } else {
        // Demo: simulate API call
        await new Promise((resolve) => setTimeout(resolve, 1000));
      }
      setIsSubmitted(true);
    } catch {
      form.setError('email', {
        type: 'manual',
        message: 'Có lỗi xảy ra, vui lòng thử lại',
      });
    }
  };

  return (
    <section className={cn('py-8', className)} aria-label="Đăng ký nhận tin">
      <div className="container mx-auto px-4">
        <div className={cn("bg-card text-card-foreground flex flex-col gap-6 rounded-xl border py-6 shadow-sm", "overflow-hidden border-0")}>
          <div className="relative bg-gradient-to-r from-primary via-primary/90 to-primary">
            {/* Decorative elements */}
            <div className="absolute inset-0 bg-[url('/patterns/newsletter-pattern.svg')] opacity-10" />
            <div className="absolute -top-20 -right-20 w-60 h-60 bg-white/10 rounded-full blur-3xl" />
            <div className="absolute -bottom-20 -left-20 w-60 h-60 bg-white/10 rounded-full blur-3xl" />

            <div className={cn("px-6", "relative py-10 md:py-14")}>
              <div className="max-w-2xl mx-auto text-center">
                {/* Icon */}
                <div className="inline-flex items-center justify-center w-16 h-16 rounded-full bg-white/20 mb-6">
                  <Mail className="h-8 w-8 text-white" />
                </div>

                {/* Title */}
                <h2 className="text-2xl md:text-3xl font-bold text-white mb-3">
                  {title}
                </h2>

                {/* Description */}
                <p className="text-white/80 mb-8 max-w-md mx-auto">
                  {description}
                </p>

                {/* Form or Success Message */}
                {isSubmitted ? (
                  <div className="flex flex-col items-center gap-3 animate-in fade-in-0 zoom-in-95">
                    <div className="flex items-center justify-center w-16 h-16 rounded-full bg-green-500">
                      <CheckCircle2 className="h-8 w-8 text-white" />
                    </div>
                    <p className="text-white font-medium text-lg">
                      Đăng ký thành công!
                    </p>
                    <p className="text-white/80 text-sm">
                      Cảm ơn bạn đã đăng ký nhận tin từ TechHub
                    </p>
                  </div>
                ) : (
                  <Form {...form}>
                    <form
                      onSubmit={form.handleSubmit(handleSubmit)}
                      className="flex flex-col sm:flex-row gap-3 max-w-md mx-auto"
                    >
                      {/* Honeypot field - hidden from users */}
                      <input
                        type="text"
                        {...form.register('website')}
                        className="hidden"
                        tabIndex={-1}
                        autoComplete="off"
                        aria-hidden="true"
                      />

                      <FormField
                        control={form.control}
                        name="email"
                        render={({ field }) => (
                          <FormItem className="flex-1">
                            <FormControl>
                              <Input
                                placeholder="Nhập email của bạn"
                                type="email"
                                className="h-12 bg-white/10 border-white/20 text-white placeholder:text-white/60 focus:bg-white/20 focus:border-white/40"
                                {...field}
                              />
                            </FormControl>
                            <FormMessage className="text-left text-red-200" />
                          </FormItem>
                        )}
                      />

                      <Button
                        type="submit"
                        size="lg"
                        disabled={form.formState.isSubmitting}
                        className="h-12 px-8 bg-white text-primary hover:bg-white/90 font-semibold gap-2"
                      >
                        {form.formState.isSubmitting ? (
                          <>
                            <Loader2 className="h-4 w-4 animate-spin" />
                            Đang gửi...
                          </>
                        ) : (
                          <>
                            <Send className="h-4 w-4" />
                            Đăng ký
                          </>
                        )}
                      </Button>
                    </form>
                  </Form>
                )}

                {/* Privacy note */}
                {!isSubmitted && (
                  <p className="text-white/60 text-xs mt-4">
                    Chúng tôi cam kết bảo mật thông tin của bạn. Bạn có thể hủy đăng ký bất cứ lúc nào.
                  </p>
                )}
              </div>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
