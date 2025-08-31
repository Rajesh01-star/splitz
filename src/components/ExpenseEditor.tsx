'use client'
import { useState, useEffect } from 'react'
import { useForm } from 'react-hook-form'
import { useMutation, useQueryClient } from '@tanstack/react-query'
import { Group, Expense, ExpenseCategory, EXPENSE_CATEGORIES, CURRENCIES } from '@/types'
import { expenseStorage, userStorage, formatCurrency } from '@/utils/localStorage'
import { validateSplitData } from '@/utils/calculations'

interface ExpenseFormData {
  description: string
  amount: number
  paidBy: string
  participants: string[]
  splitType: 'equal' | 'percentage' | 'shares' | 'custom'
  category: ExpenseCategory
  date: string
  percentages?: { [userId: string]: number }
  shares?: { [userId: string]: number }
  customAmounts?: { [userId: string]: number }
}

interface ExpenseEditorProps {
  expense: Expense
  group: Group
  onClose: () => void
  onSaved: () => void
}

export default function ExpenseEditor({ expense, group, onClose, onSaved }: ExpenseEditorProps) {
  const [splitDetails, setSplitDetails] = useState<any>({})
  const queryClient = useQueryClient()
  
  const allUsers = userStorage.getAllUsers()
  const groupMembers = allUsers.filter(user => group.members.includes(user.id))
  const currency = CURRENCIES.find(c => c.code === group.currency)

  const { register, handleSubmit, watch, setValue, reset, formState: { errors } } = useForm<ExpenseFormData>({
    defaultValues: {
      description: expense.description,
      amount: expense.amount,
      paidBy: expense.paidBy,
      participants: expense.participants,
      splitType: expense.splitType,
      category: expense.category,
      date: expense.date,
    }
  })

  const watchedSplitType = watch('splitType')
  const watchedParticipants = watch('participants')
  const watchedAmount = watch('amount')

  // Initialize split details based on existing expense
  useEffect(() => {
    if (expense.splitData) {
      setSplitDetails(expense.splitData)
      if (expense.splitData.percentages) {
        Object.entries(expense.splitData.percentages).forEach(([userId, percentage]) => {
          setValue(`percentages.${userId}` as any, percentage)
        })
      }
      if (expense.splitData.shares) {
        Object.entries(expense.splitData.shares).forEach(([userId, shares]) => {
          setValue(`shares.${userId}` as any, shares)
        })
      }
      if (expense.splitData.customAmounts) {
        Object.entries(expense.splitData.customAmounts).forEach(([userId, amount]) => {
          setValue(`customAmounts.${userId}` as any, amount)
        })
      }
    }
  }, [expense, setValue])

  const updateExpenseMutation = useMutation({
    mutationFn: async (data: ExpenseFormData): Promise<Expense> => {
      await new Promise(resolve => setTimeout(resolve, 300))
      
      let splitData: any = { equal: data.splitType === 'equal' }
      
      if (data.splitType === 'percentage' && data.percentages) {
        splitData = { percentages: data.percentages }
      } else if (data.splitType === 'shares' && data.shares) {
        splitData = { shares: data.shares }
      } else if (data.splitType === 'custom' && data.customAmounts) {
        splitData = { customAmounts: data.customAmounts }
      }
      
      const updatedExpense: Expense = {
        ...expense,
        description: data.description,
        amount: data.amount,
        paidBy: data.paidBy,
        participants: data.participants,
        splitType: data.splitType,
        splitData,
        category: data.category,
        date: data.date,
        updatedAt: new Date().toISOString(),
      }
      
      // Validate split data
      const validation = validateSplitData(updatedExpense)
      if (!validation.isValid) {
        throw new Error(validation.error)
      }
      
      expenseStorage.saveExpense(updatedExpense)
      return updatedExpense
    },
    onSuccess: (updatedExpense) => {
      queryClient.invalidateQueries({ queryKey: ['expenses', group.id] })
      queryClient.invalidateQueries({ queryKey: ['groupBalances', group.id] })
      onSaved()
      onClose()
      
      const notification = document.createElement('div')
      notification.className = 'fixed top-4 right-4 bg-green-600 text-white text-xs px-4 py-2 rounded-lg shadow-lg z-50'
      notification.textContent = `Expense "${updatedExpense.description}" updated!`
      document.body.appendChild(notification)
      
      setTimeout(() => {
        document.body.removeChild(notification)
      }, 3000)
    },
    onError: (error: Error) => {
      const notification = document.createElement('div')
      notification.className = 'fixed top-4 right-4 bg-red-600 text-white text-xs px-4 py-2 rounded-lg shadow-lg z-50'
      notification.textContent = error.message
      document.body.appendChild(notification)
      
      setTimeout(() => {
        document.body.removeChild(notification)
      }, 3000)
    }
  })

  const onSubmit = (data: ExpenseFormData) => {
    // Build split data based on split type
    if (data.splitType === 'percentage') {
      data.percentages = {}
      data.participants.forEach(userId => {
        const percentage = splitDetails[`percentage_${userId}`] || 0
        data.percentages![userId] = percentage
      })
    } else if (data.splitType === 'shares') {
      data.shares = {}
      data.participants.forEach(userId => {
        const shares = splitDetails[`shares_${userId}`] || 1
        data.shares![userId] = shares
      })
    } else if (data.splitType === 'custom') {
      data.customAmounts = {}
      data.participants.forEach(userId => {
        const amount = splitDetails[`custom_${userId}`] || 0
        data.customAmounts![userId] = amount
      })
    }
    
    updateExpenseMutation.mutate(data)
  }

  const handleSplitDetailChange = (key: string, value: number) => {
    setSplitDetails({ ...splitDetails, [key]: value })
  }

  return (
    <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50 overflow-y-auto">
      <div className="bg-zinc-900 border border-zinc-800 rounded-xl p-6 max-w-2xl w-full mx-4 my-8">
        <div className="flex items-center justify-between mb-6">
          <h2 className="text-sm font-semibold text-zinc-50">Edit Expense</h2>
          <button
            onClick={onClose}
            className="text-zinc-400 hover:text-zinc-300 text-xs"
          >
            ✕
          </button>
        </div>

        <form onSubmit={handleSubmit(onSubmit)} className="space-y-4">
          <div className="grid grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-medium text-zinc-300 mb-2">
                Description *
              </label>
              <input
                {...register('description', { required: 'Description is required' })}
                type="text"
                className="w-full px-3 py-2 bg-zinc-800 border border-zinc-700 rounded-lg text-xs text-zinc-50 placeholder-zinc-500 focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-transparent transition-all duration-200"
                placeholder="e.g., Dinner at restaurant"
              />
              {errors.description && (
                <p className="text-xs text-red-400 mt-1">{errors.description.message}</p>
              )}
            </div>

            <div>
              <label className="block text-xs font-medium text-zinc-300 mb-2">
                Amount ({currency?.symbol}) *
              </label>
              <input
                {...register('amount', { 
                  required: 'Amount is required',
                  min: { value: 0.01, message: 'Amount must be greater than 0' }
                })}
                type="number"
                step="0.01"
                className="w-full px-3 py-2 bg-zinc-800 border border-zinc-700 rounded-lg text-xs text-zinc-50 placeholder-zinc-500 focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-transparent transition-all duration-200"
                placeholder="0.00"
              />
              {errors.amount && (
                <p className="text-xs text-red-400 mt-1">{errors.amount.message}</p>
              )}
            </div>
          </div>

          <div className="grid grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-medium text-zinc-300 mb-2">
                Paid by *
              </label>
              <select
                {...register('paidBy', { required: 'Payer is required' })}
                className="w-full px-3 py-2 bg-zinc-800 border border-zinc-700 rounded-lg text-xs text-zinc-50 focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-transparent transition-all duration-200"
              >
                {groupMembers.map(user => (
                  <option key={user.id} value={user.id}>
                    {user.name}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-xs font-medium text-zinc-300 mb-2">
                Category
              </label>
              <select
                {...register('category')}
                className="w-full px-3 py-2 bg-zinc-800 border border-zinc-700 rounded-lg text-xs text-zinc-50 focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-transparent transition-all duration-200"
              >
                {EXPENSE_CATEGORIES.map(cat => (
                  <option key={cat.value} value={cat.value}>
                    {cat.icon} {cat.label}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div>
            <label className="block text-xs font-medium text-zinc-300 mb-2">
              Date
            </label>
            <input
              {...register('date')}
              type="date"
              className="w-full px-3 py-2 bg-zinc-800 border border-zinc-700 rounded-lg text-xs text-zinc-50 focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-transparent transition-all duration-200"
            />
          </div>

          <div>
            <label className="block text-xs font-medium text-zinc-300 mb-2">
              Split between ({watchedParticipants?.length || 0} people)
            </label>
            <div className="space-y-2 max-h-32 overflow-y-auto">
              {groupMembers.map(user => (
                <label key={user.id} className="flex items-center space-x-2">
                  <input
                    type="checkbox"
                    value={user.id}
                    {...register('participants')}
                    className="w-3 h-3 bg-zinc-800 border border-zinc-700 rounded text-blue-600 focus:ring-blue-500 focus:ring-1"
                  />
                  <div className="flex items-center space-x-2">
                    <div className="w-4 h-4 bg-zinc-700 rounded-full flex items-center justify-center">
                      <span className="text-xs font-medium text-zinc-300">
                        {user.name.charAt(0).toUpperCase()}
                      </span>
                    </div>
                    <span className="text-xs text-zinc-300">{user.name}</span>
                  </div>
                </label>
              ))}
            </div>
          </div>

          <div>
            <label className="block text-xs font-medium text-zinc-300 mb-2">
              Split type
            </label>
            <select
              {...register('splitType')}
              className="w-full px-3 py-2 bg-zinc-800 border border-zinc-700 rounded-lg text-xs text-zinc-50 focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-transparent transition-all duration-200"
            >
              <option value="equal">Split equally</option>
              <option value="percentage">By percentage</option>
              <option value="shares">By shares</option>
              <option value="custom">Custom amounts</option>
            </select>
          </div>

          {/* Advanced Split Options */}
          {watchedSplitType === 'percentage' && watchedParticipants && (
            <div className="bg-zinc-800 rounded-lg p-4">
              <h4 className="text-xs font-medium text-zinc-300 mb-3">Percentage Split</h4>
              <div className="space-y-2">
                {watchedParticipants.map((userId: string) => {
                  const user = groupMembers.find(u => u.id === userId)
                  if (!user) return null
                  return (
                    <div key={userId} className="flex items-center space-x-2">
                      <div className="flex items-center space-x-2 flex-1">
                        <div className="w-4 h-4 bg-zinc-700 rounded-full flex items-center justify-center">
                          <span className="text-xs font-medium text-zinc-300">
                            {user.name.charAt(0).toUpperCase()}
                          </span>
                        </div>
                        <span className="text-xs text-zinc-300">{user.name}</span>
                      </div>
                      <input
                        type="number"
                        min="0"
                        max="100"
                        step="0.1"
                        defaultValue={expense.splitData?.percentages?.[userId] || 0}
                        onChange={(e) => handleSplitDetailChange(`percentage_${userId}`, parseFloat(e.target.value) || 0)}
                        className="w-16 px-2 py-1 bg-zinc-700 border border-zinc-600 rounded text-xs text-zinc-50 focus:outline-none focus:ring-1 focus:ring-blue-500"
                      />
                      <span className="text-xs text-zinc-400">%</span>
                    </div>
                  )
                })}
              </div>
            </div>
          )}

          {watchedSplitType === 'shares' && watchedParticipants && (
            <div className="bg-zinc-800 rounded-lg p-4">
              <h4 className="text-xs font-medium text-zinc-300 mb-3">Share Split</h4>
              <div className="space-y-2">
                {watchedParticipants.map((userId: string) => {
                  const user = groupMembers.find(u => u.id === userId)
                  if (!user) return null
                  return (
                    <div key={userId} className="flex items-center space-x-2">
                      <div className="flex items-center space-x-2 flex-1">
                        <div className="w-4 h-4 bg-zinc-700 rounded-full flex items-center justify-center">
                          <span className="text-xs font-medium text-zinc-300">
                            {user.name.charAt(0).toUpperCase()}
                          </span>
                        </div>
                        <span className="text-xs text-zinc-300">{user.name}</span>
                      </div>
                      <input
                        type="number"
                        min="1"
                        step="1"
                        defaultValue={expense.splitData?.shares?.[userId] || 1}
                        onChange={(e) => handleSplitDetailChange(`shares_${userId}`, parseInt(e.target.value) || 1)}
                        className="w-16 px-2 py-1 bg-zinc-700 border border-zinc-600 rounded text-xs text-zinc-50 focus:outline-none focus:ring-1 focus:ring-blue-500"
                      />
                      <span className="text-xs text-zinc-400">shares</span>
                    </div>
                  )
                })}
              </div>
            </div>
          )}

          {watchedSplitType === 'custom' && watchedParticipants && (
            <div className="bg-zinc-800 rounded-lg p-4">
              <h4 className="text-xs font-medium text-zinc-300 mb-3">Custom Amounts</h4>
              <div className="space-y-2">
                {watchedParticipants.map((userId: string) => {
                  const user = groupMembers.find(u => u.id === userId)
                  if (!user) return null
                  return (
                    <div key={userId} className="flex items-center space-x-2">
                      <div className="flex items-center space-x-2 flex-1">
                        <div className="w-4 h-4 bg-zinc-700 rounded-full flex items-center justify-center">
                          <span className="text-xs font-medium text-zinc-300">
                            {user.name.charAt(0).toUpperCase()}
                          </span>
                        </div>
                        <span className="text-xs text-zinc-300">{user.name}</span>
                      </div>
                      <span className="text-xs text-zinc-400">{currency?.symbol}</span>
                      <input
                        type="number"
                        min="0"
                        step="0.01"
                        defaultValue={expense.splitData?.customAmounts?.[userId] || 0}
                        onChange={(e) => handleSplitDetailChange(`custom_${userId}`, parseFloat(e.target.value) || 0)}
                        className="w-20 px-2 py-1 bg-zinc-700 border border-zinc-600 rounded text-xs text-zinc-50 focus:outline-none focus:ring-1 focus:ring-blue-500"
                      />
                    </div>
                  )
                })}
              </div>
            </div>
          )}

          <div className="flex space-x-3 pt-4">
            <button
              type="submit"
              disabled={updateExpenseMutation.isPending}
              className="flex-1 py-2 px-4 bg-blue-600 hover:bg-blue-700 disabled:bg-zinc-700 disabled:text-zinc-500 text-xs font-medium text-white rounded-lg transition-all duration-200"
            >
              {updateExpenseMutation.isPending ? 'Saving...' : 'Save Changes'}
            </button>
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 bg-zinc-700 hover:bg-zinc-600 text-xs font-medium text-zinc-300 rounded-lg transition-all duration-200"
            >
              Cancel
            </button>
          </div>
        </form>
      </div>
    </div>
  )
}
