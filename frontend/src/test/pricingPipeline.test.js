import { describe, it, expect } from 'vitest'
import {
  conditionMet,
  splitCondition,
  describeCondition,
  applyPipeline,
  countMatches,
  makeRule,
  CONDITION_FIELDS,
  abbreviateCondition,
  clampPrice,
} from '../utils/pricingPipeline'

describe('conditionMet', () => {
  describe('numeric fields', () => {
    const item = { 'Total Quantity': '5', 'Avg Daily Sold': '2.5' }

    it('matches gte correctly', () => {
      expect(conditionMet(item, { field: 'quantity', operator: 'gte', value: 3 })).toBe(true)
      expect(conditionMet(item, { field: 'quantity', operator: 'gte', value: 5 })).toBe(true)
      expect(conditionMet(item, { field: 'quantity', operator: 'gte', value: 6 })).toBe(false)
    })

    it('matches lte correctly', () => {
      expect(conditionMet(item, { field: 'quantity', operator: 'lte', value: 5 })).toBe(true)
      expect(conditionMet(item, { field: 'quantity', operator: 'lte', value: 4 })).toBe(false)
    })

    it('matches gt correctly', () => {
      expect(conditionMet(item, { field: 'quantity', operator: 'gt', value: 4 })).toBe(true)
      expect(conditionMet(item, { field: 'quantity', operator: 'gt', value: 5 })).toBe(false)
    })

    it('matches lt correctly', () => {
      expect(conditionMet(item, { field: 'quantity', operator: 'lt', value: 6 })).toBe(true)
      expect(conditionMet(item, { field: 'quantity', operator: 'lt', value: 5 })).toBe(false)
    })

    it('matches eq correctly', () => {
      expect(conditionMet(item, { field: 'quantity', operator: 'eq', value: 5 })).toBe(true)
      expect(conditionMet(item, { field: 'quantity', operator: 'eq', value: 4 })).toBe(false)
    })

    it('handles missing numeric field as 0', () => {
      const emptyItem = {}
      expect(conditionMet(emptyItem, { field: 'quantity', operator: 'gte', value: 0 })).toBe(true)
      expect(conditionMet(emptyItem, { field: 'quantity', operator: 'gt', value: 0 })).toBe(false)
    })

    it('handles non-numeric value as 0', () => {
      const badItem = { 'Total Quantity': 'abc' }
      expect(conditionMet(badItem, { field: 'quantity', operator: 'eq', value: 0 })).toBe(true)
    })
  })

  describe('text fields', () => {
    const item = { 'Set Name': 'Base Set', 'Rarity': 'Rare', 'Condition': 'Near Mint' }

    it('matches isOneOf correctly', () => {
      expect(conditionMet(item, { field: 'set', operator: 'isOneOf', value: 'Base Set, Expanded' })).toBe(true)
      expect(conditionMet(item, { field: 'set', operator: 'isOneOf', value: 'Base Set' })).toBe(true)
      expect(conditionMet(item, { field: 'set', operator: 'isOneOf', value: 'Jungle, Fossil' })).toBe(false)
    })

    it('handles whitespace in comma-separated list', () => {
      expect(conditionMet(item, { field: 'set', operator: 'isOneOf', value: ' Jungle , Base Set ' })).toBe(true)
    })

    it('returns false for empty value', () => {
      expect(conditionMet(item, { field: 'set', operator: 'isOneOf', value: '' })).toBe(false)
    })

    it('returns false for missing field', () => {
      const emptyItem = {}
      expect(conditionMet(emptyItem, { field: 'set', operator: 'isOneOf', value: 'Base Set' })).toBe(false)
    })
  })

  describe('date fields', () => {
    const item = { 'Release Date': '2024-06-15' }

    it('matches before correctly', () => {
      expect(conditionMet(item, { field: 'releaseDate', operator: 'before', value: '2024-07-01' })).toBe(true)
      expect(conditionMet(item, { field: 'releaseDate', operator: 'before', value: '2024-06-15' })).toBe(false)
      expect(conditionMet(item, { field: 'releaseDate', operator: 'before', value: '2024-06-01' })).toBe(false)
    })

    it('matches after correctly', () => {
      expect(conditionMet(item, { field: 'releaseDate', operator: 'after', value: '2024-06-01' })).toBe(true)
      expect(conditionMet(item, { field: 'releaseDate', operator: 'after', value: '2024-06-15' })).toBe(false)
      expect(conditionMet(item, { field: 'releaseDate', operator: 'after', value: '2024-07-01' })).toBe(false)
    })

    it('returns false for invalid date', () => {
      expect(conditionMet(item, { field: 'releaseDate', operator: 'before', value: 'not-a-date' })).toBe(false)
    })

    it('returns false for missing date', () => {
      const emptyItem = {}
      expect(conditionMet(emptyItem, { field: 'releaseDate', operator: 'before', value: '2024-07-01' })).toBe(false)
    })
  })

  describe('unknown field', () => {
    it('returns false for unknown field id', () => {
      expect(conditionMet({}, { field: 'unknown', operator: 'gte', value: 1 })).toBe(false)
    })
  })
})

