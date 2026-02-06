# Shrimp Farm CO₂ Calculator Frontend

A React-based web application for collecting shrimp farm data to calculate lifecycle CO₂ emissions. This frontend provides an intuitive interface for shrimp farm operators, researchers, and aquaculture consultants to input farm-specific parameters.

## Overview

This frontend application serves as the input collection module for a shrimp farm CO₂ emissions calculator. It captures comprehensive farm data including electricity sources, feed information, farm dimensions, and operational parameters. The data collected is designed to be processed by a backend system to calculate the total carbon footprint of shrimp farming operations.

## Key Features

### 📊 **Data Collection**
- **Farm Information**: Farm size, stocking density, culture period
- **Feed Management**: Image upload with feeding schedules and quantities  
- **Energy Sources**: Multiple electricity sources with consumption tracking
- **Validation**: Real-time form validation with error handling

### 🎯 **User Experience**
- **Mobile-responsive design** optimized for field use
- **Drag-and-drop image upload** for feed documentation
- **Auto-save functionality** with localStorage persistence
- **Progressive disclosure** with organized form sections
- **Accessibility features** with proper ARIA labels

### 🔧 **Technical Features**
- **React 19** with TypeScript for type safety
- **Form validation** using React Hook Form and Zod schemas
- **Component library** built with shadcn/ui and Tailwind CSS
- **Theme support** with dark/light mode toggle
- **Error boundaries** for graceful error handling

* Shrimp farm operator
* Researcher / student
* Aquaculture consultant

User may have **low technical background**, so inputs must be **simple, guided, and constrained**.

---

## Data Structure

The application collects the following primary data categories:

### 🏭 **Electricity Sources**
- Multiple source support (solar, wind, coal, diesel, grid, hydro)
- Energy consumption in kWh/day
- Percentage share distribution (must total 100%)
- Dynamic source addition/removal

### 🍤 **Feed Management**
- Image-based feed identification
- Quantity tracking per feed type
- Feeding frequency scheduling
- Support for custom feeding schedules

### 📏 **Farm Parameters**
- Farm size in square kilometers
- Stocking density calculations
- Culture period duration
- Automatic shrimp count calculations

## Technology Stack

- **Frontend**: React 19 + TypeScript
- **Styling**: Tailwind CSS + shadcn/ui components
- **Forms**: React Hook Form + Zod validation
- **Build Tool**: Vite
- **Package Manager**: Bun

## Components

### Core Components
- `App.tsx` - Main application shell with theme provider
- `ShrimpFarmCO2Form.tsx` - Primary form component with data collection
- `ErrorBoundary.tsx` - Error handling wrapper
- `ThemeProvider.tsx` - Theme context and management

### UI Components (shadcn/ui)
- Form controls (input, select, slider, textarea)
- Card layouts for organized sections
- Button variants with proper accessibility
- Responsive grid systems

## Development

### Prerequisites
- Node.js (v18+)
- Bun package manager
- Modern web browser

### Getting Started
```bash
# Install dependencies
bun install

# Start development server
bun run dev

# Build for production
bun run build

# Run linter
bun run lint
```

### Project Structure
```
src/
├── components/
│   ├── ui/           # shadcn/ui components
│   ├── ShrimpFarmCO2Form.tsx
│   ├── ErrorBoundary.tsx
│   └── theme-provider.tsx
├── config/
│   └── constants.ts  # Calculation constants and validation rules
└── utils/
    └── fileValidation.ts
```

---

## Validation Rules

The form enforces strict validation to ensure data quality:
- Electricity percentage shares must total exactly 100%
- Farm size must be positive and realistic
- Feed items require image uploads
- Stocking calculations prevent overcapacity
- All mandatory fields must be completed

## Data Persistence

- **Auto-save**: Form data automatically saved to localStorage
- **Draft recovery**: Unsaved data restored on page reload
- **Session management**: Graceful handling of browser sessions
- **File handling**: Temporary blob URLs for image previews

## Accessibility Features

- **Keyboard navigation**: Full keyboard support for all interactions
- **Screen reader support**: Proper ARIA labels and descriptions
- **Focus management**: Logical tab order and focus indicators
- **Color contrast**: WCAG compliant color schemes
- **Responsive design**: Works on all screen sizes and devices

## Performance Optimizations

- **Lazy loading**: Components loaded on-demand
- **Debounced saves**: Reduced localStorage writes
- **Image optimization**: Client-side file validation
- **Bundle splitting**: Optimized code distribution

## Future Enhancements

- **Offline functionality**: Service worker for offline access
- **Data export**: CSV/JSON export capabilities
- **Multi-language**: Internationalization support
- **Advanced analytics**: Real-time CO₂ estimation previews
