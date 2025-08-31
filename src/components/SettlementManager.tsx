'use client'
import { useState } from 'react'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { Check, X, CreditCard, Receipt } from 'lucide-react'
import { Group, User } from '@/types'
import { Settlement, ExpenseSettlement } from '@/types/settlements'
import { settlementStorage, expenseSettlementStorage, userStorage, generateId, formatCurrency, expenseStorage } from '@/utils/localStorage'
import { calculateExpenseShares } from '@/utils/calculations'

interface SettlementManagerProps {
  group: Group
  userOwes: Array<{ to: string; amount: number }>
  userIsOwed: Array<{ from: string; amount: number }>
  onClose: () => void
}

export default function SettlementManager({ 
  group, 
  userOwes, 
  userIsOwed, 
  onClose 
}: SettlementManagerProps) {
  const [activeTab, setActiveTab] = useState<'total' | 'bills'>('total')
  const queryClient = useQueryClient()
  const currentUser = userStorage.getCurrentUser()
  const allUsers = userStorage.getAllUsers()
  
  // Fetch expenses for bill-wise settlement
  const { data: expenses } = useQuery({
    queryKey: ['expenses', group.id],
    queryFn: () => expenseStorage.getExpensesByGroup(group.id),
  })

  const totalSettlementMutation = useMutation({
    mutationFn: async ({ toUserId, amount }: { toUserId: string; amount: number }) => {
      if (!currentUser) throw new Error('No current user')
      
      const settlement: Settlement = {
        id: generateId(),
        groupId: group.id,
        fromUserId: currentUser.id,
        toUserId,
        amount,
        currency: group.currency,
        type: 'total',
        description: `Total settlement between ${currentUser.name} and ${allUsers.find(u => u.id === toUserId)?.name}`,
        settledAt: new Date().toISOString(),
        createdBy: currentUser.id,
      }
      
      settlementStorage.saveSettlement(settlement)
      return settlement
    },
    onSuccess: (settlement) => {
      queryClient.invalidateQueries({ queryKey: ['groupBalances', group.id] })
      
      const toUser = allUsers.find(u => u.id === settlement.toUserId)
      const notification = document.createElement('div')
      notification.className = 'fixed top-4 right-4 bg-green-600 text-white text-xs px-4 py-2 rounded-lg shadow-lg z-50'
      notification.textContent = `Settled ${formatCurrency(settlement.amount, group.currency)} with ${toUser?.name}`
      document.body.appendChild(notification)
      
      setTimeout(() => {
        document.body.removeChild(notification)
        onClose()
      }, 2000)
    }
  })

  const billSettlementMutation = useMutation({
    mutationFn: async ({ expenseId, amount }: { expenseId: string; amount: number }) => {
      if (!currentUser) throw new Error('No current user')
      
      const settlement: ExpenseSettlement = {
        expenseId,
        userId: currentUser.id,
        settledAmount: amount,
        settledAt: new Date().toISOString(),
      }
      
      expenseSettlementStorage.saveExpenseSettlement(settlement)
      return settlement
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['groupBalances', group.id] })
      queryClient.invalidateQueries({ queryKey: ['expenses', group.id] })
      
      const notification = document.createElement('div')
      notification.className = 'fixed top-4 right-4 bg-green-600 text-white text-xs px-4 py-2 rounded-lg shadow-lg z-50'
      notification.textContent = 'Expense marked as settled!'
      document.body.appendChild(notification)
      
      setTimeout(() => {
        document.body.removeChild(notification)
      }, 2000)
    }
  })

  if (!currentUser) return null

  return (
    <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50">
      <div className="bg-zinc-900 border border-zinc-800 rounded-xl p-6 max-w-lg w-full mx-4 max-h-[90vh] overflow-y-auto">
        <div className="flex items-center justify-between mb-6">
          <h2 className="text-sm font-semibold text-zinc-50">Settle Up</h2>
          <button
            onClick={onClose}
            className="text-zinc-400 hover:text-zinc-300"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Tab Navigation */}
        <div className="flex space-x-1 mb-6 p-1 bg-zinc-800 rounded-lg">
          <button
            onClick={() => setActiveTab('total')}
            className={`flex-1 py-2 px-3 text-xs font-medium rounded-md transition-all duration-200 ${
              activeTab === 'total'
                ? 'bg-blue-600 text-white'
                : 'text-zinc-400 hover:text-zinc-300'
            }`}
          >
            <CreditCard className="w-3 h-3 inline mr-1" />
            Total Settlement
          </button>
          <button
            onClick={() => setActiveTab('bills')}
            className={`flex-1 py-2 px-3 text-xs font-medium rounded-md transition-all duration-200 ${
              activeTab === 'bills'
                ? 'bg-blue-600 text-white'
                : 'text-zinc-400 hover:text-zinc-300'
            }`}
          >
            <Receipt className="w-3 h-3 inline mr-1" />
            Bill-wise Settlement
          </button>
        </div>

        {/* Total Settlement Tab */}
        {activeTab === 'total' && (
          <div className="space-y-4">
            <p className="text-xs text-zinc-400 mb-4">
              Settle all outstanding amounts with specific people
            </p>

            {/* People you owe */}
            {userOwes.length > 0 && (
              <div>
                <h3 className="text-xs font-medium text-red-400 mb-3">You Owe</h3>
                <div className="space-y-2">
                  {userOwes.map((debt) => {
                    const toUser = allUsers.find(u => u.id === debt.to)
                    return (
                      <div key={debt.to} className="flex items-center justify-between p-3 bg-zinc-800 rounded-lg border-l-4 border-red-500">
                        <div className="flex items-center space-x-3">
                          <div className="w-6 h-6 bg-zinc-700 rounded-full flex items-center justify-center">
                            <span className="text-xs font-medium text-zinc-300">
                              {toUser?.name.charAt(0).toUpperCase()}
                            </span>
                          </div>
                          <div>
                            <p className="text-xs font-medium text-zinc-50">{toUser?.name}</p>
                            <p className="text-xs text-red-400">
                              {formatCurrency(debt.amount, group.currency)}
                            </p>
                          </div>
                        </div>
                        <button
                          onClick={() => totalSettlementMutation.mutate({ 
                            toUserId: debt.to, 
                            amount: debt.amount 
                          })}
                          disabled={totalSettlementMutation.isPending}
                          className="px-3 py-1 bg-green-600 hover:bg-green-700 disabled:bg-zinc-700 text-xs text-white rounded-md transition-all duration-200"
                        >
                          <Check className="w-3 h-3 inline mr-1" />
                          Settle
                        </button>
                      </div>
                    )
                  })}
                </div>
              </div>
            )}

            {/* People who owe you */}
            {userIsOwed.length > 0 && (
              <div>
                <h3 className="text-xs font-medium text-green-400 mb-3">Others Owe You</h3>
                <div className="space-y-2">
                  {userIsOwed.map((debt) => {
                    const fromUser = allUsers.find(u => u.id === debt.from)
                    return (
                      <div key={debt.from} className="flex items-center justify-between p-3 bg-zinc-800 rounded-lg border-l-4 border-green-500">
                        <div className="flex items-center space-x-3">
                          <div className="w-6 h-6 bg-zinc-700 rounded-full flex items-center justify-center">
                            <span className="text-xs font-medium text-zinc-300">
                              {fromUser?.name.charAt(0).toUpperCase()}
                            </span>
                          </div>
                          <div>
                            <p className="text-xs font-medium text-zinc-50">{fromUser?.name}</p>
                            <p className="text-xs text-green-400">
                              {formatCurrency(debt.amount, group.currency)}
                            </p>
                          </div>
                        </div>
                        <button
                          onClick={() => totalSettlementMutation.mutate({ 
                            toUserId: currentUser.id, 
                            amount: debt.amount 
                          })}
                          disabled={totalSettlementMutation.isPending}
                          className="px-3 py-1 bg-blue-600 hover:bg-blue-700 disabled:bg-zinc-700 text-xs text-white rounded-md transition-all duration-200"
                        >
                          <Check className="w-3 h-3 inline mr-1" />
                          Record Payment
                        </button>
                      </div>
                    )
                  })}
                </div>
              </div>
            )}

            {userOwes.length === 0 && userIsOwed.length === 0 && (
              <div className="text-center py-8">
                <Check className="w-8 h-8 text-green-400 mx-auto mb-2" />
                <p className="text-xs text-zinc-400">All settled up!</p>
              </div>
            )}
          </div>
        )}

        {/* Bill-wise Settlement Tab */}
        {activeTab === 'bills' && (
          <div className="space-y-4">
            <p className="text-xs text-zinc-400 mb-4">
              Mark specific expenses as settled from your side
            </p>
            
            {expenses && expenses.length > 0 ? (
              <div className="space-y-3">
                {expenses
                  .filter(expense => {
                    // Only show expenses where current user owes money
                    if (!currentUser) return false
                    const shares = calculateExpenseShares(expense, allUsers.filter(u => expense.participants.includes(u.id)))
                    const userShare = shares.find(s => s.userId === currentUser.id)
                    return userShare && userShare.amount > 0 && expense.paidBy !== currentUser.id
                  })
                  .map(expense => {
                    const paidByUser = allUsers.find(u => u.id === expense.paidBy)
                    const shares = calculateExpenseShares(expense, allUsers.filter(u => expense.participants.includes(u.id)))
                    const userShare = shares.find(s => s.userId === currentUser?.id)
                    const userOwesAmount = userShare?.amount || 0
                    
                    // Check if already settled
                    const existingSettlement = expenseSettlementStorage.getExpenseSettlements(expense.id)
                      .find(s => s.userId === currentUser?.id)
                    const isSettled = existingSettlement && existingSettlement.settledAmount >= userOwesAmount
                    
                    return (
                      <div key={expense.id} className={`p-3 rounded-lg border-l-4 ${
                        isSettled 
                          ? 'bg-zinc-800 border-green-500' 
                          : 'bg-zinc-800 border-red-500'
                      }`}>
                        <div className="flex items-center justify-between">
                          <div className="flex-1">
                            <div className="flex items-center space-x-2 mb-1">
                              <h4 className="text-xs font-medium text-zinc-50">{expense.description}</h4>
                              {isSettled && (
                                <span className="px-1 py-0.5 bg-green-600 text-xs text-white rounded text-[10px]">
                                  Settled
                                </span>
                              )}
                            </div>
                            <div className="flex items-center justify-between text-xs text-zinc-400">
                              <span>Paid by {paidByUser?.name}</span>
                              <span>{new Date(expense.date).toLocaleDateString()}</span>
                            </div>
                            <div className="mt-2">
                              <span className="text-xs text-red-400">
                                You owe: {formatCurrency(userOwesAmount, expense.currency)}
                              </span>
                            </div>
                          </div>
                          
                          {!isSettled && (
                            <button
                              onClick={() => billSettlementMutation.mutate({ 
                                expenseId: expense.id, 
                                amount: userOwesAmount 
                              })}
                              disabled={billSettlementMutation.isPending}
                              className="ml-3 px-3 py-1 bg-green-600 hover:bg-green-700 disabled:bg-zinc-700 text-xs text-white rounded-md transition-all duration-200"
                            >
                              <Check className="w-3 h-3 inline mr-1" />
                              Mark Settled
                            </button>
                          )}
                        </div>
                      </div>
                    )
                  })}
                
                {/* If no unsettled expenses */}
                {expenses.filter(expense => {
                  if (!currentUser) return false
                  const shares = calculateExpenseShares(expense, allUsers.filter(u => expense.participants.includes(u.id)))
                  const userShare = shares.find(s => s.userId === currentUser.id)
                  const userOwesAmount = userShare?.amount || 0
                  const existingSettlement = expenseSettlementStorage.getExpenseSettlements(expense.id)
                    .find(s => s.userId === currentUser.id)
                  const isSettled = existingSettlement && existingSettlement.settledAmount >= userOwesAmount
                  return userShare && userShare.amount > 0 && expense.paidBy !== currentUser.id && !isSettled
                }).length === 0 && (
                  <div className="text-center py-8">
                    <Check className="w-8 h-8 text-green-400 mx-auto mb-2" />
                    <p className="text-xs text-zinc-400">All your expenses are settled!</p>
                  </div>
                )}
              </div>
            ) : (
              <div className="text-center py-8">
                <Receipt className="w-8 h-8 text-zinc-600 mx-auto mb-2" />
                <p className="text-xs text-zinc-400">No expenses found</p>
                <p className="text-xs text-zinc-600 mt-1">
                  Add some expenses to see them here
                </p>
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  )
}