describe('splitCondition', () => {
  it('splits condition and edition correctly', () => {
    expect(splitCondition('Near Mint 1st Edition')).toEqual({ condition: 'Near Mint', edition: '1st Edition' })
    expect(splitCondition('Light Played Foil')).toEqual({ condition: 'Light Played', edition: 'Foil' })
    expect(splitCondition('Played Unlimited')).toEqual({ condition: 'Played', edition: 'Unlimited' })
  })

  describe('abbreviateCondition', () => {
    it('abbreviates lightly and moderately played conditions', () => {
      expect(abbreviateCondition('Lightly Played')).toBe('LP')
      expect(abbreviateCondition('Lightly Played Holo')).toBe('LP Holo')
      expect(abbreviateCondition('Moderately Played')).toBe('MP')
      expect(abbreviateCondition('Moderately Played Foil')).toBe('MP Foil')
    })
  })

  describe('clampPrice', () => {
    it('returns price unchanged when no limits are set', () => {
      expect(clampPrice(10, null, null)).toBe(10)
      expect(clampPrice(10, undefined, undefined)).toBe(10)
      expect(clampPrice(10, '', '')).toBe(10)
    })

    it('enforces minimum price', () => {
      expect(clampPrice(0.5, 1, null)).toBe(1)
      expect(clampPrice(5, 1, null)).toBe(5)
    })

    it('enforces maximum price', () => {
      expect(clampPrice(500, null, 100)).toBe(100)
      expect(clampPrice(50, null, 100)).toBe(50)
    })

    it('enforces both minimum and maximum', () => {
      expect(clampPrice(0.01, 1, 100)).toBe(1)
      expect(clampPrice(1000, 1, 100)).toBe(100)
      expect(clampPrice(50, 1, 100)).toBe(50)
    })

    it('ignores invalid or non-positive limits', () => {
      expect(clampPrice(10, 0, 0)).toBe(10)
      expect(clampPrice(10, -5, -1)).toBe(10)
      expect(clampPrice(10, 'abc', 'xyz')).toBe(10)
    })
  })

  describe('applyPipeline - price guardrails', () => {
    const baseItem = {
      'TCG Market Price': '10.00',
      'TCG Low Price With Shipping': '12.00',
      'Total Quantity': '5',
    }

    it('enforces minimum price in baseline step', () => {
      const item = { 'TCG Market Price': '0.50', 'TCG Low Price With Shipping': '0' }
      const steps = [{ type: 'baseline', percent: 100, shippingCost: 0, minPrice: 1, maxPrice: '' }]
      const result = applyPipeline([item], steps)
      expect(result[0]['TCG Marketplace Price']).toBe('1.00')
    })

    it('enforces maximum price in baseline step', () => {
      const item = { 'TCG Market Price': '500.00', 'TCG Low Price With Shipping': '0' }
      const steps = [{ type: 'baseline', percent: 100, shippingCost: 0, minPrice: '', maxPrice: 100 }]
      const result = applyPipeline([item], steps)
      expect(result[0]['TCG Marketplace Price']).toBe('100.00')
    })

    it('enforces guardrails in rule steps', () => {
      const item = { ...baseItem, 'TCG Marketplace Price': '10.00' }
      const steps = [{
        type: 'rule',
        condition: { field: 'quantity', operator: 'gte', value: 3 },
        action: { type: 'percent', value: -95 },
        minPrice: 2,
        maxPrice: '',
      }]
      const result = applyPipeline([item], steps)
      // 10 * 0.05 = 0.50, clamped up to 2.00
      expect(result[0]['TCG Marketplace Price']).toBe('2.00')
    })

    it('leaves prices untouched when no guardrails are set', () => {
      const item = { ...baseItem, 'TCG Marketplace Price': '10.00' }
      const steps = [{
        type: 'rule',
        condition: { field: 'quantity', operator: 'gte', value: 3 },
        action: { type: 'percent', value: 10 },
      }]
      const result = applyPipeline([item], steps)
      expect(result[0]['TCG Marketplace Price']).toBe('11.00')
    })
  })

  it('returns empty edition when none present', () => {
    expect(splitCondition('Near Mint')).toEqual({ condition: 'Near Mint', edition: '' })
    expect(splitCondition('Excellent')).toEqual({ condition: 'Excellent', edition: '' })
  })

  it('handles empty input', () => {
    expect(splitCondition('')).toEqual({ condition: '', edition: '' })
    expect(splitCondition(null)).toEqual({ condition: '', edition: '' })
    expect(splitCondition(undefined)).toEqual({ condition: '', edition: '' })
  })

  it('handles Foil-Foil variant', () => {
    expect(splitCondition('Near Mint Foil-Foil')).toEqual({ condition: 'Near Mint', edition: 'Foil-Foil' })
  })

  it('handles Holofoil edition', () => {
    expect(splitCondition('Mint Holofoil')).toEqual({ condition: 'Mint', edition: 'Holofoil' })
  })

  it('handles Limited edition', () => {
    expect(splitCondition('Near Mint Limited')).toEqual({ condition: 'Near Mint', edition: 'Limited' })
  })
})

