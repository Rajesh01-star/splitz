'use client'
import { useState } from 'react'
import { useForm } from 'react-hook-form'
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import { Group, Expense, ExpenseCategory, EXPENSE_CATEGORIES, CURRENCIES } from '@/types'
import { expenseStorage, userStorage, generateId, formatCurrency } from '@/utils/localStorage'
import ExpenseEditor from './ExpenseEditor'
import PersonalBalance from './PersonalBalance'

interface ExpenseFormData {
  description: string
  amount: number
  paidBy: string
  participants: string[]
  splitType: 'equal' | 'percentage' | 'shares' | 'custom'
  category: ExpenseCategory
  date: string
}

interface ExpenseManagerProps {
  group: Group
}

const fetchExpenses = async (groupId: string): Promise<Expense[]> => {
  await new Promise(resolve => setTimeout(resolve, 200))
  return expenseStorage.getExpensesByGroup(groupId)
}

const createExpense = async (data: ExpenseFormData, group: Group): Promise<Expense> => {
  await new Promise(resolve => setTimeout(resolve, 300))
  
  const expense: Expense = {
    id: generateId(),
    groupId: group.id,
    description: data.description,
    amount: data.amount,
    currency: group.currency,
    paidBy: data.paidBy,
    participants: data.participants,
    splitType: data.splitType,
    splitData: { equal: data.splitType === 'equal' },
    category: data.category,
    date: data.date,
    createdAt: new Date().toISOString(),
    updatedAt: new Date().toISOString(),
  }
  
  expenseStorage.saveExpense(expense)
  return expense
}

