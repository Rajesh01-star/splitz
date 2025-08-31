import { Expense, Balance, SimplifiedDebt, User } from '@/types'
import { Settlement, ExpenseSettlement } from '@/types/settlements'
import { settlementStorage, expenseSettlementStorage } from '@/utils/localStorage'

export interface ExpenseShare {
  userId: string
  amount: number
}

// Calculate individual shares for an expense based on split type
export const calculateExpenseShares = (expense: Expense, users?: User[]): ExpenseShare[] => {
  const { amount, participants, splitType, splitData } = expense
  const shares: ExpenseShare[] = []

  switch (splitType) {
    case 'equal':
      const equalAmount = amount / participants.length
      participants.forEach(userId => {
        shares.push({ userId, amount: equalAmount })
      })
      break

    case 'percentage':
      if (splitData.percentages) {
        participants.forEach(userId => {
          const percentage = splitData.percentages![userId] || 0
          shares.push({ userId, amount: (amount * percentage) / 100 })
        })
      }
      break

    case 'shares':
      if (splitData.shares) {
        const totalShares = Object.values(splitData.shares).reduce((sum, shares) => sum + shares, 0)
        participants.forEach(userId => {
          const userShares = splitData.shares![userId] || 0
          shares.push({ userId, amount: (amount * userShares) / totalShares })
        })
      }
      break

    case 'custom':
      if (splitData.customAmounts) {
        participants.forEach(userId => {
          const customAmount = splitData.customAmounts![userId] || 0
          shares.push({ userId, amount: customAmount })
        })
      }
      break
  }

  return shares
}

// Calculate balances for all users in a group
export const calculateGroupBalances = (expenses: Expense[], users: User[]): Balance[] => {
  const balances: { [userId: string]: number } = {}
  
  // Initialize balances for all users
  users.forEach(user => {
    balances[user.id] = 0
  })

  // Process each expense
  expenses.forEach(expense => {
    const shares = calculateExpenseShares(expense)
    
    // Add to payer's balance (they paid for others)
    balances[expense.paidBy] += Math.abs(expense.amount)
    
    // Subtract each participant's share from their balance
    shares.forEach(share => {
      balances[share.userId] -= share.amount
    })
  })

  return Object.entries(balances).map(([userId, amount]) => ({
    userId,
    amount: Math.round(amount * 100) / 100 // Round to 2 decimal places
  }))
}

// Calculate balances considering settlements
export const calculateGroupBalancesWithSettlements = (expenses: Expense[], users: User[], groupId: string): Balance[] => {
  const balances: { [userId: string]: number } = {}
  
  // Initialize balances for all users
  users.forEach(user => {
    balances[user.id] = 0
  })

  // Process each expense
  expenses.forEach(expense => {
    const shares = calculateExpenseShares(expense)
    
    // Add to payer's balance (they paid for others)
    balances[expense.paidBy] += Math.abs(expense.amount)
    
    // Subtract each participant's share from their balance
    shares.forEach(share => {
      // Check if this user has settled this expense
      const expenseSettlements = expenseSettlementStorage.getExpenseSettlements(expense.id)
      const userSettlement = expenseSettlements.find(s => s.userId === share.userId)
      const settledAmount = userSettlement?.settledAmount || 0
      
      // Only subtract the unsettled amount
      balances[share.userId] -= (share.amount - settledAmount)
    })
  })

  // Apply total settlements
  const groupSettlements = settlementStorage.getSettlementsByGroup(groupId)
  groupSettlements.forEach(settlement => {
    // Adjust balances based on settlements
    balances[settlement.fromUserId] += settlement.amount
    balances[settlement.toUserId] -= settlement.amount
  })

  return Object.entries(balances).map(([userId, amount]) => ({
    userId,
    amount: Math.round(amount * 100) / 100 // Round to 2 decimal places
  }))
}

