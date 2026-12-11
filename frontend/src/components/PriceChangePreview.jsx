import { useMemo } from 'react'

function calculatePriceChanges(inventory) {
  if (!inventory || inventory.length === 0) {
    return {
      total: 0,
      increased: 0,
      decreased: 0,
      unchanged: 0,
      avgChange: 0,
      totalValueChange: 0,
    }
  }

  let increased = 0
  let decreased = 0
  let unchanged = 0
  let totalPercentChange = 0
  let totalValueChange = 0

  inventory.forEach((item) => {
    const oldPrice = item._originalPrice || 0
    const newPrice = parseFloat(item['TCG Marketplace Price']) || 0
    const quantity = parseInt(item['Total Quantity']) || 0

    if (oldPrice === 0 && newPrice === 0) {
      unchanged++
      return
    }

    if (newPrice > oldPrice) {
      increased++
      if (oldPrice > 0) {
        const percentChange = ((newPrice - oldPrice) / oldPrice) * 100
        totalPercentChange += percentChange
      }
    } else if (newPrice < oldPrice) {
      decreased++
      if (oldPrice > 0) {
        const percentChange = ((newPrice - oldPrice) / oldPrice) * 100
        totalPercentChange += percentChange
      }
    } else {
      unchanged++
    }

    // Calculate total value change (considering quantity)
    totalValueChange += (newPrice - oldPrice) * quantity
  })

  const changed = increased + decreased
  const avgChange = changed > 0 ? totalPercentChange / changed : 0

  return {
    total: inventory.length,
    increased,
    decreased,
    unchanged,
    avgChange,
    totalValueChange,
  }
}

export default function PriceChangePreview({ inventory }) {
  const stats = useMemo(() => calculatePriceChanges(inventory), [inventory])

  if (!inventory || inventory.length === 0) {
    return null
  }

  const hasChanges = stats.increased > 0 || stats.decreased > 0

  return (
    <div className="price-preview">
      <h3>📊 Price Change Summary</h3>
      <div className="preview-stats">
        <div className="stat-row">
          <span className="stat-label">Total Items:</span>
          <span className="stat-value">{stats.total}</span>
        </div>
        {hasChanges ? (
          <>
            <div className="stat-row">
              <span className="stat-label">
                <span className="stat-indicator price-up">↑</span> Increased:
              </span>
              <span className="stat-value price-up">{stats.increased}</span>
            </div>
            <div className="stat-row">
              <span className="stat-label">
                <span className="stat-indicator price-down">↓</span> Decreased:
              </span>
              <span className="stat-value price-down">{stats.decreased}</span>
            </div>
            <div className="stat-row">
              <span className="stat-label">
                <span className="stat-indicator price-same">→</span> Unchanged:
              </span>
              <span className="stat-value">{stats.unchanged}</span>
            </div>
            <div className="stat-row highlight">
              <span className="stat-label">Avg Change:</span>
              <span className={`stat-value ${stats.avgChange > 0 ? 'price-up' : stats.avgChange < 0 ? 'price-down' : ''}`}>
                {stats.avgChange > 0 ? '+' : ''}{stats.avgChange.toFixed(1)}%
              </span>
            </div>
            <div className="stat-row highlight">
              <span className="stat-label">Total Value Change:</span>
              <span className={`stat-value ${stats.totalValueChange > 0 ? 'price-up' : stats.totalValueChange < 0 ? 'price-down' : ''}`}>
                {stats.totalValueChange > 0 ? '+' : ''}${stats.totalValueChange.toFixed(2)}
              </span>
            </div>
          </>
        ) : (
          <div className="stat-row">
            <span className="stat-label">No price changes yet</span>
          </div>
        )}
      </div>
    </div>
  )
}