describe('describeCondition', () => {
  it('describes numeric condition', () => {
    const result = describeCondition({ field: 'quantity', operator: 'gte', value: 5 })
    expect(result).toContain('Quantity')
    expect(result).toContain('≥')
    expect(result).toContain('5')
  })

  it('describes text condition', () => {
    const result = describeCondition({ field: 'set', operator: 'isOneOf', value: 'Base Set' })
    expect(result).toContain('Set')
    expect(result).toContain('is one of')
    expect(result).toContain('Base Set')
  })

  it('describes date condition', () => {
    const result = describeCondition({ field: 'releaseDate', operator: 'before', value: '2024-07-01' })
    expect(result).toContain('Release Date')
    expect(result).toContain('before')
    expect(result).toContain('2024-07-01')
  })

  it('returns empty string for unknown field', () => {
    expect(describeCondition({ field: 'unknown', operator: 'gte', value: 1 })).toBe('')
  })

  it('handles missing value gracefully', () => {
    const result = describeCondition({ field: 'quantity', operator: 'gte', value: '' })
    expect(result).toContain('Quantity')
  })
})

describe('applyPipeline', () => {
  const baseItem = {
    'TCG Market Price': '10.00',
    'TCG Low Price With Shipping': '12.00',
    'Total Quantity': '5',
    'Set Name': 'Base Set',
  }

  describe('baseline step', () => {
    it('calculates price from market and low+ship', () => {
      const steps = [{ type: 'baseline', percent: 100, shippingCost: 1.0 }]
      const result = applyPipeline([baseItem], steps)
      // max(10, 12 - 1) * 100/100 = max(10, 11) = 11
      expect(result[0]['TCG Marketplace Price']).toBe('11.00')
    })

    it('applies percent markup', () => {
      const steps = [{ type: 'baseline', percent: 110, shippingCost: 0 }]
      const result = applyPipeline([baseItem], steps)
      // max(10, 12) * 110/100 = 12 * 1.1 = 13.20
      expect(result[0]['TCG Marketplace Price']).toBe('13.20')
    })

    it('handles zero shipping cost', () => {
      const steps = [{ type: 'baseline', percent: 100, shippingCost: 0 }]
      const result = applyPipeline([baseItem], steps)
      // max(10, 12) * 1 = 12
      expect(result[0]['TCG Marketplace Price']).toBe('12.00')
    })

    it('handles missing low price with shipping', () => {
      const item = { 'TCG Market Price': '10.00', 'Total Quantity': '5' }
      const steps = [{ type: 'baseline', percent: 100, shippingCost: 1.0 }]
      const result = applyPipeline([item], steps)
      // max(10, 0) * 1 = 10
      expect(result[0]['TCG Marketplace Price']).toBe('10.00')
    })

    it('rounds to 2 decimal places', () => {
      const item = { 'TCG Market Price': '9.99', 'TCG Low Price With Shipping': '0' }
      const steps = [{ type: 'baseline', percent: 105, shippingCost: 0 }]
      const result = applyPipeline([item], steps)
      // max(9.99, 0) * 1.05 = 10.4895 -> 10.49
      expect(result[0]['TCG Marketplace Price']).toBe('10.49')
    })
  })

  describe('rule steps', () => {
    it('applies percent adjustment', () => {
      const item = { ...baseItem, 'TCG Marketplace Price': '10.00' }
      const steps = [{ type: 'rule', condition: { field: 'quantity', operator: 'gte', value: 3 }, action: { type: 'percent', value: 10 } }]
      const result = applyPipeline([item], steps)
      // 10 * 1.10 = 11.00
      expect(result[0]['TCG Marketplace Price']).toBe('11.00')
    })

    it('applies amount adjustment', () => {
      const item = { ...baseItem, 'TCG Marketplace Price': '10.00' }
      const steps = [{ type: 'rule', condition: { field: 'quantity', operator: 'gte', value: 3 }, action: { type: 'amount', value: 2.50 } }]
      const result = applyPipeline([item], steps)
      // 10 + 2.50 = 12.50
      expect(result[0]['TCG Marketplace Price']).toBe('12.50')
    })

    it('sets price to fixed value', () => {
      const item = { ...baseItem, 'TCG Marketplace Price': '10.00' }
      const steps = [{ type: 'rule', condition: { field: 'quantity', operator: 'gte', value: 3 }, action: { type: 'set', value: 15.00 } }]
      const result = applyPipeline([item], steps)
      expect(result[0]['TCG Marketplace Price']).toBe('15.00')
    })

    it('skips items that do not match condition', () => {
      const item = { ...baseItem, 'TCG Marketplace Price': '10.00', 'Total Quantity': '2' }
      const steps = [{ type: 'rule', condition: { field: 'quantity', operator: 'gte', value: 3 }, action: { type: 'percent', value: 10 } }]
      const result = applyPipeline([item], steps)
      expect(result[0]['TCG Marketplace Price']).toBe('10.00')
    })

    it('applies multiple steps sequentially', () => {
      const item = { ...baseItem, 'TCG Marketplace Price': '10.00' }
      const steps = [
        { type: 'rule', condition: { field: 'quantity', operator: 'gte', value: 3 }, action: { type: 'percent', value: 10 } },
        { type: 'rule', condition: { field: 'quantity', operator: 'gte', value: 5 }, action: { type: 'amount', value: 1.00 } },
      ]
      const result = applyPipeline([item], steps)
      // 10 * 1.10 = 11.00, then 11.00 + 1.00 = 12.00
      expect(result[0]['TCG Marketplace Price']).toBe('12.00')
    })

    it('handles baseline followed by rules', () => {
      const steps = [
        { type: 'baseline', percent: 100, shippingCost: 0 },
        { type: 'rule', condition: { field: 'quantity', operator: 'gte', value: 3 }, action: { type: 'percent', value: 5 } },
      ]
      const result = applyPipeline([baseItem], steps)
      // baseline: max(10, 12) * 1 = 12, then 12 * 1.05 = 12.60
      expect(result[0]['TCG Marketplace Price']).toBe('12.60')
    })
  })

  describe('edge cases', () => {
    it('handles empty inventory', () => {
      const steps = [{ type: 'baseline', percent: 100, shippingCost: 0 }]
      expect(applyPipeline([], steps)).toEqual([])
    })

    it('handles empty steps', () => {
      expect(applyPipeline([baseItem], [])).toEqual([baseItem])
    })

    it('handles missing marketplace price in rule', () => {
      const item = { ...baseItem }
      delete item['TCG Marketplace Price']
      const steps = [{ type: 'rule', condition: { field: 'quantity', operator: 'gte', value: 3 }, action: { type: 'percent', value: 10 } }]
      const result = applyPipeline([item], steps)
      // parseFloat(undefined) || 0 = 0, then 0 * 1.10 = 0
      expect(result[0]['TCG Marketplace Price']).toBe('0.00')
    })

    it('handles unknown step type gracefully', () => {
      const item = { ...baseItem, 'TCG Marketplace Price': '10.00' }
      const steps = [{ type: 'unknown' }]
      const result = applyPipeline([item], steps)
      expect(result[0]['TCG Marketplace Price']).toBe('10.00')
    })

    it('prevents negative prices from percent adjustment', () => {
      const item = { ...baseItem, 'TCG Marketplace Price': '10.00' }
      const steps = [{ type: 'rule', condition: { field: 'quantity', operator: 'gte', value: 3 }, action: { type: 'percent', value: -150 } }]
      const result = applyPipeline([item], steps)
      // 10 * (1 + (-150/100)) = 10 * (-0.5) = -5, clamped to 0
      expect(result[0]['TCG Marketplace Price']).toBe('0.00')
    })

    it('prevents negative prices from amount adjustment', () => {
      const item = { ...baseItem, 'TCG Marketplace Price': '10.00' }
      const steps = [{ type: 'rule', condition: { field: 'quantity', operator: 'gte', value: 3 }, action: { type: 'amount', value: -15 } }]
      const result = applyPipeline([item], steps)
      // 10 + (-15) = -5, clamped to 0
      expect(result[0]['TCG Marketplace Price']).toBe('0.00')
    })

    it('prevents negative prices from set action', () => {
      const item = { ...baseItem, 'TCG Marketplace Price': '10.00' }
      const steps = [{ type: 'rule', condition: { field: 'quantity', operator: 'gte', value: 3 }, action: { type: 'set', value: -5 } }]
      const result = applyPipeline([item], steps)
      // set to -5, clamped to 0
      expect(result[0]['TCG Marketplace Price']).toBe('0.00')
    })

    it('prevents negative baseline price when shipping exceeds low price', () => {
      const item = { 'TCG Market Price': '5.00', 'TCG Low Price With Shipping': '6.00', 'Total Quantity': '5' }
      const steps = [{ type: 'baseline', percent: 100, shippingCost: 10.0 }]
      const result = applyPipeline([item], steps)
      // max(5, 6 - 10) = max(5, -4) = 5, then 5 * 1 = 5
      expect(result[0]['TCG Marketplace Price']).toBe('5.00')
    })
  })
})

