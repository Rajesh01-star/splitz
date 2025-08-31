'use client'
import { useState } from 'react'
import { useForm } from 'react-hook-form'
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import { Group, User, CURRENCIES } from '@/types'
import { groupStorage, userStorage, generateId, formatCurrency } from '@/utils/localStorage'

// Component for adding members to existing groups
interface AddMembersToGroupProps {
  group: Group
  onMembersAdded: () => void
}

function AddMembersToGroup({ group, onMembersAdded }: AddMembersToGroupProps) {
  const [selectedUserIds, setSelectedUserIds] = useState<string[]>([])
  
  const allUsers = userStorage.getAllUsers()
  const availableUsers = allUsers.filter(user => !group.members.includes(user.id))
  
  const addMembersMutation = useMutation({
    mutationFn: async (userIds: string[]) => {
      const updatedGroup: Group = {
        ...group,
        members: [...group.members, ...userIds],
        updatedAt: new Date().toISOString(),
      }
      groupStorage.saveGroup(updatedGroup)
      return updatedGroup
    },
    onSuccess: (updatedGroup) => {
      setSelectedUserIds([])
      onMembersAdded()
      
      const notification = document.createElement('div')
      notification.className = 'fixed top-4 right-4 bg-green-600 text-white text-xs px-4 py-2 rounded-lg shadow-lg z-50'
      notification.textContent = `Added ${selectedUserIds.length} member(s) to ${updatedGroup.name}`
      document.body.appendChild(notification)
      
      setTimeout(() => {
        document.body.removeChild(notification)
      }, 3000)
    }
  })
  
  if (availableUsers.length === 0) {
    return (
      <div className="bg-zinc-800 border border-zinc-700 rounded-lg p-3">
        <p className="text-xs text-zinc-500">No additional users available to add</p>
        <p className="text-xs text-zinc-600 mt-1">Use Test Mode (🧪) to create mock users</p>
      </div>
    )
  }
  
  return (
    <div className="bg-zinc-800 border border-zinc-700 rounded-lg p-3">
      <p className="text-xs font-medium text-zinc-300 mb-2">Add Members</p>
      <div className="space-y-2 max-h-32 overflow-y-auto">
        {availableUsers.map(user => (
          <label key={user.id} className="flex items-center space-x-2 cursor-pointer">
            <input
              type="checkbox"
              checked={selectedUserIds.includes(user.id)}
              onChange={(e) => {
                if (e.target.checked) {
                  setSelectedUserIds([...selectedUserIds, user.id])
                } else {
                  setSelectedUserIds(selectedUserIds.filter(id => id !== user.id))
                }
              }}
              className="w-3 h-3 bg-zinc-700 border border-zinc-600 rounded text-blue-600 focus:ring-blue-500 focus:ring-1"
            />
            <div className="flex items-center space-x-2">
              <div className="w-4 h-4 bg-zinc-600 rounded-full flex items-center justify-center">
                <span className="text-xs font-medium text-zinc-300">
                  {user.name.charAt(0).toUpperCase()}
                </span>
              </div>
              <span className="text-xs text-zinc-300">{user.name}</span>
            </div>
          </label>
        ))}
      </div>
      
      {selectedUserIds.length > 0 && (
        <button
          onClick={() => addMembersMutation.mutate(selectedUserIds)}
          disabled={addMembersMutation.isPending}
          className="w-full mt-3 py-1.5 px-3 bg-blue-600 hover:bg-blue-700 disabled:bg-zinc-600 text-xs font-medium text-white rounded transition-all duration-200"
        >
          {addMembersMutation.isPending 
            ? 'Adding...' 
            : `Add ${selectedUserIds.length} Member${selectedUserIds.length !== 1 ? 's' : ''}`
          }
        </button>
      )}
    </div>
  )
}

interface GroupFormData {
  name: string
  description: string
  currency: string
}

const fetchGroups = async (): Promise<Group[]> => {
  await new Promise(resolve => setTimeout(resolve, 200))
  return groupStorage.getAllGroups()
}

const createGroup = async (data: GroupFormData, currentUser: User): Promise<Group> => {
  await new Promise(resolve => setTimeout(resolve, 300))
  
  const group: Group = {
    id: generateId(),
    name: data.name,
    description: data.description,
    members: [currentUser.id],
    currency: data.currency,
    createdAt: new Date().toISOString(),
    updatedAt: new Date().toISOString(),
  }
  
  groupStorage.saveGroup(group)
  return group
}

