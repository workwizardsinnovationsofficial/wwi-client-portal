import { describe, it, expect, vi } from 'vitest'
import React from 'react'
import { render, screen, fireEvent } from '@testing-library/react'
import { BrowserRouter } from 'react-router-dom'
import { Login } from '../pages/auth/Login'
import { ForgotPassword } from '../pages/auth/ForgotPassword'
import { BootstrapSuperAdmin } from '../pages/auth/BootstrapSuperAdmin'
import { AuthProvider } from '../context/AuthContext'
import { ToastProvider } from '../context/ToastContext'

// Wrapper helper
function renderWithProviders(ui) {
  return render(
    <BrowserRouter>
      <AuthProvider>
        <ToastProvider>{ui}</ToastProvider>
      </AuthProvider>
    </BrowserRouter>
  )
}

describe('Authentication Views & Forms', () => {
  it('renders single login form without Admin Setup link', () => {
    renderWithProviders(<Login />)
    const brandElements = screen.getAllByText(/Work Wizards Innovations/i)
    expect(brandElements.length).toBeGreaterThanOrEqual(1)
    expect(screen.getByLabelText(/Username or Official Email/i)).toBeInTheDocument()
    expect(screen.getByText(/^Password$/)).toBeInTheDocument()
    expect(screen.getByRole('button', { name: /Sign In/i })).toBeInTheDocument()
    expect(screen.queryByText(/Admin Setup/i)).not.toBeInTheDocument()
  })

  it('allows user input in login fields', () => {
    renderWithProviders(<Login />)
    const emailInput = screen.getByLabelText(/Username or Official Email/i)
    const passwordInput = screen.getByPlaceholderText(/••••••••••••/i)

    fireEvent.change(emailInput, { target: { value: 'admin@wwimail.in' } })
    fireEvent.change(passwordInput, { target: { value: 'Secr3tP@ssword!' } })

    expect(emailInput.value).toBe('admin@wwimail.in')
    expect(passwordInput.value).toBe('Secr3tP@ssword!')
  })

  it('renders password retrieval request form to admin with project and contact fields', () => {
    renderWithProviders(<ForgotPassword />)
    expect(screen.getByText(/Request Password Retrieval/i)).toBeInTheDocument()
    expect(screen.getByLabelText(/Your Full Name/i)).toBeInTheDocument()
    expect(screen.getByLabelText(/Project Name/i)).toBeInTheDocument()
    expect(screen.getByLabelText(/Contact Details/i)).toBeInTheDocument()
    expect(screen.getByRole('button', { name: /Send Request to Admin/i })).toBeInTheDocument()
  })

  it('renders bootstrap super-admin provisioning form with secret key input', () => {
    renderWithProviders(<BootstrapSuperAdmin />)
    expect(screen.getByText(/Bootstrap Super Administrator/i)).toBeInTheDocument()
    expect(screen.getByLabelText(/Bootstrap Secret Key/i)).toBeInTheDocument()
    expect(screen.getByRole('button', { name: /Initialize Super Administrator/i })).toBeInTheDocument()
  })
})
