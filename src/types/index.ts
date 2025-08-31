export interface User {
  id: string
  name: string
  email: string
  createdAt: string
}

export interface Group {
  id: string
  name: string
  description?: string
  members: string[] // User IDs
  currency: string
  createdAt: string
  updatedAt: string
}

export interface Expense {
  id: string
  groupId: string
  description: string
  amount: number
  currency: string
  paidBy: string // User ID
  participants: string[] // User IDs
  splitType: 'equal' | 'percentage' | 'shares' | 'custom'
  splitData: SplitData
  category: ExpenseCategory
  date: string
  createdAt: string
  updatedAt: string
}

export interface SplitData {
  equal?: boolean
  percentages?: { [userId: string]: number }
  shares?: { [userId: string]: number }
  customAmounts?: { [userId: string]: number }
}

export type ExpenseCategory = 
  | 'food'
  | 'travel'
  | 'accommodation'
  | 'entertainment'
  | 'utilities'
  | 'shopping'
  | 'transportation'
  | 'other'

export interface Balance {
  userId: string
  amount: number // positive = owed to them, negative = they owe
}

export interface Debt {
  from: string // User ID who owes
  to: string // User ID who is owed
  amount: number
}

export interface SimplifiedDebt {
  from: string
  to: string
  amount: number
}

export interface GroupSummary {
  group: Group
  totalExpenses: number
  expenseCount: number
  balances: Balance[]
  simplifiedDebts: SimplifiedDebt[]
}

export const CURRENCIES = [
  { code: 'USD', symbol: '$', name: 'US Dollar' },
  { code: 'EUR', symbol: '€', name: 'Euro' },
  { code: 'GBP', symbol: '£', name: 'British Pound' },
  { code: 'JPY', symbol: '¥', name: 'Japanese Yen' },
  { code: 'INR', symbol: '₹', name: 'Indian Rupee' },
  { code: 'CAD', symbol: 'C$', name: 'Canadian Dollar' },
  { code: 'AUD', symbol: 'A$', name: 'Australian Dollar' },
] as const

export const EXPENSE_CATEGORIES: { value: ExpenseCategory; label: string; icon: string }[] = [
  { value: 'food', label: 'Food & Drinks', icon: '🍽️' },
  { value: 'travel', label: 'Travel', icon: '✈️' },
  { value: 'accommodation', label: 'Accommodation', icon: '🏠' },
  { value: 'entertainment', label: 'Entertainment', icon: '🎬' },
  { value: 'utilities', label: 'Utilities', icon: '⚡' },
  { value: 'shopping', label: 'Shopping', icon: '🛍️' },
  { value: 'transportation', label: 'Transportation', icon: '🚗' },
  { value: 'other', label: 'Other', icon: '📦' },
]
