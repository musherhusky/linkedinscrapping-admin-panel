import { Component } from 'react'
import { withTranslation } from 'react-i18next'

// Guards against a malformed block (or any other render-time throw) inside
// MessageRenderer's output. AssistantWidget is mounted globally in
// Dashboard.jsx, so without a boundary here an uncaught render error in a
// single chat/insights message would blank-screen the entire authenticated
// dashboard, not just the chat panel. Must wrap an ANCESTOR of the component
// that might throw (ChatThread/InsightsTab), not live inside MessageRenderer
// itself — a boundary can't catch its own render errors.
class MessageErrorBoundary extends Component {
  constructor(props) {
    super(props)
    this.state = { hasError: false }
  }

  static getDerivedStateFromError() {
    return { hasError: true }
  }

  componentDidCatch(error) {
    console.error('[MessageErrorBoundary] caught a render error:', error)
  }

  render() {
    if (this.state.hasError) {
      return <p className="text-xs text-bad">{this.props.t('assistant.error')}</p>
    }
    return this.props.children
  }
}

export default withTranslation()(MessageErrorBoundary)
