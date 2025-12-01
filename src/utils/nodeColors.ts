/**
 * Utility functions for node color mapping
 */

export interface NodeColorInfo {
  color: string;
  borderColor: string;
  accentColor: string;
  textColor: string;
  icon: string;
  category: string;
  hexColor: string; // Hex color for edges
}

/**
 * Get node color information based on classType
 * Returns color information including hex color for edges
 */
export const getNodeColorInfo = (classType: string): NodeColorInfo => {
  const typeLower = classType.toLowerCase();
  
  if (typeLower.includes('loader') || typeLower.includes('load')) {
    return {
      color: 'bg-blue-600',
      borderColor: 'border-blue-400',
      accentColor: 'bg-blue-100',
      textColor: 'text-blue-700',
      icon: '📦',
      category: 'Loader',
      hexColor: '#2563eb', // blue-600
    };
  }
  if (typeLower.includes('sampler')) {
    return {
      color: 'bg-purple-600',
      borderColor: 'border-purple-400',
      accentColor: 'bg-purple-100',
      textColor: 'text-purple-700',
      icon: '🎲',
      category: 'Sampler',
      hexColor: '#9333ea', // purple-600
    };
  }
  if (typeLower.includes('clip')) {
    return {
      color: 'bg-green-600',
      borderColor: 'border-green-400',
      accentColor: 'bg-green-100',
      textColor: 'text-green-700',
      icon: '📝',
      category: 'CLIP',
      hexColor: '#16a34a', // green-600
    };
  }
  if (typeLower.includes('vae')) {
    return {
      color: 'bg-orange-600',
      borderColor: 'border-orange-400',
      accentColor: 'bg-orange-100',
      textColor: 'text-orange-700',
      icon: '🔧',
      category: 'VAE',
      hexColor: '#ea580c', // orange-600
    };
  }
  if (typeLower.includes('image') && !typeLower.includes('save')) {
    return {
      color: 'bg-pink-600',
      borderColor: 'border-pink-400',
      accentColor: 'bg-pink-100',
      textColor: 'text-pink-700',
      icon: '🖼️',
      category: 'Image',
      hexColor: '#db2777', // pink-600
    };
  }
  if (typeLower.includes('save')) {
    return {
      color: 'bg-red-600',
      borderColor: 'border-red-400',
      accentColor: 'bg-red-100',
      textColor: 'text-red-700',
      icon: '💾',
      category: 'Output',
      hexColor: '#dc2626', // red-600
    };
  }
  if (typeLower.includes('encode') || typeLower.includes('decode')) {
    return {
      color: 'bg-cyan-600',
      borderColor: 'border-cyan-400',
      accentColor: 'bg-cyan-100',
      textColor: 'text-cyan-700',
      icon: '🔄',
      category: 'Transform',
      hexColor: '#0891b2', // cyan-600
    };
  }
  if (typeLower.includes('upscale') || typeLower.includes('scale')) {
    return {
      color: 'bg-indigo-600',
      borderColor: 'border-indigo-400',
      accentColor: 'bg-indigo-100',
      textColor: 'text-indigo-700',
      icon: '⬆️',
      category: 'Upscale',
      hexColor: '#4f46e5', // indigo-600
    };
  }
  
  return {
    color: 'bg-gray-600',
    borderColor: 'border-gray-400',
    accentColor: 'bg-gray-100',
    textColor: 'text-gray-700',
    icon: '⚙️',
    category: 'Other',
    hexColor: '#4b5563', // gray-600
  };
};

