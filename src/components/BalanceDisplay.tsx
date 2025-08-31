'use client'
import { useState } from 'react'
import { useQuery } from '@tanstack/react-query'
import { CreditCard } from 'lucide-react'
import { Group, User, Expense } from '@/types'
import { expenseStorage, userStorage, formatCurrency } from '@/utils/localStorage'
import { calculateGroupBalancesWithSettlements, simplifyDebts } from '@/utils/calculations'
import SettlementManager from '@/components/SettlementManager'

interface BalanceDisplayProps {
  group: Group
}

const fetchGroupData = async (groupId: string, group: Group) => {
  await new Promise(resolve => setTimeout(resolve, 200))
  
  const expenses = expenseStorage.getExpensesByGroup(groupId)
  const allUsers = userStorage.getAllUsers()
  const groupMembers = allUsers.filter(user => group.members.includes(user.id))
  
  return { expenses, users: groupMembers }
}

export default function BalanceDisplay({ group }: BalanceDisplayProps) {
  const [showSettlements, setShowSettlements] = useState(false)
  const currentUser = userStorage.getCurrentUser()
  
  const { data, isLoading } = useQuery({
    queryKey: ['groupBalances', group.id],
    queryFn: () => fetchGroupData(group.id, group),
  })

  if (isLoading || !data) {
    return (
      <div className="bg-zinc-900 border border-zinc-800 rounded-xl p-6">
        <div className="flex items-center justify-center space-x-2">
          <div className="w-2 h-2 bg-zinc-600 rounded-full animate-pulse"></div>
          <div className="w-2 h-2 bg-zinc-600 rounded-full animate-pulse" style={{animationDelay: '0.2s'}}></div>
          <div className="w-2 h-2 bg-zinc-600 rounded-full animate-pulse" style={{animationDelay: '0.4s'}}></div>
        </div>
        <p className="text-xs text-zinc-400 text-center mt-3">Calculating balances...</p>
      </div>
    )
  }

  const { expenses, users } = data
  const balances = calculateGroupBalancesWithSettlements(expenses, users, group.id)
  const simplifiedDebts = simplifyDebts(balances)
  
  const totalExpenses = expenses.reduce((sum, expense) => sum + expense.amount, 0)
  const currency = group.currency
  
  // Calculate what current user owes and is owed for settlements
  const userOwes = currentUser ? simplifiedDebts.filter(debt => debt.from === currentUser.id) : []
  const userIsOwed = currentUser ? simplifiedDebts.filter(debt => debt.to === currentUser.id) : []
  const hasDebtsToSettle = userOwes.length > 0 || userIsOwed.length > 0

  return (
    <div className="space-y-6">
      {/* Group Summary */}
      <div className="bg-zinc-900 border border-zinc-800 rounded-xl p-6">
        <h3 className="text-sm font-semibold text-zinc-50 mb-4">Group Summary</h3>
        <div className="grid grid-cols-2 gap-4">
          <div>
            <p className="text-xs text-zinc-400">Total Expenses</p>
            <p className="text-xs font-medium text-zinc-50">
              {formatCurrency(totalExpenses, currency)}
            </p>
          </div>
          <div>
            <p className="text-xs text-zinc-400">Transactions</p>
            <p className="text-xs font-medium text-zinc-50">{expenses.length}</p>
          </div>
        </div>
      </div>

      {/* Individual Balances */}
      <div className="bg-zinc-900 border border-zinc-800 rounded-xl p-6">
        <h3 className="text-sm font-semibold text-zinc-50 mb-4">Individual Balances</h3>
        {balances.length === 0 ? (
          <p className="text-xs text-zinc-500 text-center py-4">
            No expenses recorded yet
          </p>
        ) : (
          <div className="space-y-3">
            {balances.map(balance => {
              const user = users.find(u => u.id === balance.userId)
              const isPositive = balance.amount > 0.01
              const isNegative = balance.amount < -0.01
              const isSettled = Math.abs(balance.amount) <= 0.01
              
              return (
                <div key={balance.userId} className="flex items-center justify-between py-2 border-b border-zinc-800 last:border-b-0">
                  <div>
                    <p className="text-xs font-medium text-zinc-50">{user?.name || 'Unknown User'}</p>
                    <p className="text-xs text-zinc-400">{user?.email}</p>
                  </div>
                  <div className="text-right">
                    {isSettled ? (
                      <span className="text-xs text-zinc-500">Settled up</span>
                    ) : isPositive ? (
                      <div>
                        <span className="text-xs text-green-400">Owed </span>
                        <span className="text-xs font-medium text-green-400">
                          {formatCurrency(balance.amount, currency)}
                        </span>
                      </div>
                    ) : (
                      <div>
                        <span className="text-xs text-red-400">Owes </span>
                        <span className="text-xs font-medium text-red-400">
                          {formatCurrency(Math.abs(balance.amount), currency)}
                        </span>
                      </div>
                    )}
                  </div>
                </div>
              )
            })}
          </div>
        )}
      </div>

      {/* Simplified Settlements */}
      {simplifiedDebts.length > 0 && (
        <div className="bg-zinc-900 border border-zinc-800 rounded-xl p-6">
          <div className="flex items-center justify-between mb-4">
            <h3 className="text-sm font-semibold text-zinc-50">Suggested Settlements</h3>
            {currentUser && hasDebtsToSettle && (
              <button
                onClick={() => setShowSettlements(true)}
                className="px-3 py-1 bg-blue-600 hover:bg-blue-700 text-xs text-white rounded-md transition-all duration-200 flex items-center space-x-1"
              >
                <CreditCard className="w-3 h-3" />
                <span>Settle Up</span>
              </button>
            )}
          </div>
          <div className="space-y-3">
            {simplifiedDebts.map((debt, index) => {
              const fromUser = users.find(u => u.id === debt.from)
              const toUser = users.find(u => u.id === debt.to)
              
              return (
                <div key={index} className="flex items-center justify-between p-3 bg-zinc-800 rounded-lg">
                  <div className="flex items-center space-x-3">
                    <div className="w-8 h-8 bg-zinc-700 rounded-full flex items-center justify-center">
                      <span className="text-xs font-medium text-zinc-300">
                        {fromUser?.name.charAt(0).toUpperCase()}
                      </span>
                    </div>
                    <span className="text-xs text-zinc-300">→</span>
                    <div className="w-8 h-8 bg-zinc-700 rounded-full flex items-center justify-center">
                      <span className="text-xs font-medium text-zinc-300">
                        {toUser?.name.charAt(0).toUpperCase()}
                      </span>
                    </div>
                  </div>
                  
                  <div className="text-right">
                    <p className="text-xs text-zinc-400">
                      {fromUser?.name} pays {toUser?.name}
                    </p>
                    <p className="text-xs font-medium text-blue-400">
                      {formatCurrency(debt.amount, currency)}
                    </p>
                  </div>
                </div>
              )
            })}
          </div>
          
          <div className="mt-4 p-3 bg-zinc-800 rounded-lg">
            <p className="text-xs text-zinc-400">
              💡 Complete {simplifiedDebts.length} transaction{simplifiedDebts.length !== 1 ? 's' : ''} to settle all debts
            </p>
          </div>
        </div>
      )}

      {/* All Settled State */}
      {expenses.length > 0 && simplifiedDebts.length === 0 && (
        <div className="bg-zinc-900 border border-zinc-800 rounded-xl p-6 text-center">
          <div className="text-2xl mb-3">✅</div>
          <h3 className="text-xs font-medium text-zinc-300 mb-2">All settled up!</h3>
          <p className="text-xs text-zinc-500">
            Everyone in this group is squared away
          </p>
        </div>
      )}
      
      {/* Settlement Manager Modal */}
      {showSettlements && currentUser && (
        <SettlementManager
          group={group}
          userOwes={userOwes.map(debt => ({ to: debt.to, amount: debt.amount }))}
          userIsOwed={userIsOwed.map(debt => ({ from: debt.from, amount: debt.amount }))}
          onClose={() => setShowSettlements(false)}
        />
      )}
    </div>
  )
}
