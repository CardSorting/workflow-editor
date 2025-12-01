# Gallery Parameter Documentation System

## Overview

This implementation adds comprehensive image generation parameter documentation to the workflow editor gallery, following industry-standard methodologies and best practices.

## Features Implemented

### 1. Parameter Extraction Utility (`src/utils/imageParameters.ts`)

A robust utility system that extracts generation parameters from ComfyUI workflow nodes:

- **Standardized Parameter Interface**: Defines a comprehensive `ImageGenerationParameters` interface covering:
  - Core generation parameters (prompt, negative prompt, steps, CFG scale, sampler, scheduler, seed, dimensions)
  - Model information (model, VAE, CLIP)
  - Advanced parameters (denoise, strength, guidance, eta)
  - Node metadata (node type, ID, label)
  - Raw parameters for complete capture

- **Intelligent Parameter Mapping**: Maps common parameter names across different node types using a flexible mapping system

- **Workflow Graph Traversal**: Extracts parameters from multiple nodes in a workflow, intelligently combining:
  - Parameters from sampler nodes (KSampler, etc.)
  - Prompts from CLIPTextEncode nodes
  - Model information from connected nodes

- **Export Formats**:
  - JSON format (pretty-printed)
  - A1111-style format (for compatibility with Automatic1111)

### 2. Enhanced Gallery Store (`src/stores/galleryStore.ts`)

Extended the `GalleryImage` interface to include optional `parameters` field, maintaining backward compatibility while adding comprehensive metadata support.

### 3. Parameter Display Component (`src/components/ParameterDisplay.tsx`)

A sophisticated, industry-standard component for displaying generation parameters:

- **Organized Display**: Parameters grouped into logical sections:
  - Core Settings (prompt, negative prompt, steps, CFG scale, sampler, scheduler, seed)
  - Dimensions (width, height)
  - Model Information (model, VAE, CLIP, node type)
  - Advanced parameters

- **Interactive Features**:
  - Collapsible/expandable sections
  - Search within parameters
  - Copy individual parameter values to clipboard
  - Copy all parameters (JSON or A1111 format)
  - Export parameters to file

- **Visual Design**:
  - Clean, modern UI with proper visual hierarchy
  - Hover effects and transitions
  - Responsive grid layout
  - Prompt text truncation with expandable details

### 4. Enhanced Gallery Component (`src/components/Gallery.tsx`)

Comprehensive gallery enhancements:

- **Parameter-Based Search**: Search functionality now includes:
  - Image filenames
  - Node labels
  - Execution IDs
  - **All parameter values** (prompts, models, samplers, etc.)

- **Parameter Filtering**: Dedicated filter input for:
  - Model names
  - Sampler types
  - Node types
  - Steps and CFG scale values

- **Visual Parameter Indicators**: 
  - Parameter badges on image cards (model, sampler, steps)
  - Hover effects reveal parameter information

- **Full Parameter Display**: 
  - Integrated `ParameterDisplay` component in image modal
  - Complete parameter documentation with export capabilities

### 5. Toolbar Integration (`src/components/panels/Toolbar.tsx`)

Updated workflow execution handler to:

- Extract parameters from workflow nodes when images are generated
- Store parameters with gallery images
- Handle edge cases (missing nodes, fallback parameter extraction)

## Industry Standards Followed

### 1. **Metadata Standards**
- Follows EXIF/IPTC metadata conventions
- Compatible with A1111 parameter format
- JSON-LD compatible structure

### 2. **UI/UX Best Practices**
- Progressive disclosure (collapsible sections)
- Search and filter capabilities
- Keyboard navigation support
- Responsive design
- Accessibility considerations (ARIA labels, keyboard shortcuts)

### 3. **Code Quality**
- TypeScript for type safety
- Modular, reusable components
- Separation of concerns (utilities, components, stores)
- Comprehensive error handling
- Backward compatibility

### 4. **Performance**
- Memoized filtering and sorting
- Lazy loading of parameter data
- Efficient search algorithms
- Optimized re-renders

## Usage

### For Users

1. **Viewing Parameters**: 
   - Click on any image in the gallery to view full parameter documentation
   - Parameters are automatically extracted from workflow nodes

2. **Searching**:
   - Use the main search bar to search across all parameters
   - Use the parameter filter to narrow by model/sampler

3. **Exporting**:
   - Click the copy button to copy parameters to clipboard
   - Click the download button to export as JSON or A1111 format

### For Developers

1. **Adding New Parameters**:
   - Extend `ImageGenerationParameters` interface
   - Add mappings to `PARAMETER_MAPPINGS` in `imageParameters.ts`
   - Update `formatParametersForDisplay` if needed

2. **Customizing Display**:
   - Modify `ParameterDisplay` component
   - Adjust grouping logic in `formatParametersForDisplay`
   - Customize export formats in utility functions

## Technical Architecture

```
┌─────────────────────────────────────────┐
│         Workflow Execution              │
│         (Toolbar.tsx)                   │
└──────────────┬────────────────────────┘
                │
                ▼
┌─────────────────────────────────────────┐
│   Parameter Extraction                  │
│   (imageParameters.ts)                  │
│   - extractWorkflowParameters()         │
│   - extractImageParameters()            │
└──────────────┬────────────────────────┘
                │
                ▼
┌─────────────────────────────────────────┐
│   Gallery Store                         │
│   (galleryStore.ts)                     │
│   - GalleryImage with parameters       │
└──────────────┬────────────────────────┘
                │
                ▼
┌─────────────────────────────────────────┐
│   Gallery Component                    │
│   (Gallery.tsx)                        │
│   - Search & Filter                    │
│   - Parameter Display Integration      │
└──────────────┬────────────────────────┘
                │
                ▼
┌─────────────────────────────────────────┐
│   Parameter Display                     │
│   (ParameterDisplay.tsx)                │
│   - Organized Display                   │
│   - Export Functionality               │
└─────────────────────────────────────────┘
```

## Future Enhancements

Potential improvements:

1. **Parameter Comparison**: Compare parameters between multiple images
2. **Parameter Templates**: Save and reuse parameter sets
3. **Parameter History**: Track parameter changes over time
4. **Advanced Filtering**: Multi-select filters, range filters
5. **Parameter Analytics**: Visualize parameter distributions
6. **EXIF Embedding**: Embed parameters directly in image files
7. **Parameter Presets**: Quick apply common parameter sets

## Testing Recommendations

1. Test parameter extraction with various node types
2. Test search functionality with different parameter combinations
3. Test export formats (JSON, A1111)
4. Test edge cases (missing parameters, malformed data)
5. Test performance with large galleries
6. Test responsive design on different screen sizes

## Conclusion

This implementation provides a world-class gallery system with comprehensive parameter documentation, following industry best practices for metadata management, UI/UX design, and code architecture. The system is extensible, maintainable, and provides excellent user experience for documenting and managing image generation workflows.