describe('countMatches', () => {
  const inventory = [
    { 'Total Quantity': '5', 'Set Name': 'Base Set' },
    { 'Total Quantity': '2', 'Set Name': 'Jungle' },
    { 'Total Quantity': '3', 'Set Name': 'Base Set' },
  ]

  it('counts all items for baseline step', () => {
    expect(countMatches(inventory, { type: 'baseline' })).toBe(3)
  })

  it('counts matching items for rule step', () => {
    const step = { type: 'rule', condition: { field: 'quantity', operator: 'gte', value: 3 } }
    expect(countMatches(inventory, step)).toBe(2)
  })

  it('returns 0 when no items match', () => {
    const step = { type: 'rule', condition: { field: 'quantity', operator: 'gte', value: 10 } }
    expect(countMatches(inventory, step)).toBe(0)
  })

  it('handles empty inventory', () => {
    expect(countMatches([], { type: 'baseline' })).toBe(0)
    expect(countMatches([], { type: 'rule', condition: { field: 'quantity', operator: 'gte', value: 1 } })).toBe(0)
  })
})

describe('makeRule', () => {
  it('creates a rule with unique id', () => {
    const rule1 = makeRule()
    const rule2 = makeRule()
    expect(rule1.id).not.toBe(rule2.id)
  })

  it('creates rule with correct structure', () => {
    const rule = makeRule()
    expect(rule.type).toBe('rule')
    expect(rule.condition).toBeDefined()
    expect(rule.condition.logic).toBe('AND')
    expect(rule.condition.conditions).toHaveLength(1)
    expect(rule.condition.conditions[0].field).toBe('quantity')
    expect(rule.condition.conditions[0].operator).toBe('gte')
    expect(rule.action).toBeDefined()
    expect(rule.action.type).toBe('percent')
  })
})

