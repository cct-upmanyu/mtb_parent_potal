// @vitest-environment jsdom
import { describe, expect, it } from 'vitest'
import { fireEvent, render, screen } from '@testing-library/react'
import { MemoryRouter } from 'react-router-dom'
import { Journey, NextActionCard, StatusBadge } from '../App'
import { dashboard } from '../mocks/seed'
import type { DashboardData } from '../lib/api'

describe('shared portal components', () => {
  it('shows a textual status label with its visual badge', () => {
    render(<StatusBadge label="Rejected" />)
    expect(screen.getByText('Rejected')).toBeTruthy()
  })
  it('shows the paid in-progress trip state without an overdue payment CTA', () => {
    render(<NextActionCard data={dashboard as DashboardData} />)
    expect(screen.getByText('All set')).toBeTruthy()
    fireEvent.click(screen.getByRole('button', { name: /view trip details/i }))
    expect(screen.getByText('Request received')).toBeTruthy()
  })
  it('renders approved journey readiness for the in-progress traveller', () => {
    render(<MemoryRouter><Journey data={dashboard as DashboardData}/></MemoryRouter>)
    expect(screen.getByText('Registration')).toBeTruthy()
    expect(screen.getAllByText('Completed').length).toBe(6)
    fireEvent.click(screen.getByRole('button', { name: /Travel Documents/i }))
    expect(screen.getByText('Travel documents are approved.')).toBeTruthy()
  })
})
