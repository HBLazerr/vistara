# DESIGN.md --- Rendyr Studios

## 1. Creative direction

**Working theme: Digital Ethereal.** A premium mobile experience at the intersection of human exploration, computational art and precision engineering. The supplied astronaut reference is the visual north star: muted grey atmosphere, sculptural silver materials, dark visor, fine interconnected filaments, pale luminous particles and technical micro-typography. Translate its visual grammar rather than reproducing the astronaut on every screen.

This is a proposed project-specific interpretation of Rendyr Studios, not a verified existing brand standard. Product purpose, audience, platform and feature requirements remain unspecified; use the PRD to determine screens and workflows.

## 2. Design principles

-   Function first, expression second. Every screen has a clear primary purpose.
-   Create visual depth through composition, material, light and motion rather than decorative clutter.
-   Use asymmetrical editorial compositions for storytelling and predictable alignment for functional screens.
-   Treat negative space as a deliberate design element.
-   Make transitions feel continuous and spatial, not like disconnected pages.
-   Reserve experimental effects for moments where they reinforce meaning.
-   Prefer bespoke visual assets and purposeful interactions over generic template aesthetics.

## 3. Color system

  Token              Hex       Role
  ------------------ --------- ----------------------------------------
  background         #101213   Dark canvas
  surface            #1A1E20   Elevated functional surface
  surface-raised     #282D30   Selected or raised surface
  atmospheric        #8B9395   Art direction, atmospheric backgrounds
  text-primary       #F1F3F2   Primary dark-mode text
  text-secondary     #B5BDBF   Secondary dark-mode text
  silver             #E0E3E2   Sculptural highlights
  pulse              #F5E5EE   Restrained luminous accent
  outline            #3D4548   Decorative separators
  light-background   #E8EBEA   Optional light canvas
  light-text         #101213   Primary light-mode text
  light-secondary    #485154   Secondary light-mode text
  success            #91D5B2   Success on dark surfaces
  warning            #F0CB88   Warning on dark surfaces
  error              #F4A3A3   Error on dark surfaces

Dark-first is the proposed default, not a product requirement. Use atmospheric grey or light compositions for immersive moments when appropriate. Keep accent usage sparse; pale pink is light, not a dominant brand color. Avoid saturated blue-purple gradients. Validate all foreground/background combinations; decorative outlines are not sufficient for essential control boundaries. Use a stronger accessible border where needed. Define light-mode semantic variants before shipping light mode.

## 4. Typography

Suggested families: Space Grotesk for display, Inter for interface text, IBM Plex Mono for technical metadata. Use native system fallbacks; confirm font licensing and loading strategy. Limit expressive display typography to hero moments.

  Role            Size / line height (logical units)   Weight
  --------------- ------------------------------------ ----------
  Display         44 / 48                              500--600
  Screen title    32 / 38                              600
  Section title   22 / 28                              600
  Body            16 / 24                              400
  Control         15 / 20                              500--600
  Supporting      14 / 20                              400
  Metadata        12 / 16                              400--500

Use sentence case. Uppercase is reserved for short technical labels. Use tabular numerals for changing values. Never render essential information as illegible decorative code. Support native text scaling without clipping.

## 5. Layout and spacing

Design mobile-first using a 390-unit reference width, but never hard-code screen width. Use a four-unit base grid with spacing tokens 4, 8, 12, 16, 20, 24, 32, 40, 48, 64. Default horizontal margins: 24; compact layouts: 16. Respect safe areas, keyboard insets, landscape and larger screens. Allow content to scroll naturally. Use edge-to-edge imagery selectively. Avoid wrapping every section in a card.

Corner radii: 8 for small elements, 12 for inputs, 16 for standard panels, 24 for immersive surfaces. Pill shapes are reserved for chips and compact actions. Use hairline decorative separators and subtle tonal elevation instead of heavy shadows.

## 6. Imagery and materials

-   Sculptural, photorealistic or high-quality 3D subjects with matte silver and graphite surfaces.
-   Soft directional lighting, ambient fog and restrained bloom.
-   Fine particle filaments, orbital trajectories, node connections and computational fields.
-   Generous negative space and controlled monochromatic grading.
-   Technical annotations may appear as secondary art layers, never as fabricated product metrics.

Use the supplied reference as the canonical mood reference. Create original assets appropriate to the actual product. Avoid generic stock astronauts, circuit-board backgrounds, neon cyberpunk, HUD crosshairs and repeated space motifs unless product context supports them. Do not place busy artwork behind essential text without a stable contrast layer.

## 7. Component system

### Buttons

Primary: silver or near-white fill, dark text, clear label. Secondary: tonal surface or accessible outline. Tertiary: text or icon with visible interaction feedback. Minimum target: 44 pt iOS / 48 dp Android. Define default, pressed, focused, disabled and loading states. Preserve button dimensions while loading.

