"use client"

import { memo, useCallback, useEffect, useMemo, useRef, useState } from "react"
import { format, parseISO } from "date-fns"

import { cn } from "@/lib/utils"
import { useMediaQuery } from "@/hooks/useMediaQuery"
import { Skyline } from "@/components/ui/skyline"
import type { Activity } from "@/components/ui/contribution-graph"
import {
  ContributionGraph,
  ContributionGraphBlock,
  ContributionGraphCalendar,
  ContributionGraphFooter,
  ContributionGraphLegend,
  ContributionGraphTotalCount,
} from "@/components/ui/contribution-graph"

interface GitHubContributionsProps {
  username: string
  githubProfileUrl: string
  className?: string
  /** "skyline" draws the days as buildings instead of the flat calendar. */
  variant?: "calendar" | "skyline"
}

const CACHE_KEY_PREFIX = "github-contributions-"
const CACHE_TIME_MS = 24 * 60 * 60 * 1000 // 24 hours

const memoryCache = new Map<string, { timestamp: number; contributions: Activity[] }>()
const inFlightRequests = new Map<string, Promise<Activity[]>>()
const formattedDateCache = new Map<string, string>()

function formatContributionDate(dateStr: string): string {
  let cached = formattedDateCache.get(dateStr)
  if (!cached) {
    cached = format(parseISO(dateStr), "MMM d, yyyy")
    formattedDateCache.set(dateStr, cached)
  }
  return cached
}

async function loadContributions(username: string): Promise<Activity[]> {
  const mem = memoryCache.get(username)
  if (mem && Date.now() - mem.timestamp < CACHE_TIME_MS && mem.contributions.length > 0) {
    return mem.contributions
  }

  const cacheKey = `${CACHE_KEY_PREFIX}${username}`
  try {
    const cached = localStorage.getItem(cacheKey)
    if (cached) {
      const { timestamp, contributions } = JSON.parse(cached) as {
        timestamp: number
        contributions?: Activity[]
      }
      if (Date.now() - timestamp < CACHE_TIME_MS && contributions && contributions.length > 0) {
        memoryCache.set(username, { timestamp, contributions })
        return contributions
      }
    }
  } catch {
    // ignore storage / parse errors, re-fetch
  }

  const existing = inFlightRequests.get(username)
  if (existing) return existing

  const request = (async () => {
    const res = await fetch(`https://github-contributions-api.jogruber.de/v4/${username}`)
    if (!res.ok) {
      throw new Error("Failed to fetch contribution data")
    }
    const json = (await res.json()) as { contributions?: Activity[] }
    const contributions = json.contributions || []
    const timestamp = Date.now()
    memoryCache.set(username, { timestamp, contributions })
    try {
      localStorage.setItem(cacheKey, JSON.stringify({ timestamp, contributions }))
    } catch {
      // ignore storage quota errors
    }
    return contributions
  })().finally(() => {
    inFlightRequests.delete(username)
  })

  inFlightRequests.set(username, request)
  return request
}

interface HoveredCell {
  date: string
  count: number
  x: number
  y: number
}

