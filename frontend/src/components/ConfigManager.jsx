import { useState, useEffect, useRef } from 'react'
import {
  loadConfigs,
  saveConfig,
  deleteConfig,
  loadLastConfig,
  exportConfig,
  importConfig,
} from '../utils/pricingConfig'

export default function ConfigManager({ baseline, setBaseline, rules, setRules }) {
  const [configs, setConfigs] = useState([])
  const [selectedConfigId, setSelectedConfigId] = useState('')
  const [configName, setConfigName] = useState('')
  const [showSaveDialog, setShowSaveDialog] = useState(false)
  const fileInputRef = useRef(null)

  // Load saved configs on mount and restore the last-used one
  useEffect(() => {
    const saved = loadConfigs()
    setConfigs(saved)

    const lastConfig = loadLastConfig()
    if (lastConfig) {
      setBaseline(lastConfig.baseline)
      setRules(lastConfig.rules)
      setSelectedConfigId(lastConfig.id)
      setConfigName(lastConfig.name)
    }
  }, [setBaseline, setRules])

  const handleSave = () => {
    if (!configName.trim()) {
      alert('Please enter a configuration name.')
      return
    }
    const saved = saveConfig(configName.trim(), baseline, rules)
    setConfigs(loadConfigs())
    setSelectedConfigId(saved.id)
    setShowSaveDialog(false)
  }

  const handleLoad = (configId) => {
    const config = configs.find((c) => c.id === configId)
    if (config) {
      setBaseline(config.baseline)
      setRules(config.rules)
      setSelectedConfigId(config.id)
      setConfigName(config.name)
    }
  }

  const handleDelete = (configId) => {
    if (confirm('Are you sure you want to delete this configuration?')) {
      deleteConfig(configId)
      setConfigs(loadConfigs())
      if (selectedConfigId === configId) {
        setSelectedConfigId('')
        setConfigName('')
      }
    }
  }

  const handleExport = () => {
    if (!selectedConfigId) {
      alert('Please select a configuration to export.')
      return
    }
    const config = configs.find((c) => c.id === selectedConfigId)
    if (config) {
      exportConfig(config)
    }
  }

  const handleImport = async (event) => {
    const file = event.target.files?.[0]
    if (!file) return

    try {
      const imported = await importConfig(file)
      const saved = saveConfig(imported.name, imported.baseline, imported.rules)
      setConfigs(loadConfigs())
      setSelectedConfigId(saved.id)
      setConfigName(saved.name)
      setBaseline(saved.baseline)
      setRules(saved.rules)
    } catch (err) {
      alert('Failed to import configuration: ' + err.message)
    } finally {
      // Reset file input so the same file can be imported again
      if (fileInputRef.current) {
        fileInputRef.current.value = ''
      }
    }
  }

  return (
    <div className="config-manager">
      <div className="config-header">
        <h3>💾 Configuration</h3>
      </div>

      <div className="config-controls">
        <select
          value={selectedConfigId}
          onChange={(e) => handleLoad(e.target.value)}
          className="select config-select"
        >
          <option value="">— Select a configuration —</option>
          {configs.map((config) => (
            <option key={config.id} value={config.id}>
              {config.name}
            </option>
          ))}
        </select>

        <button
          className="btn btn-sm"
          onClick={() => setShowSaveDialog(true)}
          title="Save current pipeline as a configuration"
        >
          💾 Save
        </button>

        <button
          className="btn btn-sm"
          onClick={handleExport}
          disabled={!selectedConfigId}
          title="Export selected configuration as JSON"
        >
          📤 Export
        </button>

        <button
          className="btn btn-sm"
          onClick={() => fileInputRef.current?.click()}
          title="Import a configuration from a JSON file"
        >
          📥 Import
        </button>

        <input
          ref={fileInputRef}
          type="file"
          accept=".json,application/json"
          onChange={handleImport}
          style={{ display: 'none' }}
        />

        {selectedConfigId && (
          <button
            className="btn btn-sm btn-danger"
            onClick={() => handleDelete(selectedConfigId)}
            title="Delete selected configuration"
          >
            🗑️
          </button>
        )}
      </div>

      {showSaveDialog && (
        <div className="config-save-dialog">
          <div className="config-save-content">
            <h4>Save Configuration</h4>
            <label>
              Configuration Name:
              <input
                type="text"
                value={configName}
                onChange={(e) => setConfigName(e.target.value)}
                placeholder="e.g., High-Value Cards Strategy"
                className="input"
              />
            </label>
            <div className="config-save-actions">
              <button className="btn btn-sm" onClick={handleSave}>
                Save
              </button>
              <button
                className="btn btn-sm"
                onClick={() => setShowSaveDialog(false)}
              >
                Cancel
              </button>
            </div>
          </div>
        </div>
      )}

      {configs.length > 0 && (
        <div className="config-info">
          <small>
            {configs.length} configuration{configs.length !== 1 ? 's' : ''} saved
            {selectedConfigId && (
              <> • Last saved: {configs.find((c) => c.id === selectedConfigId)?.savedAt
                ? new Date(configs.find((c) => c.id === selectedConfigId).savedAt).toLocaleString()
                : 'Unknown'}</>
            )}
          </small>
        </div>
      )}
    </div>
  )
}