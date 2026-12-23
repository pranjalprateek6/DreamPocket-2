export type Category = 'Technology' | 'Gaming' | 'Travel' | 'Shopping' | 'Education' | 'Emergency Fund' | 'Vehicle' | 'Other'
export type GoalStatus = 'active' | 'paused' | 'completed' | 'archived'
export type GoalTheme = 'emerald' | 'steel' | 'brass' | 'clay' | 'slate'
export type AppTheme = 'midnight' | 'black' | 'daylight'
export type PrefKey = 'savings' | 'rewards' | 'payments' | 'deals' | 'reminders'

export interface AccountUser { id: string; email: string | null; role: 'user' | 'admin'; is_demo: boolean }
export interface Profile {
  user_id: string; full_name: string; avatar_url: string | null; theme: AppTheme
  notification_prefs: Record<PrefKey, boolean>
}
export interface Wallet { user_id: string; balance: number; unallocated: number }
export interface Goal {
  id: string; user_id: string; name: string; target_amount: number; saved_amount: number; category: Category
  description: string; target_date: string; cover: string; cover_image: string | null; theme: GoalTheme; status: GoalStatus
  completed_early: boolean; created_at: string; completed_at: string | null; archived_at: string | null
}
export type TxType = 'deposit' | 'allocation' | 'reallocation' | 'payment' | 'refund' | 'cashback' | 'cashback_reversal' | 'reward' | 'subscription'
export type TxStatus = 'success' | 'pending' | 'failed' | 'refunded'
export interface Transaction {
  id: string; user_id: string; type: TxType; status: TxStatus; amount: number; description: string; merchant: string | null
  goal_id: string | null; to_goal_id: string | null; parent_id: string | null; created_at: string
  meta: {
    bill?: number; discount?: number; cashback?: number; expected_cashback?: number; coins?: number; offer_id?: string
    failure?: string; reason?: string; auto?: boolean; off_wallet?: boolean; redemption_id?: string; category?: string
  }
}
export interface Entry { id: number; transaction_id: string; goal_id: string | null; amount: number; balance_after: number; created_at: string }
export interface AutoRule {
  id: string; goal_id: string; amount: number; frequency: 'daily' | 'weekly' | 'monthly'; next_run_at: string
  active: boolean; last_run_at: string | null
}
export interface Subscription {
  id: string; user_id: string; plan_code: string; status: 'active' | 'cancelling' | 'expired'; price: number
  started_at: string; renews_at: string; ended_at: string | null
}
export interface Plan { code: string; name: string; price: number; goal_limit: number | null; coin_multiplier: number; features: string[] }
export interface CoinEntry { id: number; amount: number; kind: string; description: string; created_at: string }
export type RewardCategory = 'Shopping' | 'Fashion' | 'Food' | 'Gaming' | 'Electronics' | 'Travel' | 'Cashback'
export interface Reward {
  id: string; slug: string; name: string; merchant: string; category: RewardCategory; description: string; terms: string
  value_label: string; unlock: 'coins' | 'milestone'; coin_cost: number; plus_only: boolean; valid_days: number; active: boolean
}
export interface Redemption {
  id: string; user_id: string; reward_id: string; source: 'coins' | 'milestone' | 'purchase' | 'promotion'; source_label: string
  goal_id: string | null; status: 'available' | 'claimed' | 'redeemed' | 'expired'; code: string | null; coins_spent: number
  expires_at: string; created_at: string; claimed_at: string | null; redeemed_at: string | null
}
export interface MilestoneRule { percent: number; title: string; coins: number; grants_voucher: boolean; enabled: boolean }
export interface MilestoneClaim { id: string; goal_id: string; percent: number; coins: number; redemption_id: string | null; created_at: string }
export type OfferCategory = 'Electronics' | 'Fashion' | 'Food' | 'Gaming' | 'Travel' | 'Shopping'
export interface Offer {
  id: string; slug: string; merchant: string; category: OfferCategory; title: string; description: string
  kind: 'cashback_percent' | 'cashback_flat' | 'discount_percent'; percent: number; flat_amount: number; min_spend: number
  max_benefit: number; uses_per_user: number; bonus_reward_id: string | null; plus_only: boolean; active: boolean; expires_at: string
}
export interface Cashback {
  id: string; user_id: string; transaction_id: string; offer_id: string | null; merchant: string; amount: number
  status: 'pending' | 'confirmed' | 'rejected'; reason: string; due_at: string; created_at: string; resolved_at: string | null
}
export interface Challenge {
  id: string; slug: string; title: string; description: string
  kind: 'daily_amount' | 'weekly_amount' | 'streak' | 'goal_percent' | 'complete_goal' | 'goal_count'
  target: number; min_amount: number; duration_days: number; reward_coins: number; plus_only: boolean; active: boolean
}
export interface UserChallenge {
  id: string; challenge_id: string; status: 'active' | 'completed' | 'expired'; progress: number; coins_awarded: number
  joined_at: string; deadline: string; completed_at: string | null
}
export interface Notice {
  id: string; kind: PrefKey | 'account'; title: string; body: string; link: string; read_at: string | null; created_at: string
}
export interface Snapshot {
  user: AccountUser; profile: Profile; wallet: Wallet; streak: number; coins: number; goals: Goal[]; transactions: Transaction[]
  entries: Entry[]; auto_rules: AutoRule[]; subscription: Subscription | null; coin_entries: CoinEntry[]; redemptions: Redemption[]
  milestone_claims: MilestoneClaim[]; activations: string[]; cashback: Cashback[]; user_challenges: UserChallenge[]
  notifications: Notice[]; rewards: Reward[]; offers: Offer[]; challenges: Challenge[]; milestone_rules: MilestoneRule[]
  plans: Plan[]; settings: Record<string, number>
}

export interface UnlockEvents {
  milestones?: { percent: number; title: string; goal: string; coins: number; voucher: string | null }[]
  challenges?: { title: string; coins: number }[]
  streak?: number
  streak_bonus?: number
}
export interface ActionResult {
  transaction_id?: string | null; goal_id?: string; duplicate?: boolean; events?: UnlockEvents | null
  status?: TxStatus; cashback?: number; coins?: number; voucher?: string | null; code?: string; redemption_id?: string
}

export interface Setting { key: string; value: number; label: string; help: string }
export interface AdminUser {
  id: string; email: string | null; is_demo: boolean; created_at: string; full_name: string; balance: number; unallocated: number
  coins: number; open_goals: number; subscription: Subscription | null; balanced: boolean
}
export interface AdminSnapshot {
  users: AdminUser[]; goals: Goal[]; transactions: Transaction[]; redemptions: Redemption[]; cashback: Cashback[]
  participation: Record<string, { joined: number; completed: number }>; rewards: Reward[]; offers: Offer[]; challenges: Challenge[]
  milestone_rules: MilestoneRule[]; plans: Plan[]; settings: Setting[]
}
