/**
 * Global application header: brand logo, horizontal primary navigation (Ratios, GitHub),
 * and global dark/light theme toggle. Leaves clean room for Docs, About, and Login later.
 */

import type { MouseEvent } from 'react'
import { Moon, Sun } from 'lucide-react'

import { RadarLogo } from '@/components/layout/RadarLogo'
import { Button } from '@/components/ui/button'
import type { ThemeMode } from '@/hooks/use-theme'

interface AppHeaderProps {
  theme: ThemeMode
  onToggleTheme: () => void
  onResetHome?: () => void
}

const GITHUB_REPO_URL = 'https://github.com/NestorDR/radar-ai'

export function AppHeader({ theme, onToggleTheme, onResetHome }: AppHeaderProps) {
  function handleHomeClick(event: MouseEvent<HTMLAnchorElement>) {
    if (
      !onResetHome ||
      event.button !== 0 ||
      event.metaKey ||
      event.ctrlKey ||
      event.shiftKey ||
      event.altKey
    ) {
      return
    }
    event.preventDefault()
    onResetHome()
  }

  return (
    <header className="w-full border-b border-border bg-card/80 px-3 py-2.5 sm:px-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-6">
          <a
            href="/"
            onClick={handleHomeClick}
            className="focus-visible:outline-2 focus-visible:outline-ring rounded-md"
          >
            <RadarLogo />
          </a>

          <nav aria-label="Primary" className="flex items-center gap-1 sm:gap-2">
            <a
              href="/"
              onClick={handleHomeClick}
              aria-current="page"
              className="rounded-md bg-accent px-2.5 py-1.5 text-sm font-medium text-foreground"
            >
              Ratios
            </a>
            <a
              href={GITHUB_REPO_URL}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1.5 rounded-md px-2.5 py-1.5 text-sm font-medium text-muted-foreground transition-colors hover:bg-accent/60 hover:text-foreground"
            >
              <svg viewBox="0 0 16 16" className="size-3.5 fill-current" aria-hidden="true">
                <path d="M8 0C3.58 0 0 3.58 0 8c0 3.54 2.29 6.53 5.47 7.59.4.07.55-.17.55-.38 0-.19-.01-.82-.01-1.49-2.01.37-2.53-.49-2.69-.94-.09-.23-.48-.94-.82-1.13-.28-.15-.68-.52-.01-.53.63-.01 1.08.58 1.23.82.72 1.21 1.87.87 2.33.66.07-.52.28-.87.51-1.07-1.78-.2-3.64-.89-3.64-3.95 0-.87.31-1.59.82-2.15-.08-.2-.36-1.02.08-2.12 0 0 .67-.21 2.2.82.64-.18 1.32-.27 2-.27s1.36.09 2 .27c1.53-1.04 2.2-.82 2.2-.82.44 1.1.16 1.92.08 2.12.51.56.82 1.27.82 2.15 0 3.07-1.87 3.75-3.65 3.95.29.25.54.73.54 1.48 0 1.07-.01 1.93-.01 2.2 0 .21.15.46.55.38A8.01 8.01 0 0 0 16 8c0-4.42-3.58-8-8-8Z" />
              </svg>
              <span>GitHub</span>
            </a>
          </nav>
        </div>

        <Button
          type="button"
          variant="outline"
          size="sm"
          onClick={onToggleTheme}
          aria-label={theme === 'dark' ? 'Switch to light theme' : 'Switch to dark theme'}
        >
          {theme === 'dark' ? (
            <>
              <Sun className="size-3.5" aria-hidden="true" />
              <span className="hidden sm:inline">Light</span>
            </>
          ) : (
            <>
              <Moon className="size-3.5" aria-hidden="true" />
              <span className="hidden sm:inline">Dark</span>
            </>
          )}
        </Button>
      </div>
    </header>
  )
}
