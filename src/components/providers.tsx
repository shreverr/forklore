'use client';
import { QueryClientProvider } from '@tanstack/react-query';
import { MotionConfig } from 'motion/react';
import { useEffect } from 'react';
import { Toaster } from 'sonner';
import { TranslatingPill } from '@/components/app/bits';
import { SignIn } from '@/components/app/sign-in';
import { TooltipProvider } from '@/components/ui/tooltip';
import { queryClient } from '@/lib/query';
import { watchSession } from '@/lib/session';
import { loadStores } from '@/lib/stores';

export function Providers({ children }: { children: React.ReactNode }) {
  useEffect(() => { loadStores(); return watchSession(); }, []);
  return (
    <QueryClientProvider client={queryClient}>
      <MotionConfig reducedMotion="user">
        <TooltipProvider delayDuration={300}>
          {children}
          <SignIn />
          <TranslatingPill />
          <Toaster theme="light" position="top-center" toastOptions={{ classNames: { toast: '!rounded-md !border-input !bg-popover !text-foreground !font-sans' } }} />
        </TooltipProvider>
      </MotionConfig>
    </QueryClientProvider>
  );
}
