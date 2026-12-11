import { describe, it, expect, beforeEach } from 'vitest'
import {
  loadConfigs,
  saveConfig,
  deleteConfig,
  loadLastConfig,
  exportConfig,
  importConfig,
} from '../utils/pricingConfig'

describe('pricingConfig', () => {
  beforeEach(() => {
    // Clear localStorage before each test
    localStorage.clear()
  })

  describe('loadConfigs', () => {
    it('returns empty array when no configs exist', () => {
      const configs = loadConfigs()
      expect(configs).toEqual([])
    })

    it('returns empty array when localStorage has invalid data', () => {
      localStorage.setItem('mm-pricing-configs', 'invalid json')
      const configs = loadConfigs()
      expect(configs).toEqual([])
    })

    it('returns empty array when localStorage has non-array data', () => {
      localStorage.setItem('mm-pricing-configs', JSON.stringify({ not: 'array' }))
      const configs = loadConfigs()
      expect(configs).toEqual([])
    })
  })

  describe('saveConfig', () => {
    it('creates a new configuration', () => {
      const baseline = { type: 'baseline', percent: 105, shippingCost: 0.7 }
      const rules = [{ type: 'rule', condition: { field: 'quantity', operator: 'gte', value: 5 } }]

      const saved = saveConfig('Test Config', baseline, rules)

      expect(saved).toHaveProperty('id')
      expect(saved.name).toBe('Test Config')
      expect(saved.baseline).toEqual(baseline)
      expect(saved.rules).toEqual(rules)
      expect(saved).toHaveProperty('savedAt')

      const configs = loadConfigs()
      expect(configs).toHaveLength(1)
      expect(configs[0].name).toBe('Test Config')
    })

    it('updates an existing configuration with the same name', () => {
      const baseline1 = { type: 'baseline', percent: 105, shippingCost: 0.7 }
      const rules1 = [{ type: 'rule', condition: { field: 'quantity', operator: 'gte', value: 5 } }]

      const saved1 = saveConfig('Test Config', baseline1, rules1)
      const firstId = saved1.id

      const baseline2 = { type: 'baseline', percent: 110, shippingCost: 0.8 }
      const rules2 = [{ type: 'rule', condition: { field: 'quantity', operator: 'gte', value: 10 } }]

      const saved2 = saveConfig('Test Config', baseline2, rules2)

      expect(saved2.id).toBe(firstId)
      expect(saved2.baseline).toEqual(baseline2)
      expect(saved2.rules).toEqual(rules2)

      const configs = loadConfigs()
      expect(configs).toHaveLength(1)
      expect(configs[0].name).toBe('Test Config')
      expect(configs[0].baseline).toEqual(baseline2)
    })

    it('creates multiple configurations with different names', () => {
      const baseline = { type: 'baseline', percent: 105, shippingCost: 0.7 }
      const rules = []

      saveConfig('Config 1', baseline, rules)
      saveConfig('Config 2', baseline, rules)
      saveConfig('Config 3', baseline, rules)

      const configs = loadConfigs()
      expect(configs).toHaveLength(3)
    })
  })

  describe('deleteConfig', () => {
    it('deletes a configuration by ID', () => {
      const baseline = { type: 'baseline', percent: 105, shippingCost: 0.7 }
      const rules = []

      const saved1 = saveConfig('Config 1', baseline, rules)
      saveConfig('Config 2', baseline, rules)

      expect(loadConfigs()).toHaveLength(2)

      deleteConfig(saved1.id)

      const configs = loadConfigs()
      expect(configs).toHaveLength(1)
      expect(configs[0].name).toBe('Config 2')
    })

    it('clears last-used config when deleting the last-used config', () => {
      const baseline = { type: 'baseline', percent: 105, shippingCost: 0.7 }
      const rules = []

      const saved = saveConfig('Test Config', baseline, rules)
      expect(loadLastConfig()).not.toBeNull()

      deleteConfig(saved.id)

      expect(loadLastConfig()).toBeNull()
    })
  })

  describe('loadLastConfig', () => {
    it('returns null when no configs exist', () => {
      const lastConfig = loadLastConfig()
      expect(lastConfig).toBeNull()
    })

    it('returns the last saved configuration', () => {
      const baseline1 = { type: 'baseline', percent: 105, shippingCost: 0.7 }
      const rules1 = []

      const baseline2 = { type: 'baseline', percent: 110, shippingCost: 0.8 }
      const rules2 = []

      saveConfig('Config 1', baseline1, rules1)
      saveConfig('Config 2', baseline2, rules2)

      const lastConfig = loadLastConfig()
      expect(lastConfig).not.toBeNull()
      expect(lastConfig.name).toBe('Config 2')
      expect(lastConfig.baseline).toEqual(baseline2)
    })

    it('returns null when last-used config ID does not exist', () => {
      localStorage.setItem('mm-last-pricing-config', 'nonexistent-id')
      const lastConfig = loadLastConfig()
      expect(lastConfig).toBeNull()
    })
  })

  describe('exportConfig', () => {
    it('creates a downloadable JSON file', () => {
      const config = {
        id: 'test-id',
        name: 'Test Config',
        baseline: { type: 'baseline', percent: 105, shippingCost: 0.7 },
        rules: [],
        savedAt: new Date().toISOString(),
      }

      // Mock URL.createObjectURL and document.createElement
      const mockLink = {
        href: '',
        download: '',
        style: {},
        click: () => {},
      }

      global.URL.createObjectURL = () => 'blob:test-url'
      global.URL.revokeObjectURL = () => {}
      global.document.createElement = () => mockLink
      global.document.body.appendChild = () => {}
      global.document.body.removeChild = () => {}

      exportConfig(config)

      expect(mockLink.download).toBe('Test_Config_pricing_config.json')
    })
  })

  describe('importConfig', () => {
    it('imports a valid configuration file', async () => {
      const configData = {
        name: 'Imported Config',
        baseline: { type: 'baseline', percent: 105, shippingCost: 0.7 },
        rules: [{ type: 'rule', condition: { field: 'quantity', operator: 'gte', value: 5 } }],
      }

      const mockFile = new File([JSON.stringify(configData)], 'config.json', {
        type: 'application/json',
      })

      const result = await importConfig(mockFile)

      expect(result).toEqual(configData)
    })

    it('rejects invalid configuration files', async () => {
      const invalidData = { invalid: 'data' }

      const mockFile = new File([JSON.stringify(invalidData)], 'invalid.json', {
        type: 'application/json',
      })

      await expect(importConfig(mockFile)).rejects.toThrow('Invalid configuration file format.')
    })

    it('rejects malformed JSON files', async () => {
      const mockFile = new File(['invalid json{'], 'malformed.json', {
        type: 'application/json',
      })

      await expect(importConfig(mockFile)).rejects.toThrow('Failed to parse configuration file')
    })
  })
})