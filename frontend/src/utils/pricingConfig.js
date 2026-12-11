/**
 * Pricing pipeline configuration persistence.
 *
 * Configurations are saved to localStorage so the last-used pipeline is
 * automatically restored on load. They can also be exported/imported as
 * JSON files for sharing or backup.
 */

const STORAGE_KEY = 'mm-pricing-configs'
const LAST_USED_KEY = 'mm-last-pricing-config'

/**
 * Read all saved configurations from localStorage.
 * Returns an array of { id, name, baseline, rules, savedAt }.
 */
export function loadConfigs() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY)
    if (!raw) return []
    const parsed = JSON.parse(raw)
    return Array.isArray(parsed) ? parsed : []
  } catch {
    return []
  }
}

/**
 * Save all configurations to localStorage.
 */
function saveConfigs(configs) {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(configs))
  } catch {
    // storage unavailable — configs just won't persist
  }
}

/**
 * Save a named pricing configuration.
 * If a config with the same name exists, it is updated; otherwise a new one is created.
 * @param {string} name - The configuration name.
 * @param {object} baseline - The baseline step.
 * @param {Array} rules - The array of rule steps.
 * @returns {object} The saved configuration.
 */
export function saveConfig(name, baseline, rules) {
  const configs = loadConfigs()
  const now = new Date().toISOString()
  const existing = configs.find((c) => c.name === name)

  let saved
  if (existing) {
    existing.baseline = baseline
    existing.rules = rules
    existing.savedAt = now
    saved = existing
  } else {
    saved = {
      id: `config-${Date.now()}-${Math.random().toString(36).slice(2, 9)}`,
      name,
      baseline,
      rules,
      savedAt: now,
    }
    configs.push(saved)
  }

  saveConfigs(configs)
  setLastUsedConfig(saved.id)
  return saved
}

/**
 * Delete a saved configuration by ID.
 * @param {string} id
 */
export function deleteConfig(id) {
  const configs = loadConfigs()
  const filtered = configs.filter((c) => c.id !== id)
  saveConfigs(filtered)

  // Clear last-used if it was the deleted config
  try {
    if (localStorage.getItem(LAST_USED_KEY) === id) {
      localStorage.removeItem(LAST_USED_KEY)
    }
  } catch {
    // ignore
  }
}

/**
 * Get the last-used configuration ID.
 * @returns {string|null}
 */
export function getLastUsedConfigId() {
  try {
    return localStorage.getItem(LAST_USED_KEY)
  } catch {
    return null
  }
}

/**
 * Set the last-used configuration ID.
 * @param {string} id
 */
function setLastUsedConfig(id) {
  try {
    localStorage.setItem(LAST_USED_KEY, id)
  } catch {
    // ignore
  }
}

/**
 * Load the last-used configuration.
 * @returns {object|null} The configuration or null if none exists.
 */
export function loadLastConfig() {
  const id = getLastUsedConfigId()
  if (!id) return null
  const configs = loadConfigs()
  return configs.find((c) => c.id === id) || null
}

/**
 * Export a configuration as a JSON file for download.
 * @param {object} config - The configuration to export.
 */
export function exportConfig(config) {
  const data = {
    version: 1,
    name: config.name,
    baseline: config.baseline,
    rules: config.rules,
    exportedAt: new Date().toISOString(),
  }
  const json = JSON.stringify(data, null, 2)
  const blob = new Blob([json], { type: 'application/json;charset=utf-8;' })
  const url = URL.createObjectURL(blob)
  const link = document.createElement('a')
  link.href = url
  link.download = `${config.name.replace(/[^a-z0-9]/gi, '_')}_pricing_config.json`
  link.style.display = 'none'
  document.body.appendChild(link)
  link.click()
  document.body.removeChild(link)
  URL.revokeObjectURL(url)
}

/**
 * Import a configuration from a JSON file.
 * @param {File} file - The JSON file to import.
 * @returns {Promise<object>} The imported configuration.
 */
export function importConfig(file) {
  return new Promise((resolve, reject) => {
    const reader = new FileReader()
    reader.onload = (e) => {
      try {
        const data = JSON.parse(e.target.result)
        if (!data.name || !data.baseline || !Array.isArray(data.rules)) {
          reject(new Error('Invalid configuration file format.'))
          return
        }
        resolve({
          name: data.name,
          baseline: data.baseline,
          rules: data.rules,
        })
      } catch (err) {
        reject(new Error('Failed to parse configuration file: ' + err.message))
      }
    }
    reader.onerror = () => reject(new Error('Failed to read file.'))
    reader.readAsText(file)
  })
}