import { User, Group, Expense } from '@/types'
import { Settlement, ExpenseSettlement } from '@/types/settlements'

const STORAGE_KEYS = {
  USER_PROFILE: 'splitz-user-profile',
  GROUPS: 'splitz-groups',
  EXPENSES: 'splitz-expenses',
  USERS: 'splitz-users',
  SETTLEMENTS: 'splitz-settlements',
  EXPENSE_SETTLEMENTS: 'splitz-expense-settlements',
} as const

// Generic localStorage operations
export const storage = {
  get: <T>(key: string): T | null => {
    try {
      const item = localStorage.getItem(key)
      return item ? JSON.parse(item) : null
    } catch (error) {
      console.error(`Error reading from localStorage key ${key}:`, error)
      return null
    }
  },

  set: <T>(key: string, value: T): void => {
    try {
      localStorage.setItem(key, JSON.stringify(value))
    } catch (error) {
      console.error(`Error writing to localStorage key ${key}:`, error)
    }
  },

  remove: (key: string): void => {
    try {
      localStorage.removeItem(key)
    } catch (error) {
      console.error(`Error removing localStorage key ${key}:`, error)
    }
  },

  clear: (): void => {
    try {
      Object.values(STORAGE_KEYS).forEach(key => localStorage.removeItem(key))
    } catch (error) {
      console.error('Error clearing localStorage:', error)
    }
  }
}

// User operations
export const userStorage = {
  getCurrentUser: (): User | null => {
    return storage.get<User>(STORAGE_KEYS.USER_PROFILE)
  },

  saveCurrentUser: (user: User): void => {
    storage.set(STORAGE_KEYS.USER_PROFILE, user)
    
    // Also save to users collection
    const users = storage.get<User[]>(STORAGE_KEYS.USERS) || []
    const existingIndex = users.findIndex(u => u.id === user.id)
    
    if (existingIndex >= 0) {
      users[existingIndex] = user
    } else {
      users.push(user)
    }
    
    storage.set(STORAGE_KEYS.USERS, users)
  },

  getAllUsers: (): User[] => {
    return storage.get<User[]>(STORAGE_KEYS.USERS) || []
  }
}

// Group operations
export const groupStorage = {
  getAllGroups: (): Group[] => {
    return storage.get<Group[]>(STORAGE_KEYS.GROUPS) || []
  },

  saveGroup: (group: Group): void => {
    const groups = groupStorage.getAllGroups()
    const existingIndex = groups.findIndex(g => g.id === group.id)
    
    if (existingIndex >= 0) {
      groups[existingIndex] = group
    } else {
      groups.push(group)
    }
    
    storage.set(STORAGE_KEYS.GROUPS, groups)
  },

  getGroup: (id: string): Group | null => {
    const groups = groupStorage.getAllGroups()
    return groups.find(g => g.id === id) || null
  },

  deleteGroup: (id: string): void => {
    const groups = groupStorage.getAllGroups()
    const filtered = groups.filter(g => g.id !== id)
    storage.set(STORAGE_KEYS.GROUPS, filtered)
    
    // Also delete all expenses for this group
    expenseStorage.deleteExpensesByGroup(id)
  }
}

// Expense operations
export const expenseStorage = {
  getAllExpenses: (): Expense[] => {
    return storage.get<Expense[]>(STORAGE_KEYS.EXPENSES) || []
  },

  getExpensesByGroup: (groupId: string): Expense[] => {
    const expenses = expenseStorage.getAllExpenses()
    return expenses.filter(e => e.groupId === groupId)
  },

  saveExpense: (expense: Expense): void => {
    const expenses = expenseStorage.getAllExpenses()
    const existingIndex = expenses.findIndex(e => e.id === expense.id)
    
    if (existingIndex >= 0) {
      expenses[existingIndex] = expense
    } else {
      expenses.push(expense)
    }
    
    storage.set(STORAGE_KEYS.EXPENSES, expenses)
  },

  getExpense: (id: string): Expense | null => {
    const expenses = expenseStorage.getAllExpenses()
    return expenses.find(e => e.id === id) || null
  },

  deleteExpense: (id: string): void => {
    const expenses = expenseStorage.getAllExpenses()
    const filtered = expenses.filter(e => e.id !== id)
    storage.set(STORAGE_KEYS.EXPENSES, filtered)
  },

  deleteExpensesByGroup: (groupId: string): void => {
    const expenses = expenseStorage.getAllExpenses()
    const filtered = expenses.filter(e => e.groupId !== groupId)
    storage.set(STORAGE_KEYS.EXPENSES, filtered)
  }
}

