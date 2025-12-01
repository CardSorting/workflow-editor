/**
 * Custom edge component that matches the color of the source node
 */

import React from 'react';
import { BaseEdge, getSmoothStepPath } from '@xyflow/react';
import type { EdgeProps } from '@xyflow/react';
import { useFlowStore } from '../../stores/flowStore';
import { getNodeColorInfo } from '../../utils/nodeColors';

export const ColoredEdge: React.FC<EdgeProps> = ({
  sourceX,
  sourceY,
  targetX,
  targetY,
  sourcePosition,
  targetPosition,
  source,
  style = {},
  selected,
}) => {
  const nodes = useFlowStore((state) => state.nodes);
  
  // Find the source node to get its color
  const sourceNode = nodes.find(n => n.id === source);
  
  // Get color from source node, default to primary if not found
  let edgeColor = 'hsl(var(--primary))';
  if (sourceNode && sourceNode.data) {
    const colorInfo = getNodeColorInfo(sourceNode.data.classType);
    edgeColor = colorInfo.hexColor;
  }
  
  // Calculate smoothstep path with better spacing
  const [edgePath] = getSmoothStepPath({
    sourceX,
    sourceY,
    sourcePosition,
    targetX,
    targetY,
    targetPosition,
  });

  // Create a unique marker ID for this edge color (sanitize for use in ID)
  const colorId = edgeColor.replace('#', '').replace(/[^a-zA-Z0-9]/g, '');
  const markerId = `react-flow__arrowclosed-${colorId}`;

  // Use slightly softer color with opacity for non-selected edges
  const edgeStrokeColor = selected 
    ? edgeColor 
    : edgeColor.length === 7 
      ? `${edgeColor}CC` // Add alpha for softer look
      : edgeColor;

  return (
    <>
      {/* Define SVG marker with cleaner arrow design */}
      <defs>
        <marker
          id={markerId}
          markerWidth="10"
          markerHeight="10"
          viewBox="-5 -5 10 10"
          markerUnits="strokeWidth"
          orient="auto"
          refX="5"
          refY="0"
        >
          <path
            d="M -5,-3 L 0,0 L -5,3 Z"
            fill={edgeStrokeColor}
            stroke={edgeStrokeColor}
            strokeWidth="0.5"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
        </marker>
      </defs>
      
      <BaseEdge
        path={edgePath}
        markerEnd={`url(#${markerId})`}
        style={{
          ...style,
          stroke: edgeStrokeColor,
          strokeWidth: selected ? 2.5 : 2,
          strokeLinecap: 'round',
          strokeLinejoin: 'round',
          zIndex: selected ? 2 : 1,
          filter: selected ? 'drop-shadow(0 0 3px rgba(0,0,0,0.2))' : 'none',
        }}
      />
    </>
  );
};

