import { describe, it, expect, vi } from 'vitest'
import { parseCSV, exportCSV } from '../utils/csvUtils'

describe('parseCSV', () => {
  it('parses a CSV file correctly', async () => {
    const csvContent = 'Name,Price,Quantity\nCard A,10.00,5\nCard B,15.00,3'
    const file = new File([csvContent], 'test.csv', { type: 'text/csv' })

    const result = await parseCSV(file)

    expect(result).toHaveLength(2)
    expect(result[0]).toEqual({ Name: 'Card A', Price: '10.00', Quantity: '5' })
    expect(result[1]).toEqual({ Name: 'Card B', Price: '15.00', Quantity: '3' })
  })

  it('handles CSV with empty lines', async () => {
    const csvContent = 'Name,Price\nCard A,10.00\n\nCard B,15.00'
    const file = new File([csvContent], 'test.csv', { type: 'text/csv' })

    const result = await parseCSV(file)

    expect(result).toHaveLength(2)
  })

  it('handles CSV with special characters', async () => {
    const csvContent = 'Name,Description\n"Card, A","Has, commas"\nCard B,Simple'
    const file = new File([csvContent], 'test.csv', { type: 'text/csv' })

    const result = await parseCSV(file)

    expect(result).toHaveLength(2)
    expect(result[0]['Name']).toBe('Card, A')
    expect(result[0]['Description']).toBe('Has, commas')
  })

  it('handles empty CSV', async () => {
    const file = new File([''], 'empty.csv', { type: 'text/csv' })

    const result = await parseCSV(file)

    expect(result).toEqual([])
  })

  it('handles CSV with only headers', async () => {
    const csvContent = 'Name,Price,Quantity'
    const file = new File([csvContent], 'headers.csv', { type: 'text/csv' })

    const result = await parseCSV(file)

    expect(result).toEqual([])
  })
})

describe('exportCSV', () => {
  it('creates a downloadable blob', () => {
    const inventory = [
      { Name: 'Card A', Price: '10.00' },
      { Name: 'Card B', Price: '15.00' },
    ]

    // Mock DOM methods
    const mockLink = {
      href: '',
      download: '',
      style: { display: '' },
      click: vi.fn(),
    }
    const mockURL = {
      createObjectURL: vi.fn(() => 'blob:test-url'),
      revokeObjectURL: vi.fn(),
    }

    vi.stubGlobal('URL', mockURL)
    vi.stubGlobal('document', {
      createElement: vi.fn(() => mockLink),
      body: {
        appendChild: vi.fn(),
        removeChild: vi.fn(),
      },
    })

    exportCSV(inventory)

    expect(mockURL.createObjectURL).toHaveBeenCalled()
    expect(mockLink.click).toHaveBeenCalled()
    expect(mockURL.revokeObjectURL).toHaveBeenCalledWith('blob:test-url')

    vi.unstubAllGlobals()
  })
})