import { Component } from 'react';

// Catches rendering errors so the user sees a message instead of a blank page
export default class ErrorBoundary extends Component {
  constructor(props) {
    super(props);
    this.state = { failed: false };
  }

  static getDerivedStateFromError() {
    return { failed: true };
  }

  componentDidCatch(error) {
    console.error('UI error:', error);
  }

  render() {
    if (!this.state.failed) return this.props.children;
    return (
      <div className="fatal">
        <h1>Something went wrong</h1>
        <p>The page hit an unexpected error. Your documents and chats are safe in the database.</p>
        <button type="button" className="btn primary" onClick={() => window.location.reload()}>
          Reload the page
        </button>
      </div>
    );
  }
}