### Navigation

Use native navigation conventions. Choose bottom tabs only for persistent peer destinations; use a stack for hierarchical tasks. Keep labels visible where icons are ambiguous. Respect system back gestures. Do not invent destinations before the PRD defines them.

### Cards and panels

Use tonal separation and clear hierarchy. Cards must serve grouping or interaction, not decoration. Reserve translucent materials for overlays where they retain contrast. Provide a solid fallback.

### Inputs and sheets

Persistent labels, helpful inline validation, accessible focus, appropriate keyboard type and clear error recovery. Sheets should have predictable dismissal, safe-area padding and accessible focus management. Never rely solely on placeholder text.

### Icons

Consistent outline family, approximately 1.5--2 unit stroke, 20--24 unit visual size with larger touch target. Filled or tonal selected states may reinforce active navigation. Custom icons should follow the same geometry.

### Feedback

Provide skeletons or progress indicators for genuine loading, explicit empty states, actionable errors, offline feedback where relevant, and confirmation for destructive operations. Never use fake loading sequences for spectacle.

## 8. Motion and interaction

Motion should resemble a coherent physical system: drifting particles, subtle depth, smooth emergence and precise response. It must communicate hierarchy, continuity or state.

  Motion                 Suggested duration
  ---------------------- --------------------
  Press feedback         80--120 ms
  Control state change   120--200 ms
  Element entrance       200--300 ms
  Screen transition      280--400 ms
  Immersive reveal       500--800 ms

Use ease-out for entrances, ease-in for exits, and restrained spring motion for direct manipulation. Avoid bounce-heavy interactions. Particle systems should be limited to immersive surfaces; use low-density, slow movement and no flashing. Pause offscreen animation and background work. Respect reduced-motion settings with static or simple opacity alternatives. Haptics should reinforce meaningful actions, not every tap. Never block interaction for decorative animation.

## 9. Screen composition patterns

These are reusable patterns, not a prescribed feature list.

-   **Launch/onboarding:** one strong visual subject, short editorial headline, concise explanation, clear action. Avoid mandatory lengthy intro sequences.
-   **Primary screen:** clear context, immediate access to the main task, restrained supporting content. Art direction may frame the experience but must not dominate functional information.
-   **Detail screen:** strong title, meaningful visual or data focal point, progressive disclosure, predictable navigation.
-   **Task/form screen:** prioritize clarity and completion; remove unnecessary effects.
-   **Settings and utility screens:** familiar native patterns, simple rows, clear labels and accessible controls.

## 10. Accessibility and performance

Target WCAG 2.2 AA where applicable: 4.5:1 contrast for normal text, 3:1 for large text and essential non-text controls. Test actual composited surfaces. Support screen readers, logical focus order, accessible names, dynamic type, reduced motion and non-color status cues. Decorative particles and annotations must be hidden from accessibility trees. Avoid gesture-only essential actions.

Target smooth native-refresh interaction on representative devices. Profile on lower-end hardware; limit overdraw, expensive blur and particle counts. Prefer transform/opacity animation where supported. Optimize imagery, lazy-load nonessential assets, provide static fallbacks and avoid delaying first meaningful interaction for artwork. Test with slow networks, interrupted sessions and large text settings.

## 11. Implementation rules for design and coding agents

-   Read the PRD and existing project conventions before creating or modifying screens.
-   Centralize color, spacing, type, radius and motion tokens. Reuse shared components; do not scatter magic values.
-   Do not assume React Native, SwiftUI, Flutter or any other framework until the project establishes it.
-   Preserve established navigation and business logic when making visual changes.
-   Use platform-appropriate safe areas, accessibility APIs and native interactions.
-   Do not introduce new features, paid dependencies or external services solely to achieve an aesthetic effect without approval.
-   Avoid generic dashboard grids, excessive rounded cards, rainbow gradients, gratuitous glassmorphism, oversized glow and decorative animations on every screen.
-   Never sacrifice legibility or task completion to match the reference image literally.
-   For each major screen, verify hierarchy, spacing, state coverage, accessibility and performance before considering it complete.

## 12. Review checklist

-   [ ] Screen purpose and primary action are immediately clear.
-   [ ] Visual treatment reflects the reference without literal repetition.
-   [ ] Typography and spacing follow shared tokens.
-   [ ] Art, motion and materials support rather than obscure content.
-   [ ] Loading, empty, error, disabled and relevant offline states are covered.
-   [ ] Safe areas, keyboard, back navigation and text scaling work.
-   [ ] Contrast, touch targets, screen-reader labels and reduced motion are tested.
-   [ ] Layout and animation are reviewed on real mobile devices.
-   [ ] No unapproved features or dependencies were introduced.

**Design standard:** Make the experience feel engineered, atmospheric and unmistakably intentional. The interface should be calm when used and memorable when experienced.