describe('conditionMet - group format', () => {
  const item = {
    'Total Quantity': '5',
    'Set Name': 'Base Set',
    'Rarity': 'Rare',
    'Condition': 'Near Mint',
    'Release Date': '2024-06-15',
  }

  it('evaluates AND group correctly - all match', () => {
    const condition = {
      logic: 'AND',
      conditions: [
        { field: 'quantity', operator: 'gte', value: 3 },
        { field: 'set', operator: 'isOneOf', value: 'Base Set' },
      ],
    }
    expect(conditionMet(item, condition)).toBe(true)
  })

  it('evaluates AND group correctly - one fails', () => {
    const condition = {
      logic: 'AND',
      conditions: [
        { field: 'quantity', operator: 'gte', value: 3 },
        { field: 'set', operator: 'isOneOf', value: 'Jungle' },
      ],
    }
    expect(conditionMet(item, condition)).toBe(false)
  })

  it('evaluates OR group correctly - one matches', () => {
    const condition = {
      logic: 'OR',
      conditions: [
        { field: 'quantity', operator: 'gte', value: 10 },
        { field: 'set', operator: 'isOneOf', value: 'Base Set' },
      ],
    }
    expect(conditionMet(item, condition)).toBe(true)
  })

  it('evaluates OR group correctly - none match', () => {
    const condition = {
      logic: 'OR',
      conditions: [
        { field: 'quantity', operator: 'gte', value: 10 },
        { field: 'set', operator: 'isOneOf', value: 'Jungle' },
      ],
    }
    expect(conditionMet(item, condition)).toBe(false)
  })

  it('handles single condition in group', () => {
    const condition = {
      logic: 'AND',
      conditions: [{ field: 'quantity', operator: 'gte', value: 3 }],
    }
    expect(conditionMet(item, condition)).toBe(true)
  })

  it('handles empty conditions array', () => {
    const condition = { logic: 'AND', conditions: [] }
    expect(conditionMet(item, condition)).toBe(false)
  })

  it('skips sub-conditions with empty values', () => {
    const condition = {
      logic: 'AND',
      conditions: [
        { field: 'quantity', operator: 'gte', value: 3 },
        { field: 'set', operator: 'isOneOf', value: '' },
      ],
    }
    // Empty value sub-condition is skipped, so only quantity check matters
    expect(conditionMet(item, condition)).toBe(true)
  })

  it('handles three conditions with AND', () => {
    const condition = {
      logic: 'AND',
      conditions: [
        { field: 'quantity', operator: 'gte', value: 3 },
        { field: 'set', operator: 'isOneOf', value: 'Base Set' },
        { field: 'rarity', operator: 'isOneOf', value: 'Rare' },
      ],
    }
    expect(conditionMet(item, condition)).toBe(true)
  })

  it('handles three conditions with OR', () => {
    const condition = {
      logic: 'OR',
      conditions: [
        { field: 'quantity', operator: 'gte', value: 100 },
        { field: 'set', operator: 'isOneOf', value: 'Jungle' },
        { field: 'rarity', operator: 'isOneOf', value: 'Rare' },
      ],
    }
    expect(conditionMet(item, condition)).toBe(true)
  })

  it('still supports legacy flat format', () => {
    const condition = { field: 'quantity', operator: 'gte', value: 3 }
    expect(conditionMet(item, condition)).toBe(true)
  })
})

