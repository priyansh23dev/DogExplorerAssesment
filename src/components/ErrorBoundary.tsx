import { Component, type ErrorInfo, type ReactNode } from 'react';
import { View } from 'react-native';
import { errorMessage } from '../utils/format';
import { EmptyState } from './EmptyState';

interface Props {
  /** What failed, in the user's words: "the breed list", "this breed". */
  what: string;
  children: ReactNode;
}

interface State {
  error: string | null;
}

/** Keeps a rendering error inside one screen and offers a way back in. */
export class ErrorBoundary extends Component<Props, State> {
  state: State = { error: null };

  static getDerivedStateFromError(error: unknown): State {
    return { error: errorMessage(error) };
  }

  componentDidCatch(error: unknown, info: ErrorInfo): void {
    if (__DEV__) console.warn(`[ErrorBoundary] ${this.props.what}:`, error, info.componentStack);
  }

  private reset = () => this.setState({ error: null });

  render(): ReactNode {
    if (this.state.error === null) return this.props.children;
    return (
      <View style={{ flex: 1 }}>
        <EmptyState
          title={`Couldn't show ${this.props.what}`}
          message={this.state.error}
          actionLabel="Try again"
          onAction={this.reset}
        />
      </View>
    );
  }
}
