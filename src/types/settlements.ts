export interface Settlement {
  id: string
  groupId: string
  fromUserId: string // User who paid/settled
  toUserId: string // User who was owed
  amount: number
  currency: string
  type: 'total' | 'expense' // Total settlement or specific expense settlement
  expenseId?: string // If type is 'expense', this is the expense being settled
  description: string
  settledAt: string
  createdBy: string // User who created this settlement record
}

export interface ExpenseSettlement {
  expenseId: string
  userId: string // User who considers this expense settled from their perspective
  settledAmount: number // Amount they settled for this expense
  settledAt: string
}

// Extended expense type to include settlement info
export interface ExpenseWithSettlement extends Expense {
  settlements?: ExpenseSettlement[]
  isSettledByCurrentUser?: boolean
  remainingAmountForCurrentUser?: number
}

// Add to existing types
export interface User {
  id: string
  name: string
  email: string
  createdAt: string
}

export interface Expense {
  id: string
  groupId: string
  description: string
  amount: number
  currency: string
  paidBy: string
  participants: string[]
  splitType: 'equal' | 'percentage' | 'shares' | 'custom'
  splitData: any
  category: string
  date: string
  createdAt: string
  updatedAt: string
}
