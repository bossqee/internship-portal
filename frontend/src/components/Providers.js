'use client';

import { AnimateUIProvider } from '@animate-ui/react/provider';
import { AuthProvider } from '@/lib/auth-context';
import { GlobalApiLoader } from '@/components/ui/loading-skeleton';
import { FeedbackProvider } from '@/components/ui/feedback-provider';

export default function Providers({ children }) {
  return (
    <AnimateUIProvider reducedMotion="user">
      <GlobalApiLoader />
      <AuthProvider>{children}</AuthProvider>
      <FeedbackProvider />
    </AnimateUIProvider>
  );
}