// Settlement operations
export const settlementStorage = {
  getAllSettlements: (): Settlement[] => {
    return storage.get<Settlement[]>(STORAGE_KEYS.SETTLEMENTS) || []
  },

  getSettlementsByGroup: (groupId: string): Settlement[] => {
    const settlements = settlementStorage.getAllSettlements()
    return settlements.filter(s => s.groupId === groupId)
  },

  saveSettlement: (settlement: Settlement): void => {
    const settlements = settlementStorage.getAllSettlements()
    settlements.push(settlement)
    storage.set(STORAGE_KEYS.SETTLEMENTS, settlements)
  },

  deleteSettlement: (id: string): void => {
    const settlements = settlementStorage.getAllSettlements()
    const filtered = settlements.filter(s => s.id !== id)
    storage.set(STORAGE_KEYS.SETTLEMENTS, filtered)
  }
}

// Expense Settlement operations (for bill-wise settlements)
export const expenseSettlementStorage = {
  getAllExpenseSettlements: (): ExpenseSettlement[] => {
    return storage.get<ExpenseSettlement[]>(STORAGE_KEYS.EXPENSE_SETTLEMENTS) || []
  },

  getExpenseSettlements: (expenseId: string): ExpenseSettlement[] => {
    const settlements = expenseSettlementStorage.getAllExpenseSettlements()
    return settlements.filter(s => s.expenseId === expenseId)
  },

  getUserExpenseSettlements: (userId: string): ExpenseSettlement[] => {
    const settlements = expenseSettlementStorage.getAllExpenseSettlements()
    return settlements.filter(s => s.userId === userId)
  },

  saveExpenseSettlement: (settlement: ExpenseSettlement): void => {
    const settlements = expenseSettlementStorage.getAllExpenseSettlements()
    // Remove existing settlement for same user and expense
    const filtered = settlements.filter(s => 
      !(s.expenseId === settlement.expenseId && s.userId === settlement.userId)
    )
    filtered.push(settlement)
    storage.set(STORAGE_KEYS.EXPENSE_SETTLEMENTS, filtered)
  },

  removeExpenseSettlement: (expenseId: string, userId: string): void => {
    const settlements = expenseSettlementStorage.getAllExpenseSettlements()
    const filtered = settlements.filter(s => 
      !(s.expenseId === expenseId && s.userId === userId)
    )
    storage.set(STORAGE_KEYS.EXPENSE_SETTLEMENTS, filtered)
  }
}

// Utility functions
export const generateId = (): string => {
  return `${Date.now()}-${Math.random().toString(36).substr(2, 9)}`
}

export const formatCurrency = (amount: number, currency: string): string => {
  try {
    return new Intl.NumberFormat('en-US', {
      style: 'currency',
      currency: currency,
      minimumFractionDigits: 2,
      maximumFractionDigits: 2,
    }).format(amount)
  } catch {
    return `${currency} ${amount.toFixed(2)}`
  }
}

// Export/Import functionality
export const exportData = () => {
  const data = {
    userProfile: storage.get(STORAGE_KEYS.USER_PROFILE),
    groups: storage.get(STORAGE_KEYS.GROUPS) || [],
    expenses: storage.get(STORAGE_KEYS.EXPENSES) || [],
    users: storage.get(STORAGE_KEYS.USERS) || [],
    exportedAt: new Date().toISOString(),
  }
  
  const blob = new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' })
  const url = URL.createObjectURL(blob)
  const a = document.createElement('a')
  a.href = url
  a.download = `splitz-data-${new Date().toISOString().split('T')[0]}.json`
  document.body.appendChild(a)
  a.click()
  document.body.removeChild(a)
  URL.revokeObjectURL(url)
}

export const importData = (jsonString: string): boolean => {
  try {
    const data = JSON.parse(jsonString)
    
    if (data.userProfile) storage.set(STORAGE_KEYS.USER_PROFILE, data.userProfile)
    if (data.groups) storage.set(STORAGE_KEYS.GROUPS, data.groups)
    if (data.expenses) storage.set(STORAGE_KEYS.EXPENSES, data.expenses)
    if (data.users) storage.set(STORAGE_KEYS.USERS, data.users)
    
    return true
  } catch (error) {
    console.error('Error importing data:', error)
    return false
  }
}
