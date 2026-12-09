import { Component } from 'react';

// Catches render crashes so the user sees a recovery screen instead of a blank page.
export default class ErrorBoundary extends Component {
  state = { error: null };
  static getDerivedStateFromError(error) { return { error }; }
  componentDidCatch(error, info) { console.error('UI crash:', error, info?.componentStack); }
  reset = (clear) => { if (clear) { localStorage.removeItem('sg_user_token'); sessionStorage.clear(); } this.setState({ error: null }); window.location.assign('/'); };
  render() {
    if (!this.state.error) return this.props.children;
    return (
      <div style={{ minHeight: '100vh', display: 'grid', placeItems: 'center', background: '#060B1F', color: '#E8ECFF', padding: 20, fontFamily: 'Inter, system-ui, sans-serif' }}>
        <div style={{ maxWidth: 460, textAlign: 'center' }}>
          <h2 style={{ marginBottom: 8 }}>Something went wrong</h2>
          <p style={{ color: '#8E9ACB', fontSize: 14, lineHeight: 1.6 }}>{String(this.state.error?.message || this.state.error)}</p>
          <div style={{ display: 'flex', gap: 10, justifyContent: 'center', marginTop: 18, flexWrap: 'wrap' }}>
            <button onClick={() => this.reset(false)} style={{ padding: '10px 18px', borderRadius: 12, background: '#22D3EE', color: '#04101F', fontWeight: 700, border: 0, cursor: 'pointer' }}>Reload</button>
            <button onClick={() => this.reset(true)} style={{ padding: '10px 18px', borderRadius: 12, background: 'transparent', color: '#E8ECFF', border: '1px solid #3a4a8a', cursor: 'pointer' }}>Sign out &amp; retry</button>
          </div>
        </div>
      </div>
    );
  }
}