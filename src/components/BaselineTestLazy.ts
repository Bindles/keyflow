import { lazy } from 'react'

export const loadBaseline = () => import('./BaselineTest')

export const BaselineTestLazy = lazy(() =>
  loadBaseline().then((module) => ({ default: module.BaselineTest })),
)
