'use client'
import { useState, useEffect } from 'react'
import { useQuery, useQueryClient } from '@tanstack/react-query'
import { TestTube, Download, User as UserIcon, LogOut, Scale } from 'lucide-react'
import UserForm from './UserForm'
import GroupManager from './GroupManager'
import ExpenseManager from './ExpenseManager'
import BalanceDisplay from './BalanceDisplay'
import TestMode from './TestMode'
import { Group, User } from '@/types'
import { userStorage, exportData } from '@/utils/localStorage'

type ViewType = 'profile' | 'groups' | 'expenses' | 'balances'

const fetchCurrentUser = async (): Promise<User | null> => {
  await new Promise(resolve => setTimeout(resolve, 200))
  return userStorage.getCurrentUser()
}

export default function SplitzApp() {
  const [currentView, setCurrentView] = useState<ViewType>('profile')
  const [selectedGroup, setSelectedGroup] = useState<Group | null>(null)
  const [showTestMode, setShowTestMode] = useState(false)
  const queryClient = useQueryClient()

  const { data: currentUser, isLoading } = useQuery({
    queryKey: ['currentUser'],
    queryFn: fetchCurrentUser,
  })

  // Auto-navigate to groups if user profile exists
  useEffect(() => {
    if (currentUser && currentView === 'profile') {
      setCurrentView('groups')
    }
  }, [currentUser, currentView])

  const handleSelectGroup = (group: Group) => {
    setSelectedGroup(group)
    setCurrentView('expenses')
  }

  const handleLogout = () => {
    if (confirm('Are you sure you want to logout? This will not delete your data.')) {
      // Clear React Query cache
      queryClient.clear()
      
      // Remove current user from localStorage
      localStorage.removeItem('splitz-user-profile')
      
      // Reset state
      setSelectedGroup(null)
      setCurrentView('profile')
      
      // Invalidate queries to refresh
      queryClient.invalidateQueries()
      
      // Show notification
      const notification = document.createElement('div')
      notification.className = 'fixed top-4 right-4 bg-blue-600 text-white text-xs px-4 py-2 rounded-lg shadow-lg z-50'
      notification.textContent = 'Logged out successfully'
      document.body.appendChild(notification)
      
      setTimeout(() => {
        document.body.removeChild(notification)
      }, 3000)
    }
  }

  const navigation = [
    { 
      key: 'groups' as ViewType, 
      label: 'Groups', 
      icon: <UserIcon className="w-3 h-3" />,
      disabled: !currentUser 
    },
    { 
      key: 'expenses' as ViewType, 
      label: 'Expenses', 
      icon: <Download className="w-3 h-3 rotate-45" />,
      disabled: !selectedGroup 
    },
    { 
      key: 'balances' as ViewType, 
      label: 'Balances', 
      icon: <Scale className="w-3 h-3" />,
      disabled: !selectedGroup 
    },
  ]

  if (isLoading) {
    return (
      <div className="min-h-screen bg-zinc-950 flex items-center justify-center">
        <div className="bg-zinc-900 border border-zinc-800 rounded-xl p-8">
          <div className="flex items-center justify-center space-x-2">
            <div className="w-2 h-2 bg-zinc-600 rounded-full animate-pulse"></div>
            <div className="w-2 h-2 bg-zinc-600 rounded-full animate-pulse" style={{animationDelay: '0.2s'}}></div>
            <div className="w-2 h-2 bg-zinc-600 rounded-full animate-pulse" style={{animationDelay: '0.4s'}}></div>
          </div>
          <p className="text-xs text-zinc-400 text-center mt-3">Loading app...</p>
        </div>
      </div>
    )
  }

  return (
    <div className="min-h-screen bg-zinc-950">
      {/* Header */}
      <header className="border-b border-zinc-800 bg-zinc-900">
        <div className="max-w-4xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="flex items-center justify-between h-14">
            <div className="flex items-center space-x-4">
              <h1 className="text-sm font-bold text-zinc-50">Splitz</h1>
              {selectedGroup && (
                <div className="flex items-center space-x-2">
                  <span className="text-xs text-zinc-500">•</span>
                  <span className="text-xs text-zinc-300">{selectedGroup.name}</span>
                </div>
              )}
            </div>
            
            <div className="flex items-center space-x-2">
              <button
                onClick={() => setShowTestMode(true)}
                className="p-1.5 bg-orange-600 hover:bg-orange-700 text-white rounded transition-all duration-200"
                title="Test Mode - Create mock users"
              >
                <TestTube className="w-3 h-3" />
              </button>
              {currentUser && (
                <>
                  <button
                    onClick={exportData}
                    className="p-1.5 bg-zinc-700 hover:bg-zinc-600 text-zinc-300 rounded transition-all duration-200"
                    title="Export data"
                  >
                    <Download className="w-3 h-3" />
                  </button>
                  <button
                    onClick={handleLogout}
                    className="p-1.5 bg-zinc-700 hover:bg-red-600 text-zinc-300 hover:text-white rounded transition-all duration-200"
                    title="Logout"
                  >
                    <LogOut className="w-3 h-3" />
                  </button>
                  <button
                    onClick={() => setCurrentView('profile')}
                    className="w-6 h-6 bg-zinc-700 rounded-full flex items-center justify-center text-xs font-medium text-zinc-300 hover:bg-zinc-600 transition-all duration-200"
                    title={currentUser.name}
                  >
                    {currentUser.name.charAt(0).toUpperCase()}
                  </button>
                </>
              )}
            </div>
          </div>
        </div>
      </header>

      {/* Navigation */}
      {currentUser && (
        <nav className="border-b border-zinc-800 bg-zinc-900">
          <div className="max-w-4xl mx-auto px-4 sm:px-6 lg:px-8">
            <div className="flex space-x-1 py-2">
              {navigation.map(item => (
                <button
                  key={item.key}
                  onClick={() => !item.disabled && setCurrentView(item.key)}
                  disabled={item.disabled}
                  className={`px-3 py-1.5 text-xs font-medium rounded-lg transition-all duration-200 ${
                    currentView === item.key
                      ? 'bg-blue-600 text-white'
                      : item.disabled
                        ? 'text-zinc-600 cursor-not-allowed'
                        : 'text-zinc-300 hover:bg-zinc-800'
                  }`}
                >
                  <span className="mr-1">{item.icon}</span>
                  {item.label}
                </button>
              ))}
            </div>
          </div>
        </nav>
      )}

      {/* Main Content */}
      <main className="py-8">
        <div className="max-w-4xl mx-auto px-4 sm:px-6 lg:px-8">
          {currentView === 'profile' && <UserForm />}
          
          {currentView === 'groups' && (
            <GroupManager 
              onSelectGroup={handleSelectGroup}
              selectedGroupId={selectedGroup?.id}
            />
          )}
          
          {currentView === 'expenses' && selectedGroup && (
            <ExpenseManager group={selectedGroup} />
          )}
          
          {currentView === 'balances' && selectedGroup && (
            <BalanceDisplay group={selectedGroup} />
          )}
        </div>
      </main>

      {/* Test Mode Modal */}
      {showTestMode && (
        <TestMode onClose={() => setShowTestMode(false)} />
      )}
    </div>
  )
}
