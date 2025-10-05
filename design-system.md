# Cena Design System

A comprehensive guide to the visual design, components, and patterns used in Cena.

## Design Principles

1. **Simplicity**: Clean, uncluttered interfaces that focus on the core task
2. **Clarity**: Clear visual hierarchy and obvious interaction patterns
3. **Consistency**: Reusable components with predictable behavior
4. **Responsiveness**: Seamless experience across all device sizes
5. **Performance**: Fast loading, smooth interactions, optimized assets

## Color System

### Semantic Colors

We use semantic color tokens that automatically adapt to light/dark themes:

```css
--background       /* Page background */
--foreground       /* Primary text color */
--primary          /* Primary actions (buttons, links) */
--secondary        /* Secondary elements */
--accent           /* Highlighted content */
--muted            /* Subdued text/backgrounds */
--destructive      /* Error states, dangerous actions */
--border           /* Borders and dividers */
```

### Usage Guidelines

- Use `primary` for main call-to-action buttons
- Use `secondary` for less prominent actions
- Use `destructive` for delete/cancel actions
- Use `muted` for helper text and disabled states
- Use `accent` for hover states and highlights

## Typography

### Font Family

- **Body**: Inter (sans-serif)
- **Fallback**: System font stack

### Scale

```
text-xs    /* 0.75rem - 12px */
text-sm    /* 0.875rem - 14px */
text-base  /* 1rem - 16px */
text-lg    /* 1.125rem - 18px */
text-xl    /* 1.25rem - 20px */
text-2xl   /* 1.5rem - 24px */
text-5xl   /* 3rem - 48px */
```

### Weights

- Regular (400) - Body text
- Medium (500) - Emphasis
- Semibold (600) - Headings
- Bold (700) - Strong emphasis

### Usage

- Page titles: `text-5xl font-bold`
- Card titles: `text-2xl font-semibold`
- Section headings: `text-base font-medium`
- Body text: `text-sm` or `text-base`
- Helper text: `text-sm text-muted-foreground`

## Spacing

We use a consistent 4px-based spacing scale:

```
p-1    /* 0.25rem - 4px */
p-2    /* 0.5rem - 8px */
p-4    /* 1rem - 16px */
p-6    /* 1.5rem - 24px */
p-8    /* 2rem - 32px */
p-16   /* 4rem - 64px */
```

### Layout Spacing

- Page padding: `px-4 py-16` (mobile), `container mx-auto` (desktop)
- Card padding: `p-6`
- Section gaps: `space-y-8` or `gap-8`
- Element gaps: `space-y-4` or `gap-4`
- Inline spacing: `gap-2` or `space-x-2`

## Components

### Button

#### Variants

- **default**: Primary actions (filled, high contrast)
- **secondary**: Alternative actions (filled, lower contrast)
- **outline**: Secondary actions with border
- **ghost**: Minimal, hover only
- **destructive**: Dangerous actions (red)

#### Sizes

- **sm**: `h-9` - Compact areas
- **default**: `h-10` - Standard usage
- **lg**: `h-11` - Prominent actions
- **icon**: `h-10 w-10` - Icon-only buttons

#### Usage

```tsx
<Button>Default</Button>
<Button variant="secondary">Secondary</Button>
<Button variant="outline">Outline</Button>
<Button size="lg">Large</Button>
<Button disabled>Disabled</Button>
```

### Card

#### Structure

- **Card**: Container
- **CardHeader**: Top section (title, description)
- **CardContent**: Main content area
- **CardFooter**: Bottom section (actions)

#### Usage

```tsx
<Card>
  <CardHeader>
    <CardTitle>Title</CardTitle>
    <CardDescription>Description</CardDescription>
  </CardHeader>
  <CardContent>{/* Content */}</CardContent>
</Card>
```

### Input & Textarea

#### Styling

- Border: `border-input`
- Focus: Ring with `ring-ring`
- Disabled: Opacity reduced, cursor not-allowed
- Placeholder: `text-muted-foreground`

#### Usage

```tsx
<Input placeholder="Enter text..." />
<Textarea placeholder="Enter description..." />
```

### Progress

Visual progress indicator with smooth animations.

#### Usage

```tsx
<Progress value={45} />
```

### Toast

Notification system for user feedback.

#### Variants