export const GitHubContributions = memo(function GitHubContributions({
  username,
  githubProfileUrl,
  className,
  variant = "calendar",
}: GitHubContributionsProps) {
  const compact = useMediaQuery("(max-width: 639px)")
  const [data, setData] = useState<Activity[]>(() => memoryCache.get(username)?.contributions ?? [])
  const [loading, setLoading] = useState(() => !memoryCache.has(username))
  const [error, setError] = useState<string | null>(null)
  const [hoveredCell, setHoveredCell] = useState<HoveredCell | null>(null)
  const calendarWrapRef = useRef<HTMLDivElement>(null)
  const lastTargetRef = useRef<Element | null>(null)

  useEffect(() => {
    let active = true

    async function fetchData() {
      try {
        if (!memoryCache.has(username)) {
          setLoading(true)
        }
        const contributions = await loadContributions(username)
        if (active) {
          setData(contributions)
          setError(null)
        }
      } catch (err: unknown) {
        if (active) {
          console.error(err)
          setError(err instanceof Error ? err.message : "Could not load contributions")
        }
      } finally {
        if (active) {
          setLoading(false)
        }
      }
    }

    fetchData()

    return () => {
      active = false
    }
  }, [username])

  const lastYearContributions = useMemo(() => {
    if (data.length === 0) return []
    // The API pads the current year with empty days that have not happened yet.
    const today = format(new Date(), "yyyy-MM-dd")
    const sorted = data.filter((day) => day.date <= today).sort((a, b) => (a.date < b.date ? -1 : a.date > b.date ? 1 : 0))
    return sorted.slice(-371) // roughly 53 weeks
  }, [data])

  const handleMouseOver = useCallback((event: React.MouseEvent<HTMLDivElement>) => {
    const element = event.target as Element | null
    const target = element?.closest("[data-date]") ?? element
    if (!target || target === lastTargetRef.current) return
    const date = target.getAttribute("data-date")
    if (!date) {
      if (lastTargetRef.current !== null) {
        lastTargetRef.current = null
        setHoveredCell(null)
      }
      return
    }
    lastTargetRef.current = target
    const count = Number(target.getAttribute("data-count") ?? "0")
    const wrap = calendarWrapRef.current
    if (!wrap) return
    const wrapRect = wrap.getBoundingClientRect()
    const cellRect = target.getBoundingClientRect()
    setHoveredCell({
      date,
      count,
      x: cellRect.left + cellRect.width / 2 - wrapRect.left,
      y: cellRect.top - wrapRect.top - 6,
    })
  }, [])

  const handleMouseLeave = useCallback(() => {
    lastTargetRef.current = null
    setHoveredCell(null)
  }, [])

  const tooltip = hoveredCell && (
          <div
            role="tooltip"
            className="pointer-events-none absolute top-0 left-0 z-50 rounded-md border border-white/10 bg-dark-900/95 px-3 py-1.5 font-sans text-xs whitespace-nowrap text-slate-200 shadow-[inset_0_1px_0_rgba(255,255,255,0.06),0_12px_28px_-8px_rgba(0,0,0,0.75)]"
            style={{
              transform: `translate3d(${hoveredCell.x}px, ${hoveredCell.y}px, 0) translate(-50%, -100%)`,
            }}
          >
            <p>
              {hoveredCell.count} contribution{hoveredCell.count !== 1 ? "s" : ""}{" "}
              on {formatContributionDate(hoveredCell.date)}
            </p>
          </div>
  )

  if (loading) {
    return <GitHubContributionsFallback />
  }

  if (error || data.length === 0) {
    return (
      <div className="flex h-40 w-full items-center justify-center rounded-lg border border-white/5 bg-slate-900/20 text-sm text-slate-400">
        Could not load GitHub contributions. You can view them directly on{" "}
        <a
          href={githubProfileUrl}
          target="_blank"
          rel="noopener noreferrer"
          className="ml-1 text-sky-400 hover:underline"
        >
          GitHub
        </a>
        .
      </div>
    )
  }

  if (variant === "skyline") {
    // A year of days is unreadable on a phone, so it shows the last five months.
    const shown = compact ? lastYearContributions.slice(-154) : lastYearContributions
    return (
      <div className={cn("relative pt-10 text-slate-400", className)}>
        <Skyline key={compact ? "compact" : "full"} data={shown} period={compact ? "five months" : "year"} />
      </div>
    )
  }

  return (
    <ContributionGraph
      className={cn("mx-auto py-2", className)}
      data={lastYearContributions}
      blockMargin={3}
      blockSize={10}
      blockRadius={1.5}
    >
      <div
        ref={calendarWrapRef}
        className="relative"
        onMouseOver={handleMouseOver}
        onMouseLeave={handleMouseLeave}
      >
        <ContributionGraphCalendar
          className="px-2"
          title="GitHub Contributions"
        >
          {({ activity, dayIndex, weekIndex }) => (
            <ContributionGraphBlock
              activity={activity}
              dayIndex={dayIndex}
              weekIndex={weekIndex}
              className="cursor-pointer hover:stroke-white/40"
            />
          )}
        </ContributionGraphCalendar>

        {tooltip}
      </div>

      <ContributionGraphFooter className="px-2 mt-2 text-xs">
        <ContributionGraphTotalCount>
          {({ totalCount }) => (
            <div className="text-slate-400">
              {totalCount.toLocaleString("en")} contributions in the last year on{" "}
              <a
                className="text-slate-200 underline decoration-white/20 underline-offset-4 hover:text-white transition-colors"
                href={githubProfileUrl}
                target="_blank"
                rel="noopener noreferrer"
              >
                GitHub
              </a>
              .
            </div>
          )}
        </ContributionGraphTotalCount>

        <ContributionGraphLegend />
      </ContributionGraphFooter>
    </ContributionGraph>
  )
})

export function GitHubContributionsFallback() {
  return (
    <div
      aria-label="Loading GitHub contributions"
      className="flex h-40 w-full flex-col justify-between rounded-lg border border-white/5 bg-slate-900/15 p-4"
    >
      <div className="skeleton-block h-24 w-full rounded" />
      <div className="flex items-center justify-between">
        <span className="skeleton-block h-3.5 w-48 rounded" />
        <span className="skeleton-block h-3.5 w-24 rounded" />
      </div>
    </div>
  )
}
