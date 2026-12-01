import type { CSSProperties } from 'react'

export type TransitionPhase =
  'idle' | 'fadeOut' | 'white' | 'waiting' | 'fadeIn'

const OVERLAY_COLOR = 'rgba(220, 220, 220, 1)'

export const getTransitionOverlayStyle = (
  phase: TransitionPhase,
): CSSProperties => {
  switch (phase) {
    case 'idle':
      return { opacity: 0, pointerEvents: 'none' }
    case 'fadeOut':
      return {
        opacity: 0,
        transition: 'opacity 0.8s ease-out',
        pointerEvents: 'none',
      }
    case 'white':
      return {
        opacity: 1,
        backgroundColor: OVERLAY_COLOR,
        transition: 'opacity 0.4s ease-in',
        pointerEvents: 'none',
      }
    case 'waiting':
      return {
        opacity: 1,
        backgroundColor: OVERLAY_COLOR,
        pointerEvents: 'none',
      }
    case 'fadeIn':
      return {
        opacity: 0,
        backgroundColor: OVERLAY_COLOR,
        transition: 'opacity 0.4s ease-out',
        pointerEvents: 'none',
      }
  }
}

export const getTextBoxStyle = (phase: TransitionPhase): CSSProperties => {
  if (phase === 'idle') return {}
  return {
    opacity: 0,
    transition: phase === 'fadeOut' ? 'opacity 0.8s ease-out' : 'none',
  }
}