describe('describeCondition - group format', () => {
  it('describes AND group', () => {
    const condition = {
      logic: 'AND',
      conditions: [
        { field: 'quantity', operator: 'gte', value: 3 },
        { field: 'set', operator: 'isOneOf', value: 'Base Set' },
      ],
    }
    const result = describeCondition(condition)
    expect(result).toContain('AND')
    expect(result).toContain('Quantity')
    expect(result).toContain('Set')
  })

  it('describes OR group', () => {
    const condition = {
      logic: 'OR',
      conditions: [
        { field: 'quantity', operator: 'gte', value: 5 },
        { field: 'rarity', operator: 'isOneOf', value: 'Rare' },
      ],
    }
    const result = describeCondition(condition)
    expect(result).toContain('OR')
    expect(result).toContain('Quantity')
    expect(result).toContain('Rarity')
  })

  it('handles empty group', () => {
    const condition = { logic: 'AND', conditions: [] }
    expect(describeCondition(condition)).toBe('…')
  })

  it('handles single condition in group', () => {
    const condition = {
      logic: 'AND',
      conditions: [{ field: 'quantity', operator: 'gte', value: 5 }],
    }
    const result = describeCondition(condition)
    expect(result).toContain('Quantity')
    expect(result).toContain('5')
  })
})

