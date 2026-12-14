import { readApiResponse } from './readApiResponse.mjs'
import { API_BASE_URL } from '@/api/config.js'

export async function getUsers() {
  const token = localStorage.getItem('token')

  const response = await fetch(`${API_BASE_URL}/users`, {
    headers: {
      Authorization: `Bearer ${token}`
    }
  })
  return readApiResponse(response, 'Failed to fetch users')
}

export async function registerUser(user) {
  const response = await fetch(`${API_BASE_URL}/users/register`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json'
    },
    body: JSON.stringify(user)
  })

  return readApiResponse(response, 'Failed to register user')
}

export async function loginUser(user) {
  const response = await fetch(`${API_BASE_URL}/users/login`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json'
    },
    body: JSON.stringify(user)
  })

  return readApiResponse(response, 'Failed to login')
}

export async function getCurrentUser() {
  const token = localStorage.getItem('token')

  const response = await fetch(`${API_BASE_URL}/users/me`, {
    headers: {
      Authorization: `Bearer ${token}`
    }
  })

  return readApiResponse(response, 'Failed to get current user')
}
