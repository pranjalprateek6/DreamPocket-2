import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { MotionConfig } from 'framer-motion'
import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import { BrowserRouter } from 'react-router'
import { App } from './App'
import { FeedbackProvider } from './components/ui/Feedback'
import { ErrorBoundary } from './components/ui/States'
import { SessionProvider } from './lib/session'
import { applyTheme, currentTheme } from './lib/theme'
import './index.css'

const client = new QueryClient({ defaultOptions: { queries: { staleTime: 30_000, retry: 1 } } })

applyTheme(currentTheme())
createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <QueryClientProvider client={client}>
      <MotionConfig reducedMotion="user">
        <BrowserRouter>
          <SessionProvider>
            <FeedbackProvider>
              <ErrorBoundary><App /></ErrorBoundary>
            </FeedbackProvider>
          </SessionProvider>
        </BrowserRouter>
      </MotionConfig>
    </QueryClientProvider>
  </StrictMode>,
)
