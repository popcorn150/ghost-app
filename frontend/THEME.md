# Ghost Theme Direction

## Visual Goal
A dark, clean marketplace aesthetic inspired by GitHub and Discord:
- calm dark surfaces
- crisp typography
- restrained blue accents
- subtle, responsive motion

## Principles
1. Keep interfaces simple and easy to scan.
2. Prioritize readability over decoration.
3. Animate interactions lightly; never distract from core flows.
4. Use spacing to reduce clutter and cognitive load.

## Core Design Tokens
- Background: deep slate (`--background`)
- Surface: elevated dark card (`--card`)
- Foreground: bright neutral text (`--foreground`)
- Accent: controlled blue-violet (`--primary`)
- Border: soft cool gray (`--border`)

## Interaction Style
- Hover/focus/click transitions: `160ms`, smooth cubic-bezier curve.
- Press states: slight translate + scale for tactile feedback.
- Focus-visible: clear accent ring for accessibility.

## Usage Guardrails
- Avoid overly dense dashboards on first paint.
- Avoid heavy gradients and noisy backgrounds.
- Avoid long chains of competing animations.
- Build with mobile responsiveness from the start.
