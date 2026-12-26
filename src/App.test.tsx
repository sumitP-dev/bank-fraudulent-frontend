import { render, screen } from '@testing-library/react'
import { expect, test } from 'vitest'
import App from './App.tsx'

test('shows the page heading', () => {
  render(<App />)
  expect(screen.getByRole('heading', { name: 'Fraud detection' })).toBeDefined()
})
