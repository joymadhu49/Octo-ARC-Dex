import * as React from 'react';

interface Props { children: React.ReactNode }
interface State { hasError: boolean; error?: Error }

export class ErrorBoundary extends React.Component<Props, State> {
  constructor(props: Props) {
    super(props);
    this.state = { hasError: false };
  }

  static getDerivedStateFromError(error: Error): State {
    return { hasError: true, error };
  }

  componentDidCatch(error: Error, info: React.ErrorInfo) {
    console.error('[ErrorBoundary]', error, info);
  }

  reset = () => this.setState({ hasError: false, error: undefined });

  render() {
    if (this.state.hasError) {
      return (
        <div className="page">
          <div className="card" style={{ padding: 24 }}>
            <p className="page-eyebrow">Something broke</p>
            <h3 style={{ fontSize: 20, fontWeight: 500, marginTop: 8 }}>This page hit an error.</h3>
            <p style={{ fontSize: 13, color: 'var(--muted)', fontFamily: 'JetBrains Mono, monospace', marginTop: 10 }}>
              {this.state.error?.message || 'Unknown error'}
            </p>
            <button className="btn-ghost" style={{ marginTop: 14 }} onClick={this.reset}>
              Try again
            </button>
          </div>
        </div>
      );
    }
    return this.props.children;
  }
}
