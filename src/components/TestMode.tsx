'use client'
import { useState } from 'react'
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import { User } from '@/types'
import { userStorage, generateId } from '@/utils/localStorage'

const MOCK_USERS = [
  { name: 'Alice Johnson', email: 'alice@demo.com' },
  { name: 'Bob Smith', email: 'bob@demo.com' },
  { name: 'Carol Brown', email: 'carol@demo.com' },
  { name: 'David Wilson', email: 'david@demo.com' },
  { name: 'Eve Davis', email: 'eve@demo.com' },
]

interface TestModeProps {
  onClose: () => void
}

export default function TestMode({ onClose }: TestModeProps) {
  const [selectedUserId, setSelectedUserId] = useState<string>('')
  const queryClient = useQueryClient()

  const { data: allUsers = [] } = useQuery({
    queryKey: ['allUsers'],
    queryFn: () => userStorage.getAllUsers(),
  })

  const { data: currentUser } = useQuery({
    queryKey: ['currentUser'],
    queryFn: () => userStorage.getCurrentUser(),
  })

  const createMockUsersMutation = useMutation({
    mutationFn: async () => {
      const existingUsers = userStorage.getAllUsers()
      const newUsers: User[] = []
      
      MOCK_USERS.forEach(mockUser => {
        const exists = existingUsers.find(u => u.email === mockUser.email)
        if (!exists) {
          const user: User = {
            id: generateId(),
            name: mockUser.name,
            email: mockUser.email,
            createdAt: new Date().toISOString(),
          }
          userStorage.saveCurrentUser(user) // This also adds to allUsers
          newUsers.push(user)
        }
      })
      
      return newUsers
    },
    onSuccess: (newUsers) => {
      queryClient.invalidateQueries({ queryKey: ['allUsers'] })
      
      const notification = document.createElement('div')
      notification.className = 'fixed top-4 right-4 bg-green-600 text-white text-xs px-4 py-2 rounded-lg shadow-lg z-50'
      notification.textContent = `${newUsers.length} test users created!`
      document.body.appendChild(notification)
      
      setTimeout(() => {
        document.body.removeChild(notification)
      }, 3000)
    }
  })

  const switchUserMutation = useMutation({
    mutationFn: async (userId: string) => {
      const user = allUsers.find(u => u.id === userId)
      if (user) {
        userStorage.saveCurrentUser(user)
        return user
      }
      throw new Error('User not found')
    },
    onSuccess: (user) => {
      queryClient.invalidateQueries({ queryKey: ['currentUser'] })
      queryClient.invalidateQueries({ queryKey: ['userProfile'] })
      
      const notification = document.createElement('div')
      notification.className = 'fixed top-4 right-4 bg-blue-600 text-white text-xs px-4 py-2 rounded-lg shadow-lg z-50'
      notification.textContent = `Switched to ${user.name}`
      document.body.appendChild(notification)
      
      setTimeout(() => {
        document.body.removeChild(notification)
        onClose()
      }, 2000)
    }
  })

  const clearDataMutation = useMutation({
    mutationFn: async () => {
      // Clear all localStorage data
      localStorage.clear()
    },
    onSuccess: () => {
      queryClient.clear()
      
      const notification = document.createElement('div')
      notification.className = 'fixed top-4 right-4 bg-red-600 text-white text-xs px-4 py-2 rounded-lg shadow-lg z-50'
      notification.textContent = 'All data cleared! Refresh the page.'
      document.body.appendChild(notification)
      
      setTimeout(() => {
        window.location.reload()
      }, 2000)
    }
  })

  return (
    <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50">
      <div className="bg-zinc-900 border border-zinc-800 rounded-xl p-6 max-w-md w-full mx-4">
        <div className="flex items-center justify-between mb-6">
          <h2 className="text-sm font-semibold text-zinc-50">Test Mode</h2>
          <button
            onClick={onClose}
            className="text-zinc-400 hover:text-zinc-300 text-xs"
          >
            ✕
          </button>
        </div>

        <div className="space-y-4">
          <div>
            <p className="text-xs text-zinc-400 mb-3">
              Create mock users to test expense splitting functionality
            </p>
            <button
              onClick={() => createMockUsersMutation.mutate()}
              disabled={createMockUsersMutation.isPending}
              className="w-full py-2 px-4 bg-green-600 hover:bg-green-700 disabled:bg-zinc-700 text-xs font-medium text-white rounded-lg transition-all duration-200"
            >
              {createMockUsersMutation.isPending ? 'Creating...' : 'Create Test Users'}
            </button>
          </div>

          {allUsers.length > 0 && (
            <div>
              <p className="text-xs text-zinc-400 mb-3">
                Switch between users ({allUsers.length} available)
              </p>
              <div className="space-y-2 max-h-48 overflow-y-auto">
                {allUsers.map(user => (
                  <div
                    key={user.id}
                    className={`p-2 rounded-lg border cursor-pointer transition-all duration-200 ${
                      currentUser?.id === user.id
                        ? 'border-blue-500 bg-blue-500 bg-opacity-10'
                        : 'border-zinc-700 hover:border-zinc-600'
                    }`}
                    onClick={() => setSelectedUserId(user.id)}
                  >
                    <div className="flex items-center justify-between">
                      <div>
                        <p className="text-xs font-medium text-zinc-50">{user.name}</p>
                        <p className="text-xs text-zinc-400">{user.email}</p>
                      </div>
                      {currentUser?.id === user.id && (
                        <span className="text-xs text-blue-400">Current</span>
                      )}
                    </div>
                  </div>
                ))}
              </div>
              
              {selectedUserId && selectedUserId !== currentUser?.id && (
                <button
                  onClick={() => switchUserMutation.mutate(selectedUserId)}
                  disabled={switchUserMutation.isPending}
                  className="w-full mt-3 py-2 px-4 bg-blue-600 hover:bg-blue-700 disabled:bg-zinc-700 text-xs font-medium text-white rounded-lg transition-all duration-200"
                >
                  {switchUserMutation.isPending ? 'Switching...' : 'Switch User'}
                </button>
              )}
            </div>
          )}

          <div className="pt-4 border-t border-zinc-800">
            <p className="text-xs text-zinc-500 mb-2">Danger Zone</p>
            <button
              onClick={() => {
                if (confirm('This will clear all data. Are you sure?')) {
                  clearDataMutation.mutate()
                }
              }}
              disabled={clearDataMutation.isPending}
              className="w-full py-2 px-4 bg-red-600 hover:bg-red-700 disabled:bg-zinc-700 text-xs font-medium text-white rounded-lg transition-all duration-200"
            >
              {clearDataMutation.isPending ? 'Clearing...' : 'Clear All Data'}
            </button>
          </div>

          <div className="pt-2">
            <p className="text-xs text-zinc-500">
              💡 Test workflow: Create users → Switch between them → Create groups → Add expenses → Check balances
            </p>
          </div>
        </div>
      </div>
    </div>
  )
}