describe('applyPipeline - group conditions', () => {
  const baseItem = {
    'TCG Market Price': '10.00',
    'TCG Low Price With Shipping': '12.00',
    'Total Quantity': '5',
    'Set Name': 'Base Set',
    'Rarity': 'Rare',
  }

  it('applies rule with AND group condition', () => {
    const item = { ...baseItem, 'TCG Marketplace Price': '10.00' }
    const steps = [{
      type: 'rule',
      condition: {
        logic: 'AND',
        conditions: [
          { field: 'quantity', operator: 'gte', value: 3 },
          { field: 'set', operator: 'isOneOf', value: 'Base Set' },
        ],
      },
      action: { type: 'percent', value: 10 },
    }]
    const result = applyPipeline([item], steps)
    expect(result[0]['TCG Marketplace Price']).toBe('11.00')
  })

  it('skips rule when AND group partially fails', () => {
    const item = { ...baseItem, 'TCG Marketplace Price': '10.00' }
    const steps = [{
      type: 'rule',
      condition: {
        logic: 'AND',
        conditions: [
          { field: 'quantity', operator: 'gte', value: 3 },
          { field: 'set', operator: 'isOneOf', value: 'Jungle' },
        ],
      },
      action: { type: 'percent', value: 10 },
    }]
    const result = applyPipeline([item], steps)
    expect(result[0]['TCG Marketplace Price']).toBe('10.00')
  })

  it('applies rule with OR group condition', () => {
    const item = { ...baseItem, 'TCG Marketplace Price': '10.00' }
    const steps = [{
      type: 'rule',
      condition: {
        logic: 'OR',
        conditions: [
          { field: 'quantity', operator: 'gte', value: 100 },
          { field: 'set', operator: 'isOneOf', value: 'Base Set' },
        ],
      },
      action: { type: 'amount', value: 2.00 },
    }]
    const result = applyPipeline([item], steps)
    expect(result[0]['TCG Marketplace Price']).toBe('12.00')
  })
})

describe('countMatches - group conditions', () => {
  const inventory = [
    { 'Total Quantity': '5', 'Set Name': 'Base Set' },
    { 'Total Quantity': '2', 'Set Name': 'Jungle' },
    { 'Total Quantity': '3', 'Set Name': 'Base Set' },
  ]

  it('counts matches for AND group', () => {
    const step = {
      type: 'rule',
      condition: {
        logic: 'AND',
        conditions: [
          { field: 'quantity', operator: 'gte', value: 3 },
          { field: 'set', operator: 'isOneOf', value: 'Base Set' },
        ],
      },
    }
    expect(countMatches(inventory, step)).toBe(2)
  })

  it('counts matches for OR group', () => {
    const step = {
      type: 'rule',
      condition: {
        logic: 'OR',
        conditions: [
          { field: 'quantity', operator: 'gte', value: 5 },
          { field: 'set', operator: 'isOneOf', value: 'Jungle' },
        ],
      },
    }
    expect(countMatches(inventory, step)).toBe(2)
  })
})

describe('CONDITION_FIELDS', () => {
  it('has expected fields', () => {
    const ids = CONDITION_FIELDS.map((f) => f.id)
    expect(ids).toContain('quantity')
    expect(ids).toContain('avgDailySold')
    expect(ids).toContain('releaseDate')
    expect(ids).toContain('set')
    expect(ids).toContain('rarity')
    expect(ids).toContain('condition')
  })

  it('each field has required properties', () => {
    CONDITION_FIELDS.forEach((field) => {
      expect(field).toHaveProperty('id')
      expect(field).toHaveProperty('label')
      expect(field).toHaveProperty('column')
      expect(field).toHaveProperty('kind')
      expect(['numeric', 'text', 'date']).toContain(field.kind)
    })
  })
})