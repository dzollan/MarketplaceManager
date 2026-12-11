import { useState } from 'react'
import {
  CONDITION_FIELDS,
  NUMERIC_OPERATORS,
  TEXT_OPERATORS,
  DATE_OPERATORS,
  ACTION_TYPES,
  makeRule,
  countMatches,
  describeCondition,
} from '../utils/pricingPipeline'

function BaselineStep({ baseline, setBaseline, inventory }) {
  const [editing, setEditing] = useState(false)
  const matches = countMatches(inventory, baseline)

  return (
    <div className="pipeline-step step-baseline">
      <div className="step-header">
        <span className="step-number">1</span>
        <span className="step-title">Baseline Pricing</span>
        <span className="step-matches">{matches} items</span>
        <button className="btn-icon" onClick={() => setEditing(!editing)} title="Edit baseline">
          {editing ? '✓' : '✎'}
        </button>
      </div>
      <div className="step-summary">
        {baseline.percent}% of max(market, low+ship − ${baseline.shippingCost.toFixed(2)})
        {(baseline.minPrice || baseline.maxPrice) && (
          <span className="guardrail-hint">
            {' '}· Range: ${baseline.minPrice || '0'} – ${baseline.maxPrice || '∞'}
          </span>
        )}
      </div>
      {editing && (
        <div className="step-settings">
          <label>
            Markup %
            <input
              type="number"
              min="1"
              step="0.1"
              value={baseline.percent}
              onChange={(e) => setBaseline({ ...baseline, percent: Number(e.target.value) })}
              className="input-small"
            />
          </label>
          <label>
            Shipping cost ($)
            <input
              type="number"
              min="0"
              step="0.01"
              value={baseline.shippingCost}
              onChange={(e) => setBaseline({ ...baseline, shippingCost: Number(e.target.value) })}
              className="input-small"
            />
          </label>
          <label>
            Min price ($)
            <input
              type="number"
              min="0"
              step="0.01"
              placeholder="No limit"
              value={baseline.minPrice ?? ''}
              onChange={(e) => setBaseline({ ...baseline, minPrice: e.target.value })}
              className="input-small"
            />
          </label>
          <label>
            Max price ($)
            <input
              type="number"
              min="0"
              step="0.01"
              placeholder="No limit"
              value={baseline.maxPrice ?? ''}
              onChange={(e) => setBaseline({ ...baseline, maxPrice: e.target.value })}
              className="input-small"
            />
          </label>
        </div>
      )}
    </div>
  )
}

function SubConditionEditor({ sub, index, onChange, onRemove, canRemove }) {
  const field = CONDITION_FIELDS.find((f) => f.id === sub.field)
  const isText = field?.kind === 'text'
  const isDate = field?.kind === 'date'
  const operators = isText ? TEXT_OPERATORS : isDate ? DATE_OPERATORS : NUMERIC_OPERATORS

  const handleFieldChange = (fieldId) => {
    const nextField = CONDITION_FIELDS.find((f) => f.id === fieldId)
    const updated = { ...sub, field: fieldId }
    if (nextField.kind === 'text') {
      updated.operator = 'isOneOf'
      updated.value = ''
    } else if (nextField.kind === 'date') {
      updated.operator = 'before'
      updated.value = ''
    } else if (sub.operator === 'isOneOf' || sub.operator === 'before' || sub.operator === 'after') {
      updated.operator = 'gte'
      updated.value = 3
    }
    onChange(index, updated)
  }

  return (
    <div className="sub-condition-row">
      <select
        value={sub.field}
        onChange={(e) => handleFieldChange(e.target.value)}
        className="select"
      >
        {CONDITION_FIELDS.map((f) => (
          <option key={f.id} value={f.id}>{f.label}</option>
        ))}
      </select>
      <select
        value={sub.operator}
        onChange={(e) => onChange(index, { ...sub, operator: e.target.value })}
        className="select"
      >
        {operators.map((o) => (
          <option key={o.id} value={o.id}>{o.label}</option>
        ))}
      </select>
      {isText ? (
        <input
          type="text"
          placeholder="Comma-separated values…"
          value={sub.value}
          onChange={(e) => onChange(index, { ...sub, value: e.target.value })}
          className="input-small input-wide"
        />
      ) : isDate ? (
        <input
          type="date"
          value={sub.value}
          onChange={(e) => onChange(index, { ...sub, value: e.target.value })}
          className="input-small"
        />
      ) : (
        <input
          type="number"
          step="any"
          value={sub.value}
          onChange={(e) => onChange(index, { ...sub, value: e.target.value })}
          className="input-small"
        />
      )}
      {canRemove && (
        <button className="btn-icon btn-danger" onClick={() => onRemove(index)} title="Remove condition">✕</button>
      )}
    </div>
  )
}

