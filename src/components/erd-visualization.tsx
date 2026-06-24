'use client'

import React, { useMemo } from 'react'

interface ErdField {
  name: string
  type: string
  isPK?: boolean
  isFK?: boolean
}

interface ErdEntity {
  name: string
  fields: ErdField[]
}

interface ErdRelationship {
  from: string
  to: string
  type: string
  label?: string
}

interface ErdVisualizationProps {
  entities: ErdEntity[]
  relationships: ErdRelationship[]
}

export function ErdVisualization({ entities, relationships }: ErdVisualizationProps) {
  const entityPositions = useMemo(() => {
    const cols = Math.min(entities.length, 3)
    const positions: Record<string, { x: number; y: number; w: number; h: number }> = {}
    const cardW = 240
    const cardH = 48 + 32 * 1.4 + 34 // header + fields + padding
    const gapX = 40
    const gapY = 32

    entities.forEach((entity, i) => {
      const col = i % cols
      const row = Math.floor(i / cols)
      positions[entity.name] = {
        x: col * (cardW + gapX),
        y: row * (cardH + gapY),
        w: cardW,
        h: cardH,
      }
    })
    return positions
  }, [entities])

  const svgWidth = useMemo(() => {
    if (entities.length === 0) return 600
    const cols = Math.min(entities.length, 3)
    const cardW = 240
    const gapX = 40
    return cols * (cardW + gapX) - gapX + 40
  }, [entities])

  const svgHeight = useMemo(() => {
    if (entities.length === 0) return 400
    const cols = Math.min(entities.length, 3)
    const rows = Math.ceil(entities.length / cols)
    const cardH = 48 + 32 * 1.4 + 34
    const gapY = 32
    return rows * (cardH + gapY) - gapY + 40
  }, [entities])

  const connectionLines = useMemo(() => {
    const getPoint = (entityName: string, side: 'left' | 'right' | 'top' | 'bottom') => {
      const pos = entityPositions[entityName]
      if (!pos) return { x: 0, y: 0 }
      switch (side) {
        case 'left': return { x: pos.x, y: pos.y + pos.h / 2 }
        case 'right': return { x: pos.x + pos.w, y: pos.y + pos.h / 2 }
        case 'top': return { x: pos.x + pos.w / 2, y: pos.y }
        case 'bottom': return { x: pos.x + pos.w / 2, y: pos.y + pos.h }
      }
    }

    return relationships
      .filter((r) => entityPositions[r.from] && entityPositions[r.to])
      .map((r) => {
        const fromPos = entityPositions[r.from]
        const toPos = entityPositions[r.to]

        let fromPt: { x: number; y: number }
        let toPt: { x: number; y: number }

        if (toPos.x > fromPos.x + fromPos.w) {
          fromPt = getPoint(r.from, 'right')
          toPt = getPoint(r.to, 'left')
        } else if (fromPos.x > toPos.x + toPos.w) {
          fromPt = getPoint(r.from, 'left')
          toPt = getPoint(r.to, 'right')
        } else if (toPos.y > fromPos.y) {
          fromPt = getPoint(r.from, 'bottom')
          toPt = getPoint(r.to, 'top')
        } else {
          fromPt = getPoint(r.from, 'top')
          toPt = getPoint(r.to, 'bottom')
        }

        const midX = (fromPt.x + toPt.x) / 2
        const midY = (fromPt.y + toPt.y) / 2

        let path = ''
        if (fromPt.x !== toPt.x && fromPt.y !== toPt.y) {
          // Curved path
          const dx = toPt.x - fromPt.x
          const dy = toPt.y - fromPt.y
          if (Math.abs(dx) > Math.abs(dy)) {
            path = `M ${fromPt.x} ${fromPt.y} C ${fromPt.x + dx * 0.5} ${fromPt.y}, ${toPt.x - dx * 0.5} ${toPt.y}, ${toPt.x} ${toPt.y}`
          } else {
            path = `M ${fromPt.x} ${fromPt.y} C ${fromPt.x} ${fromPt.y + dy * 0.5}, ${toPt.x} ${toPt.y - dy * 0.5}, ${toPt.x} ${toPt.y}`
          }
        } else {
          path = `M ${fromPt.x} ${fromPt.y} L ${toPt.x} ${toPt.y}`
        }

        return { path, midX, midY, label: r.label, type: r.type, from: r.from, to: r.to }
      })
  }, [relationships, entityPositions])

  if (entities.length === 0) {
    return (
      <div className="text-center py-12 text-muted-foreground">
        <p className="text-sm">No entity data available</p>
      </div>
    )
  }

  return (
    <div className="overflow-x-auto custom-scrollbar">
      <div className="relative min-w-fit" style={{ padding: '20px' }}>
        <svg
          className="absolute top-0 left-0 pointer-events-none"
          width={svgWidth}
          height={svgHeight}
          style={{ padding: '20px' }}
        >
          <defs>
            <marker id="erd-arrowhead" markerWidth="8" markerHeight="6" refX="8" refY="3" orient="auto">
              <polygon points="0 0, 8 3, 0 6" className="fill-amber-600 dark:fill-amber-500" />
            </marker>
          </defs>
          {connectionLines.map((line, i) => (
            <g key={`rel-${i}`}>
              <path
                d={line.path}
                fill="none"
                className="stroke-amber-500/60 dark:stroke-amber-400/60"
                strokeWidth={1.5}
                strokeDasharray={line.type === 'many-to-many' ? '6 3' : undefined}
                markerEnd="url(#erd-arrowhead)"
              />
              {line.label && (
                <text
                  x={line.midX}
                  y={line.midY - 8}
                  textAnchor="middle"
                  className="fill-muted-foreground text-[10px] select-none"
                >
                  {line.label}
                </text>
              )}
            </g>
          ))}
        </svg>

        {/* Entity Cards */}
        <div className="relative flex flex-wrap gap-8 justify-start" style={{ gap: '32px 40px' }}>
          {entities.map((entity) => (
            <div
              key={entity.name}
              className="bg-background border border-border rounded-lg shadow-sm overflow-hidden min-w-[240px] max-w-[280px] flex-shrink-0"
            >
              {/* Header */}
              <div className="bg-amber-600 text-white px-4 py-2.5">
                <h3 className="font-semibold text-sm">{entity.name}</h3>
              </div>
              {/* Fields */}
              <div className="divide-y divide-border">
                {entity.fields.map((field) => (
                  <div key={field.name} className="flex items-center gap-2 px-4 py-1.5 text-xs">
                    <span className="font-mono font-medium text-foreground min-w-[80px] truncate">
                      {field.name}
                    </span>
                    <span className="text-muted-foreground font-mono text-[11px] flex-shrink-0">
                      {field.type}
                    </span>
                    <div className="flex gap-1 ml-auto flex-shrink-0">
                      {field.isPK && (
                        <span className="bg-amber-500/10 text-amber-700 dark:text-amber-400 px-1.5 py-0.5 rounded text-[10px] font-semibold leading-none">
                          PK
                        </span>
                      )}
                      {field.isFK && (
                        <span className="bg-emerald-500/10 text-emerald-700 dark:text-emerald-400 px-1.5 py-0.5 rounded text-[10px] font-semibold leading-none">
                          FK
                        </span>
                      )}
                    </div>
                  </div>
                ))}
              </div>
            </div>
          ))}
        </div>
      </div>
    </div>
  )
}