export default function ExpenseManager({ group }: ExpenseManagerProps) {
  const [showAddForm, setShowAddForm] = useState(false)
  const [editingExpense, setEditingExpense] = useState<Expense | null>(null)
  const queryClient = useQueryClient()
  const allUsers = userStorage.getAllUsers()
  const groupMembers = allUsers.filter(user => group.members.includes(user.id))
  const currentUser = userStorage.getCurrentUser()
  
  const { register, handleSubmit, reset, watch, setValue, formState: { errors } } = useForm<ExpenseFormData>({
    defaultValues: {
      date: new Date().toISOString().split('T')[0],
      splitType: 'equal',
      category: 'other',
      paidBy: currentUser?.id || '',
      participants: group.members,
    }
  })

  const { data: expenses = [], isLoading } = useQuery({
    queryKey: ['expenses', group.id],
    queryFn: () => fetchExpenses(group.id),
  })

  const createExpenseMutation = useMutation({
    mutationFn: (data: ExpenseFormData) => createExpense(data, group),
    onSuccess: (newExpense) => {
      queryClient.invalidateQueries({ queryKey: ['expenses', group.id] })
      queryClient.invalidateQueries({ queryKey: ['groupBalances', group.id] })
      setShowAddForm(false)
      reset({
        date: new Date().toISOString().split('T')[0],
        splitType: 'equal',
        category: 'other',
        paidBy: currentUser?.id || '',
        participants: group.members,
      })
      
      // Success notification
      const notification = document.createElement('div')
      notification.className = 'fixed top-4 right-4 bg-green-600 text-white text-xs px-4 py-2 rounded-lg shadow-lg z-50'
      notification.textContent = `Expense "${newExpense.description}" added!`
      document.body.appendChild(notification)
      
      setTimeout(() => {
        document.body.removeChild(notification)
      }, 3000)
    },
  })

  const deleteExpenseMutation = useMutation({
    mutationFn: async (expenseId: string) => {
      await new Promise(resolve => setTimeout(resolve, 200))
      expenseStorage.deleteExpense(expenseId)
      return expenseId
    },
    onSuccess: (expenseId, variables) => {
      queryClient.invalidateQueries({ queryKey: ['expenses', group.id] })
      queryClient.invalidateQueries({ queryKey: ['groupBalances', group.id] })
      
      const notification = document.createElement('div')
      notification.className = 'fixed top-4 right-4 bg-red-600 text-white text-xs px-4 py-2 rounded-lg shadow-lg z-50'
      notification.textContent = 'Expense deleted!'
      document.body.appendChild(notification)
      
      setTimeout(() => {
        document.body.removeChild(notification)
      }, 3000)
    },
  })

  const onSubmit = (data: ExpenseFormData) => {
    createExpenseMutation.mutate(data)
  }

  const watchedParticipants = watch('participants')
  const currency = CURRENCIES.find(c => c.code === group.currency)

  if (isLoading) {
    return (
      <div className="bg-zinc-900 border border-zinc-800 rounded-xl p-6">
        <div className="flex items-center justify-center space-x-2">
          <div className="w-2 h-2 bg-zinc-600 rounded-full animate-pulse"></div>
          <div className="w-2 h-2 bg-zinc-600 rounded-full animate-pulse" style={{animationDelay: '0.2s'}}></div>
          <div className="w-2 h-2 bg-zinc-600 rounded-full animate-pulse" style={{animationDelay: '0.4s'}}></div>
        </div>
        <p className="text-xs text-zinc-400 text-center mt-3">Loading expenses...</p>
      </div>
    )
  }

  return (
    <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
      {/* Main Content - Expenses */}
      <div className="lg:col-span-2 space-y-6">
        <div className="flex items-center justify-between">
          <h2 className="text-sm font-semibold text-zinc-50">Expenses</h2>
          <button
            onClick={() => setShowAddForm(!showAddForm)}
            className="px-3 py-1.5 bg-blue-600 hover:bg-blue-700 text-xs font-medium text-white rounded-lg transition-all duration-200"
          >
            {showAddForm ? 'Cancel' : '+ Add Expense'}
          </button>
        </div>

      {showAddForm && (
        <div className="bg-zinc-900 border border-zinc-800 rounded-xl p-6">
          <h3 className="text-xs font-medium text-zinc-300 mb-4">Add New Expense</h3>
          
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
                Split between
              </label>
              <div className="space-y-2">
                {groupMembers.map(user => (
                  <label key={user.id} className="flex items-center space-x-2">
                    <input
                      type="checkbox"
                      value={user.id}
                      {...register('participants')}
                      defaultChecked={true}
                      className="w-3 h-3 bg-zinc-800 border border-zinc-700 rounded text-blue-600 focus:ring-blue-500 focus:ring-1"
                    />
                    <span className="text-xs text-zinc-300">{user.name}</span>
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

            <div className="flex space-x-3 pt-2">
              <button
                type="submit"
                disabled={createExpenseMutation.isPending}
                className="flex-1 py-2 px-4 bg-blue-600 hover:bg-blue-700 disabled:bg-zinc-700 disabled:text-zinc-500 text-xs font-medium text-white rounded-lg transition-all duration-200"
              >
                {createExpenseMutation.isPending ? 'Adding...' : 'Add Expense'}
              </button>
              <button
                type="button"
                onClick={() => setShowAddForm(false)}
                className="px-4 py-2 bg-zinc-700 hover:bg-zinc-600 text-xs font-medium text-zinc-300 rounded-lg transition-all duration-200"
              >
                Cancel
              </button>
            </div>
          </form>
        </div>
      )}

      {/* Expenses List */}
      {expenses.length === 0 ? (
        <div className="bg-zinc-900 border border-zinc-800 rounded-xl p-8 text-center">
          <div className="text-2xl mb-3">💸</div>
          <h3 className="text-xs font-medium text-zinc-300 mb-2">No expenses yet</h3>
          <p className="text-xs text-zinc-500 mb-4">
            Add your first expense to start tracking
          </p>
          <button
            onClick={() => setShowAddForm(true)}
            className="px-4 py-2 bg-blue-600 hover:bg-blue-700 text-xs font-medium text-white rounded-lg transition-all duration-200"
          >
            Add First Expense
          </button>
        </div>
      ) : (
        <div className="bg-zinc-900 border border-zinc-800 rounded-xl p-6">
          <h3 className="text-sm font-semibold text-zinc-50 mb-4">Recent Expenses</h3>
          <div className="space-y-3">
            {expenses
              .sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime())
              .map(expense => {
                const paidByUser = groupMembers.find(u => u.id === expense.paidBy)
                const category = EXPENSE_CATEGORIES.find(c => c.value === expense.category)
                
                return (
                  <div key={expense.id} className="flex items-center justify-between p-3 bg-zinc-800 rounded-lg group">
                    <div className="flex items-center space-x-3 flex-1">
                      <div className="text-sm">{category?.icon}</div>
                      <div className="flex-1">
                        <p className="text-xs font-medium text-zinc-50">{expense.description}</p>
                        <p className="text-xs text-zinc-400">
                          Paid by {paidByUser?.name} • {expense.participants.length} people
                        </p>
                        <p className="text-xs text-zinc-500">
                          {new Date(expense.date).toLocaleDateString()}
                        </p>
                      </div>
                    </div>
                    
                    <div className="flex items-center space-x-3">
                      <div className="text-right">
                        <p className="text-xs font-medium text-zinc-50">
                          {formatCurrency(expense.amount, expense.currency)}
                        </p>
                        <p className="text-xs text-zinc-400 capitalize">
                          {expense.splitType} split
                        </p>
                      </div>
                      
                      {/* Action buttons - shown on hover */}
                      <div className="flex space-x-1 opacity-0 group-hover:opacity-100 transition-opacity duration-200">
                        <button
                          onClick={() => setEditingExpense(expense)}
                          className="p-1 bg-zinc-700 hover:bg-zinc-600 text-zinc-300 hover:text-zinc-200 rounded transition-all duration-200"
                          title="Edit expense"
                        >
                          ✏️
                        </button>
                        <button
                          onClick={() => {
                            if (confirm(`Delete expense "${expense.description}"?`)) {
                              deleteExpenseMutation.mutate(expense.id)
                            }
                          }}
                          disabled={deleteExpenseMutation.isPending}
                          className="p-1 bg-zinc-700 hover:bg-red-600 text-zinc-300 hover:text-white rounded transition-all duration-200 disabled:opacity-50"
                          title="Delete expense"
                        >
                          🗑️
                        </button>
                      </div>
                    </div>
                  </div>
                )
              })}
          </div>
        </div>
      )}
      </div>

      {/* Sidebar - Personal Balance */}
      <div className="lg:col-span-1">
        <PersonalBalance group={group} />
      </div>

      {/* Expense Editor Modal */}
      {editingExpense && (
        <ExpenseEditor
          expense={editingExpense}
          group={group}
          onClose={() => setEditingExpense(null)}
          onSaved={() => {
            queryClient.invalidateQueries({ queryKey: ['expenses', group.id] })
            queryClient.invalidateQueries({ queryKey: ['groupBalances', group.id] })
          }}
        />
      )}
    </div>
  )
}