// Simplify debts using a greedy algorithm to minimize transactions
export const simplifyDebts = (balances: Balance[]): SimplifiedDebt[] => {
  const simplified: SimplifiedDebt[] = []
  
  // Create working copy of balances
  const workingBalances = [...balances].filter(b => Math.abs(b.amount) > 0.01)
  
  while (workingBalances.length > 1) {
    // Sort by amount (most positive first, most negative last)
    workingBalances.sort((a, b) => b.amount - a.amount)
    
    const creditor = workingBalances[0] // Person owed the most
    const debtor = workingBalances[workingBalances.length - 1] // Person who owes the most
    
    if (creditor.amount <= 0.01 || debtor.amount >= -0.01) break
    
    // Calculate the settlement amount
    const settlementAmount = Math.min(creditor.amount, Math.abs(debtor.amount))
    
    // Add simplified debt
    simplified.push({
      from: debtor.userId,
      to: creditor.userId,
      amount: Math.round(settlementAmount * 100) / 100
    })
    
    // Update balances
    creditor.amount -= settlementAmount
    debtor.amount += settlementAmount
    
    // Remove users with zero balance
    if (Math.abs(creditor.amount) <= 0.01) {
      workingBalances.shift() // Remove first element (creditor)
    }
    if (Math.abs(debtor.amount) <= 0.01) {
      workingBalances.pop() // Remove last element (debtor)
    }
  }
  
  return simplified
}

// Get balance summary for a user across all groups
export const getUserTotalBalance = (userId: string, allExpenses: Expense[], allUsers: User[]): number => {
  const userExpenses = allExpenses.filter(e => 
    e.paidBy === userId || e.participants.includes(userId)
  )
  
  const balances = calculateGroupBalances(userExpenses, allUsers)
  const userBalance = balances.find(b => b.userId === userId)
  
  return userBalance?.amount || 0
}

// Validate split data ensures percentages/shares/custom amounts add up correctly
export const validateSplitData = (expense: Partial<Expense>): { isValid: boolean; error?: string } => {
  if (!expense.splitType || !expense.participants || !expense.amount) {
    return { isValid: false, error: 'Missing required expense data' }
  }

  const { splitType, splitData, participants, amount } = expense

  switch (splitType) {
    case 'equal':
      return { isValid: true }

    case 'percentage':
      if (!splitData?.percentages) {
        return { isValid: false, error: 'Percentage data required' }
      }
      
      const totalPercentage = participants.reduce((sum, userId) => {
        return sum + (splitData.percentages![userId] || 0)
      }, 0)
      
      if (Math.abs(totalPercentage - 100) > 0.01) {
        return { isValid: false, error: 'Percentages must add up to 100%' }
      }
      break

    case 'shares':
      if (!splitData?.shares) {
        return { isValid: false, error: 'Shares data required' }
      }
      
      const hasValidShares = participants.every(userId => 
        (splitData.shares![userId] || 0) > 0
      )
      
      if (!hasValidShares) {
        return { isValid: false, error: 'All participants must have valid shares' }
      }
      break

    case 'custom':
      if (!splitData?.customAmounts) {
        return { isValid: false, error: 'Custom amounts required' }
      }
      
      const totalCustom = participants.reduce((sum, userId) => {
        return sum + (splitData.customAmounts![userId] || 0)
      }, 0)
      
      if (Math.abs(totalCustom - amount) > 0.01) {
        return { isValid: false, error: 'Custom amounts must equal total expense amount' }
      }
      break
  }

  return { isValid: true }
}

// Helper to get net settlement amount between two users
export const getNetSettlement = (user1Id: string, user2Id: string, expenses: Expense[]): number => {
  let netAmount = 0
  
  expenses.forEach(expense => {
    const shares = calculateExpenseShares(expense)
    const user1Share = shares.find(s => s.userId === user1Id)?.amount || 0
    const user2Share = shares.find(s => s.userId === user2Id)?.amount || 0
    
    if (expense.paidBy === user1Id) {
      netAmount += user2Share // user1 paid for user2
    } else if (expense.paidBy === user2Id) {
      netAmount -= user1Share // user2 paid for user1
    }
  })
  
  return Math.round(netAmount * 100) / 100
}
