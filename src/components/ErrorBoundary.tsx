import { Component, createRef } from 'react'
import type { ErrorInfo, ReactNode } from 'react'
import type { RefObject } from 'react'

export class ErrorBoundary extends Component<{ children: ReactNode }, { failed: boolean }> {
  state = { failed: false }
  private card: RefObject<HTMLDivElement | null> = createRef()

  static getDerivedStateFromError() {
    return { failed: true }
  }

  componentDidCatch(error: Error, info: ErrorInfo) {
    console.error('Keyflow view failed', error, info.componentStack)
  }

  componentDidMount() {
    if (this.state.failed) this.card.current?.focus()
  }

  componentDidUpdate(_prevProps: { children: ReactNode }, prevState: { failed: boolean }) {
    if (!prevState.failed && this.state.failed) this.card.current?.focus()
  }

  render() {
    if (this.state.failed) {
      return (
        <div className="empty card crash-card" role="alert" tabIndex={-1} ref={this.card}>
          <h3>That view hit a snag.</h3>
          <p>Your results are still in this browser. Reload to return to the course.</p>
          <button type="button" className="btn btn-primary" onClick={() => window.location.reload()}>
            Reload Keyflow
          </button>
        </div>
      )
    }
    return this.props.children
  }
}