- **default**: Informational messages
- **destructive**: Error messages

#### Usage

```tsx
const { toast } = useToast();

toast({
  title: "Success!",
  description: "Your action completed successfully.",
});

toast({
  title: "Error",
  description: "Something went wrong.",
  variant: "destructive",
});
```

## Icons

We use **Lucide React** for icons:

- Consistent stroke width (2px)
- Standard size: `h-4 w-4` or `h-5 w-5`
- Always include descriptive names

```tsx
import { VideoIcon, Loader2, UploadIcon } from "lucide-react";

<VideoIcon className="h-5 w-5" />
<Loader2 className="h-5 w-5 animate-spin" />
```

## Responsive Design

### Breakpoints

```
sm: 640px   /* Tablets */
md: 768px   /* Small laptops */
lg: 1024px  /* Desktops */
xl: 1280px  /* Large screens */
2xl: 1536px /* Extra large */
```

### Mobile-First Approach

```tsx
<div className="grid grid-cols-1 md:grid-cols-3 gap-4">
  {/* 1 column on mobile, 3 columns on tablet+ */}
</div>
```

### Container

Use the container component for consistent max-widths:

```tsx
<div className="container mx-auto px-4">{/* Content */}</div>
```

## Animation

### Transitions

- Use `transition-colors` for hover states
- Use `transition-all` for complex transitions
- Keep durations short (150-300ms)

### Loading States

- Buttons: Show `Loader2` icon with `animate-spin`
- Progress bars: Use `<Progress>` component
- Disable interactions during loading

```tsx
<Button disabled={isLoading}>
  {isLoading ? (
    <>
      <Loader2 className="mr-2 h-5 w-5 animate-spin" />
      Loading...
    </>
  ) : (
    "Submit"
  )}
</Button>
```

## Patterns

### Form Inputs

```tsx
<div className="space-y-2">
  <label htmlFor="input" className="text-sm font-medium">
    Label
  </label>
  <Input id="input" placeholder="Placeholder..." />
</div>
```

### Info Cards

```tsx
<Card>
  <CardHeader className="pb-3">
    <CardTitle className="text-base">Title</CardTitle>
  </CardHeader>
  <CardContent>
    <p className="text-sm text-muted-foreground">Description text</p>
  </CardContent>
</Card>
```

### Status Messages

```tsx
<div className="rounded-lg border bg-slate-50 dark:bg-slate-900 p-4">
  <div className="flex items-center gap-2 text-sm font-medium text-green-600">
    <UploadIcon className="h-4 w-4" />
    Success message
  </div>
</div>
```

## Accessibility

### Requirements

1. **Semantic HTML**: Use proper heading hierarchy, labels, etc.
2. **Keyboard Navigation**: All interactive elements must be keyboard accessible
3. **Focus States**: Visible focus indicators on all interactive elements
4. **ARIA Labels**: Provide context for screen readers when needed
5. **Color Contrast**: Maintain WCAG AA standards (4.5:1 for text)

### Implementation

```tsx
<Button aria-label="Generate video">
  <VideoIcon aria-hidden="true" />
</Button>

<input
  id="prompt"
  aria-describedby="prompt-description"
/>
<p id="prompt-description" className="sr-only">
  Describe the video you want to generate
</p>
```

## Dark Mode

All components automatically support dark mode via CSS variables. The system respects user preferences:

```tsx
<html lang="en" className="dark">
  {/* Dark mode active */}
</html>
```

Colors automatically adapt through the defined CSS custom properties.

## Best Practices

1. **Component Composition**: Build complex UIs from simple components
2. **Prop Spreading**: Use `{...props}` to maintain flexibility
3. **className Merging**: Use `cn()` utility for conditional classes
4. **Semantic Naming**: Use descriptive names for components and props
5. **Reusability**: Extract repeated patterns into components
6. **Consistency**: Follow existing patterns when adding new features

## Resources

- [shadcn/ui Documentation](https://ui.shadcn.com)
- [Tailwind CSS Documentation](https://tailwindcss.com/docs)
- [Lucide Icons](https://lucide.dev)
- [Radix UI](https://www.radix-ui.com) (component primitives)

## Updates

This design system is a living document. Update it when:

- Adding new components
- Modifying existing patterns
- Establishing new conventions
- Improving accessibility