interface GroupManagerProps {
  onSelectGroup: (group: Group) => void
  selectedGroupId?: string
}

export default function GroupManager({ onSelectGroup, selectedGroupId }: GroupManagerProps) {
  const [showCreateForm, setShowCreateForm] = useState(false)
  const queryClient = useQueryClient()
  const currentUser = userStorage.getCurrentUser()
  
  const { register, handleSubmit, reset, formState: { errors } } = useForm<GroupFormData>({
    defaultValues: {
      currency: 'USD'
    }
  })

  const { data: groups = [], isLoading } = useQuery({
    queryKey: ['groups'],
    queryFn: fetchGroups,
  })

  const createGroupMutation = useMutation({
    mutationFn: (data: GroupFormData) => {
      if (!currentUser) throw new Error('User profile required')
      return createGroup(data, currentUser)
    },
    onSuccess: (newGroup) => {
      queryClient.invalidateQueries({ queryKey: ['groups'] })
      setShowCreateForm(false)
      reset()
      onSelectGroup(newGroup)
      
      // Success notification
      const notification = document.createElement('div')
      notification.className = 'fixed top-4 right-4 bg-green-600 text-white text-xs px-4 py-2 rounded-lg shadow-lg z-50'
      notification.textContent = `Group "${newGroup.name}" created!`
      document.body.appendChild(notification)
      
      setTimeout(() => {
        document.body.removeChild(notification)
      }, 3000)
    },
  })

  const onSubmit = (data: GroupFormData) => {
    createGroupMutation.mutate(data)
  }

  if (!currentUser) {
    return (
      <div className="max-w-md mx-auto">
        <div className="bg-zinc-900 border border-zinc-800 rounded-xl p-6">
          <p className="text-xs text-zinc-400 text-center">
            Please set up your profile first to create groups.
          </p>
        </div>
      </div>
    )
  }

  if (isLoading) {
    return (
      <div className="max-w-2xl mx-auto">
        <div className="bg-zinc-900 border border-zinc-800 rounded-xl p-6">
          <div className="flex items-center justify-center space-x-2">
            <div className="w-2 h-2 bg-zinc-600 rounded-full animate-pulse"></div>
            <div className="w-2 h-2 bg-zinc-600 rounded-full animate-pulse" style={{animationDelay: '0.2s'}}></div>
            <div className="w-2 h-2 bg-zinc-600 rounded-full animate-pulse" style={{animationDelay: '0.4s'}}></div>
          </div>
          <p className="text-xs text-zinc-400 text-center mt-3">Loading groups...</p>
        </div>
      </div>
    )
  }

  return (
    <div className="max-w-2xl mx-auto">
      <div className="flex items-center justify-between mb-6">
        <h2 className="text-sm font-semibold text-zinc-50">Your Groups</h2>
        <button
          onClick={() => setShowCreateForm(!showCreateForm)}
          className="px-3 py-1.5 bg-blue-600 hover:bg-blue-700 text-xs font-medium text-white rounded-lg transition-all duration-200"
        >
          {showCreateForm ? 'Cancel' : '+ New Group'}
        </button>
      </div>

      {showCreateForm && (
        <div className="bg-zinc-900 border border-zinc-800 rounded-xl p-6 mb-6">
          <h3 className="text-xs font-medium text-zinc-300 mb-4">Create New Group</h3>
          
          <form onSubmit={handleSubmit(onSubmit)} className="space-y-4">
            <div>
              <label className="block text-xs font-medium text-zinc-300 mb-2">
                Group Name *
              </label>
              <input
                {...register('name', { required: 'Group name is required' })}
                type="text"
                className="w-full px-3 py-2 bg-zinc-800 border border-zinc-700 rounded-lg text-xs text-zinc-50 placeholder-zinc-500 focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-transparent transition-all duration-200"
                placeholder="e.g., Weekend Trip, Apartment 4B, Dinner Party"
              />
              {errors.name && (
                <p className="text-xs text-red-400 mt-1">{errors.name.message}</p>
              )}
            </div>

            <div>
              <label className="block text-xs font-medium text-zinc-300 mb-2">
                Description
              </label>
              <input
                {...register('description')}
                type="text"
                className="w-full px-3 py-2 bg-zinc-800 border border-zinc-700 rounded-lg text-xs text-zinc-50 placeholder-zinc-500 focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-transparent transition-all duration-200"
                placeholder="Optional description"
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-zinc-300 mb-2">
                Currency
              </label>
              <select
                {...register('currency')}
                className="w-full px-3 py-2 bg-zinc-800 border border-zinc-700 rounded-lg text-xs text-zinc-50 focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-transparent transition-all duration-200"
              >
                {CURRENCIES.map(curr => (
                  <option key={curr.code} value={curr.code}>
                    {curr.symbol} {curr.name}
                  </option>
                ))}
              </select>
            </div>

            <div className="flex space-x-3 pt-2">
              <button
                type="submit"
                disabled={createGroupMutation.isPending}
                className="flex-1 py-2 px-4 bg-blue-600 hover:bg-blue-700 disabled:bg-zinc-700 disabled:text-zinc-500 text-xs font-medium text-white rounded-lg transition-all duration-200"
              >
                {createGroupMutation.isPending ? 'Creating...' : 'Create Group'}
              </button>
              <button
                type="button"
                onClick={() => setShowCreateForm(false)}
                className="px-4 py-2 bg-zinc-700 hover:bg-zinc-600 text-xs font-medium text-zinc-300 rounded-lg transition-all duration-200"
              >
                Cancel
              </button>
            </div>
          </form>
        </div>
      )}

      {groups.length === 0 ? (
        <div className="bg-zinc-900 border border-zinc-800 rounded-xl p-8 text-center">
          <div className="text-2xl mb-3">👥</div>
          <h3 className="text-xs font-medium text-zinc-300 mb-2">No groups yet</h3>
          <p className="text-xs text-zinc-500 mb-4">
            Create your first group to start splitting expenses
          </p>
          <button
            onClick={() => setShowCreateForm(true)}
            className="px-4 py-2 bg-blue-600 hover:bg-blue-700 text-xs font-medium text-white rounded-lg transition-all duration-200"
          >
            Create Your First Group
          </button>
        </div>
      ) : (
        <div className="space-y-3">
          {groups.map(group => {
            const currency = CURRENCIES.find(c => c.code === group.currency)
            const isSelected = selectedGroupId === group.id
            
            return (
              <div key={group.id} className="space-y-2">
                <div
                  onClick={() => onSelectGroup(group)}
                  className={`bg-zinc-900 border rounded-xl p-4 cursor-pointer transition-all duration-200 ${
                    isSelected 
                      ? 'border-blue-500 bg-zinc-800' 
                      : 'border-zinc-800 hover:border-zinc-700 hover:bg-zinc-800'
                  }`}
                >
                  <div className="flex items-center justify-between">
                    <div className="flex-1">
                      <h3 className="text-xs font-medium text-zinc-50">{group.name}</h3>
                      {group.description && (
                        <p className="text-xs text-zinc-400 mt-1">{group.description}</p>
                      )}
                      <div className="flex items-center space-x-4 mt-2">
                        <span className="text-xs text-zinc-500">
                          {group.members.length} member{group.members.length !== 1 ? 's' : ''}
                        </span>
                        <span className="text-xs text-zinc-500">
                          {currency?.symbol} {currency?.code}
                        </span>
                      </div>
                      
                      {/* Show member names */}
                      <div className="flex items-center space-x-1 mt-2">
                        {userStorage.getAllUsers()
                          .filter(user => group.members.includes(user.id))
                          .slice(0, 3)
                          .map(user => (
                            <div key={user.id} className="w-5 h-5 bg-zinc-700 rounded-full flex items-center justify-center">
                              <span className="text-xs font-medium text-zinc-300">
                                {user.name.charAt(0).toUpperCase()}
                              </span>
                            </div>
                          ))}
                        {group.members.length > 3 && (
                          <span className="text-xs text-zinc-500">+{group.members.length - 3}</span>
                        )}
                      </div>
                    </div>
                    
                    {isSelected && (
                      <div className="w-2 h-2 bg-blue-500 rounded-full"></div>
                    )}
                  </div>
                </div>
                
                {/* Add Members Section for Selected Group */}
                {isSelected && (
                  <AddMembersToGroup 
                    group={group} 
                    onMembersAdded={() => {
                      queryClient.invalidateQueries({ queryKey: ['groups'] })
                    }}
                  />
                )}
              </div>
            )
          })}
        </div>
      )}
    </div>
  )
}
