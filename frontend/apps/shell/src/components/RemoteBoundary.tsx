import { Alert, Box, CircularProgress } from '@mui/material';
import { Component, ErrorInfo, ReactNode, Suspense } from 'react';

interface ErrorBoundaryProps {
  /** 오류 안내에 쓰는 원격 앱 이름. */
  name: string;
  children: ReactNode;
}

interface ErrorBoundaryState {
  error: Error | null;
}

/** 원격 화면을 불러오거나 그리다 실패하면(원격 앱이 꺼져 있는 등) 화면 전체 대신 안내만 보여 준다. */
class RemoteErrorBoundary extends Component<ErrorBoundaryProps, ErrorBoundaryState> {
  state: ErrorBoundaryState = { error: null };

  static getDerivedStateFromError(error: Error): ErrorBoundaryState {
    return { error };
  }

  componentDidCatch(error: Error, info: ErrorInfo) {
    console.error(`[${this.props.name}] 원격 화면 오류`, error, info.componentStack);
  }

  render() {
    if (this.state.error) {
      return (
        <Box sx={{ p: 3 }}>
          {/* 자세한 오류(Federation 런타임 메시지 등)는 componentDidCatch가 콘솔에 남긴다. */}
          <Alert severity="error">
            {this.props.name} 화면을 불러오지 못했습니다. 해당 앱이 실행 중인지 확인해 주세요.
          </Alert>
        </Box>
      );
    }
    return this.props.children;
  }
}

interface RemoteBoundaryProps {
  name: string;
  children: ReactNode;
  /** 로딩 표시. 버튼처럼 작은 자리에는 작게 바꿔 쓴다. */
  fallback?: ReactNode;
}

const PAGE_FALLBACK = (
  <Box sx={{ display: 'flex', justifyContent: 'center', py: 4 }}>
    <CircularProgress aria-label="화면을 불러오는 중" />
  </Box>
);

/** 원격(React.lazy) 화면을 감싸는 Suspense + 오류 경계. */
export function RemoteBoundary({ name, children, fallback = PAGE_FALLBACK }: RemoteBoundaryProps) {
  return (
    <RemoteErrorBoundary name={name}>
      <Suspense fallback={fallback}>{children}</Suspense>
    </RemoteErrorBoundary>
  );
}
