'use client'
import { useForm } from 'react-hook-form'
import { useMutation, useQuery } from '@tanstack/react-query'
import { User } from '@/types'
import { userStorage, generateId } from '@/utils/localStorage'

interface UserFormData {
  name: string
  email: string
}

// localStorage functions
const fetchUserProfile = async (): Promise<User | null> => {
  // Simulate loading delay for UX
  await new Promise(resolve => setTimeout(resolve, 500))
  return userStorage.getCurrentUser()
}

const updateUserProfile = async (data: UserFormData): Promise<User> => {
  // Simulate saving delay for UX
  await new Promise(resolve => setTimeout(resolve, 300))
  
  const existingUser = userStorage.getCurrentUser()
  const user: User = existingUser ? {
    ...existingUser,
    name: data.name,
    email: data.email,
  } : {
    id: generateId(),
    name: data.name,
    email: data.email,
    createdAt: new Date().toISOString(),
  }
  
  userStorage.saveCurrentUser(user)
  return user
}

export default function UserForm() {
  const { register, handleSubmit, reset } = useForm<UserFormData>()

  // Example Query
  const { data: userProfile, isLoading } = useQuery({
    queryKey: ['userProfile'],
    queryFn: fetchUserProfile,
  })

  // Example Mutation
  const mutation = useMutation({
    mutationFn: updateUserProfile,
    onSuccess: () => {
      // Create a more elegant success notification
      const notification = document.createElement('div')
      notification.className = 'fixed top-4 right-4 bg-green-600 text-white text-xs px-4 py-2 rounded-lg shadow-lg z-50 animate-pulse'
      notification.textContent = 'Profile updated successfully!'
      document.body.appendChild(notification)
      
      setTimeout(() => {
        document.body.removeChild(notification)
      }, 3000)
    },
  })

  const onSubmit = (data: UserFormData) => {
    mutation.mutate(data)
  }

  if (isLoading) {
    return (
      <div className="max-w-md mx-auto">
        <div className="bg-zinc-900 border border-zinc-800 rounded-xl p-6">
          <div className="flex items-center justify-center space-x-2">
            <div className="w-2 h-2 bg-zinc-600 rounded-full animate-pulse"></div>
            <div className="w-2 h-2 bg-zinc-600 rounded-full animate-pulse" style={{animationDelay: '0.2s'}}></div>
            <div className="w-2 h-2 bg-zinc-600 rounded-full animate-pulse" style={{animationDelay: '0.4s'}}></div>
          </div>
          <p className="text-xs text-zinc-400 text-center mt-3">Loading profile...</p>
        </div>
      </div>
    )
  }

  return (
    <div className="max-w-md mx-auto">
      <div className="bg-zinc-900 border border-zinc-800 rounded-xl p-6 shadow-2xl">
        <h2 className="text-sm font-semibold mb-6 text-zinc-50">User Profile</h2>
        
        <form onSubmit={handleSubmit(onSubmit)} className="space-y-5">
          <div>
            <label htmlFor="name" className="block text-xs font-medium text-zinc-300 mb-2">
              Name
            </label>
            <input
              {...register('name')}
              defaultValue={userProfile?.name}
              type="text"
              className="w-full px-3 py-2 bg-zinc-800 border border-zinc-700 rounded-lg text-xs text-zinc-50 placeholder-zinc-500 focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-transparent transition-all duration-200"
              placeholder="Enter your name"
            />
          </div>

          <div>
            <label htmlFor="email" className="block text-xs font-medium text-zinc-300 mb-2">
              Email
            </label>
            <input
              {...register('email')}
              defaultValue={userProfile?.email}
              type="email"
              className="w-full px-3 py-2 bg-zinc-800 border border-zinc-700 rounded-lg text-xs text-zinc-50 placeholder-zinc-500 focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-transparent transition-all duration-200"
              placeholder="Enter your email"
            />
          </div>

          <button
            type="submit"
            disabled={mutation.isPending}
            className="w-full py-2.5 px-4 bg-blue-600 hover:bg-blue-700 disabled:bg-zinc-700 disabled:text-zinc-500 text-xs font-medium text-white rounded-lg transition-all duration-200 focus:outline-none focus:ring-2 focus:ring-blue-500 focus:ring-offset-2 focus:ring-offset-zinc-900"
          >
            {mutation.isPending ? (
              <span className="flex items-center justify-center space-x-2">
                <div className="w-3 h-3 border border-zinc-400 border-t-transparent rounded-full animate-spin"></div>
                <span>Updating...</span>
              </span>
            ) : (
              'Update Profile'
            )}
          </button>
        </form>
      </div>
    </div>
  )
}
