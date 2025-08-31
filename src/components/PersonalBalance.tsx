'use client'
import { useQuery } from '@tanstack/react-query'
import { ArrowUpRight, ArrowDownLeft, DollarSign, Users } from 'lucide-react'
import { Group, User, Expense } from '@/types'
import { expenseStorage, userStorage, formatCurrency } from '@/utils/localStorage'
import { calculateGroupBalancesWithSettlements, simplifyDebts } from '@/utils/calculations'

interface PersonalBalanceProps {
  group: Group
}

const fetchGroupData = async (groupId: string, group: Group) => {
  await new Promise(resolve => setTimeout(resolve, 200))
  
  const expenses = expenseStorage.getExpensesByGroup(groupId)
  const allUsers = userStorage.getAllUsers()
  const groupMembers = allUsers.filter(user => group.members.includes(user.id))
  
  return { expenses, users: groupMembers }
}

export default function PersonalBalance({ group }: PersonalBalanceProps) {
  const currentUser = userStorage.getCurrentUser()
  
  const { data, isLoading } = useQuery({
    queryKey: ['groupBalances', group.id],
    queryFn: () => fetchGroupData(group.id, group),
  })

  if (isLoading || !data || !currentUser) {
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
  
  const totalExpenses = expenses.reduce((sum, expense) => sum + Math.abs(expense.amount), 0)
  const currency = group.currency

  // Find current user's balance
  const userBalance = balances.find(b => b.userId === currentUser.id)
  const userOwes = simplifiedDebts.filter(debt => debt.from === currentUser.id)
  const userIsOwed = simplifiedDebts.filter(debt => debt.to === currentUser.id)
  
  const totalOwes = userOwes.reduce((sum, debt) => sum + debt.amount, 0)
  const totalOwed = userIsOwed.reduce((sum, debt) => sum + debt.amount, 0)
  const netBalance = totalOwed - totalOwes
  console.log(balances);

  return (
    <div className="space-y-6">
      {/* Overall Balance Summary */}
      <div className="bg-zinc-900 border border-zinc-800 rounded-xl p-6">
        <div className="flex items-center space-x-2 mb-4">
          <DollarSign className="w-4 h-4 text-zinc-400" />
          <h3 className="text-sm font-semibold text-zinc-50">Your Balance</h3>
        </div>
        
        <div className="text-center">
          {Math.abs(netBalance) <= 0.01 ? (
            <div>
              <p className="text-2xl font-bold text-green-400 mb-1">
                {formatCurrency(0, currency)}
              </p>
              <p className="text-xs text-zinc-500">You&apos;re all settled up! ✨</p>
            </div>
          ) : netBalance > 0 ? (
            <div>
              <p className="text-2xl font-bold text-green-400 mb-1">
                +{formatCurrency(netBalance, currency)}
              </p>
              <p className="text-xs text-zinc-400">You&apos;re owed overall</p>
            </div>
          ) : (
            <div>
              <p className="text-2xl font-bold text-red-400 mb-1">
                -{formatCurrency(Math.abs(netBalance), currency)}
              </p>
              <p className="text-xs text-zinc-400">You owe overall</p>
            </div>
          )}
        </div>

        <div className="grid grid-cols-2 gap-4 mt-4 pt-4 border-t border-zinc-800">
          <div className="text-center">
            <p className="text-xs text-zinc-500">Total Expenses</p>
            <p className="text-xs font-medium text-zinc-300">
              {formatCurrency(totalExpenses, currency)}
            </p>
          </div>
          <div className="text-center">
            <p className="text-xs text-zinc-500">Transactions</p>
            <p className="text-xs font-medium text-zinc-300">{expenses.length}</p>
          </div>
        </div>
      </div>

      {/* You Owe Section */}
      {userOwes.length > 0 && (
        <div className="w-fit bg-zinc-900 border border-zinc-800 rounded-xl p-6">
          <div className="flex items-center space-x-2 mb-4">
            <ArrowUpRight className="w-4 h-4 text-red-400" />
            <h3 className="text-sm font-semibold text-zinc-50">You Owe</h3>
          </div>
          
          <div className="space-y-3">
            {userOwes.map((debt, index) => {
              const toUser = users.find(u => u.id === debt.to)
              return (
                <div key={index} className="flex items-center justify-between p-3 bg-zinc-800 rounded-lg border-l-4 border-red-500">
                  <div className="flex items-center space-x-3">
                    <div className="w-8 h-8 bg-zinc-700 rounded-full flex items-center justify-center">
                      <span className="text-xs font-medium text-zinc-300">
                        {toUser?.name.charAt(0).toUpperCase()}
                      </span>
                    </div>
                    <div>
                      <p className="text-xs font-medium text-zinc-50">{toUser?.name}</p>
                      <p className="text-xs text-zinc-500">{toUser?.email}</p>
                    </div>
                  </div>
                  <div className="text-right">
                    <p className="text-xs font-bold text-red-400">
                      {formatCurrency(debt.amount, currency)}
                    </p>
                  </div>
                </div>
              )
            })}
          </div>
          
          <div className="mt-4 p-3 bg-red-950 bg-opacity-30 rounded-lg border border-red-900">
            <p className="text-xs text-red-300">
              💳 Total you owe: <span className="font-semibold">{formatCurrency(totalOwes, currency)}</span>
            </p>
          </div>
        </div>
      )}

      {/* You Are Owed Section */}
      {userIsOwed.length > 0 && (
        <div className="w-fit bg-zinc-900 border border-zinc-800 rounded-xl p-6">
          <div className="flex items-center space-x-2 mb-4">
            <ArrowDownLeft className="w-4 h-4 text-green-400" />
            <h3 className="text-sm font-semibold text-zinc-50">You Are Owed</h3>
          </div>
          
          <div className="space-y-3">
            {userIsOwed.map((debt, index) => {
              const fromUser = users.find(u => u.id === debt.from)
              return (
                <div key={index} className="flex items-center justify-between p-3 bg-zinc-800 rounded-lg border-l-4 border-green-500">
                  <div className="flex items-center space-x-3">
                    <div className="w-8 h-8 bg-zinc-700 rounded-full flex items-center justify-center">
                      <span className="text-xs font-medium text-zinc-300">
                        {fromUser?.name.charAt(0).toUpperCase()}
                      </span>
                    </div>
                    <div>
                      <p className="text-xs font-medium text-zinc-50">{fromUser?.name}</p>
                      <p className="text-xs text-zinc-500">{fromUser?.email}</p>
                    </div>
                  </div>
                  <div className="text-right">
                    <p className="text-xs font-bold text-green-400">
                      {formatCurrency(debt.amount, currency)}
                    </p>
                  </div>
                </div>
              )
            })}
          </div>
          
          <div className="mt-4 p-3 bg-green-950 bg-opacity-30 rounded-lg border border-green-900">
            <p className="text-xs text-green-300">
              💰 Total owed to you: <span className="font-semibold">{formatCurrency(totalOwed, currency)}</span>
            </p>
          </div>
        </div>
      )}

      {/* All Settled State */}
      {userOwes.length === 0 && userIsOwed.length === 0 && expenses.length > 0 && (
        <div className="bg-zinc-900 border border-zinc-800 rounded-xl p-8 text-center">
          <div className="text-2xl mb-3">🎉</div>
          <h3 className="text-xs font-medium text-zinc-300 mb-2">You&apos;re all settled up!</h3>
          <p className="text-xs text-zinc-500">
            No outstanding debts in this group
          </p>
        </div>
      )}

      {/* No Expenses State */}
      {expenses.length === 0 && (
        <div className="bg-zinc-900 border border-zinc-800 rounded-xl p-8 text-center">
          <Users className="w-8 h-8 text-zinc-600 mx-auto mb-3" />
          <h3 className="text-xs font-medium text-zinc-300 mb-2">No expenses yet</h3>
          <p className="text-xs text-zinc-500">
            Add some expenses to see your balance
          </p>
        </div>
      )}
    </div>
  )
}
