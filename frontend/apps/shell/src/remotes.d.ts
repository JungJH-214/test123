/**
 * 원격 MFE 모듈 타입 (federation 플러그인 dts: false라 직접 선언한다).
 * 원격 앱(course-mfe 3001, enrollment-mfe 3002)이 이 이름과 모양으로 expose해야 한다.
 * - CourseListPage만 이름 있는 export, 나머지는 default export
 */

declare module 'courseMfe/CourseListPage' {
  import type { ComponentType } from 'react';
  export const CourseListPage: ComponentType;
}

declare module 'courseMfe/CourseDetailPage' {
  import type { SessionResponse } from '@eduhub/api-client';
  import type { ComponentType, ReactNode } from 'react';

  export interface CourseDetailPageProps {
    /**
     * 회차 행마다 그릴 동작(셸이 신청 버튼을 조립한다). 없으면 신청 칸을 그리지 않는다.
     * onChanged는 신청 등으로 회차 정보가 바뀌었을 때 불러, 상세를 다시 불러오게 한다.
     */
    renderSessionAction?: (session: SessionResponse, onChanged: () => void) => ReactNode;
  }
  const CourseDetailPage: ComponentType<CourseDetailPageProps>;
  export default CourseDetailPage;
}

declare module 'courseMfe/CourseFormPage' {
  import type { ComponentType } from 'react';
  /** /admin/courses/new 와 /admin/courses/:courseId/edit 를 경로로 구분한다. */
  const CourseFormPage: ComponentType;
  export default CourseFormPage;
}

declare module 'courseMfe/AdminCourseListPage' {
  import type { ComponentType } from 'react';
  /** /admin 관리 과정 목록. */
  const AdminCourseListPage: ComponentType;
  export default AdminCourseListPage;
}

declare module 'enrollmentMfe/EnrollButton' {
  import type { ComponentType } from 'react';

  export interface EnrollButtonProps {
    sessionId: number;
    /** 신청에 성공하면 부른다. */
    onEnrolled?: () => void;
  }
  const EnrollButton: ComponentType<EnrollButtonProps>;
  export default EnrollButton;
}

declare module 'enrollmentMfe/MyEnrollmentsPage' {
  import type { ComponentType } from 'react';
  const MyEnrollmentsPage: ComponentType;
  export default MyEnrollmentsPage;
}

declare module 'enrollmentMfe/RosterPage' {
  import type { ComponentType } from 'react';
  /** /admin/sessions/:sessionId/roster 경로에서 회차 ID를 읽는다. */
  const RosterPage: ComponentType;
  export default RosterPage;
}