function ConditionGroupEditor({ condition, onChange }) {
  const [expanded, setExpanded] = useState(false)

  // Normalize: ensure we always have a group format
  const isGroup = condition.logic && Array.isArray(condition.conditions)
  const logic = isGroup ? condition.logic : 'AND'
  const conditions = isGroup ? condition.conditions : [{ field: condition.field, operator: condition.operator, value: condition.value }]

  const setLogic = (newLogic) => {
    onChange({ logic: newLogic, conditions })
  }

  const addCondition = () => {
    onChange({ logic, conditions: [...conditions, { field: 'quantity', operator: 'gte', value: 3 }] })
    if (!expanded) setExpanded(true)
  }

  const updateCondition = (index, updated) => {
    const next = [...conditions]
    next[index] = updated
    onChange({ logic, conditions: next })
  }

  const removeCondition = (index) => {
    const next = conditions.filter((_, i) => i !== index)
    onChange({ logic, conditions: next.length > 0 ? next : [{ field: 'quantity', operator: 'gte', value: 3 }] })
  }

  return (
    <div className="condition-group-editor">
      <div className="condition-group-header">
        <button className="btn-expand" onClick={() => setExpanded(!expanded)} title={expanded ? 'Collapse' : 'Expand'}>
          {expanded ? '▼' : '▶'}
        </button>
        <span className="condition-group-label">Conditions</span>
        <span className="condition-count">{conditions.length}</span>
        <select
          value={logic}
          onChange={(e) => setLogic(e.target.value)}
          className="select select-logic"
          title="Combine conditions with"
        >
          <option value="AND">AND (all must match)</option>
          <option value="OR">OR (any must match)</option>
        </select>
      </div>
      {expanded && (
        <div className="condition-group-body">
          {conditions.map((sub, i) => (
            <SubConditionEditor
              key={i}
              sub={sub}
              index={i}
              onChange={updateCondition}
              onRemove={removeCondition}
              canRemove={conditions.length > 1}
            />
          ))}
          <button className="btn btn-sm btn-add-condition" onClick={addCondition}>
            + Add Condition
          </button>
        </div>
      )}
    </div>
  )
}

function RuleStep({ rule, setRule, remove, moveUp, moveDown, canMoveUp, canMoveDown, inventory }) {
  const matches = countMatches(inventory, rule)
  const action = ACTION_TYPES.find((a) => a.id === rule.action.type)

  return (
    <div className="pipeline-step step-rule">
      <div className="step-header">
        <span className="step-title">{describeCondition(rule.condition)}</span>
        <span className="step-matches">{matches} items</span>
        <div className="step-actions">
          <button className="btn-icon" onClick={moveUp} disabled={!canMoveUp} title="Move up">↑</button>
          <button className="btn-icon" onClick={moveDown} disabled={!canMoveDown} title="Move down">↓</button>
          <button className="btn-icon btn-danger" onClick={remove} title="Remove rule">✕</button>
        </div>
      </div>
      <div className="step-summary">
        → {action?.label}: {rule.action.type === 'amount' ? `$${rule.action.value}` : rule.action.value}
        {rule.action.type === 'percent' && '%'}
        {(rule.minPrice || rule.maxPrice) && (
          <span className="guardrail-hint">
            {' '}· Range: ${rule.minPrice || '0'} – ${rule.maxPrice || '∞'}
          </span>
        )}
      </div>
      <div className="step-settings">
        <ConditionGroupEditor
          condition={rule.condition}
          onChange={(newCondition) => setRule({ ...rule, condition: newCondition })}
        />
        <div className="form-row">
          <label>
            Then
            <select
              value={rule.action.type}
              onChange={(e) => setRule({ ...rule, action: { ...rule.action, type: e.target.value } })}
              className="select"
            >
              {ACTION_TYPES.map((a) => (
                <option key={a.id} value={a.id}>{a.label}</option>
              ))}
            </select>
          </label>
          <label>
            <input
              type="number"
              step="any"
              value={rule.action.value}
              onChange={(e) => setRule({ ...rule, action: { ...rule.action, value: e.target.value } })}
              className="input-small"
            />
          </label>
        </div>
        <div className="form-row">
          <label>
            Min price ($)
            <input
              type="number"
              min="0"
              step="0.01"
              placeholder="No limit"
              value={rule.minPrice ?? ''}
              onChange={(e) => setRule({ ...rule, minPrice: e.target.value })}
              className="input-small"
            />
          </label>
          <label>
            Max price ($)
            <input
              type="number"
              min="0"
              step="0.01"
              placeholder="No limit"
              value={rule.maxPrice ?? ''}
              onChange={(e) => setRule({ ...rule, maxPrice: e.target.value })}
              className="input-small"
            />
          </label>
        </div>
      </div>
    </div>
  )
}

export default function PipelinePanel({
  baseline,
  setBaseline,
  rules,
  setRules,
  onRun,
  canRun,
  disabled,
  inventory,
}) {
  const updateRule = (newRule) => {
    setRules(rules.map((r) => (r.id === newRule.id ? newRule : r)))
  }

  const moveRule = (index, dir) => {
    const target = index + dir
    if (target < 0 || target >= rules.length) return
    const next = [...rules]
    ;[next[index], next[target]] = [next[target], next[index]]
    setRules(next)
  }

  return (
    <div className="card">
      <h2>🔀 Pricing Pipeline</h2>
      <p className="card-desc">Steps run top to bottom. Each step sees the price set by the one before it.</p>

      <div className="pipeline">
        <BaselineStep
          baseline={baseline}
          setBaseline={setBaseline}
          inventory={inventory}
        />

        {rules.map((rule, i) => (
          <RuleStep
            key={rule.id}
            rule={rule}
            setRule={updateRule}
            remove={() => setRules(rules.filter((r) => r.id !== rule.id))}
            moveUp={() => moveRule(i, -1)}
            moveDown={() => moveRule(i, 1)}
            canMoveUp={i > 0}
            canMoveDown={i < rules.length - 1}
            inventory={inventory}
          />
        ))}
      </div>

      <button
        className="btn btn-add-rule"
        onClick={() => setRules([...rules, makeRule()])}
        disabled={disabled}
      >
        + Add Rule
      </button>

      <button
        className="btn btn-run-pipeline"
        onClick={onRun}
        disabled={!canRun || disabled}
      >
        ▶ Run Pipeline
      </button>
    </div>
  )
}
