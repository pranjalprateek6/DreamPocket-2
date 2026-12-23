import { daysBetween, todayKey } from './format'
import type { Category, Goal, GoalTheme, Plan, Snapshot } from './types'

export const CATEGORIES: Category[] = ['Technology', 'Gaming', 'Travel', 'Shopping', 'Education', 'Emergency Fund', 'Vehicle', 'Other']
export const COVERS = ['console', 'laptop', 'headphones', 'coast', 'suitcase', 'sneaker', 'bag', 'road', 'study', 'shield', 'orbit'] as const
export type CoverKind = (typeof COVERS)[number]
export const COVER_NAMES: Record<CoverKind, string> = {
  console: 'Controller', laptop: 'Laptop', headphones: 'Headphones', coast: 'Beach', suitcase: 'Suitcase', sneaker: 'Sneaker', bag: 'Shopping bags',
  road: 'Helmet', study: 'Books', shield: 'Safe', orbit: 'Armillary sphere',
}
export const COVER_FOR: Record<Category, CoverKind> = {
  Technology: 'laptop', Gaming: 'console', Travel: 'coast', Shopping: 'bag', Education: 'study', 'Emergency Fund': 'shield', Vehicle: 'road', Other: 'orbit',
}
/** Plus themes re-light the set behind the object. The first one is the set it was photographed on. */
export const THEMES: Record<GoalTheme, { name: string; tint?: string }> = {
  emerald: { name: 'Original' }, steel: { name: 'Steel', tint: '#3f78b8' }, brass: { name: 'Brass', tint: '#b98a24' }, clay: { name: 'Clay', tint: '#c2573a' }, slate: { name: 'Slate', tint: '#77859b' },
}

export const percent = (g: Pick<Goal, 'saved_amount' | 'target_amount'>) => Math.min(100, Math.floor((g.saved_amount * 100) / g.target_amount))
export const remaining = (g: Goal) => Math.max(0, g.target_amount - g.saved_amount)
export const isOpen = (g: Goal) => g.status === 'active' || g.status === 'paused'
/** Pockets whose money can be spent or moved. */
export const spendable = (g: Goal) => g.status !== 'archived'

export function planOf(s: Snapshot): Plan {
  const live = s.subscription && s.subscription.status !== 'expired'
  return s.plans.find((p) => p.code === (live ? s.subscription!.plan_code : 'free'))!
}
export const isPlus = (s: Snapshot) => planOf(s).code !== 'free'
export function canOpenGoal(s: Snapshot) {
  const limit = planOf(s).goal_limit
  return limit === null || s.goals.filter(isOpen).length < limit
}

/** What it takes each week to reach the target on time. */
export function weeklyPace(g: Goal) {
  const weeks = Math.max(1, daysBetween(todayKey(), g.target_date) / 7)
  return Math.ceil(remaining(g) / weeks)
}
